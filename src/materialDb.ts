import { supabase } from "./supabase";
import type { Material, MType } from "./data";

export async function fetchMaterialsFromDb(): Promise<Material[]> {
  let { data, error } = await supabase
    .from("materiales")
    .select("*")
    .order("id_material", { ascending: false });

  if (error) {
    const fallback = await supabase.from("materiales").select("*");
    data = fallback.data;
    error = fallback.error;
  }

  if (error || !data) return [];

  return data.map((row: any) => ({
    id: Number(row.id_material ?? row.id),
    title: row.titulo ?? "Sin título",
    type: (row.tipo as MType) ?? "Teoría",
    course: row.materia ?? "General",
    by: row.autor ?? "Preparador",
    date: row.creado_en ? String(row.creado_en).slice(0, 10) : "Hoy",
    size: row.tamano ?? (row.tipo === "Video" ? "Enlace" : "1.0 MB"),
    url: row.url ?? undefined,
    description: row.descripcion ?? undefined,
  })) as Material[];
}

export async function createMaterialInDb(input: {
  title: string;
  type: MType;
  course: string;
  by: string;
  size: string;
  description?: string;
  fileUri?: string | null;
  fileName?: string | null;
}) {
  let fileUrl: string | null = null;

  if (input.fileUri && input.fileName && input.type !== "Video") {
    try {
      const response = await fetch(input.fileUri);
      const arrayBuffer = await response.arrayBuffer();
      const safePath = `${Date.now()}_${input.fileName.replace(/\s+/g, "_")}`;
      const { error: upErr } = await supabase.storage
        .from("materiales")
        .upload(safePath, arrayBuffer, { upsert: false });

      if (!upErr) {
        const { data: pub } = supabase.storage.from("materiales").getPublicUrl(safePath);
        fileUrl = pub?.publicUrl ?? null;
      }
    } catch {
      // Continúa guardando el registro en la tabla `materiales`
    }
  }

  return supabase.from("materiales").insert({
    titulo: input.title,
    tipo: input.type,
    materia: input.course,
    autor: input.by,
    tamano: input.size,
    descripcion: input.description ?? null,
    url: fileUrl,
  });
}