import React, { useState } from "react";
import { Image, Linking, Modal, Platform, Pressable, ScrollView, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { BadgeCheck, ChevronDown, ChevronRight, ClipboardList, Download, ExternalLink, Eye, FileText, Link2, Play, Trash2, Upload, Video, X, type LucideIcon } from "lucide-react-native";
import { useTheme } from "./theme";
import { Btn, Card, Chip, Field, Row, ScrollRow, Txt, toast } from "./ui";
import { courseImg, MTYPES, ROLES, type Material, type MType, type Role } from "./data";
import { downloadMaterial } from "./files";
import { createMaterialInDb, deleteMaterialInDb } from "./materialDb";

export const typeStyle: Record<MType, { bg: string; fg: string; icon: LucideIcon }> = {
  Teoría: { bg: "#e3f0f9", fg: "#1d4f7c", icon: FileText },
  Ejercicios: { bg: "#e1f1e6", fg: "#1c5a33", icon: ClipboardList },
  "Ejercicios resueltos": { bg: "#fbeec7", fg: "#6b4a00", icon: BadgeCheck },
  Video: { bg: "#e8efeb", fg: "#3d4d44", icon: Video },
};

const normAuthor = (s?: string) => (s ?? "").trim().toLowerCase();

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

  const canDeleteMaterial = (m: Material) =>
    canUpload &&
    Boolean(normAuthor(authorName)) &&
    normAuthor(m.by) === normAuthor(authorName);

  const [course, setCourse] = useState(initialCourse && courses.includes(initialCourse) ? initialCourse : "Todas");
  const [type, setType] = useState<"Todos" | MType>("Todos");
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [nType, setNType] = useState<MType>("Teoría");
  const [desc, setDesc] = useState("");
  const [file, setFile] = useState<{
    name: string;
    uri: string;
    size?: number;
    mimeType?: string;
    webFile?: File;
  } | null>(null);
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
      const asset = r.assets[0] as any;
      setFile({
        name: asset.name,
        uri: asset.uri,
        size: asset.size,
        mimeType: asset.mimeType,
        webFile: asset.file,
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
      description: desc.trim() || undefined,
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
        mimeType: file?.mimeType ?? null,
        webFile: file?.webFile ?? null,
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

  const removeMaterial = async (m: Material) => {
    if (!canDeleteMaterial(m)) {
      return toast.error("Solo puedes eliminar los materiales que tú publicaste.");
    }

    const snapshot = items;
    setItems(items.filter((x) => x.id !== m.id));

    const { error } = await deleteMaterialInDb(m);
    if (error) {
      setItems(snapshot);
      toast.error("No se pudo eliminar el material");
      return;
    }

    if (viewing?.id === m.id) setViewing(null);
    if (onSync) await onSync();
    toast.success("Material eliminado", { description: m.title });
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
                <>
                  <Pressable onPress={pick} style={{ borderWidth: 1, borderStyle: "dashed", borderColor: c.border, backgroundColor: c.muted, borderRadius: 12, padding: 16, alignItems: "center" }}>
                    <Txt size={13} muted>{file?.name ?? "Toca para seleccionar un archivo (PDF, imagen, PPTX)"}</Txt>
                  </Pressable>
                  <Field value={desc} onChangeText={setDesc} placeholder="Descripción opcional del contenido" />
                </>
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
                  <Row gap={8} style={{ marginTop: 8, flexWrap: "wrap" }}>
                    <Btn label="Ver" icon={m.type === "Video" ? Video : Eye} variant="secondary" height={32} size={12.5} onPress={() => setViewing(m)} />
                    {m.type !== "Video" && <Btn label="Descargar" icon={Download} variant="accent" height={32} size={12.5} onPress={() => void downloadMaterial(m)} />}
                    {canDeleteMaterial(m) && (
                      <Btn
                        label="Eliminar"
                        icon={Trash2}
                        variant="outline"
                        height={32}
                        size={12.5}
                        onPress={() => void removeMaterial(m)}
                      />
                    )}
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

/** Vista previa real del material (PDF/imagen en Web o apertura directa en móvil). */
function MaterialViewer({ item, onClose }: { item: Material | null; onClose: () => void }) {
  const { c } = useTheme();
  const video = item?.type === "Video";
  const hasRealUrl = Boolean(item?.url && /^https?:\/\//i.test(item.url));
  const isImage = Boolean(item?.url && /\.(png|jpe?g|gif|webp)(\?|$)/i.test(item.url));

  const openInBrowser = () => {
    if (!item?.url) return;
    if (Platform.OS === "web") {
      window.open(item.url, "_blank", "noopener,noreferrer");
    } else {
      void Linking.openURL(item.url);
    }
  };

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
              <View style={{ aspectRatio: 16 / 9, borderRadius: 16, backgroundColor: "#14231b", alignItems: "center", justifyContent: "center", padding: 16, gap: 10 }}>
                <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.accent, alignItems: "center", justifyContent: "center" }}>
                  <Play size={24} color={c.accentFg} />
                </View>
                {item.description ? (
                  <Txt size={12.5} style={{ color: "#ffffff", textAlign: "center" }} numberOfLines={3}>
                    {item.description}
                  </Txt>
                ) : null}
              </View>
            ) : hasRealUrl ? (
              isImage ? (
                <Image
                  source={{ uri: item.url }}
                  resizeMode="contain"
                  style={{ width: "100%", height: 320, borderRadius: 16, backgroundColor: c.card }}
                />
              ) : Platform.OS === "web" ? (
                <View style={{ height: 340, borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: c.border, backgroundColor: c.card }}>
                  <iframe
                    src={item.url}
                    title={item.title}
                    style={{ width: "100%", height: "100%", border: "none" }}
                  />
                </View>
              ) : (
                <View style={{ borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.card, padding: 20, gap: 10, alignItems: "center" }}>
                  <FileText size={32} color={c.accent} />
                  <Txt size={14} weight="600" align="center">Documento disponible en la nube</Txt>
                  <Txt size={12.5} muted align="center">
                    Toca "Abrir" para verlo en pantalla completa o "Descargar" para guardarlo.
                  </Txt>
                </View>
              )
            ) : (
              <ScrollView style={{ maxHeight: 256, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.card }} contentContainerStyle={{ padding: 18, gap: 10 }}>
                <Row gap={8}>
                  <FileText size={18} color={c.accent} />
                  <Txt size={14} weight="600">{item.type}</Txt>
                </Row>
                <Txt size={13} muted>
                  {item.description ||
                    "Este material de ejemplo no tiene un archivo adjunto en Storage. Sube un PDF o imagen desde «Subir nuevo material» para previsualizarlo aquí."}
                </Txt>
              </ScrollView>
            )}

            <Row gap={8}>
              <Btn label="Cerrar" variant="outline" style={{ flex: 1 }} onPress={onClose} />
              {video ? (
                <Btn
                  label="Abrir enlace"
                  icon={Link2}
                  style={{ flex: 1 }}
                  onPress={() => {
                    const urlMatch = item.description?.match(/https?:\/\/\S+/);
                    const target = item.url || urlMatch?.[0];
                    if (target) {
                      if (Platform.OS === "web") window.open(target, "_blank", "noopener,noreferrer");
                      else void Linking.openURL(target);
                    } else {
                      toast.success("Enlace listo", { description: `https://guiaucab.ucab.edu.ve/videos/${item.id}` });
                    }
                  }}
                />
              ) : (
                <>
                  {hasRealUrl && (
                    <Btn label="Abrir" icon={ExternalLink} variant="secondary" style={{ flex: 1 }} onPress={openInBrowser} />
                  )}
                  <Btn label="Descargar" icon={Download} style={{ flex: 1 }} onPress={() => void downloadMaterial(item)} />
                </>
              )}
            </Row>
          </Pressable>
        )}
      </Pressable>
    </Modal>
  );
}
