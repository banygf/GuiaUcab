import { supabase } from "./supabase";
import type { CalEvent, CalKind, Role } from "./data";

export async function fetchCalendarEventsFromDb(): Promise<CalEvent[]> {
  const { data, error } = await supabase
    .from("eventos_calendario")
    .select("*")
    .order("id_evento", { ascending: true });

  if (error || !data) return [];

  const fallbackDate = new Date().toISOString().slice(0, 10);

  return data.map((row: any) => {
    const rawDate = String(row.fecha ?? row.fecha_hora ?? "").slice(0, 10);
    const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : fallbackDate;

    return {
      id: Number(row.id_evento ?? row.id),
      kind: (row.tipo as CalKind) ?? "tutoria",
      title: row.titulo ?? "Evento",
      course: row.materia ?? "Personal",
      date: safeDate,
      time: row.horario ?? undefined,
      place: row.lugar ?? undefined,
      by: (row.creado_por_rol as Role) ?? "student",
      byName: row.creado_por_nombre ?? "Usuario",
      confirmed: row.confirmado !== false,
      remind: Boolean(row.recordatorio),
    } as CalEvent;
  });
}

export async function createCalendarEventInDb(input: {
  kind: CalKind;
  title: string;
  course: string;
  date: string;
  time?: string;
  place?: string;
  by: Role;
  byName: string;
  userId?: number;
  confirmed: boolean;
  remind?: boolean;
}) {
  const isoDate = /^\d{4}-\d{2}-\d{2}$/.test(input.date)
    ? input.date
    : new Date().toISOString().slice(0, 10);

  const fullRow: Record<string, any> = {
    tipo: input.kind,
    titulo: input.title,
    materia: input.course,
    fecha: isoDate,
    horario: input.time ?? null,
    lugar: input.place ?? null,
    creado_por_rol: input.by,
    creado_por_nombre: input.byName,
    id_usuario: input.userId ?? null,
    confirmado: input.confirmed,
    recordatorio: Boolean(input.remind),
  };

  const res = await supabase.from("eventos_calendario").insert(fullRow);
  if (!res.error) return res;

  // Fallback si la tabla usa fecha_hora o no tiene algunas columnas opcionales
  return supabase.from("eventos_calendario").insert({
    tipo: input.kind,
    titulo: input.title,
    materia: input.course,
    fecha: isoDate,
    fecha_hora: `${isoDate}T12:00:00Z`,
    id_usuario: input.userId ?? null,
  });
}

export async function updateCalendarEventInDb(
  id: number,
  patch: Partial<{
    kind: CalKind;
    title: string;
    course: string;
    date: string;
    time: string | null;
    place: string | null;
    confirmed: boolean;
    remind: boolean;
  }>
) {
  return supabase
    .from("eventos_calendario")
    .update({
      ...(patch.kind !== undefined ? { tipo: patch.kind } : {}),
      ...(patch.title !== undefined ? { titulo: patch.title } : {}),
      ...(patch.course !== undefined ? { materia: patch.course } : {}),
      ...(patch.date !== undefined ? { fecha: patch.date } : {}),
      ...(patch.time !== undefined ? { horario: patch.time } : {}),
      ...(patch.place !== undefined ? { lugar: patch.place } : {}),
      ...(patch.confirmed !== undefined ? { confirmado: patch.confirmed } : {}),
      ...(patch.remind !== undefined ? { recordatorio: patch.remind } : {}),
    })
    .eq("id_evento", id);
}

export async function deleteCalendarEventInDb(id: number) {
  return supabase.from("eventos_calendario").delete().eq("id_evento", id);
}