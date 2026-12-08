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
  mimeType?: string | null;
  webFile?: File | null;
}) {
  let fileUrl: string | null = null;

  if ((input.webFile || input.fileUri) && input.fileName && input.type !== "Video") {
    const payload = input.webFile ?? (await (await fetch(input.fileUri!)).blob());
    const cleanName = input.fileName.replace(/[^\w.\-]+/g, "_");
    const safePath = `${Date.now()}_${cleanName}`;

    const { error: upErr } = await supabase.storage
      .from("materiales")
      .upload(safePath, payload, {
        contentType: input.mimeType || payload.type || "application/pdf",
        upsert: true,
      });

    if (upErr) {
      return { error: upErr };
    }

    const { data: pub } = supabase.storage.from("materiales").getPublicUrl(safePath);
    fileUrl = pub?.publicUrl ?? null;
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

export async function deleteMaterialInDb(material: Pick<Material, "id" | "url">) {
  if (material.url && /^https?:\/\//i.test(material.url)) {
    try {
      const marker = "/storage/v1/object/public/materiales/";
      const idx = material.url.indexOf(marker);
      if (idx !== -1) {
        const storagePath = decodeURIComponent(material.url.slice(idx + marker.length).split("?")[0]);
        if (storagePath) {
          await supabase.storage.from("materiales").remove([storagePath]);
        }
      }
    } catch {
      // Si el archivo ya no existe en Storage, igual se borra el registro de la tabla
    }
  }

  return supabase.from("materiales").delete().eq("id_material", material.id);
}