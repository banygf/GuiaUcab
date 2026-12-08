import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  ListChecks,
  MessageCircle,
  Package,
  Plus,
  Search,
  Send,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react-native";
import { useTheme } from "./theme";
import {
  Avatar,
  Btn,
  Card,
  Chip,
  Divider,
  Field,
  IconCircle,
  Pill,
  Progress,
  Row,
  ScrollRow,
  Select,
  SelectOrType,
  Txt,
  toast,
} from "./ui";
import { Assignment, CapBar, TImg, useOpenCourse } from "./parts";
import { Bars } from "./media";
import { downloadAttendance, downloadCsv } from "./files";
import {
  CAREERS,
  CATALOG,
  COMMON,
  DAYS,
  HOURS,
  ME,
  PREPS,
  PROFS,
  ROOM_GROUPS,
  SEM,
  SUGGESTED,
  attendance,
  base,
  formatRoom,
  getOccupiedRooms,
  inScope,
  isCommonCourse,
  sched,
  staffTuts,
  type ChatMsg,
  type Meet,
  type Tut,
  type UpdateTut,
} from "./data";
import {
  createTutoriaInDb,
  deleteTutoriaInDb,
  insertChatMessageInDb,
  setEnrollmentInDb,
  togglePrepApplicationInDb,
  updateTutoriaInDb,
} from "./tutoriasDb";

const getGreeting = () => {
  const h = new Date().getHours();
  if (h < 12) return "Buenos días,";
  if (h < 19) return "Buenas tardes,";
  return "Buenas noches,";
};

const formatStudentCedula = (person: { id: string; name?: string; cedula?: string }) => {
  const raw = String((person as any).cedula ?? "").trim();
  if (raw) return raw.startsWith("V-") ? raw : `V-${raw}`;
  const idStr = String(person.id ?? "").trim();
  if (/^V-/i.test(idStr)) return idStr.toUpperCase();
  const num = Number(idStr.replace(/\D/g, "")) || 1;
  if (num > 1000000) {
    return `V-${num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
  }
  const seed = (person.name ?? "")
    .split("")
    .reduce((acc, ch) => acc + ch.charCodeAt(0), num * 97);
  const generated = 27800000 + (seed % 3200000);
  return `V-${generated.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
};

const useWidth = () => {
  const [w, setW] = useState(0);
  return {
    w,
    onLayout: (e: { nativeEvent: { layout: { width: number } } }) =>
      setW(Math.floor(e.nativeEvent.layout.width)),
  };
};

function Fold({
  title,
  sub,
  open,
  onToggle,
  children,
  icon,
  tint,
  border,
}: {
  title: string;
  sub?: string;
  open: boolean;
  onToggle: () => void;
  children?: React.ReactNode;
  icon?: React.ReactNode;
  tint?: boolean;
  border?: string;
}) {
  const { c } = useTheme();
  return (
    <View
      style={{
        borderRadius: 16,
        borderWidth: tint ? 2 : 1,
        borderColor: border ?? c.border,
        overflow: "hidden",
        backgroundColor: tint ? c.warnBg : "transparent",
      }}
    >
      <Pressable
        onPress={onToggle}
        accessibilityState={{ expanded: open }}
        style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14 }}
      >
        {icon}
        <View style={{ flex: 1 }}>
          <Txt size={14.5} weight="600">
            {title}
          </Txt>
          {sub ? (
            <Txt
              size={12.5}
              muted
              numberOfLines={1}
              style={tint ? { color: c.fg, fontWeight: "600" } : undefined}
            >
              {sub}
            </Txt>
          ) : null}
        </View>
        {open ? (
          <ChevronDown size={20} color={c.mutedFg} />
        ) : (
          <ChevronRight size={20} color={c.mutedFg} />
        )}
      </Pressable>
      {open && (
        <View style={{ borderTopWidth: 1, borderTopColor: c.border }}>{children}</View>
      )}
    </View>
  );
}

/* ───────────── Contenidos, resumen y asistencia ───────────── */

export function ProgressPanel({
  t,
  editable,
  update,
  meId,
  canMark = true,
  onSync,
}: {
  t: Tut;
  editable: boolean;
  update: (p: Partial<Tut>) => void;
  meId?: string;
  canMark?: boolean;
  onSync?: () => Promise<void> | void;
}) {
  const { c } = useTheme();
  const [topic, setTopic] = useState("");
  const [open, setOpen] = useState<number | null>(
    t.meets.length ? t.meets[t.meets.length - 1].id : null
  );

  const commitPatch = async (
    patch: Partial<Tut>,
    okMsg?: { title: string; desc?: string }
  ) => {
    update(patch);
    const { error } = await updateTutoriaInDb(t.id, patch);
    if (error) {
      toast.error("No se pudo guardar en la base de datos");
      if (onSync) await onSync();
      return;
    }
    if (onSync) await onSync();
    if (okMsg)
      toast.success(okMsg.title, okMsg.desc ? { description: okMsg.desc } : undefined);
  };

  const setMeetLocal = (id: number, p: Partial<Meet>) => {
    const nextMeets = t.meets.map((m) => (m.id === id ? { ...m, ...p } : m));
    update({ meets: nextMeets });
    return nextMeets;
  };

  const toggle = (m: Meet, sid: string) => {
    setMeetLocal(m.id, {
      present: m.present.includes(sid)
        ? m.present.filter((x) => x !== sid)
        : [...m.present, sid],
    });
  };

  const addTopic = async () => {
    if (!topic.trim()) return;
    const nextTopics = [...t.topics, { t: topic.trim(), done: false }];
    setTopic("");
    await commitPatch(
      { topics: nextTopics },
      { title: "Contenido agregado a la lista de repaso" }
    );
  };

  const addMeet = async () => {
    const id = Date.now();
    const nextMeets = [
      ...t.meets,
      { id, date: `Sesión ${t.meets.length + 1} · hoy`, present: [], summary: "" },
    ];
    setOpen(id);
    await commitPatch(
      { meets: nextMeets },
      { title: "Sesión creada", desc: "Marca la asistencia de los inscritos." }
    );
  };

  return (
    <View style={{ gap: 20 }}>
      <View>
        <Row gap={8} style={{ marginBottom: 8 }}>
          <ListChecks size={16} color={c.primary} />
          <Txt size={14.5} weight="600">
            Contenidos por repasar
          </Txt>
        </Row>
        <View
          style={{
            borderRadius: 16,
            borderWidth: 1,
            borderColor: c.border,
            backgroundColor: c.card,
          }}
        >
          {t.topics.length === 0 && (
            <Txt size={13} muted style={{ padding: 12 }}>
              Aún no hay contenidos en la lista.
            </Txt>
          )}
          {t.topics.map((tp, i) => (
            <View key={i}>
              {i > 0 && <Divider />}
              <Row gap={12} style={{ padding: 12 }}>
                <Pressable
                  disabled={!editable}
                  onPress={() =>
                    void commitPatch({
                      topics: t.topics.map((x, j) =>
                        j === i ? { ...x, done: !x.done } : x
                      ),
                    })
                  }
                  accessibilityLabel={tp.done ? "Marcar pendiente" : "Marcar repasado"}
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 6,
                    borderWidth: 1,
                    borderColor: tp.done ? c.primary : c.border,
                    backgroundColor: tp.done ? c.primary : c.card,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {tp.done && <Check size={16} color="#fff" />}
                </Pressable>
                <Txt
                  size={13.5}
                  muted={tp.done}
                  style={[
                    { flex: 1 },
                    tp.done ? { textDecorationLine: "line-through" } : null,
                  ]}
                >
                  {tp.t}
                </Txt>
                {editable && (
                  <Pressable
                    onPress={() =>
                      void commitPatch({
                        topics: t.topics.filter((_, j) => j !== i),
                      })
                    }
                    accessibilityLabel="Quitar contenido"
                  >
                    <X size={16} color={c.mutedFg} />
                  </Pressable>
                )}
              </Row>
            </View>
          ))}
        </View>
        {editable && (
          <Row gap={8} style={{ marginTop: 8 }}>
            <Field
              value={topic}
              onChangeText={setTopic}
              onSubmitEditing={() => void addTopic()}
              placeholder="Agregar contenido por repasar…"
              round
              height={40}
              style={{ flex: 1 }}
            />
            <Pressable
              onPress={() => void addTopic()}
              accessibilityLabel="Agregar contenido"
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: c.primary,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Plus size={16} color="#fff" />
            </Pressable>
          </Row>
        )}
      </View>

      <View>
        <Row style={{ justifyContent: "space-between", marginBottom: 8 }}>
          <Txt size={14.5} weight="600">
            Resumen de tutorías pasadas
          </Txt>
          {editable && canMark && (
            <Btn
              label="Nueva sesión"
              icon={Plus}
              variant="accent"
              height={32}
              size={12.5}
              onPress={() => void addMeet()}
            />
          )}
        </Row>
        <View style={{ gap: 8 }}>
          {t.meets.length === 0 && (
            <Txt size={13} muted>
              Todavía no se ha dictado ninguna sesión.
            </Txt>
          )}
          {[...t.meets].reverse().map((m) => {
            const on = open === m.id;
            const was = meId ? m.present.includes(meId) : null;
            return (
              <View
                key={m.id}
                style={{
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: c.border,
                  backgroundColor: c.card,
                  overflow: "hidden",
                }}
              >
                <Pressable
                  onPress={() => setOpen(on ? null : m.id)}
                  style={{ flexDirection: "row", alignItems: "center", gap: 8, padding: 12 }}
                >
                  <Txt size={13.5} weight="600" style={{ flex: 1 }}>
                    {m.date}
                  </Txt>
                  {was === null ? (
                    <Pill
                      label={`${m.present.length}/${t.enrolled.length} presentes`}
                      bg={c.secondary}
                      fg={c.secondaryFg}
                    />
                  ) : (
                    <Pill
                      label={was ? "Asististe" : "No asististe"}
                      bg={was ? c.okBg : c.muted}
                      fg={was ? c.okFg : c.mutedFg}
                    />
                  )}
                  {on ? (
                    <ChevronDown size={16} color={c.mutedFg} />
                  ) : (
                    <ChevronRight size={16} color={c.mutedFg} />
                  )}
                </Pressable>
                {on && (
                  <View
                    style={{
                      padding: 12,
                      gap: 12,
                      borderTopWidth: 1,
                      borderTopColor: c.border,
                    }}
                  >
                    {editable ? (
                      <Field
                        multiline
                        value={m.summary}
                        onChangeText={(v) => setMeetLocal(m.id, { summary: v })}
                        onBlur={() => void commitPatch({ meets: t.meets })}
                        placeholder="¿Qué se vio en esta sesión?"
                        height={60}
                      />
                    ) : (
                      <Txt size={13.5}>{m.summary || "Sin resumen todavía."}</Txt>
                    )}
                    {editable && (
                      <View>
                        <Txt
                          size={12}
                          muted
                          style={{
                            textTransform: "uppercase",
                            letterSpacing: 1,
                            marginBottom: 6,
                          }}
                        >
                          Asistencia
                        </Txt>
                        <View style={{ gap: 6 }}>
                          {t.enrolled.length === 0 && (
                            <Txt size={13} muted>
                              No hay estudiantes inscritos.
                            </Txt>
                          )}
                          {t.enrolled.map((s) => {
                            const here = m.present.includes(s.id);
                            return (
                              <Pressable
                                key={s.id}
                                disabled={!canMark}
                                onPress={() => toggle(m, s.id)}
                                style={{
                                  flexDirection: "row",
                                  alignItems: "center",
                                  gap: 12,
                                  borderRadius: 12,
                                  borderWidth: 1,
                                  borderColor: here && canMark ? c.primary : c.border,
                                  backgroundColor: here && canMark ? c.okBg : c.card,
                                  paddingHorizontal: 12,
                                  height: 44,
                                }}
                              >
                                {canMark ? (
                                  <View
                                    style={{
                                      width: 20,
                                      height: 20,
                                      borderRadius: 6,
                                      borderWidth: 1,
                                      borderColor: here ? c.primary : c.border,
                                      backgroundColor: here ? c.primary : "transparent",
                                      alignItems: "center",
                                      justifyContent: "center",
                                    }}
                                  >
                                    {here && <Check size={14} color="#fff" />}
                                  </View>
                                ) : (
                                  <View
                                    style={{
                                      width: 10,
                                      height: 10,
                                      borderRadius: 5,
                                      backgroundColor: here ? c.primary : c.mutedFg,
                                    }}
                                  />
                                )}
                                <Txt size={13.5} numberOfLines={1} style={{ flex: 1 }}>
                                  {s.name}
                                </Txt>
                                <Txt size={11.5} muted>
                                  {here ? "Presente" : "Ausente"}
                                </Txt>
                              </Pressable>
                            );
                          })}
                        </View>
                        {canMark && (
                          <Btn
                            label="Guardar resumen y asistencia"
                            height={40}
                            size={13.5}
                            style={{ marginTop: 8 }}
                            onPress={() =>
                              void commitPatch(
                                { meets: t.meets },
                                {
                                  title: "Sesión guardada",
                                  desc: `${m.present.length} de ${t.enrolled.length} presentes · ${m.date}`,
                                }
                              )
                            }
                          />
                        )}
                      </View>
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

export function AttendanceStats({ t }: { t: Tut }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const { w, onLayout } = useWidth();
  const data = t.meets.map((m, i) => ({
    name: `S${i + 1}`,
    a: m.present.length,
    b: Math.max(t.enrolled.length - m.present.length, 0),
  }));
  return (
    <Fold
      title="Asistencia de los estudiantes"
      sub={`${t.enrolled.length} de ${t.cap} inscritos · ${attendance(t)}% de asistencia promedio`}
      open={open}
      onToggle={() => setOpen(!open)}
    >
      <View style={{ padding: 14 }} onLayout={onLayout}>
        <Btn
          label="Descargar"
          icon={Download}
          variant="accent"
          height={32}
          size={12.5}
          disabled={t.meets.length === 0}
          onPress={() => void downloadAttendance(t)}
          style={{ alignSelf: "flex-start", marginBottom: 12 }}
        />
        {t.meets.length === 0 ? (
          <Txt size={13} muted>
            Aún no hay sesiones con asistencia.
          </Txt>
        ) : (
          <>
            {w > 0 && (
              <Bars
                data={data}
                colors={[c.primary, c.accent]}
                width={w}
                height={160}
                stacked
                barWidth={26}
              />
            )}
            <Row gap={16} style={{ marginVertical: 8 }}>
              <Row gap={6}>
                <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: c.primary }} />
                <Txt size={12} muted>
                  Presentes
                </Txt>
              </Row>
              <Row gap={6}>
                <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: c.accent }} />
                <Txt size={12} muted>
                  Ausentes
                </Txt>
              </Row>
            </Row>
            <View style={{ gap: 8 }}>
              {t.enrolled.map((s) => {
                const n = t.meets.filter((m) => m.present.includes(s.id)).length;
                const pct = Math.round((n / t.meets.length) * 100);
                return (
                  <View key={s.id}>
                    <Row style={{ justifyContent: "space-between" }}>
                      <Txt size={12.5} numberOfLines={1} style={{ flex: 1 }}>
                        {s.name}
                      </Txt>
                      <Txt size={12.5} muted>
                        {n}/{t.meets.length} · {pct}%
                      </Txt>
                    </Row>
                    <View style={{ marginTop: 4 }}>
                      <Progress pct={pct} height={6} color={pct < 60 ? c.accent : c.primary} />
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        )}
      </View>
    </Fold>
  );
}

/* ───────────── Chat de la tutoría ───────────── */

export function TutorChat({
  t,
  msgs,
  setMsgs,
  as,
  name,
  userId = 1,
  onSync,
}: {
  t: Tut;
  msgs: ChatMsg[];
  setMsgs: (m: ChatMsg[]) => void;
  as: "prep" | "student";
  name: string;
  userId?: number;
  onSync?: () => Promise<void> | void;
}) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [seenIds, setSeenIds] = useState<number[]>([]);
  const box = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const mine = msgs.filter((m) => m.tutId === t.id);
  const last = mine[mine.length - 1];
  const viewer = as === "prep" ? "prep" : name;
  const isOwn = (m: ChatMsg) => m.from === as && (as === "prep" || m.name === name);

  useEffect(() => {
    if (!open) return;
    const unseen = mine.filter(
      (m) => !isOwn(m) && !seenIds.includes(m.id) && !m.seenBy?.includes(viewer)
    );
    if (unseen.length === 0) return;

    const unseenIds = unseen.map((m) => m.id);
    setSeenIds((prev) => Array.from(new Set([...prev, ...unseenIds])));
    setMsgs(
      msgs.map((m) =>
        m.tutId === t.id && !isOwn(m) && !m.seenBy?.includes(viewer)
          ? { ...m, seenBy: [...(m.seenBy ?? []), viewer] }
          : m
      )
    );
  }, [open, mine.length]);

  const unread = mine.filter(
    (m) => !isOwn(m) && !seenIds.includes(m.id) && !m.seenBy?.includes(viewer)
  ).length;

  const send = async () => {
    const clean = text.trim();
    if (!clean) return;
    setText("");
    const optimisticId = Date.now();
    const optimistic: ChatMsg = {
      id: optimisticId,
      tutId: t.id,
      from: as,
      name,
      text: clean,
      at: "ahora",
      seenBy: [viewer],
    };
    const nextMsgs = [...msgs, optimistic];
    setMsgs(nextMsgs);
    setTimeout(() => box.current?.scrollToEnd({ animated: true }), 50);

    const { error } = await insertChatMessageInDb({
      tutId: t.id,
      senderId: userId,
      role: as,
      senderName: name,
      text: clean,
    });
    if (error) {
      setMsgs(msgs);
      toast.error("No se pudo guardar el mensaje");
      return;
    }
    if (onSync) await onSync();
  };

  const badge =
    unread > 0 ? (
      <View
        style={{
          position: "absolute",
          top: -6,
          right: -6,
          minWidth: 20,
          height: 20,
          paddingHorizontal: 4,
          borderRadius: 10,
          backgroundColor: c.destructive,
          alignItems: "center",
          justifyContent: "center",
          borderWidth: 2,
          borderColor: c.bg,
        }}
      >
        <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>{unread}</Text>
      </View>
    ) : null;
  const preview = last
    ? `${last.name.split(" ")[0]}: ${last.text}`
    : `Solo los ${t.enrolled.length} inscritos y el preparador`;

  return (
    <Fold
      tint={unread > 0 && !open}
      border={unread > 0 && !open ? c.accent : undefined}
      title={`${
        as === "prep" ? "Chat con los estudiantes" : "Chat de la tutoría"
      }${unread > 0 ? (unread === 1 ? " · 1 nuevo" : ` · ${unread} nuevos`) : ""}`}
      sub={preview}
      open={open}
      onToggle={() => setOpen(!open)}
      icon={
        <View>
          <IconCircle
            icon={MessageCircle}
            bg={unread > 0 ? c.accent : c.secondary}
            fg={unread > 0 ? c.accentFg : c.secondaryFg}
            radius={12}
          />
          {badge}
        </View>
      }
    >
      <ScrollView
        ref={box}
        style={{ maxHeight: 260, backgroundColor: c.muted }}
        contentContainerStyle={{ padding: 12, gap: 8 }}
        nestedScrollEnabled
        onContentSizeChange={() => box.current?.scrollToEnd({ animated: false })}
      >
        {mine.length === 0 && (
          <Txt size={13} muted align="center" style={{ paddingVertical: 16 }}>
            Aún no hay mensajes. Escribe el primero.
          </Txt>
        )}
        {mine.map((m) => {
          const own = isOwn(m);
          return (
            <View key={m.id} style={{ alignItems: own ? "flex-end" : "flex-start" }}>
              <View
                style={{
                  maxWidth: "82%",
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  backgroundColor: own ? c.primary : c.card,
                  borderWidth: own ? 0 : 1,
                  borderColor: c.border,
                  borderRadius: 18,
                  borderBottomRightRadius: own ? 4 : 18,
                  borderBottomLeftRadius: own ? 18 : 4,
                }}
              >
                {!own && (
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: "600",
                      color: m.from === "prep" ? c.primary : c.mutedFg,
                      marginBottom: 2,
                    }}
                  >
                    {m.name}
                    {m.from === "prep" ? " · Preparador" : ""}
                  </Text>
                )}
                <Text style={{ fontSize: 13.5, color: own ? "#fff" : c.fg }}>{m.text}</Text>
                <Text
                  style={{
                    fontSize: 10.5,
                    color: own ? "rgba(255,255,255,0.7)" : c.mutedFg,
                    textAlign: "right",
                    marginTop: 2,
                  }}
                >
                  {m.at}
                </Text>
              </View>
            </View>
          );
        })}
      </ScrollView>
      <Row gap={8} style={{ padding: 10, borderTopWidth: 1, borderTopColor: c.border }}>
        <Field
          value={text}
          onChangeText={setText}
          onSubmitEditing={() => void send()}
          placeholder="Escribe un mensaje…"
          round
          height={40}
          style={{ flex: 1 }}
        />
        <Pressable
          onPress={() => void send()}
          accessibilityLabel="Enviar mensaje"
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: c.primary,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Send size={16} color="#fff" />
        </Pressable>
      </Row>
    </Fold>
  );
}

/* ───────────── Estudiante ───────────── */

export function StudentTutorias({
  tuts,
  allTuts,
  update,
  chats,
  setChats,
  currentUserId = 1,
  currentUserName = "",
  career,
  onSync,
}: {
  tuts: Tut[];
  allTuts?: Tut[];
  update: UpdateTut;
  chats: ChatMsg[];
  setChats: (m: ChatMsg[]) => void;
  currentUserId?: number;
  currentUserName?: string;
  career?: string;
  onSync?: () => Promise<void> | void;
}) {
  const { c, dark } = useTheme();
  const openCourse = useOpenCourse();
  const [tab, setTab] = useState<"avail" | "mine">("avail");
  const [scope, setScope] = useState<"all" | "career" | "common">("all");
  const studentKey = String(currentUserId);
  const displayName = currentUserName || ME.name || "Estudiante";
  const sourceTuts = allTuts ?? tuts;

  const list = tuts.filter(
    (t) =>
      !career ||
      t.career === career ||
      t.career === COMMON ||
      isCommonCourse(t.name, t.career)
  );
  const mine = list.filter((t) =>
    t.enrolled.some(
      (e) =>
        String(e.id) === studentKey ||
        (currentUserName && e.name === currentUserName)
    )
  );
  const shown = (tab === "avail" ? list : mine).filter(
    (t) => scope === "all" || (scope === "common") === isCommonCourse(t.name, t.career)
  );

  const myTeachingCoursesSet = useMemo(() => {
    if (!currentUserName) return new Set<string>();
    const cleanMe = currentUserName.trim().toLowerCase();
    return new Set(
      sourceTuts
        .filter(
          (t) =>
            t.tutor?.trim().toLowerCase() === cleanMe ||
            t.prep?.trim().toLowerCase() === cleanMe
        )
        .map((t) => t.name.trim().toLowerCase())
    );
  }, [sourceTuts, currentUserName]);

  const enrolledCourseProfessorMap = useMemo(() => {
    const map = new Map<string, { tutId: number; tutor: string | null }>();
    tuts
      .filter((t) =>
        t.enrolled.some(
          (e) =>
            String(e.id) === studentKey ||
            (currentUserName && e.name === currentUserName)
        )
      )
      .forEach((t) => {
        map.set(t.name.toLowerCase(), { tutId: t.id, tutor: t.tutor ?? null });
      });
    return map;
  }, [tuts, studentKey, currentUserName]);

  const enroll = async (t: Tut) => {
    if (t.enrolled.length >= t.cap) {
      return toast.error("Esta sección ya no tiene cupos disponibles");
    }
    if (currentUserName && myTeachingCoursesSet.has(t.name.trim().toLowerCase())) {
      return toast.error(
        "No puedes inscribirte en una materia de la cual ya eres preparador o tutor"
      );
    }
    const existingEnrolled = enrolledCourseProfessorMap.get(t.name.toLowerCase());
    if (existingEnrolled && existingEnrolled.tutId !== t.id) {
      return toast.error(
        existingEnrolled.tutor
          ? `Ya inscribiste ${t.name} con ${existingEnrolled.tutor}; no puedes inscribirte en otra sección`
          : `Ya estás inscrito en otra sección de ${t.name} este semestre`
      );
    }

    update(t.id, {
      enrolled: [...t.enrolled, { id: studentKey, name: displayName, date: "hoy" }],
    });
    const { error } = await setEnrollmentInDb(t.id, currentUserId, true);
    if (error) {
      toast.error(
        (error as any)?.message?.includes("Choque de horario")
          ? (error as any).message
          : "No se pudo guardar la inscripción"
      );
      if (onSync) await onSync();
      return;
    }
    if (onSync) await onSync();
    toast.success("Inscripción exitosa", {
      description: `${t.name} · recibirás recordatorios de cada sesión.`,
    });
  };

  const leave = async (t: Tut) => {
    update(t.id, {
      enrolled: t.enrolled.filter(
        (e) =>
          String(e.id) !== studentKey &&
          (!currentUserName || e.name !== currentUserName)
      ),
    });
    const { error } = await setEnrollmentInDb(t.id, currentUserId, false);
    if (error) {
      toast.error("No se pudo cancelar la inscripción");
      if (onSync) await onSync();
      return;
    }
    if (onSync) await onSync();
    toast("Inscripción cancelada", { description: t.name });
  };

  const apply = async (t: Tut) => {
    if (currentUserName && myTeachingCoursesSet.has(t.name.trim().toLowerCase())) {
      return toast.error("Ya eres preparador o tutor de esta materia");
    }
    const has = t.applicants.some(
      (a) =>
        String(a.id) === studentKey ||
        (currentUserName && a.name === currentUserName)
    );
    update(t.id, {
      applicants: has
        ? t.applicants.filter(
            (a) =>
              String(a.id) !== studentKey &&
              (!currentUserName || a.name !== currentUserName)
          )
        : [...t.applicants, { id: studentKey, name: displayName }],
    });
    const { error } = await togglePrepApplicationInDb(t.id, currentUserId, !has);
    if (error) {
      toast.error("No se pudo registrar la postulación");
      if (onSync) await onSync();
      return;
    }
    if (onSync) await onSync();
    toast[has ? "message" : "success"](
      has ? "Postulación retirada" : "Postulación enviada",
      {
        description: has ? t.name : "La coordinación elegirá al preparador.",
      }
    );
  };

  return (
    <View style={{ gap: 16 }}>
      <View>
        <Txt size={24} weight="700">
          Material de Tutorías
        </Txt>
        <Txt size={13} muted>
          {career ? `${career} · ` : ""}Semestre {SEM}
        </Txt>
      </View>
      <Row gap={8}>
        <Chip
          active={tab === "avail"}
          label={`Disponibles (${list.length})`}
          onPress={() => setTab("avail")}
        />
        <Chip
          active={tab === "mine"}
          label={`Mis inscripciones (${mine.length})`}
          onPress={() => setTab("mine")}
        />
      </Row>
      <ScrollRow>
        <Chip active={scope === "all"} label="Todas" onPress={() => setScope("all")} />
        {career && (
          <Chip
            active={scope === "career"}
            label="Mi carrera"
            onPress={() => setScope("career")}
          />
        )}
        <Chip
          active={scope === "common"}
          label={COMMON}
          onPress={() => setScope("common")}
        />
      </ScrollRow>

      <View style={{ gap: 12 }}>
        {shown.length === 0 && (
          <Txt size={14} muted align="center" style={{ paddingVertical: 32 }}>
            {tab === "mine"
              ? "Aún no te has inscrito en ninguna tutoría."
              : "No hay tutorías publicadas para tu carrera y semestre."}
          </Txt>
        )}
        {shown.map((t) => {
          const isIn = t.enrolled.some(
            (e) =>
              String(e.id) === studentKey ||
              (currentUserName && e.name === currentUserName)
          );
          const cleanMe = currentUserName.trim().toLowerCase();
          const isOwnTeachingSection = Boolean(
            cleanMe &&
              (t.prep?.trim().toLowerCase() === cleanMe ||
                t.tutor?.trim().toLowerCase() === cleanMe)
          );
          const isOtherPrepSameCourse = Boolean(
            cleanMe &&
              !isOwnTeachingSection &&
              myTeachingCoursesSet.has(t.name.trim().toLowerCase())
          );

          const enrolledInSameCourse = enrolledCourseProfessorMap.get(
            t.name.toLowerCase()
          );
          const alreadyEnrolledInOtherSection =
            !isIn &&
            Boolean(enrolledInSameCourse && enrolledInSameCourse.tutId !== t.id);

          const applied = t.applicants.some(
            (a) =>
              String(a.id) === studentKey ||
              (currentUserName && a.name === currentUserName)
          );
          const full = t.enrolled.length >= t.cap;
          const commonTag = isCommonCourse(t.name, t.career);

          return (
            <Card
              key={t.id}
              pad={0}
              style={{
                overflow: "hidden",
                ...(isOtherPrepSameCourse
                  ? {
                      backgroundColor: dark ? "#1E293B" : "#E5E7EB",
                      borderColor: dark ? "#334155" : "#CBD5E1",
                      opacity: 0.62,
                    }
                  : {}),
              }}
            >
              <TImg name={t.name} height={112} />
              <View style={{ padding: 16, gap: 12 }}>
                <Row style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                  <View style={{ flex: 1 }}>
                    <Txt size={11.5} muted style={{ letterSpacing: 1.5 }}>
                      {t.code}
                      {commonTag ? " · Materia común" : ""}
                    </Txt>
                    <Txt
                      size={18}
                      weight="700"
                      style={
                        isOtherPrepSameCourse
                          ? { color: dark ? "#94A3B8" : "#4B5563" }
                          : undefined
                      }
                    >
                      {t.name}
                    </Txt>
                  </View>
                  {isIn && !isOtherPrepSameCourse && (
                    <Pill label="Inscrito" bg={c.okBg} fg={c.okFg} />
                  )}
                  {isOwnTeachingSection && (
                    <Pill
                      label="Tu sección (Preparador)"
                      bg={c.secondary}
                      fg={c.secondaryFg}
                    />
                  )}
                  {isOtherPrepSameCourse && (
                    <Pill
                      label="Bloqueada · Otro preparador"
                      bg={dark ? "#334155" : "#D1D5DB"}
                      fg={dark ? "#CBD5E1" : "#374151"}
                    />
                  )}
                </Row>
                <Assignment t={t} />
                <CapBar t={t} />
                {isIn && !isOtherPrepSameCourse && (
                  <TutorChat
                    t={t}
                    msgs={chats}
                    setMsgs={setChats}
                    as="student"
                    name={displayName}
                    userId={currentUserId}
                    onSync={onSync}
                  />
                )}
                {!isOtherPrepSameCourse && !isOwnTeachingSection ? (
                  <Row gap={8} style={{ flexWrap: "wrap" }}>
                    {isIn ? (
                      <Btn
                        label="Cancelar inscripción"
                        variant="muted"
                        height={40}
                        size={13.5}
                        onPress={() => void leave(t)}
                      />
                    ) : alreadyEnrolledInOtherSection ? (
                      <Pill
                        label={
                          enrolledInSameCourse?.tutor
                            ? `Ya inscrito con ${enrolledInSameCourse.tutor}`
                            : "Ya inscrito en otra sección"
                        }
                        bg={c.secondary}
                        fg={c.secondaryFg}
                        size={13}
                      />
                    ) : (
                      <Btn
                        label={full ? "Sin cupos" : "Inscribirme"}
                        height={40}
                        size={13.5}
                        disabled={full}
                        onPress={() => void enroll(t)}
                      />
                    )}
                    {!t.prep && !isIn && !alreadyEnrolledInOtherSection && (
                      <Btn
                        label={
                          applied ? "Postulado · retirar" : "Postularme a preparador"
                        }
                        icon={UserPlus}
                        variant={applied ? "accent" : "secondary"}
                        height={40}
                        size={13.5}
                        onPress={() => void apply(t)}
                      />
                    )}
                    {isIn && (
                      <Btn
                        label="Contenidos y resumen"
                        trailing={ChevronRight}
                        variant="secondary"
                        height={40}
                        size={13.5}
                        onPress={() => openCourse(t.name)}
                      />
                    )}
                  </Row>
                ) : isOwnTeachingSection ? (
                  <Btn
                    label="Gestionar mi tutoría"
                    trailing={ChevronRight}
                    variant="secondary"
                    height={40}
                    size={13.5}
                    onPress={() => openCourse(t.name)}
                  />
                ) : (
                  <View
                    style={{
                      backgroundColor: dark ? "#0F172A" : "#D1D5DB",
                      borderRadius: 10,
                      paddingVertical: 8,
                      paddingHorizontal: 12,
                    }}
                  >
                    <Txt
                      size={12}
                      weight="600"
                      style={{
                        color: dark ? "#94A3B8" : "#374151",
                        textAlign: "center",
                      }}
                    >
                      Sección dictada por otro preparador de esta materia
                    </Txt>
                  </View>
                )}
                {!t.prep &&
                  !isOtherPrepSameCourse &&
                  !isOwnTeachingSection &&
                  !alreadyEnrolledInOtherSection && (
                    <Txt size={12} muted>
                      {t.applicants.length} postulante(s) a preparador · la coordinación
                      elegirá uno.
                    </Txt>
                  )}
              </View>
            </Card>
          );
        })}
      </View>
    </View>
  );
}

/* ───────────── Tutor / preparador ───────────── */

export function TutorSummary({ tuts, name }: { tuts: Tut[]; name: string }) {
  const { c } = useTheme();
  const mine = staffTuts(tuts, name);
  const openCourse = useOpenCourse();
  const [openId, setOpenId] = useState<number | null>(null);
  if (mine.length === 0) return null;
  return (
    <View style={{ gap: 8 }}>
      {mine.map((t) => {
        const open = openId === t.id;
        const formattedRoom = formatRoom(t.room);
        return (
          <Card key={t.id} pad={0} radius={16} style={{ overflow: "hidden" }}>
            <Pressable
              onPress={() => setOpenId(open ? null : t.id)}
              style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14 }}
            >
              <View style={{ flex: 1 }}>
                <Txt size={15} weight="600" numberOfLines={1}>
                  {t.name}
                </Txt>
                <Txt size={12.5} muted numberOfLines={1}>
                  {[sched(t), formattedRoom].filter(Boolean).join(" · ") ||
                    "Horario por asignar"}
                </Txt>
                <Txt size={12} muted>
                  {t.enrolled.length}/{t.cap} inscritos · {attendance(t)}% asistencia
                </Txt>
              </View>
              {open ? (
                <ChevronDown size={20} color={c.mutedFg} />
              ) : (
                <ChevronRight size={20} color={c.mutedFg} />
              )}
            </Pressable>
            {open && (
              <View
                style={{
                  padding: 14,
                  paddingTop: 12,
                  gap: 12,
                  borderTopWidth: 1,
                  borderTopColor: c.border,
                }}
              >
                <Txt size={11.5} muted style={{ letterSpacing: 1.5 }}>
                  {t.code} · {t.career}
                </Txt>
                <Assignment t={t} />
                <CapBar t={t} />
                <Btn
                  label="Ver tutoría completa"
                  trailing={ChevronRight}
                  variant="secondary"
                  height={40}
                  size={13.5}
                  onPress={() => openCourse(t.name)}
                />
              </View>
            )}
          </Card>
        );
      })}
    </View>
  );
}

export function StaffTutorias({
  name,
  tuts,
  update,
  canMark,
  extra,
  onSync,
}: {
  name: string;
  tuts: Tut[];
  update: UpdateTut;
  canMark: boolean;
  extra?: (t: Tut) => React.ReactNode;
  onSync?: () => Promise<void> | void;
}) {
  const { c } = useTheme();
  const mine = staffTuts(tuts, name);
  return (
    <View style={{ gap: 16 }}>
      <View>
        <Txt size={24} weight="700">
          Mi tutoría
        </Txt>
        <Txt size={13} muted>
          Semestre {SEM} · resume lo visto y planifica el repaso.
        </Txt>
      </View>
      {mine.length === 0 && (
        <Txt size={14} muted align="center" style={{ paddingVertical: 32 }}>
          La coordinación aún no te ha asignado una tutoría.
        </Txt>
      )}
      {mine.map((t) => (
        <Card key={t.id} pad={0} style={{ overflow: "hidden" }}>
          <TImg name={t.name} height={96} />
          <View style={{ padding: 16, gap: 16 }}>
            <View>
              <Txt size={11.5} muted style={{ letterSpacing: 1.5 }}>
                {t.code} · {t.career}
              </Txt>
              <Txt size={18} weight="700">
                {t.name}
              </Txt>
            </View>
            <Assignment t={t} />
            {canMark && (
              <View
                style={{
                  backgroundColor: c.muted,
                  borderRadius: 16,
                  padding: 12,
                }}
              >
                <Row gap={6} style={{ marginBottom: 6 }}>
                  <Package size={14} color={c.fg} />
                  <Txt size={12.5} weight="600">
                    Materiales asignados por coordinación
                  </Txt>
                </Row>
                {t.materials.length ? (
                  <Row gap={6} style={{ flexWrap: "wrap" }}>
                    {t.materials.map((m) => (
                      <View
                        key={m}
                        style={{
                          backgroundColor: c.card,
                          borderWidth: 1,
                          borderColor: c.border,
                          borderRadius: 99,
                          paddingHorizontal: 10,
                          paddingVertical: 3,
                        }}
                      >
                        <Txt size={12}>{m}</Txt>
                      </View>
                    ))}
                  </Row>
                ) : (
                  <Txt size={12.5} muted>
                    Sin materiales asignados.
                  </Txt>
                )}
              </View>
            )}
            {extra?.(t)}
            <ProgressPanel
              t={t}
              editable={canMark}
              canMark={canMark}
              update={(p) => update(t.id, p)}
              onSync={onSync}
            />
            <AttendanceStats t={t} />
          </View>
        </Card>
      ))}
    </View>
  );
}

/* ───────────── Coordinación ───────────── */

function CareerBar({
  career,
  setCareer,
}: {
  career: string;
  setCareer: (c: string) => void;
}) {
  return (
    <ScrollRow>
      {["Todas", ...CAREERS].map((cr) => (
        <Chip
          key={cr}
          active={career === cr}
          label={cr === "Todas" ? "Todas las carreras" : cr}
          onPress={() => setCareer(cr)}
        />
      ))}
    </ScrollRow>
  );
}

export function CoordHome({
  name,
  semester,
  sem: controlledSem,
  setSem: onSemChange,
  tuts,
  career,
  setCareer,
  go,
}: {
  name: string;
  semester?: string;
  sem?: string;
  setSem?: (s: string) => void;
  tuts: Tut[];
  career: string;
  setCareer: (c: string) => void;
  go: (t: "enrolled" | "courses") => void;
}) {
  const { c } = useTheme();
  const CURRENT_TERM = SEM;
  const PAST_TERM = "Mar/Jul 26";
  const [localSem, setLocalSem] = useState(controlledSem ?? semester ?? CURRENT_TERM);
  const sem = controlledSem ?? localSem;
  const setSem = (next: string) => {
    setLocalSem(next);
    onSemChange?.(next);
  };
  const [q, setQ] = useState("");
  const openCourse = useOpenCourse();
  const { w, onLayout } = useWidth();

  const semOptions = useMemo(() => [CURRENT_TERM, PAST_TERM], [CURRENT_TERM]);

  const rows = tuts.filter((t) => inScope(t, career, sem));
  const total = rows.reduce((a, t) => a + t.enrolled.length, 0);
  const pending = rows.filter((t) => !t.tutor || !t.prep).length;
  const withAtt = rows.filter((t) => t.meets.length);
  const avg = withAtt.length
    ? Math.round(withAtt.reduce((a, t) => a + attendance(t), 0) / withAtt.length)
    : 0;
  const dup = (code: string) => rows.filter((t) => t.code === code).length > 1;
  const data = rows.map((t) => ({
    name: dup(t.code)
      ? `${t.code} · ${t.career.replace("Ing. ", "").slice(0, 3)}`
      : t.code,
    a: t.enrolled.length,
    b: Math.round((t.enrolled.length * attendance(t)) / 100),
  }));
  const attendees = data.reduce((a, d) => a + d.b, 0);
  const found = q.trim()
    ? rows.filter((t) =>
        (t.name + " " + t.code).toLowerCase().includes(q.trim().toLowerCase())
      )
    : [];

  return (
    <View style={{ gap: 16, paddingBottom: 24 }}>
      <View>
        <Txt size={13} muted>
          {getGreeting()}
        </Txt>
        <Txt size={26} weight="700">
          {name.split(" ").slice(0, 2).join(" ")}
        </Txt>
        <Row gap={8} style={{ marginTop: 6, flexWrap: "wrap", alignItems: "center" }}>
          <Txt size={13} muted>
            Panel de control
          </Txt>
          <View style={{ flexShrink: 1 }}>
            <Select
              value={sem}
              onChange={setSem}
              options={semOptions.map((s) => ({
                label: s,
                value: s,
              }))}
              title="Período académico"
              round
              style={{ minHeight: 30, paddingHorizontal: 12 }}
            />
          </View>
        </Row>
      </View>

      <CareerBar career={career} setCareer={setCareer} />
      <Row
        gap={10}
        style={{
          backgroundColor: c.card,
          borderWidth: 1,
          borderColor: c.border,
          borderRadius: 99,
          paddingHorizontal: 16,
          height: 44,
        }}
      >
        <Search size={16} color={c.mutedFg} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Buscar por materia o código"
          placeholderTextColor={c.mutedFg}
          style={{ flex: 1, color: c.fg, fontSize: 14 }}
        />
        {q ? (
          <Pressable onPress={() => setQ("")} accessibilityLabel="Borrar búsqueda">
            <X size={16} color={c.mutedFg} />
          </Pressable>
        ) : null}
      </Row>
      {q.trim() !== "" && (
        <Card pad={0}>
          {found.map((t, i) => (
            <View key={t.id}>
              {i > 0 && <Divider />}
              <Pressable
                onPress={() => openCourse(t.name)}
                style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14 }}
              >
                <View style={{ flex: 1 }}>
                  <Txt size={14.5} weight="600" numberOfLines={1}>
                    {t.name}
                  </Txt>
                  <Txt size={12} muted numberOfLines={1}>
                    {t.code} · {t.career} · {t.enrolled.length}/{t.cap} inscritos
                  </Txt>
                </View>
                <ChevronRight size={16} color={c.mutedFg} />
              </Pressable>
            </View>
          ))}
          {found.length === 0 && (
            <Txt size={13.5} muted align="center" style={{ padding: 16 }}>
              No hay materias que coincidan.
            </Txt>
          )}
        </Card>
      )}
      {pending > 0 && (
        <Pressable
          onPress={() => go("courses")}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            backgroundColor: c.accent,
            borderRadius: 16,
            padding: 12,
          }}
        >
          <UserPlus size={16} color={c.accentFg} />
          <Text style={{ flex: 1, color: c.accentFg, fontWeight: "600", fontSize: 13 }}>
            {pending} tutoría(s) sin tutor o preparador
          </Text>
          <Text style={{ color: c.accentFg, fontWeight: "700", fontSize: 12 }}>
            Asignar
          </Text>
          <ChevronRight size={16} color={c.accentFg} />
        </Pressable>
      )}
      <Card>
        <Txt size={16} weight="600">
          Estadísticas · {sem}
        </Txt>
        <Txt size={12.5} muted style={{ marginTop: 2 }}>
          {rows.length} tutorías · {total} inscritos · {avg}% asistencia
        </Txt>
        {rows.length === 0 ? (
          <Txt size={13} muted align="center" style={{ paddingVertical: 24 }}>
            No hay tutorías en este filtro.
          </Txt>
        ) : (
          <View style={{ marginTop: 12 }} onLayout={onLayout}>
            {w > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <Bars
                  data={data}
                  colors={[c.primary, c.accent]}
                  width={Math.max(data.length * 78, w)}
                  height={230}
                />
              </ScrollView>
            )}
          </View>
        )}
        <Row gap={16} style={{ flexWrap: "wrap", marginTop: 8 }}>
          <Row gap={6}>
            <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: c.primary }} />
            <Txt size={12} muted>
              Inscritos ({total})
            </Txt>
          </Row>
          <Row gap={6}>
            <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: c.accent }} />
            <Txt size={12} muted>
              Asistentes de los inscritos ({attendees})
            </Txt>
          </Row>
        </Row>
      </Card>
      <Row gap={10}>
        <Btn
          label="Ver inscritos"
          icon={Users}
          variant="outline"
          height={44}
          size={13.5}
          style={{ flex: 1 }}
          onPress={() => go("enrolled")}
        />
        <Btn
          label="Exportar estadísticas"
          icon={Download}
          variant="outline"
          height={44}
          size={13.5}
          style={{ flex: 1 }}
          disabled={rows.length === 0}
          onPress={() => void downloadCsv(rows, career, sem)}
        />
      </Row>
    </View>
  );
}

export function ManageTut({
  t,
  allTuts = [],
  update,
  onSync,
}: {
  t: Tut;
  allTuts?: Tut[];
  update: UpdateTut;
  onSync?: () => Promise<void> | void;
}) {
  const { c } = useTheme();
  const [room, setRoom] = useState(formatRoom(t.room || ""));
  const [day, setDay] = useState(t.day || DAYS[0]);
  const [hour, setHour] = useState(t.hour || HOURS[0]);
  const [tutor, setTutor] = useState(t.tutor ?? "");
  const [cname, setCname] = useState(t.name);
  const [ccode, setCcode] = useState(t.code);
  const [ccap, setCcap] = useState(String(t.cap));
  const [prep, setPrep] = useState(t.prep ?? "");
  const [mats, setMats] = useState(t.materials);
  const [custom, setCustom] = useState("");

  useEffect(() => {
    setRoom(formatRoom(t.room || ""));
    setDay(t.day || DAYS[0]);
    setHour(t.hour || HOURS[0]);
    setTutor(t.tutor ?? "");
    setCname(t.name);
    setCcode(t.code);
    setCcap(String(t.cap));
    setPrep(t.prep ?? "");
    setMats(t.materials);
  }, [t.id]);

  const addMat = (m: string) => {
    const v = m.trim();
    if (v && !mats.includes(v)) setMats([...mats, v]);
    setCustom("");
  };

  const occupiedRooms = useMemo(
    () =>
      getOccupiedRooms({
        tuts: allTuts,
        day: day || DAYS[0],
        time: hour.trim() || HOURS[0],
        sem: t.sem,
        ignoreTutId: t.id,
      }),
    [allTuts, day, hour, t.sem, t.id]
  );

  const targetCourseName = (cname.trim() || t.name).toLowerCase();

  const validatePersonForCourse = (
    personName: string,
    roleLabel: "tutor" | "preparador"
  ) => {
    const clean = personName.trim().toLowerCase();
    if (!clean) return null;

    if (roleLabel === "tutor") {
      const assignedAsPrep = allTuts.some(
        (other) =>
          other.sem === t.sem &&
          other.prep?.trim().toLowerCase() === clean
      );
      if (assignedAsPrep) {
        return `${personName.trim()} ya tiene rol de preparador en este semestre y no puede asignarse como profesor tutor.`;
      }

      const sameProfSameSchedule = allTuts.some(
        (other) =>
          other.id !== t.id &&
          other.sem === t.sem &&
          other.name.toLowerCase() === targetCourseName &&
          other.tutor?.trim().toLowerCase() === clean &&
          other.day.toLowerCase() === (day || DAYS[0]).toLowerCase() &&
          other.hour.toLowerCase() === (hour.trim() || HOURS[0]).toLowerCase()
      );
      if (sameProfSameSchedule) {
        return `${personName.trim()} ya dicta otra sección de ${cname.trim() || t.name} en ese mismo horario. Usa otro horario u otro profesor.`;
      }

      return null;
    }

    const assignedAsTutor = allTuts.some(
      (other) =>
        other.sem === t.sem &&
        other.tutor?.trim().toLowerCase() === clean
    );
    if (assignedAsTutor) {
      return `${personName.trim()} es profesor tutor en este semestre y no puede asignarse como preparador.`;
    }

    const samePrepInCourse = allTuts.some(
      (other) =>
        other.id !== t.id &&
        other.sem === t.sem &&
        other.name.toLowerCase() === targetCourseName &&
        other.prep?.trim().toLowerCase() === clean
    );
    if (samePrepInCourse) {
      return `${personName.trim()} ya es preparador de otra sección de esta materia este semestre.`;
    }

    return null;
  };

  const save = async () => {
    const cleanTutor = tutor.trim() || null;
    const cleanPrep = prep.trim() || null;
    const cleanRoom = formatRoom(room.trim());
    const cleanDay = day || DAYS[0];
    const cleanHour = hour.trim() || HOURS[0];

    if (cleanTutor && cleanPrep && cleanTutor.toLowerCase() === cleanPrep.toLowerCase()) {
      return toast.error(
        "El tutor (profesor) y el preparador (estudiante) deben ser personas distintas."
      );
    }
    if (cleanTutor) {
      const err = validatePersonForCourse(cleanTutor, "tutor");
      if (err) return toast.error(err);
    }
    if (cleanPrep) {
      const err = validatePersonForCourse(cleanPrep, "preparador");
      if (err) return toast.error(err);
    }

    if (cleanRoom && cleanRoom.toLowerCase() !== "por asignar") {
      if (occupiedRooms.has(cleanRoom)) {
        return toast.error(
          `El salón ${cleanRoom} está bloqueado/ocupado el ${cleanDay} (${cleanHour}). Elige otro salón libre.`
        );
      }
    }

    const patch: Partial<Tut> = {
      name: cname.trim() || t.name,
      code: ccode.trim() || t.code,
      cap: Math.max(Number(ccap) || 1, t.enrolled.length, 1),
      room: cleanRoom,
      day: cleanDay,
      hour: cleanHour,
      tutor: cleanTutor,
      prep: cleanPrep,
      materials: mats,
    };

    update(t.id, patch);
    const { error } = await updateTutoriaInDb(t.id, patch);
    if (error) {
      toast.error("No se pudo guardar en la base de datos", {
        description:
          (error as any)?.message ??
          "El salón o horario seleccionado ya está ocupado.",
      });
      if (onSync) await onSync();
      return;
    }
    if (onSync) await onSync();
    toast.success("Asignación guardada", {
      description: "Salón y horario actualizados en tiempo real.",
    });
  };

  const choose = async (n: string | null) => {
    if (n) {
      if (tutor.trim() && tutor.trim().toLowerCase() === n.trim().toLowerCase()) {
        return toast.error(
          "El tutor (profesor) y el preparador (estudiante) deben ser personas distintas."
        );
      }
      const err = validatePersonForCourse(n, "preparador");
      if (err) return toast.error(err);
    }
    setPrep(n ?? "");
    update(t.id, { prep: n });
    const { error } = await updateTutoriaInDb(t.id, { prep: n });
    if (error) {
      toast.error("No se pudo actualizar el preparador", {
        description: (error as any)?.message ?? "Error al guardar en Supabase.",
      });
      if (onSync) await onSync();
      return;
    }
    if (onSync) await onSync();
    if (n) toast.success("Preparador asignado", { description: t.name });
  };

  const showApplicants = !t.prep || t.applicants.length > 0;
  const lbl = (s: string) => (
    <Txt size={12} muted style={{ marginLeft: 4, marginBottom: 4 }}>
      {s}
    </Txt>
  );
  const head = (s: string) => (
    <Txt size={14.5} weight="600" style={{ marginBottom: 8 }}>
      {s}
    </Txt>
  );
  const roomOpts = ROOM_GROUPS.flatMap((g) =>
    g.rooms.map((r) => {
      const isOccupied = occupiedRooms.has(r);
      return {
        label: isOccupied ? `${r} · Ocupado` : r,
        value: r,
        group: g.label,
        disabled: isOccupied,
      };
    })
  );
  const profOpts = Array.from(new Set(["Christian Metri", "Prof. Sara Bianco", ...PROFS])).map((p) => ({
    label: p,
    value: p,
  }));

  return (
    <View
      style={{
        gap: 18,
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: c.border,
      }}
    >
      <View style={{ gap: 10 }}>
        {head("Datos de la tutoría")}
        <Row gap={8}>
          <Field
            value={cname}
            onChangeText={setCname}
            placeholder="Materia"
            style={{ flex: 1 }}
          />
          <Field
            value={ccode}
            onChangeText={setCcode}
            placeholder="Código"
            style={{ width: 104 }}
          />
        </Row>
        <Row gap={12}>
          <Txt size={13} muted>
            Cupos
          </Txt>
          <Field
            value={ccap}
            onChangeText={setCcap}
            keyboardType="number-pad"
            style={{ flex: 1 }}
          />
        </Row>
      </View>
      <View style={{ gap: 10 }}>
        {head("Equipo de la tutoría")}
        <View>
          {lbl("Tutor (profesor)")}
          <SelectOrType
            title="Tutor"
            value={tutor}
            onChange={setTutor}
            options={profOpts}
            empty="Sin asignar"
            placeholder="Nombre del profesor"
          />
        </View>
        <View>
          {lbl("Preparador (estudiante)")}
          <SelectOrType
            title="Preparador"
            value={prep}
            onChange={setPrep}
            options={PREPS.map((p) => ({ label: p, value: p }))}
            empty="Sin asignar"
            placeholder="Nombre del preparador"
          />
        </View>
      </View>
      {showApplicants && (
        <View>
          {head(`Postulantes a preparador (${t.applicants.length})`)}
          <View
            style={{
              borderRadius: 16,
              borderWidth: 1,
              borderColor: c.border,
              backgroundColor: c.card,
            }}
          >
            {t.applicants.length === 0 && (
              <Txt size={13} muted style={{ padding: 12 }}>
                Nadie se ha postulado todavía.
              </Txt>
            )}
            {t.applicants.map((a, i) => {
              const chosen = t.prep === a.name;
              return (
                <View key={a.id}>
                  {i > 0 && <Divider />}
                  <Row gap={12} style={{ padding: 12 }}>
                    <View style={{ flex: 1 }}>
                      <Txt size={14.5} weight="600" numberOfLines={1}>
                        {a.name}
                      </Txt>
                      <Txt size={12} muted>
                        C.I. {formatStudentCedula(a)}
                      </Txt>
                    </View>
                    {chosen ? (
                      <Btn
                        label="Quitar"
                        variant="muted"
                        height={36}
                        size={12.5}
                        onPress={() => void choose(null)}
                      />
                    ) : (
                      <Btn
                        label="Aceptar"
                        height={36}
                        size={12.5}
                        disabled={!!t.prep}
                        onPress={() => void choose(a.name)}
                      />
                    )}
                  </Row>
                </View>
              );
            })}
          </View>
          {t.prep && t.applicants.length > 1 && (
            <Txt size={12} muted style={{ marginTop: 6 }}>
              Solo se acepta un postulante. Quita al actual para elegir a otro.
            </Txt>
          )}
        </View>
      )}
      <View style={{ gap: 10 }}>
        {head("Salón y horario")}
        <View>
          {lbl("Salón")}
          <SelectOrType
            title="Salón"
            value={room}
            onChange={(val) => {
              const formatted = formatRoom(val);
              if (occupiedRooms.has(formatted)) {
                toast.error(
                  `${formatted} está ocupado el ${day || DAYS[0]} (${hour || HOURS[0]}).`
                );
                return;
              }
              setRoom(formatted);
            }}
            options={roomOpts}
            empty="Sin asignar"
            placeholder="Ej. Aula A4-15 o Lab. de Física"
          />
        </View>
        <Row gap={8} style={{ alignItems: "flex-start" }}>
          <View style={{ flex: 1 }}>
            {lbl("Día")}
            <Select
              title="Día"
              value={day}
              onChange={setDay}
              options={DAYS.map((d) => ({ label: d, value: d }))}
            />
          </View>
          <View style={{ flex: 1.4 }}>
            {lbl("Horario")}
            <SelectOrType
              title="Horario"
              value={hour}
              onChange={setHour}
              options={HOURS.map((h) => ({ label: h, value: h }))}
              placeholder="Ej. 4:15 – 5:45 p. m."
            />
          </View>
        </Row>
      </View>
      <View>
        {head("Materiales para el tutor")}
        <Row gap={6} style={{ flexWrap: "wrap", marginBottom: 8 }}>
          {mats.length === 0 && (
            <Txt size={13} muted>
              Ninguno seleccionado.
            </Txt>
          )}
          {mats.map((m) => (
            <Pressable
              key={m}
              onPress={() => setMats(mats.filter((x) => x !== m))}
              accessibilityLabel={`Quitar ${m}`}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                backgroundColor: c.secondary,
                borderRadius: 99,
                paddingLeft: 12,
                paddingRight: 8,
                paddingVertical: 5,
              }}
            >
              <Txt size={12.5} color={c.secondaryFg}>
                {m}
              </Txt>
              <X size={14} color={c.secondaryFg} />
            </Pressable>
          ))}
        </Row>
        <ScrollRow bleed={false} gap={6}>
          {SUGGESTED.filter((s) => !mats.includes(s)).map((s) => (
            <Pressable
              key={s}
              onPress={() => addMat(s)}
              style={{
                borderWidth: 1,
                borderStyle: "dashed",
                borderColor: c.border,
                borderRadius: 99,
                paddingHorizontal: 10,
                paddingVertical: 4,
              }}
            >
              <Txt size={12} muted>
                + {s}
              </Txt>
            </Pressable>
          ))}
        </ScrollRow>
        <Row gap={8} style={{ marginTop: 8 }}>
          <Field
            value={custom}
            onChangeText={setCustom}
            onSubmitEditing={() => addMat(custom)}
            placeholder="Otro material…"
            round
            height={40}
            style={{ flex: 1 }}
          />
          <Pressable
            onPress={() => addMat(custom)}
            accessibilityLabel="Agregar material"
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: c.primary,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Plus size={16} color="#fff" />
          </Pressable>
        </Row>
      </View>
      <Btn label="Guardar asignación" onPress={() => void save()} />
    </View>
  );
}

export function CoordTutorias({
  tuts,
  setTuts,
  update,
  career,
  setCareer,
  sem: controlledSem,
  setSem: onSemChange,
  onSync,
}: {
  tuts: Tut[];
  setTuts: (t: Tut[]) => void;
  update: UpdateTut;
  career: string;
  setCareer: (c: string) => void;
  sem?: string;
  setSem?: (s: string) => void;
  onSync?: () => Promise<void> | void;
}) {
  const { c } = useTheme();
  const openCourse = useOpenCourse();
  const activeSem = controlledSem ?? SEM;
  const [form, setForm] = useState(false);
  const [fCareer, setFCareer] = useState(CAREERS[0]);
  const [fCode, setFCode] = useState("");
  const [fCap, setFCap] = useState("20");
  const [fName, setFName] = useState("");
  const [fManualCode, setFManualCode] = useState("");
  const [delId, setDelId] = useState<number | null>(null);

  const list = tuts.filter((t) => inScope(t, career, activeSem));
  const careerForForm = career === "Todas" ? fCareer : career;
  const subjects = CATALOG[careerForForm] ?? [];
  const manual = fCode === "__manual" || subjects.length === 0;
  const code =
    manual || subjects.some((s) => s.code === fCode)
      ? fCode || "__manual"
      : subjects[0].code;

  const publish = async () => {
    const subj = manual
      ? { name: fName.trim(), code: fManualCode.trim() || "—" }
      : subjects.find((s) => s.code === code);
    if (!subj?.name) return toast.error("Escribe el nombre de la materia");

    const capNum = Math.max(1, Number(fCap) || 1);
    const tempId = Date.now();
    const snapshot = tuts;
    const newTut: Tut = {
      ...base,
      id: tempId,
      name: subj.name,
      code: subj.code,
      career: careerForForm,
      sem: activeSem,
      cap: capNum,
      enrolled: [],
    };
    setTuts([...tuts, newTut]);
    setForm(false);
    setFName("");
    setFManualCode("");
    setFCode("");

    const { data: created, error } = await createTutoriaInDb({
      name: subj.name,
      code: subj.code,
      career: careerForForm,
      sem: activeSem,
      cap: capNum,
      room: null,
      day: DAYS[0],
      hour: HOURS[0],
    });
    if (error) {
      setTuts(snapshot);
      toast.error("No se pudo guardar en Supabase", {
        description: (error as any)?.message ?? "Error al publicar la tutoría.",
      });
      return;
    }
    if (created?.id_tutoria) {
      setTuts([
        ...snapshot,
        { ...newTut, id: Number(created.id_tutoria) },
      ]);
    }
    if (onSync) await onSync();
    toast.success("Tutoría publicada", {
      description: `${subj.name} · ${careerForForm} ya aparece a los estudiantes.`,
    });
  };

  const remove = async (t: Tut) => {
    const snapshot = tuts;
    setTuts(tuts.filter((x) => x.id !== t.id));
    setDelId(null);
    const { error } = await deleteTutoriaInDb(t.id);
    if (error) {
      setTuts(snapshot);
      toast.error("No se pudo eliminar la tutoría en Supabase");
      return;
    }
    if (onSync) await onSync();
    toast("Tutoría eliminada", {
      description: `${t.name} · ${t.career}${
        t.enrolled.length ? ` · se avisó a ${t.enrolled.length} inscritos` : ""
      }`,
    });
  };

  const card = (t: Tut) => (
    <Card key={t.id} pad={0} style={{ overflow: "hidden" }}>
      <TImg name={t.name} height={96} />
      <View style={{ padding: 16, gap: 12 }}>
        <Row style={{ justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Txt size={11.5} muted style={{ letterSpacing: 1.5 }}>
              {t.code} · {t.career}
            </Txt>
            <Txt size={18} weight="700">
              {t.name}
            </Txt>
          </View>
          {t.tutor && t.prep ? (
            <Pill label="Equipo completo" bg={c.okBg} fg={c.okFg} />
          ) : (
            <Pill
              label={
                !t.tutor && !t.prep
                  ? "Sin equipo"
                  : !t.tutor
                  ? "Falta tutor"
                  : t.applicants.length
                  ? `${t.applicants.length} postulante(s)`
                  : "Falta preparador"
              }
              bg={c.accent}
              fg={c.accentFg}
            />
          )}
        </Row>
        <Assignment t={t} />
        <CapBar t={t} />
        <Row gap={8}>
          <Btn
            label="Gestionar"
            trailing={ChevronRight}
            variant="secondary"
            height={40}
            size={13.5}
            style={{ flex: 1 }}
            onPress={() => openCourse(t.name)}
          />
          {delId === t.id ? (
            <>
              <Btn
                label="Eliminar"
                variant="dark"
                height={40}
                size={13}
                onPress={() => void remove(t)}
              />
              <Btn
                label="No"
                variant="muted"
                height={40}
                size={13}
                onPress={() => setDelId(null)}
              />
            </>
          ) : (
            <Pressable
              onPress={() => setDelId(t.id)}
              accessibilityLabel="Eliminar tutoría"
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: c.muted,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Trash2 size={16} color={c.mutedFg} />
            </Pressable>
          )}
        </Row>
        {delId === t.id && (
          <Txt size={12} muted>
            ¿Eliminar esta tutoría? Dejará de estar disponible para los estudiantes.
          </Txt>
        )}
      </View>
    </Card>
  );

  return (
    <View style={{ gap: 16 }}>
      <Row style={{ justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Txt size={24} weight="700">
            Tutorías {activeSem}
          </Txt>
          <Txt size={13} muted>
            Publica y asigna tutor, preparador, salón y horario.
          </Txt>
        </View>
        <Row gap={8} style={{ alignItems: "center" }}>
          {onSemChange && (
            <Select
              value={activeSem}
              onChange={onSemChange}
              options={[SEM, "Mar/Jul 26"].map((s) => ({ label: s, value: s }))}
              title="Período académico"
              round
              style={{ minHeight: 36, paddingHorizontal: 12 }}
            />
          )}
          <Btn
            label={form ? "Cerrar" : "Publicar"}
            icon={form ? X : Plus}
            variant="accent"
            height={40}
            size={14}
            onPress={() => setForm(!form)}
          />
        </Row>
      </Row>
      <CareerBar career={career} setCareer={setCareer} />

      {form && (
        <Card style={{ gap: 12 }}>
          <Txt size={15} weight="600">
            Nueva tutoría · {activeSem}
          </Txt>
          {career === "Todas" && (
            <Select
              title="Carrera"
              value={fCareer}
              onChange={setFCareer}
              options={CAREERS.map((cr) => ({ label: cr, value: cr }))}
            />
          )}
          <Select
            title="Materia"
            value={code}
            onChange={setFCode}
            options={[
              ...subjects.map((s) => ({
                label: `${s.code} · ${s.name}`,
                value: s.code,
              })),
              { label: "Otra materia…", value: "__manual" },
            ]}
          />
          {manual && (
            <Row gap={8}>
              <Field
                value={fName}
                onChangeText={setFName}
                placeholder="Nombre de la materia"
                style={{ flex: 1 }}
              />
              <Field
                value={fManualCode}
                onChangeText={setFManualCode}
                placeholder="Código"
                style={{ width: 104 }}
              />
            </Row>
          )}
          <Row gap={12}>
            <Txt size={13} muted>
              Cupos
            </Txt>
            <Field
              value={fCap}
              onChangeText={setFCap}
              keyboardType="number-pad"
              style={{ flex: 1 }}
            />
          </Row>
          <Btn label="Publicar para estudiantes" onPress={() => void publish()} />
        </Card>
      )}

      {list.length === 0 && (
        <Txt size={14} muted align="center" style={{ paddingVertical: 32 }}>
          No hay tutorías publicadas en este filtro.
        </Txt>
      )}
      {[
        {
          label: "Por completar",
          hint: "Les falta tutor o preparador",
          items: list.filter((t) => !(t.tutor && t.prep)),
        },
        {
          label: "Completas",
          hint: "Equipo completo",
          items: list.filter((t) => t.tutor && t.prep),
        },
      ]
        .filter((g) => g.items.length > 0)
        .map((g) => (
          <View key={g.label} style={{ gap: 12 }}>
            <Row style={{ justifyContent: "space-between", alignItems: "baseline" }}>
              <Txt size={15} weight="600">
                {g.label} · {g.items.length}
              </Txt>
              <Txt size={12} muted>
                {g.hint}
              </Txt>
            </Row>
            {g.items.map(card)}
          </View>
        ))}
    </View>
  );
}

export function CoordEnrolled({
  tuts,
  career,
  setCareer,
  sem: controlledSem,
  setSem: onSemChange,
}: {
  tuts: Tut[];
  career: string;
  setCareer: (c: string) => void;
  sem?: string;
  setSem?: (s: string) => void;
}) {
  const { c } = useTheme();
  const activeSem = controlledSem ?? SEM;
  const [q, setQ] = useState("");
  const [sel, setSel] = useState("Todas");
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  const scope = useMemo(
    () => tuts.filter((t) => inScope(t, career, activeSem)),
    [tuts, career, activeSem]
  );

  const courseOptions = useMemo(() => {
    const map = new Map<
      string,
      { key: string; label: string; courseName: string; career: string; tutIds: number[] }
    >();

    for (const t of scope) {
      const courseKey = `${t.name.trim().toLowerCase()}__${t.career.trim().toLowerCase()}`;
      const existing = map.get(courseKey);
      if (existing) {
        existing.tutIds.push(t.id);
      } else {
        map.set(courseKey, {
          key: courseKey,
          label: `${t.name}${
            career === "Todas" ? ` · ${t.career.replace("Ing. ", "")}` : ""
          }`,
          courseName: t.name,
          career: t.career,
          tutIds: [t.id],
        });
      }
    }

    return Array.from(map.values());
  }, [scope, career]);

  const groups = useMemo(() => {
    const selectedOpt =
      sel === "Todas"
        ? null
        : courseOptions.find((o) => o.key === sel || o.tutIds.includes(Number(sel)));

    const filteredTuts = selectedOpt
      ? scope.filter((t) => selectedOpt.tutIds.includes(t.id))
      : scope;

    const bySubject = new Map<
      string,
      {
        groupKey: string;
        name: string;
        career: string;
        totalEnrolled: number;
        totalCap: number;
        rows: {
          rowKey: string;
          stu: Tut["enrolled"][number];
          tut: Tut;
          attendedCount: number;
          totalSessions: number;
          pct: number | null;
        }[];
      }
    >();

    const needle = q.trim().toLowerCase();

    for (const t of filteredTuts) {
      const groupKey = `${t.name.trim().toLowerCase()}__${t.career.trim().toLowerCase()}`;
      if (!bySubject.has(groupKey)) {
        bySubject.set(groupKey, {
          groupKey,
          name: t.name,
          career: t.career,
          totalEnrolled: 0,
          totalCap: 0,
          rows: [],
        });
      }

      const grp = bySubject.get(groupKey)!;
      grp.totalEnrolled += t.enrolled.length;
      grp.totalCap += t.cap;

      const totalSessions = t.meets.length;
      for (let i = 0; i < t.enrolled.length; i++) {
        const s = t.enrolled[i];
        const ci = formatStudentCedula(s);
        if (needle && !(s.name + " " + ci + " " + (t.tutor ?? "")).toLowerCase().includes(needle)) {
          continue;
        }

        const attendedCount = totalSessions
          ? t.meets.filter(
              (m) =>
                m.present.includes(s.id) ||
                m.present.includes(String(s.id)) ||
                m.present.includes(s.name)
            ).length
          : 0;
        const pct = totalSessions > 0 ? Math.round((attendedCount / totalSessions) * 100) : null;

        grp.rows.push({
          rowKey: `${t.id}-${s.id}-${i}`,
          stu: s,
          tut: t,
          attendedCount,
          totalSessions,
          pct,
        });
      }
    }

    return Array.from(bySubject.values()).filter(
      (grp) => grp.rows.length > 0 || grp.totalEnrolled === 0
    );
  }, [scope, courseOptions, sel, q]);

  const count = groups.reduce((a, g) => a + g.rows.length, 0);

  return (
    <View style={{ gap: 16 }}>
      <Row style={{ justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Txt size={24} weight="700">
            Estudiantes inscritos
          </Txt>
          <Txt size={13} muted>
            {count} registros · {activeSem} · {career === "Todas" ? "todas las carreras" : career}
          </Txt>
        </View>
        {onSemChange && (
          <Select
            value={activeSem}
            onChange={(next) => {
              onSemChange(next);
              setSel("Todas");
              setExpandedKey(null);
            }}
            options={[SEM, "Mar/Jul 26"].map((s) => ({ label: s, value: s }))}
            title="Período académico"
            round
            style={{ minHeight: 36, paddingHorizontal: 12 }}
          />
        )}
      </Row>

      <CareerBar
        career={career}
        setCareer={(cr) => {
          setCareer(cr);
          setSel("Todas");
          setExpandedKey(null);
        }}
      />

      <Row
        gap={12}
        style={{
          backgroundColor: c.card,
          borderWidth: 1,
          borderColor: c.border,
          borderRadius: 99,
          paddingHorizontal: 16,
          height: 48,
        }}
      >
        <Search size={18} color={c.mutedFg} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Buscar por nombre, cédula (V-...) o profesor"
          placeholderTextColor={c.mutedFg}
          style={{ flex: 1, color: c.fg, fontSize: 14 }}
        />
      </Row>

      <ScrollRow>
        <Chip
          active={sel === "Todas"}
          label="Todas"
          onPress={() => {
            setSel("Todas");
            setExpandedKey(null);
          }}
        />
        {courseOptions.map((opt) => (
          <Chip
            key={opt.key}
            active={sel === opt.key}
            label={opt.label}
            onPress={() => {
              setSel(opt.key);
              setExpandedKey(null);
            }}
          />
        ))}
      </ScrollRow>

      {groups.length === 0 && (
        <Txt size={14} muted align="center" style={{ paddingVertical: 32 }}>
          Sin tutorías para mostrar.
        </Txt>
      )}

      {groups.map((grp) => (
        <View key={grp.groupKey}>
          <Row style={{ justifyContent: "space-between", marginBottom: 8, paddingHorizontal: 4 }}>
            <Txt size={15} weight="600" style={{ flex: 1 }}>
              {grp.name}{" "}
              <Txt size={12.5} muted>
                · {grp.career}
              </Txt>
            </Txt>
            <Txt size={12} muted>
              {grp.totalEnrolled}/{grp.totalCap}
            </Txt>
          </Row>

          <Card pad={0}>
            {grp.rows.length === 0 && (
              <Txt size={13.5} muted align="center" style={{ padding: 20 }}>
                {q ? "Sin resultados." : "Aún no hay inscritos."}
              </Txt>
            )}

            {grp.rows.map((item, i) => {
              const { rowKey, stu, tut, attendedCount, totalSessions, pct } = item;
              const isOpen = expandedKey === rowKey;
              const scheduleText =
                [sched(tut), formatRoom(tut.room)].filter(Boolean).join(" · ") ||
                "Horario por asignar";

              return (
                <View key={rowKey}>
                  {i > 0 && <Divider />}
                  <Pressable
                    onPress={() => setExpandedKey(isOpen ? null : rowKey)}
                    style={{ padding: 14, gap: 10 }}
                  >
                    <Row gap={12}>
                      <Avatar letter={stu.name[0]} />
                      <View style={{ flex: 1 }}>
                        <Txt size={14.5} weight="600" numberOfLines={1}>
                          {stu.name}
                        </Txt>
                        <Txt size={12} muted numberOfLines={1}>
                          C.I. {formatStudentCedula(stu)} · {tut.tutor || "Sin profesor asignado"}
                        </Txt>
                      </View>
                      <Row gap={6}>
                        <Txt size={11.5} muted>
                          {stu.date}
                        </Txt>
                        {isOpen ? (
                          <ChevronDown size={16} color={c.mutedFg} />
                        ) : (
                          <ChevronRight size={16} color={c.mutedFg} />
                        )}
                      </Row>
                    </Row>

                    {isOpen && (
                      <View
                        style={{
                          marginTop: 2,
                          padding: 12,
                          borderRadius: 12,
                          backgroundColor: c.muted,
                          gap: 6,
                        }}
                      >
                        <Txt size={12.5}>
                          <Txt size={12.5} weight="600">
                            Profesor:
                          </Txt>{" "}
                          {tut.tutor || "Por asignar"}
                        </Txt>
                        <Txt size={12.5}>
                          <Txt size={12.5} weight="600">
                            Horario y salón:
                          </Txt>{" "}
                          {scheduleText}
                        </Txt>
                        <Txt size={12.5}>
                          <Txt size={12.5} weight="600">
                            Fecha de inscripción:
                          </Txt>{" "}
                          {stu.date}
                        </Txt>
                        <Txt size={12.5}>
                          <Txt size={12.5} weight="600">
                            Asistencia individual:
                          </Txt>{" "}
                          {totalSessions > 0
                            ? `${attendedCount}/${totalSessions} sesiones (${pct}%)`
                            : "Sin sesiones registradas aún"}
                        </Txt>
                      </View>
                    )}
                  </Pressable>
                </View>
              );
            })}
          </Card>
        </View>
      ))}
    </View>
  );
}
