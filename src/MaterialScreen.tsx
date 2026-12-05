import React, { useState } from "react";
import { Image, Modal, Pressable, ScrollView, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { BadgeCheck, ChevronDown, ChevronRight, ClipboardList, Download, Eye, FileText, Link2, Play, Upload, Video, X, type LucideIcon } from "lucide-react-native";
import { useTheme } from "./theme";
import { Btn, Card, Chip, Field, Row, ScrollRow, Txt, toast } from "./ui";
import { courseImg, MTYPES, ROLES, type Material, type MType, type Role } from "./data";
import { downloadMaterial } from "./files";
import { createMaterialInDb } from "./materialDb";

export const typeStyle: Record<MType, { bg: string; fg: string; icon: LucideIcon }> = {
  Teoría: { bg: "#e3f0f9", fg: "#1d4f7c", icon: FileText },
  Ejercicios: { bg: "#e1f1e6", fg: "#1c5a33", icon: ClipboardList },
  "Ejercicios resueltos": { bg: "#fbeec7", fg: "#6b4a00", icon: BadgeCheck },
  Video: { bg: "#e8efeb", fg: "#3d4d44", icon: Video },
};

export function MaterialView({
  role,
  items,
  setItems,
  courses,
  initialCourse,
  currentUserName,
  onSync,
}: {
  role: Role;
  items: Material[];
  setItems: React.Dispatch<React.SetStateAction<Material[]>> | ((m: Material[]) => void);
  courses: string[];
  initialCourse?: string;
  currentUserName?: string;
  onSync?: () => Promise<void> | void;
}) {
  const { c } = useTheme();
  const canUpload = role === "tutor" || role === "prep";
  const authorName = currentUserName ?? ROLES[role].name;

  const [course, setCourse] = useState(initialCourse && courses.includes(initialCourse) ? initialCourse : "Todas");
  const [type, setType] = useState<"Todos" | MType>("Todos");
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [nType, setNType] = useState<MType>("Teoría");
  const [desc, setDesc] = useState("");
  const [file, setFile] = useState<{ name: string; uri: string; size?: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [viewing, setViewing] = useState<Material | null>(null);

  const list = items.filter(
    (m) =>
      courses.includes(m.course) &&
      (course === "Todas" || m.course === course) &&
      (type === "Todos" || m.type === type)
  );

  const pick = async () => {
    const r = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    if (!r.canceled && r.assets[0]) {
      setFile({
        name: r.assets[0].name,
        uri: r.assets[0].uri,
        size: r.assets[0].size,
      });
    }
  };

  const publish = async () => {
    if (!title.trim()) return toast.error("Escribe un título para el material");
    const cr = course === "Todas" ? courses[0] ?? "General" : course;
    const sizeLabel =
      nType === "Video"
        ? "Enlace"
        : file?.size
        ? `${Math.max(0.1, Number((file.size / (1024 * 1024)).toFixed(1)))} MB`
        : "1.0 MB";

    const snapshot = items;
    const optimistic: Material = {
      id: Date.now(),
      title: title.trim(),
      type: nType,
      course: cr,
      by: authorName,
      date: "Hoy",
      size: sizeLabel,
    };

    setSaving(true);
    setItems([optimistic, ...items]);

    try {
      const { error } = await createMaterialInDb({
        title: title.trim(),
        type: nType,
        course: cr,
        by: authorName,
        size: sizeLabel,
        description: desc.trim() || undefined,
        fileUri: file?.uri ?? null,
        fileName: file?.name ?? null,
      });

      if (error) {
        setItems(snapshot);
        toast.error("No se pudo guardar el material en Supabase");
        return;
      }

      setTitle("");
      setDesc("");
      setFile(null);
      setOpen(false);
      if (onSync) await onSync();
      toast.success("Material publicado", { description: `Se notificó a los estudiantes inscritos en ${cr}.` });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ gap: 16 }}>
      <View>
        <Txt size={24} weight="700">{canUpload ? "Material de apoyo" : "Material de estudio"}</Txt>
        <Txt size={13} muted>{canUpload ? "Sube diapositivas extra, guías y videoclases." : "Todo el contenido ordenado por materia y tipo."}</Txt>
      </View>

      {canUpload && (
        <Card pad={0} style={{ overflow: "hidden" }}>
          <Pressable onPress={() => setOpen(!open)} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16 }}>
            <View style={{ width: 44, height: 44, borderRadius: 16, backgroundColor: c.accent, alignItems: "center", justifyContent: "center" }}>{open ? <X size={20} color={c.accentFg} /> : <Upload size={20} color={c.accentFg} />}</View>
            <View style={{ flex: 1 }}>
              <Txt size={15} weight="600">Subir nuevo material</Txt>
              <Txt size={12.5} muted>PDF, diapositivas o enlace de video</Txt>
            </View>
            {open ? <ChevronDown size={20} color={c.mutedFg} /> : <ChevronRight size={20} color={c.mutedFg} />}
          </Pressable>
          {open && (
            <View style={{ padding: 16, gap: 12, borderTopWidth: 1, borderTopColor: c.border }}>
              <Field value={title} onChangeText={setTitle} placeholder="Título del material" />
              <Row gap={8} style={{ flexWrap: "wrap" }}>{MTYPES.map((t) => <Chip key={t} active={nType === t} label={t} onPress={() => setNType(t)} />)}</Row>
              {nType === "Video" ? (
                <Field multiline value={desc} onChangeText={setDesc} placeholder="Enlace del video y breve descripción" height={64} />
              ) : (
                <Pressable onPress={pick} style={{ borderWidth: 1, borderStyle: "dashed", borderColor: c.border, backgroundColor: c.muted, borderRadius: 12, padding: 16, alignItems: "center" }}>
                  <Txt size={13} muted>{file?.name ?? "Toca para seleccionar un archivo"}</Txt>
                </Pressable>
              )}
              <Btn label={saving ? "Publicando…" : "Publicar y notificar"} disabled={saving} onPress={() => void publish()} />
            </View>
          )}
        </Card>
      )}

      {courses.length > 1 && (
        <ScrollRow>{["Todas", ...courses].map((cr) => <Chip key={cr} active={course === cr} label={cr} onPress={() => setCourse(cr)} />)}</ScrollRow>
      )}
      <ScrollRow>{(["Todos", ...MTYPES] as const).map((t) => <Chip key={t} active={type === t} label={t} onPress={() => setType(t)} />)}</ScrollRow>

      <View style={{ gap: 10 }}>
        {list.length === 0 && <Txt size={14} muted align="center" style={{ paddingVertical: 32 }}>No hay material con estos filtros.</Txt>}
        {list.map((m) => {
          const fallbackStyle = typeStyle["Teoría"];
          const normalizedType = (m.type ?? "").trim().toLowerCase();
          const matchedKey = (Object.keys(typeStyle) as MType[]).find(
            (k) => k.toLowerCase() === normalizedType
          );
          const S = (matchedKey ? typeStyle[matchedKey] : undefined) ?? fallbackStyle;
          const IconComp = S.icon;

          return (
            <Card key={m.id} pad={14} radius={16}>
              <Row gap={12} style={{ alignItems: "flex-start" }}>
                <View style={{ width: 56, height: 56, borderRadius: 12, overflow: "hidden", backgroundColor: c.secondary }}>
                  <Image source={{ uri: courseImg(m.course) }} style={{ width: "100%", height: "100%" }} />
                  <View style={{ position: "absolute", right: 0, bottom: 0, width: 24, height: 24, borderTopLeftRadius: 8, backgroundColor: S.bg, alignItems: "center", justifyContent: "center" }}>
                    <IconComp size={14} color={S.fg} />
                  </View>
                </View>
                <View style={{ flex: 1 }}>
                  <Txt size={14.5} weight="600">{m.title}</Txt>
                  <Txt size={12} muted numberOfLines={1} style={{ marginTop: 2 }}>{m.course} · {m.by}</Txt>
                  <Txt size={11.5} muted>{m.date} · {m.size}</Txt>
                  <Row gap={8} style={{ marginTop: 8 }}>
                    <Btn label="Ver" icon={m.type === "Video" ? Video : Eye} variant="secondary" height={32} size={12.5} onPress={() => setViewing(m)} />
                    {m.type !== "Video" && <Btn label="Descargar" icon={Download} variant="accent" height={32} size={12.5} onPress={() => downloadMaterial(m)} />}
                  </Row>
                </View>
              </Row>
            </Card>
          );
        })}
      </View>
      <MaterialViewer item={viewing} onClose={() => setViewing(null)} />
    </View>
  );
}

/** Vista previa del material (equivale al diálogo web). */
function MaterialViewer({ item, onClose }: { item: Material | null; onClose: () => void }) {
  const { c } = useTheme();
  const video = item?.type === "Video";
  return (
    <Modal visible={!!item} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(20,35,27,0.55)", justifyContent: "center", padding: 20 }}>
        {item && (
          <Pressable onPress={() => {}} style={{ backgroundColor: c.bg, borderRadius: 28, padding: 20, gap: 14, borderWidth: 1, borderColor: c.border }}>
            <View>
              <Txt size={18} weight="700">{item.title}</Txt>
              <Txt size={12.5} muted>{item.course} · {item.by} · {item.date} · {item.size}</Txt>
            </View>
            {video ? (
              <View style={{ aspectRatio: 16 / 9, borderRadius: 16, backgroundColor: "#14231b", alignItems: "center", justifyContent: "center" }}>
                <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.accent, alignItems: "center", justifyContent: "center" }}><Play size={24} color={c.accentFg} /></View>
                <View style={{ position: "absolute", left: 12, right: 12, bottom: 12, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.2)" }}><View style={{ width: "33%", height: 6, borderRadius: 3, backgroundColor: c.accent }} /></View>
              </View>
            ) : (
              <ScrollView style={{ maxHeight: 256, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.card }} contentContainerStyle={{ padding: 18, gap: 10 }}>
                <View style={{ height: 14, width: "75%", borderRadius: 4, backgroundColor: c.fg, opacity: 0.8 }} />
                {[100, 92, 96, 70, 100, 88, 94, 60].map((w, i) => <View key={i} style={{ height: 8, width: `${w}%`, borderRadius: 4, backgroundColor: c.fg, opacity: 0.15 }} />)}
                <View style={{ height: 64, borderRadius: 12, backgroundColor: c.secondary }} />
                {[96, 84, 100, 58].map((w, i) => <View key={i} style={{ height: 8, width: `${w}%`, borderRadius: 4, backgroundColor: c.fg, opacity: 0.15 }} />)}
              </ScrollView>
            )}
            <Row gap={8}>
              <Btn label="Cerrar" variant="outline" style={{ flex: 1 }} onPress={onClose} />
              {video ? (
                <Btn label="Copiar enlace" icon={Link2} style={{ flex: 1 }} onPress={() => toast.success("Enlace listo", { description: `https://guiaucab.ucab.edu.ve/videos/${item.id}` })} />
              ) : (
                <Btn label="Descargar" icon={Download} style={{ flex: 1 }} onPress={() => downloadMaterial(item)} />
              )}
            </Row>
          </Pressable>
        )}
      </Pressable>
    </Modal>
  );
}