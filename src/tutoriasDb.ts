import { supabase } from "./supabase";
import { isCommonCourse, type ChatMsg, type Meet, type Tut } from "./data";

type TutMeta = {
  code?: string;
  career?: string;
  sem?: string;
  cap?: number;
  day?: string;
  hour?: string;
  prep?: string | null;
  materials?: string[];
  topics?: { t: string; done: boolean }[];
  meets?: Meet[];
};

const META_START = "[GUIAUCAB_META]";
const META_END = "[/GUIAUCAB_META]";

function parseMetaFromNotes(notes: string): TutMeta {
  const start = notes.indexOf(META_START);
  const end = notes.indexOf(META_END);
  if (start === -1 || end === -1 || end <= start) return {};
  try {
    const raw = notes.slice(start + META_START.length, end);
    const parsed = JSON.parse(raw);
    return typeof parsed === "object" && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

function stripMetaFromNotes(notes: string): string {
  const start = notes.indexOf(META_START);
  const end = notes.indexOf(META_END);
  if (start === -1 || end === -1 || end <= start) return notes.trim();
  return (notes.slice(0, start) + notes.slice(end + META_END.length)).trim();
}

function buildNotesWithMeta(humanSummary: string, meta: TutMeta): string {
  const cleanHuman = stripMetaFromNotes(humanSummary);
  const jsonStr = JSON.stringify({
    code: meta.code,
    career: meta.career,
    sem: meta.sem,
    cap: meta.cap,
    day: meta.day,
    hour: meta.hour,
    prep: meta.prep ?? null,
    materials: meta.materials ?? [],
    topics: meta.topics ?? [],
    meets: meta.meets ?? [],
  });
  return cleanHuman
    ? `${cleanHuman}\n${META_START}${jsonStr}${META_END}`
    : `${META_START}${jsonStr}${META_END}`;
}

export async function fetchTutoriasFromDb(): Promise<Tut[]> {
  const { data: tutRows, error: tutErr } = await supabase
    .from("tutorias")
    .select("*")
    .order("id_tutoria", { ascending: true });

  if (tutErr || !tutRows) return [];

  const [
    { data: materias },
    { data: salones },
    { data: usuarios },
    { data: inscripciones },
    { data: postulaciones },
  ] = await Promise.all([
    supabase.from("materias").select("*"),
    supabase.from("salones").select("*"),
    supabase.from("usuarios").select("*"),
    supabase.from("inscripciones").select("*"),
    supabase.from("postulaciones_preparador").select("*"),
  ]);

  const matMap = new Map<number, any>(
    (materias ?? []).map((m: any) => [Number(m.id_materia ?? m.id), m])
  );
  const salMap = new Map<number, any>(
    (salones ?? []).map((s: any) => [Number(s.id_salon ?? s.id), s])
  );
  const usrMap = new Map<number, any>(
    (usuarios ?? []).map((u: any) => [Number(u.id_usuario ?? u.id), u])
  );

  return tutRows.map((r: any) => {
    const id = Number(r.id_tutoria ?? r.id);
    const mat = matMap.get(Number(r.id_materia));
    const sal = salMap.get(Number(r.id_salon));
    const tutorUsr = usrMap.get(Number(r.id_tutor));

    const notes = String(r.notas_adicionales ?? "");
    const meta = parseMetaFromNotes(notes);

    const prepMatch = notes.match(/Prep:\s*([^·\n]+)/i);
    const careerMatch = notes.match(
      /Ing\.\s*[^·\n]+|Administración|Contaduría|Derecho|Comunicación|Materias comunes/i
    );
    const semMatch = notes.match(/(Sep\/Ene\s*\d{2}-\d{2}|Mar\/Jul\s*\d{2}-\d{2})/i);
    const dayMatch = notes.match(/\b(Lunes|Martes|Miércoles|Jueves|Viernes)\b/i);
    const hourMatch = notes.match(
      /(\d{1,2}:\d{2}\s*[–-]\s*\d{1,2}:\d{2}\s*[ap]\.\s*m\.)/i
    );
    const capMatch = notes.match(/Cupos:\s*(\d+)/i);

    const tutInscr = (inscripciones ?? []).filter(
      (ins: any) =>
        Number(ins.id_tutoria) === id && (ins.estado ?? "inscrito") === "inscrito"
    );
    const enrolled = tutInscr.map((ins: any) => {
      const u = usrMap.get(Number(ins.id_estudiante));
      return {
        id: String(ins.id_estudiante),
        name: u?.nombre ?? `Estudiante #${ins.id_estudiante}`,
        date: ins.fecha_inscripcion ? String(ins.fecha_inscripcion).slice(0, 10) : "hoy",
      };
    });

    const tutApps = (postulaciones ?? []).filter(
      (p: any) =>
        (p.id_tutoria !== undefined
          ? Number(p.id_tutoria) === id
          : Number(p.id_materia) === Number(r.id_materia)) &&
        (p.estado ?? "pendiente") === "pendiente"
    );
    const applicants = tutApps.map((p: any) => {
      const u = usrMap.get(Number(p.id_estudiante));
      return {
        id: String(p.id_estudiante),
        name: u?.nombre ?? `Postulante #${p.id_estudiante}`,
      };
    });

    const resolvedName = mat?.nombre_materia ?? `Tutoría #${id}`;
    const rawCareer = meta.career ?? careerMatch?.[0] ?? "Ing. Informática";
    const resolvedCareer = isCommonCourse(resolvedName, rawCareer)
      ? "Materias comunes"
      : rawCareer;

    const cleanRoom = String(sal?.nombre_salon ?? "")
      .replace(/^Aula\s+/i, "")
      .trim();

    return {
      id,
      name: resolvedName,
      code: meta.code ?? `TUT-${id}`,
      career: resolvedCareer,
      sem: meta.sem ?? semMatch?.[0] ?? "Sep/Ene 26-27",
      cap: meta.cap ?? (capMatch ? Number(capMatch[1]) : 15),
      room: cleanRoom,
      day: meta.day ?? dayMatch?.[0] ?? "Lunes",
      hour: meta.hour ?? hourMatch?.[0] ?? "10:00 – 11:30 a. m.",
      tutor: tutorUsr?.nombre ?? null,
      prep: meta.prep !== undefined ? meta.prep : prepMatch ? prepMatch[1].trim() : null,
      materials: Array.isArray(meta.materials) ? meta.materials : [],
      topics: Array.isArray(meta.topics) ? meta.topics : [],
      meets: Array.isArray(meta.meets) ? meta.meets : [],
      enrolled,
      applicants,
    } as Tut;
  });
}

export async function fetchChatMessagesFromDb(): Promise<ChatMsg[]> {
  const [{ data, error }, { data: usuarios }] = await Promise.all([
    supabase
      .from("mensajes_tutoria")
      .select("*")
      .order("creado_en", { ascending: true }),
    supabase.from("usuarios").select("*"),
  ]);

  if (error || !data) return [];

  const usrMap = new Map<number, any>(
    (usuarios ?? []).map((u: any) => [Number(u.id_usuario ?? u.id), u])
  );

  return data.map((m: any) => {
    const sender = usrMap.get(Number(m.id_remitente));
    return {
      id: Number(m.id_mensaje ?? m.id),
      tutId: Number(m.id_tutoria),
      from: m.rol_remitente === "prep" ? "prep" : "student",
      name: sender?.nombre ?? m.nombre_remitente ?? `Usuario #${m.id_remitente}`,
      text: m.mensaje ?? "",
      at: m.creado_en ? String(m.creado_en).slice(11, 16) : "ahora",
      seenBy: [],
    };
  });
}

export async function setEnrollmentInDb(
  tutId: number,
  studentId: number,
  enroll: boolean
) {
  if (enroll) {
    return supabase.from("inscripciones").upsert(
      { id_tutoria: tutId, id_estudiante: studentId, estado: "inscrito" },
      { onConflict: "id_tutoria,id_estudiante" }
    );
  }
  return supabase
    .from("inscripciones")
    .delete()
    .eq("id_tutoria", tutId)
    .eq("id_estudiante", studentId);
}

export async function togglePrepApplicationInDb(
  tutOrMateriaId: number,
  studentId: number,
  apply: boolean
) {
  if (apply) {
    return supabase.from("postulaciones_preparador").insert({
      id_tutoria: tutOrMateriaId,
      id_estudiante: studentId,
      estado: "pendiente",
    });
  }
  return supabase
    .from("postulaciones_preparador")
    .delete()
    .eq("id_tutoria", tutOrMateriaId)
    .eq("id_estudiante", studentId);
}

export async function insertChatMessageInDb(payload: {
  tutId: number;
  senderId: number;
  role: "prep" | "student";
  senderName: string;
  text: string;
}) {
  return supabase.from("mensajes_tutoria").insert({
    id_tutoria: payload.tutId,
    id_remitente: payload.senderId,
    rol_remitente: payload.role,
    mensaje: payload.text,
  });
}

export async function updateTutoriaInDb(tutId: number, patch: Partial<Tut>) {
  const { data: current } = await supabase
    .from("tutorias")
    .select("*")
    .eq("id_tutoria", tutId)
    .maybeSingle();

  const updatePayload: Record<string, any> = {};

  if (patch.room !== undefined) {
    const cleanRoom = patch.room.replace(/^Aula\s+/i, "").trim();
    if (cleanRoom) {
      const { data: salRow } = await supabase
        .from("salones")
        .select("id_salon")
        .ilike("nombre_salon", `%${cleanRoom}%`)
        .maybeSingle();
      if (salRow?.id_salon) updatePayload.id_salon = salRow.id_salon;
    } else {
      updatePayload.id_salon = null;
    }
  }

  if (patch.tutor !== undefined) {
    if (patch.tutor) {
      const { data: usrRow } = await supabase
        .from("usuarios")
        .select("id_usuario")
        .ilike("nombre", patch.tutor)
        .maybeSingle();
      if (usrRow?.id_usuario) updatePayload.id_tutor = usrRow.id_usuario;
    } else {
      updatePayload.id_tutor = null;
    }
  }

  const prevNotes = String(current?.notas_adicionales ?? "");
  const prevMeta = parseMetaFromNotes(prevNotes);

  const nextMeta: TutMeta = {
    code: patch.code ?? prevMeta.code,
    career: patch.career ?? prevMeta.career,
    sem: patch.sem ?? prevMeta.sem,
    cap: patch.cap !== undefined ? patch.cap : prevMeta.cap,
    day: patch.day ?? prevMeta.day,
    hour: patch.hour ?? prevMeta.hour,
    prep: patch.prep !== undefined ? patch.prep : prevMeta.prep ?? null,
    materials: patch.materials !== undefined ? patch.materials : prevMeta.materials ?? [],
    topics: patch.topics !== undefined ? patch.topics : prevMeta.topics ?? [],
    meets: patch.meets !== undefined ? patch.meets : prevMeta.meets ?? [],
  };

  const summaryParts = [
    nextMeta.code ? `Cód: ${nextMeta.code}` : null,
    nextMeta.career ? nextMeta.career : null,
    nextMeta.sem ? nextMeta.sem : null,
    nextMeta.day ? nextMeta.day : null,
    nextMeta.hour ? nextMeta.hour : null,
    patch.room ? `Salón: ${patch.room}` : null,
    nextMeta.prep ? `Prep: ${nextMeta.prep}` : null,
    nextMeta.cap !== undefined ? `Cupos: ${nextMeta.cap}` : null,
    nextMeta.materials?.length ? `Materiales: ${nextMeta.materials.join(", ")}` : null,
  ].filter(Boolean);

  updatePayload.notas_adicionales = buildNotesWithMeta(
    summaryParts.join(" · "),
    nextMeta
  );

  return supabase.from("tutorias").update(updatePayload).eq("id_tutoria", tutId);
}

export async function createTutoriaInDb(row: {
  name: string;
  code: string;
  career: string;
  sem: string;
  cap: number;
  room: string | null;
  day: string;
  hour: string;
}) {
  const { data: matMatch } = await supabase
    .from("materias")
    .select("id_materia")
    .ilike("nombre_materia", row.name)
    .maybeSingle();

  let materiaId = matMatch?.id_materia;
  if (!materiaId) {
    const { data: insertedMat, error: matErr } = await supabase
      .from("materias")
      .insert({
        nombre_materia: row.name,
        es_comun: isCommonCourse(row.name, row.career),
      })
      .select("id_materia")
      .single();
    if (matErr || !insertedMat?.id_materia) {
      return {
        data: null,
        error: matErr ?? new Error("No se pudo crear la materia"),
      };
    }
    materiaId = insertedMat.id_materia;
  }

  let salonId: number | null = null;
  if (row.room) {
    const cleanRoom = row.room.replace(/^Aula\s+/i, "").trim();
    const { data: salMatch } = await supabase
      .from("salones")
      .select("id_salon")
      .ilike("nombre_salon", `%${cleanRoom}%`)
      .maybeSingle();
    salonId = salMatch?.id_salon ?? null;
  }

  const meta: TutMeta = {
    code: row.code,
    career: row.career,
    sem: row.sem,
    cap: row.cap,
    day: row.day,
    hour: row.hour,
    prep: null,
    materials: [],
    topics: [],
    meets: [],
  };

  return supabase.from("tutorias").insert({
    id_materia: materiaId,
    id_salon: salonId,
    fecha_hora: new Date().toISOString(),
    es_expres: false,
    notas_adicionales: buildNotesWithMeta(
      `${row.code} · ${row.career} · ${row.sem} · ${row.day} · ${row.hour} · Cupos: ${row.cap}`,
      meta
    ),
  });
}

export async function deleteTutoriaInDb(tutId: number) {
  return supabase.from("tutorias").delete().eq("id_tutoria", tutId);
}