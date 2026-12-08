import { Linking, Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { toast } from "./ui";
import { SEM, type Material, type Tut, attendance, sched } from "./data";

const encoder = new TextEncoder();
const byteLen = (s: string) => encoder.encode(s).length;

/** Guarda un archivo en caché y abre la hoja de compartir del teléfono (o descarga en Web). */
async function saveAndShare(name: string, content: string, mime: string, base64 = false) {
  try {
    if (Platform.OS === "web") {
      const byteChars = base64 ? atob(content) : content;
      const byteNumbers = new Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) {
        byteNumbers[i] = byteChars.charCodeAt(i);
      }
      const blob = new Blob([new Uint8Array(byteNumbers)], { type: mime });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
      return true;
    }

    const baseDir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
    if (!baseDir) {
      toast.error("No se pudo acceder al almacenamiento del dispositivo");
      return false;
    }
    const uri = `${baseDir}${name}`;
    await FileSystem.writeAsStringAsync(uri, content, {
      encoding: base64 ? FileSystem.EncodingType.Base64 : FileSystem.EncodingType.UTF8,
    });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: mime, dialogTitle: name });
    }
    return true;
  } catch {
    toast.error("No se pudo guardar el archivo");
    return false;
  }
}

const csvOf = (rows: (string | number)[][]) =>
  "\ufeff" + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");

export async function downloadAttendance(t: Tut) {
  const head = ["Carnet", "Nombre", ...t.meets.map((m) => m.date), "Asistencias", "Asistencia %"];
  const body = t.enrolled.map((s) => {
    const marks = t.meets.map((m) => (m.present.includes(s.id) ? "Presente" : "Ausente"));
    const n = marks.filter((x) => x === "Presente").length;
    return [s.id, s.name, ...marks, n, t.meets.length ? Math.round((n / t.meets.length) * 100) : 0];
  });
  const file = `asistencia-${t.name.replace(/[^\wáéíóúñ]+/gi, "-")}-${t.sem.replace(/[^\w]+/g, "-")}.csv`;
  if (await saveAndShare(file, csvOf([head, ...body]), "text/csv")) {
    toast.success("Asistencia lista", { description: file });
  }
}

export async function downloadCsv(rows: Tut[], career: string, sem: string) {
  const head = [
    "Semestre",
    "Carrera",
    "Código",
    "Tutoría",
    "Tutor",
    "Preparador",
    "Salón",
    "Horario",
    "Cupos",
    "Inscritos",
    "Sesiones",
    "Asistencia media %",
  ];
  const body = rows.map((t) => [
    t.sem,
    t.career,
    t.code,
    t.name,
    t.tutor ?? "",
    t.prep ?? "",
    t.room,
    sched(t),
    t.cap,
    t.enrolled.length,
    t.meets.length,
    attendance(t),
  ]);
  const file = `estadisticas-tutorias-${sem.replace(/[^\w]+/g, "-")}-${
    career === "Todas" ? "todas" : career.replace(/[^\w]+/g, "-")
  }.csv`;
  if (await saveAndShare(file, csvOf([head, ...body]), "text/csv")) {
    toast.success("Estadísticas listas", { description: file });
  }
}

/* ───── PDF mínimo (texto Helvetica, Latin-1) ───── */
const MAP: Record<string, string> = {
  "—": "-",
  "–": "-",
  "−": "-",
  "→": "->",
  "’": "'",
  "“": '"',
  "”": '"',
  "…": "...",
};
const latin1 = (t: string) => [...t].map((c) => MAP[c] ?? (c.charCodeAt(0) < 256 ? c : "?")).join("");
const esc = (t: string) => latin1(t).replace(/([\\()])/g, "\\$1");

function makePdf(lines: string[]) {
  const stream = [
    "BT",
    "/F1 18 Tf",
    "56 760 Td",
    "24 TL",
    ...lines.map((l, i) => `${i === 0 ? "" : "T* "}(${esc(l)}) Tj`),
    "ET",
  ].join("\n");
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${byteLen(stream)} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(byteLen(out));
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = byteLen(out);
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets
    .map((o) => `${String(o).padStart(10, "0")} 00000 n \n`)
    .join("")}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return out;
}

export async function downloadMaterial(
  m: Pick<Material, "id" | "title" | "type" | "course" | "by" | "date" | "size" | "url" | "description">
) {
  const safeBase =
    m.title
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\w]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "material";

  // 1. Si tiene URL real en Supabase Storage, descargar el archivo original
  if (m.url && /^https?:\/\//i.test(m.url)) {
    try {
      const cleanUrl = m.url.split("?")[0];
      const extMatch = cleanUrl.match(/\.([a-zA-Z0-9]{2,5})$/);
      const ext = extMatch ? extMatch[1] : "pdf";
      const fileName = `${safeBase}.${ext}`;

      if (Platform.OS === "web") {
        const res = await fetch(m.url);
        if (!res.ok) throw new Error("Archivo no encontrado en Storage");
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
        toast.success("Descarga iniciada", { description: fileName });
        return;
      }

      const baseDir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
      if (baseDir) {
        const target = `${baseDir}${fileName}`;
        const downloaded = await FileSystem.downloadAsync(m.url, target);
        if (downloaded.status !== 200) throw new Error("Archivo no encontrado en Storage");
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(downloaded.uri, { dialogTitle: fileName });
          toast.success("Archivo listo", { description: fileName });
          return;
        }
      }
      await Linking.openURL(m.url);
      return;
    } catch {
      // Si el archivo dio 404 en Storage, cae al respaldo PDF sin descargar un .json
    }
  }

  // 2. Fallback para registros de ejemplo o URLs rotas sin archivo binario adjunto
  const pdf = makePdf([
    m.title,
    "",
    `Materia: ${m.course}`,
    `Tipo: ${m.type}`,
    `Publicado por: ${m.by}`,
    `Fecha: ${m.date}`,
    ...(m.size ? [`Tamano: ${m.size}`] : []),
    ...(m.description ? ["", `Descripcion: ${m.description}`] : []),
  ]);
  const file = `${safeBase}.pdf`;
  if (await saveAndShare(file, btoa(pdf), "application/pdf", true)) {
    toast.success("Ficha PDF descargada", { description: file });
  }
}

export { SEM };