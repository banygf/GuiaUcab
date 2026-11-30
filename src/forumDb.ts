import { supabase } from "./supabase";
import type { Audience, Thread } from "./data";

export async function fetchForumThreadsFromDb(): Promise<Thread[]> {
  const [
    { data: dudas, error: errDudas },
    { data: respuestas },
    { data: materias },
    { data: usuarios },
  ] = await Promise.all([
    supabase.from("foro_dudas").select("*").order("id_duda", { ascending: false }),
    supabase.from("foro_respuestas").select("*").order("id_respuesta", { ascending: true }),
    supabase.from("materias").select("*"),
    supabase.from("usuarios").select("*"),
  ]);

  if (errDudas || !dudas) return [];

  const matMap = new Map<number, any>(
    (materias ?? []).map((m: any) => [Number(m.id_materia ?? m.id), m])
  );
  const usrMap = new Map<number, any>(
    (usuarios ?? []).map((u: any) => [Number(u.id_usuario ?? u.id), u])
  );

  return dudas.map((d: any) => {
    const id = Number(d.id_duda ?? d.id);
    const mat = matMap.get(Number(d.id_materia));
    const autor = usrMap.get(Number(d.id_autor));

    const threadAnswers = (respuestas ?? [])
      .filter((r: any) => Number(r.id_duda) === id)
      .map((r: any) => {
        const respAutor = usrMap.get(Number(r.id_autor));
        return {
          by: r.autor_nombre ?? respAutor?.nombre ?? "Usuario",
          role: r.rol_autor ?? "Estudiante",
          text: r.respuesta ?? r.contenido ?? "",
          img: r.imagen_url ?? undefined,
          audio: r.audio_url ?? undefined,
        };
      });

    const vis = String(d.visibilidad ?? "all").toLowerCase();
    const audience: Audience =
      vis === "prep" || vis === "preparador"
        ? "prep"
        : vis === "tutor" || vis === "profesor"
        ? "tutor"
        : vis === "students" || vis === "estudiante" || vis === "estudiantes"
        ? "students"
        : "all";

    return {
      id,
      q: d.pregunta ?? d.titulo ?? "",
      img: d.imagen_url ?? undefined,
      author: d.autor_nombre ?? autor?.nombre ?? "Estudiante",
      course: d.materia_nombre ?? mat?.nombre_materia ?? "General",
      time: d.creado_en ? String(d.creado_en).slice(0, 16).replace("T", " ") : "ahora",
      answers: threadAnswers,
      audience,
      faq: Boolean(d.resuelta),
    } as Thread;
  });
}

export async function createForumThreadInDb(input: {
  question: string;
  courseName: string;
  authorId: number;
  authorName: string;
  audience: Audience;
  img?: string;
}) {
  const { data: matMatch } = await supabase
    .from("materias")
    .select("id_materia")
    .ilike("nombre_materia", input.courseName)
    .maybeSingle();

  let materiaId = matMatch?.id_materia;
  if (!materiaId) {
    const { data: firstMat } = await supabase
      .from("materias")
      .select("id_materia")
      .limit(1)
      .maybeSingle();
    materiaId = firstMat?.id_materia ?? 1;
  }

  const fullPayload: Record<string, any> = {
    id_materia: materiaId,
    id_autor: input.authorId,
    autor_nombre: input.authorName,
    materia_nombre: input.courseName,
    pregunta: input.question,
    visibilidad: input.audience,
    imagen_url: input.img ?? null,
    resuelta: false,
  };

  const res = await supabase.from("foro_dudas").insert(fullPayload);
  if (!res.error) return res;

  // Fallback si la tabla foro_dudas no tiene columnas extra como autor_nombre / materia_nombre / imagen_url
  return supabase.from("foro_dudas").insert({
    id_materia: materiaId,
    id_autor: input.authorId,
    pregunta: input.question,
    visibilidad: input.audience,
    resuelta: false,
  });
}

export async function createForumReplyInDb(input: {
  threadId: number;
  authorId: number;
  authorName: string;
  roleLabel: string;
  text: string;
  img?: string;
  audio?: string;
}) {
  const res = await supabase.from("foro_respuestas").insert({
    id_duda: input.threadId,
    id_autor: input.authorId,
    autor_nombre: input.authorName,
    rol_autor: input.roleLabel,
    respuesta: input.text,
    imagen_url: input.img ?? null,
    audio_url: input.audio ?? null,
  });

  if (res.error) {
    return supabase.from("foro_respuestas").insert({
      id_duda: input.threadId,
      id_autor: input.authorId,
      respuesta: input.text,
    });
  }

  return res;
}