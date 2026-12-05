import { supabase } from "./supabase";
import { isCommonCourse, type ChatMsg, type Meet, type Tut } from "./data";

type TutMeta = {
  code?: string;
  career?: string;
  sem?: string;
  cap?: number;
  room?: string;
  day?: string;
  hour?: string;
  tutor?: string | null;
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

function parseFallbackFromNotes(notes: string): TutMeta {
  const plain = stripMetaFromNotes(notes);
  const codeMatch = plain.match(/Cód:\s*([^·\n]+)/i);
  const prepMatch = plain.match(/Prep:\s*([^·\n]+)/i);
  const roomMatch = plain.match(/Salón:\s*([^·\n]+)/i);
  const careerMatch = plain.match(
    /Ing\.\s*[^·\n]+|Administración|Contaduría|Derecho|Comunicación(?:\s+Social)?|Materias comunes/i
  );
  const semMatch = plain.match(/(Sep\/Ene\s*\d{2}-\d{2}|Mar\/Jul\s*\d{2}-\d{2})/i);
  const dayMatch = plain.match(/\b(Lunes|Martes|Miércoles|Jueves|Viernes)\b/i);
  const hourMatch = plain.match(
    /(\d{1,2}:\d{2}\s*[–-]\s*\d{1,2}:\d{2}\s*[ap]\.\s*m\.)/i
  );
  const capMatch = plain.match(/Cupos:\s*(\d+)/i);

  return {
    code: codeMatch?.[1]?.trim(),
    career: careerMatch?.[0]?.trim(),
    sem: semMatch?.[0]?.trim(),
    cap: capMatch ? Number(capMatch[1]) : undefined,
    room: roomMatch?.[1]?.replace(/^Aula\s+/i, "").trim(),
    day: dayMatch?.[0]?.trim(),
    hour: hourMatch?.[0]?.trim(),
    prep: prepMatch ? prepMatch[1].trim() : undefined,
  };
}

function buildNotesWithMeta(humanSummary: string, meta: TutMeta): string {
  const cleanHuman = stripMetaFromNotes(humanSummary);
  const jsonStr = JSON.stringify({
    code: meta.code,
    career: meta.career,
    sem: meta.sem,
    cap: meta.cap,
    room: meta.room,
    day: meta.day,
    hour: meta.hour,
    tutor: meta.tutor !== undefined ? meta.tutor : undefined,
    prep: meta.prep ?? null,
    materials: meta.materials ?? [],
    topics: meta.topics ?? [],
    meets: meta.meets ?? [],
  });
  return cleanHuman
    ? `${cleanHuman}\n${META_START}${jsonStr}${META_END}`
    : `${META_START}${jsonStr}${META_END}`;
}

function hasProfessorRole(userId: number, userRolesMap: Map<number, string[]>, usr?: any): boolean {
  const dbRoles = userRolesMap.get(userId) ?? [];
  if (dbRoles.length > 0) {
    return dbRoles.some((r) => r === "profesor" || r === "tutor");
  }
  const fallback = String(usr?.rol ?? usr?.role ?? "").toLowerCase();
  if (!fallback) return false;
  return fallback === "profesor" || fallback === "tutor";
}

function hasPrepRole(userId: number, userRolesMap: Map<number, string[]>, usr?: any): boolean {
  const dbRoles = userRolesMap.get(userId) ?? [];
  if (dbRoles.length > 0) {
    return dbRoles.some((r) => r === "preparador" || r === "prep");
  }
  const fallback = String(usr?.rol ?? usr?.role ?? "").toLowerCase();
  return fallback === "preparador" || fallback === "prep";
}

function resolveFullUserName(
  raw: string | null | undefined,
  usrMap: Map<number, any>,
  usrByEmailPrefix: Map<string, any>
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  const prefixKey = lower.includes("@") ? lower.split("@")[0] : lower;
  const byPrefix = usrByEmailPrefix.get(prefixKey);
  if (byPrefix?.nombre && !String(byPrefix.nombre).includes("@")) {
    return String(byPrefix.nombre).trim();
  }

  for (const u of usrMap.values()) {
    const email = String(u?.correo ?? "").trim().toLowerCase();
    const name = String(u?.nombre ?? "").trim();
    if (email && (email === lower || email.split("@")[0] === prefixKey)) {
      if (name && !name.includes("@")) return name;
    }
  }

  return trimmed;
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
    { data: usuarioRoles },
    { data: roles },
    { data: inscripciones },
    { data: postulaciones },
  ] = await Promise.all([
    supabase.from("materias").select("*"),
    supabase.from("salones").select("*"),
    supabase.from("usuarios").select("*"),
    supabase.from("usuario_roles").select("*"),
    supabase.from("roles").select("*"),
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
  const usrByEmailPrefix = new Map<string, any>();
  (usuarios ?? []).forEach((u: any) => {
    const email = String(u?.correo ?? "").trim().toLowerCase();
    if (email) {
      usrByEmailPrefix.set(email, u);
      const prefix = email.split("@")[0];
      if (prefix) usrByEmailPrefix.set(prefix, u);
    }
  });

  const roleNameById = new Map<number, string>(
    (roles ?? []).map((r: any) => [
      Number(r.id_rol ?? r.id),
      String(r.nombre_rol ?? r.nombre ?? "").trim().toLowerCase(),
    ])
  );
  const userRolesMap = new Map<number, string[]>();
  (usuarioRoles ?? []).forEach((ur: any) => {
    const uid = Number(ur.id_usuario);
    const rName = roleNameById.get(Number(ur.id_rol));
    if (!rName) return;
    const prev = userRolesMap.get(uid) ?? [];
    userRolesMap.set(uid, [...prev, rName]);
  });

  return tutRows.map((r: any) => {
    const id = Number(r.id_tutoria ?? r.id);
    const mat = matMap.get(Number(r.id_materia));
    const sal = salMap.get(Number(r.id_salon));
    const tutorId = Number(r.id_tutor);
    const tutorUsr = Number.isFinite(tutorId) ? usrMap.get(tutorId) : undefined;

    const notes = String(r.notas_adicionales ?? "");
    const fallback = parseFallbackFromNotes(notes);
    const meta: TutMeta = { ...fallback, ...parseMetaFromNotes(notes) };

    const tutInscr = (inscripciones ?? []).filter(
      (ins: any) =>
        Number(ins.id_tutoria) === id && (ins.estado ?? "inscrito") === "inscrito"
    );
    const enrolled = tutInscr.map((ins: any) => {
      const u = usrMap.get(Number(ins.id_estudiante));
      const fullName =
        resolveFullUserName(u?.nombre, usrMap, usrByEmailPrefix) ??
        `Estudiante #${ins.id_estudiante}`;
      return {
        id: String(ins.id_estudiante),
        name: fullName,
        date: ins.fecha_inscripcion ? String(ins.fecha_inscripcion).slice(0, 10) : "hoy",
      };
    });

    const relatedApps = (postulaciones ?? []).filter((p: any) =>
      p.id_tutoria !== null && p.id_tutoria !== undefined
        ? Number(p.id_tutoria) === id
        : Number(p.id_materia) === Number(r.id_materia)
    );

    const tutApps = relatedApps.filter(
      (p: any) => String(p.estado ?? "pendiente").toLowerCase() === "pendiente"
    );
    const applicants = tutApps.map((p: any) => {
      const u = usrMap.get(Number(p.id_estudiante));
      const fullName =
        resolveFullUserName(u?.nombre, usrMap, usrByEmailPrefix) ??
        `Postulante #${p.id_estudiante}`;
      return {
        id: String(p.id_estudiante),
        name: fullName,
      };
    });

    const approvedApp = relatedApps.find((p: any) => {
      const st = String(p.estado ?? "").toLowerCase();
      return st === "aprobada" || st === "aprobado" || st === "aceptada";
    });
    const approvedPrepUsr = approvedApp
      ? usrMap.get(Number(approvedApp.id_estudiante))
      : undefined;

    const resolvedName = mat?.nombre_materia ?? `Tutoría #${id}`;
    const rawCareer = meta.career ?? "Ing. Informática";
    const resolvedCareer = isCommonCourse(resolvedName, rawCareer)
      ? "Materias comunes"
      : rawCareer;

    const cleanRoom = String(sal?.nombre_salon ?? meta.room ?? "")
      .replace(/^Aula\s+/i, "")
      .trim();

    const tutorIsProf = tutorUsr ? hasProfessorRole(tutorId, userRolesMap, tutorUsr) : false;
    const tutorIsPrep = tutorUsr ? hasPrepRole(tutorId, userRolesMap, tutorUsr) : false;

    const rawTutorName = tutorIsProf
      ? tutorUsr.nombre
      : meta.tutor !== undefined
      ? meta.tutor
      : null;

    const rawPrepName =
      meta.prep !== undefined && meta.prep !== null
        ? meta.prep
        : approvedPrepUsr?.nombre
        ? approvedPrepUsr.nombre
        : tutorIsPrep
        ? tutorUsr.nombre
        : null;

    const validTutorName = resolveFullUserName(rawTutorName, usrMap, usrByEmailPrefix);
    const resolvedPrep = resolveFullUserName(rawPrepName, usrMap, usrByEmailPrefix);

    return {
      id,
      name: resolvedName,
      code: meta.code ?? `TUT-${id}`,
      career: resolvedCareer,
      sem: meta.sem ?? "Sep/Ene 26-27",
      cap: meta.cap ?? 15,
      room: cleanRoom,
      day: meta.day ?? "Lunes",
      hour: meta.hour ?? "10:00 – 11:30 a. m.",
      tutor: validTutorName,
      prep: resolvedPrep,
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
  const usrByEmailPrefix = new Map<string, any>();
  (usuarios ?? []).forEach((u: any) => {
    const email = String(u?.correo ?? "").trim().toLowerCase();
    if (email) {
      usrByEmailPrefix.set(email, u);
      const prefix = email.split("@")[0];
      if (prefix) usrByEmailPrefix.set(prefix, u);
    }
  });

  return data.map((m: any) => {
    const sender = usrMap.get(Number(m.id_remitente));
    const resolvedSender =
      resolveFullUserName(
        sender?.nombre ?? m.nombre_remitente,
        usrMap,
        usrByEmailPrefix
      ) ?? `Usuario #${m.id_remitente}`;

    return {
      id: Number(m.id_mensaje ?? m.id),
      tutId: Number(m.id_tutoria),
      from: m.rol_remitente === "prep" ? "prep" : "student",
      name: resolvedSender,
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
    const { data: existing } = await supabase
      .from("postulaciones_preparador")
      .select("id_postulacion")
      .eq("id_tutoria", tutOrMateriaId)
      .eq("id_estudiante", studentId)
      .maybeSingle();

    if (existing) {
      return { data: existing, error: null };
    }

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

  if (patch.name?.trim()) {
    const { data: matMatch } = await supabase
      .from("materias")
      .select("id_materia")
      .ilike("nombre_materia", patch.name.trim())
      .maybeSingle();

    if (matMatch?.id_materia) {
      updatePayload.id_materia = matMatch.id_materia;
    } else {
      const { data: insertedMat } = await supabase
        .from("materias")
        .insert({
          nombre_materia: patch.name.trim(),
          es_comun: isCommonCourse(patch.name.trim(), patch.career ?? ""),
        })
        .select("id_materia")
        .single();
      if (insertedMat?.id_materia) {
        updatePayload.id_materia = insertedMat.id_materia;
      }
    }
  }

  let cleanRoomForMeta: string | undefined;
  if (patch.room !== undefined) {
    const cleanRoom = patch.room.replace(/^Aula\s+/i, "").trim();
    cleanRoomForMeta = cleanRoom;
    if (cleanRoom) {
      const { data: salRow } = await supabase
        .from("salones")
        .select("id_salon")
        .ilike("nombre_salon", `%${cleanRoom}%`)
        .maybeSingle();
      updatePayload.id_salon = salRow?.id_salon ?? null;
    } else {
      updatePayload.id_salon = null;
    }
  }

  if (patch.tutor !== undefined) {
    if (patch.tutor) {
      const [{ data: usrRows }, { data: urRows }, { data: roleRows }] = await Promise.all([
        supabase.from("usuarios").select("*").ilike("nombre", patch.tutor),
        supabase.from("usuario_roles").select("*"),
        supabase.from("roles").select("*"),
      ]);
      const roleNameById = new Map<number, string>(
        (roleRows ?? []).map((r: any) => [
          Number(r.id_rol ?? r.id),
          String(r.nombre_rol ?? r.nombre ?? "").trim().toLowerCase(),
        ])
      );
      const userRolesMap = new Map<number, string[]>();
      (urRows ?? []).forEach((ur: any) => {
        const uid = Number(ur.id_usuario);
        const rName = roleNameById.get(Number(ur.id_rol));
        if (!rName) return;
        userRolesMap.set(uid, [...(userRolesMap.get(uid) ?? []), rName]);
      });
      const validTutor = (usrRows ?? []).find((u: any) =>
        hasProfessorRole(Number(u.id_usuario ?? u.id), userRolesMap, u)
      );
      updatePayload.id_tutor = validTutor?.id_usuario ?? null;
    } else {
      updatePayload.id_tutor = null;
    }
  }

  const prevNotes = String(current?.notas_adicionales ?? "");
  const prevMeta: TutMeta = {
    ...parseFallbackFromNotes(prevNotes),
    ...parseMetaFromNotes(prevNotes),
  };

  const nextMeta: TutMeta = {
    code: patch.code ?? prevMeta.code,
    career: patch.career ?? prevMeta.career,
    sem: patch.sem ?? prevMeta.sem,
    cap: patch.cap !== undefined ? patch.cap : prevMeta.cap,
    room: cleanRoomForMeta !== undefined ? cleanRoomForMeta : prevMeta.room,
    day: patch.day ?? prevMeta.day,
    hour: patch.hour ?? prevMeta.hour,
    tutor: patch.tutor !== undefined ? patch.tutor : prevMeta.tutor,
    prep: patch.prep !== undefined ? patch.prep : prevMeta.prep ?? null,
    materials:
      patch.materials !== undefined ? patch.materials : prevMeta.materials ?? [],
    topics: patch.topics !== undefined ? patch.topics : prevMeta.topics ?? [],
    meets: patch.meets !== undefined ? patch.meets : prevMeta.meets ?? [],
  };

  const summaryParts = [
    nextMeta.code ? `Cód: ${nextMeta.code}` : null,
    nextMeta.career ? nextMeta.career : null,
    nextMeta.sem ? nextMeta.sem : null,
    nextMeta.day ? nextMeta.day : null,
    nextMeta.hour ? nextMeta.hour : null,
    nextMeta.room ? `Salón: ${nextMeta.room}` : null,
    nextMeta.prep ? `Prep: ${nextMeta.prep}` : null,
    nextMeta.cap !== undefined ? `Cupos: ${nextMeta.cap}` : null,
    nextMeta.materials?.length
      ? `Materiales: ${nextMeta.materials.join(", ")}`
      : null,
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
  const cleanRoom = row.room ? row.room.replace(/^Aula\s+/i, "").trim() : "";
  if (cleanRoom) {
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
    room: cleanRoom || undefined,
    day: row.day,
    hour: row.hour,
    tutor: null,
    prep: null,
    materials: [],
    topics: [],
    meets: [],
  };

  return supabase
    .from("tutorias")
    .insert({
      id_materia: materiaId,
      id_salon: salonId,
      fecha_hora: new Date().toISOString(),
      es_expres: false,
      notas_adicionales: buildNotesWithMeta(
        `${row.code} · ${row.career} · ${row.sem} · ${row.day} · ${row.hour} · Cupos: ${row.cap}`,
        meta
      ),
    })
    .select("*")
    .single();
}

export async function deleteTutoriaInDb(tutId: number) {
  return supabase.from("tutorias").delete().eq("id_tutoria", tutId);
}