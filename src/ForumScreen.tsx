import React, { useEffect, useState } from "react";
import { Image, Pressable, View } from "react-native";
import { BadgeCheck, BookOpen, Clock, MessageSquareReply, Send, Sparkles } from "lucide-react-native";
import { useTheme } from "./theme";
import { Btn, Card, Field, Pill, Row, Select, Txt, toast } from "./ui";
import { AudioPlayer, PhotoPicker } from "./media";
import { AUDIENCE, ROLES, canSee, type Audience, type Role, type Thread } from "./data";
import { createForumReplyInDb, createForumThreadInDb } from "./forumDb";

const norm = (s?: string) => (s ?? "").trim().toLowerCase();

export function ForumView({
  role,
  threads,
  setThreads,
  courses,
  initialCourse,
  currentUserId = 27,
  currentUserName,
  onSync,
}: {
  role: Role;
  threads: Thread[];
  setThreads: React.Dispatch<React.SetStateAction<Thread[]>> | ((t: Thread[]) => void);
  courses: string[];
  initialCourse?: string;
  currentUserId?: number;
  currentUserName?: string;
  onSync?: () => Promise<void> | void;
}) {
  const { c } = useTheme();
  const staff = role === "tutor" || role === "prep";
  const authorName = (currentUserName || ROLES[role].name || "Estudiante").trim();
  const roleLabel = role === "tutor" ? "Profesor" : role === "prep" ? "Preparador" : "Estudiante";

  const [filter, setFilter] = useState<"all" | "open">("all");
  const [q, setQ] = useState("");
  const [reply, setReply] = useState<Record<number, string>>({});
  const [qImg, setQImg] = useState<string | undefined>();
  const [replyImg, setReplyImg] = useState<Record<number, string | undefined>>({});
  const [submitting, setSubmitting] = useState(false);
  const [replying, setReplying] = useState<Record<number, boolean>>({});

  const startCourse = initialCourse && courses.includes(initialCourse) ? initialCourse : "Todas";
  const [courseFilter, setCourseFilter] = useState<string>(startCourse);
  const [qSel, setQCourse] = useState<string>(
    startCourse === "Todas" ? (courses[0] ?? "") : startCourse
  );
  const [audience, setAudience] = useState<Audience>("all");

  useEffect(() => {
    if (initialCourse && courses.includes(initialCourse)) {
      setCourseFilter(initialCourse);
      setQCourse(initialCourse);
    }
  }, [initialCourse, courses]);

  const activeCourseFilter =
    courseFilter === "Todas" || courses.includes(courseFilter) ? courseFilter : "Todas";
  const qCourse = courses.includes(qSel) ? qSel : (courses[0] ?? "");

  const visibleThreads = threads.filter(
    (t) => courses.includes(t.course) && canSee(t, role, authorName)
  );
  const list = visibleThreads
    .filter(
      (t) =>
        (activeCourseFilter === "Todas" || t.course === activeCourseFilter) &&
        (filter === "all" || t.answers.length === 0)
    )
    .sort((a, b) => courses.indexOf(a.course) - courses.indexOf(b.course));

  const pending = visibleThreads.filter((t) => t.answers.length === 0).length;

  const isThreadAuthor = (t: Thread) => {
    const tAuthor = norm(t.author);
    return (
      (norm(authorName) !== "" && tAuthor === norm(authorName)) ||
      (norm(ROLES[role].name) !== "" && tAuthor === norm(ROLES[role].name))
    );
  };

  const mayAnswer = (t: Thread) => {
    const aud = t.audience ?? "all";
    if (staff) return true;
    if (isThreadAuthor(t)) return t.answers.length > 0;
    return aud !== "prep" && aud !== "tutor";
  };

  const ask = async () => {
    if (submitting) return;
    if ((!q.trim() && !qImg) || !qCourse) {
      return toast.error(
        qCourse ? "Escribe tu duda o adjunta una foto" : "Inscríbete en una tutoría para preguntar"
      );
    }

    const questionText = q.trim() || "Duda con foto adjunta";
    const snapshot = threads;
    const optimistic: Thread = {
      id: Date.now(),
      q: questionText,
      img: qImg,
      author: authorName,
      course: qCourse,
      time: "ahora",
      answers: [],
      audience,
    };

    setSubmitting(true);
    setThreads([optimistic, ...threads]);

    try {
      const { error } = await createForumThreadInDb({
        question: questionText,
        courseName: qCourse,
        authorId: currentUserId,
        authorName,
        audience,
        img: optimistic.img,
      });

      if (error) {
        setThreads(snapshot);
        toast.error("No se pudo guardar la duda en Supabase");
        return;
      }

      setQ("");
      setQImg(undefined);
      if (onSync) await onSync();
      toast.success("Duda enviada", {
        description: `Visible para: ${AUDIENCE[audience].toLowerCase()}.`,
      });
    } catch {
      setThreads(snapshot);
      toast.error("No se pudo guardar la duda en Supabase");
    } finally {
      setSubmitting(false);
    }
  };

  const answer = async (id: number) => {
    if (replying[id]) return;

    const text = (reply[id] || "").trim();
    const img = replyImg[id];
    if (!text && !img) return;

    const snapshot = threads;
    const newAns = { by: authorName, role: roleLabel, text, img };

    setReplying((prev) => ({ ...prev, [id]: true }));
    setThreads(
      threads.map((t) =>
        t.id === id
          ? { ...t, answers: [...t.answers, newAns], faq: staff ? true : t.faq }
          : t
      )
    );

    try {
      const { error } = await createForumReplyInDb({
        threadId: id,
        authorId: currentUserId,
        authorName,
        roleLabel,
        text,
        img,
      });

      if (error) {
        setThreads(snapshot);
        toast.error("No se pudo guardar la respuesta en Supabase");
        return;
      }

      setReply((prev) => ({ ...prev, [id]: "" }));
      setReplyImg((prev) => ({ ...prev, [id]: undefined }));
      if (onSync) await onSync();
      toast.success("Respuesta publicada", {
        description: staff
          ? "Quien preguntó recibirá una notificación."
          : "Tu réplica quedó añadida al hilo.",
      });
    } catch {
      setThreads(snapshot);
      toast.error("No se pudo guardar la respuesta en Supabase");
    } finally {
      setReplying((prev) => ({ ...prev, [id]: false }));
    }
  };

  const lbl = (s: string) => (
    <Txt size={11.5} muted style={{ marginLeft: 4, marginBottom: 2 }}>
      {s}
    </Txt>
  );

  return (
    <View style={{ gap: 16 }}>
      <View>
        <Txt size={24} weight="700">
          {staff ? "Dudas de tus alumnos" : "Foro de tutorías"}
        </Txt>
        <Txt size={13} muted>
          {staff
            ? `${pending} sin responder · ordenadas por materia`
            : "Solo participan los inscritos en la tutoría."}
        </Txt>
      </View>

      {!staff && (
        <Card style={{ gap: 12 }}>
          <Field
            multiline
            value={q}
            onChangeText={setQ}
            placeholder="¿Qué no te queda claro? Escribe tu duda…"
            height={64}
          />
          <Row gap={8} style={{ alignItems: "flex-start" }}>
            <View style={{ flex: 1 }}>
              {lbl("Materia")}
              <Select
                round
                title="Materia"
                value={qCourse}
                onChange={setQCourse}
                options={courses.map((x) => ({ label: x, value: x }))}
              />
            </View>
            <View style={{ flex: 1 }}>
              {lbl("¿Quién puede verla?")}
              <Select
                round
                title="¿Quién puede verla?"
                value={audience}
                onChange={(v) => setAudience(v as Audience)}
                options={(Object.keys(AUDIENCE) as Audience[]).map((a) => ({
                  label: AUDIENCE[a],
                  value: a,
                }))}
              />
            </View>
          </Row>
          <Row gap={8}>
            <PhotoPicker img={qImg} onChange={setQImg} label="Adjuntar foto a la duda" />
            <Btn
              label={submitting ? "Enviando…" : "Preguntar"}
              icon={Send}
              height={40}
              disabled={submitting}
              style={{ flex: 1 }}
              onPress={() => void ask()}
            />
          </Row>
        </Card>
      )}

      <Row gap={8}>
        <Select
          round
          style={{ flex: 1 }}
          title="Filtrar por materia"
          value={activeCourseFilter}
          onChange={setCourseFilter}
          options={[
            { label: "Todas las materias", value: "Todas" },
            ...courses.map((x) => ({ label: x, value: x })),
          ]}
        />
        <Pressable
          onPress={() => setFilter(filter === "open" ? "all" : "open")}
          style={{
            height: 44,
            paddingHorizontal: 16,
            borderRadius: 22,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: filter === "open" ? c.primary : c.card,
            borderWidth: 1,
            borderColor: filter === "open" ? c.primary : c.border,
          }}
        >
          <Txt size={13.5} color={filter === "open" ? c.primaryFg : c.mutedFg}>
            Sin responder
          </Txt>
        </Pressable>
      </Row>

      <View style={{ gap: 12 }}>
        {list.length === 0 && (
          <Txt size={14} muted align="center" style={{ paddingVertical: 32 }}>
            Todo al día. No hay dudas pendientes.
          </Txt>
        )}

        {list.map((t, idx) => {
          const aud = t.audience ?? "all";
          const isReplying = Boolean(replying[t.id]);
          const ownThread = isThreadAuthor(t);

          return (
            <View key={t.id} style={{ gap: 12 }}>
              {(idx === 0 || list[idx - 1].course !== t.course) && (
                <Row gap={8} style={{ paddingTop: 4 }}>
                  <BookOpen size={16} color={c.primary} />
                  <Txt size={14} weight="600" style={{ opacity: 0.85 }}>
                    {t.course}
                  </Txt>
                </Row>
              )}

              <Card>
                <Row gap={8} style={{ flexWrap: "wrap" }}>
                  <Pill label={t.course} bg={c.secondary} fg={c.secondaryFg} size={12} />
                  {t.faq && (
                    <Row
                      gap={4}
                      style={{
                        backgroundColor: c.accent,
                        borderRadius: 99,
                        paddingHorizontal: 10,
                        paddingVertical: 3,
                      }}
                    >
                      <Sparkles size={12} color={c.accentFg} />
                      <Txt size={12} color={c.accentFg}>
                        Ya resuelta
                      </Txt>
                    </Row>
                  )}
                  {aud !== "all" && (
                    <Pill label={AUDIENCE[aud]} bg={c.muted} fg={c.mutedFg} size={12} />
                  )}
                  <View style={{ flex: 1 }} />
                  <Txt size={12} muted>
                    {t.time}
                  </Txt>
                </Row>

                <Txt size={15} weight="600" style={{ marginTop: 8 }}>
                  {t.q}
                </Txt>

                {t.img && (
                  <Image
                    source={{ uri: t.img }}
                    style={{
                      marginTop: 8,
                      width: "100%",
                      height: 200,
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: c.border,
                    }}
                    resizeMode="cover"
                  />
                )}

                <Txt size={12} muted style={{ marginTop: 4 }}>
                  {t.author}
                </Txt>

                {t.answers.map((a, i) => {
                  const isStaffReply =
                    a.role === "Profesor" ||
                    a.role === "Tutor" ||
                    a.role === "Preparador" ||
                    a.role === "Preparadora";

                  return (
                    <View
                      key={`${t.id}-ans-${i}`}
                      style={{
                        marginTop: 12,
                        borderRadius: 16,
                        backgroundColor: isStaffReply ? c.okBg : c.secondary,
                        padding: 12,
                      }}
                    >
                      <Row gap={4}>
                        {isStaffReply ? (
                          <BadgeCheck size={14} color={c.primary} />
                        ) : (
                          <MessageSquareReply size={14} color={c.secondaryFg} />
                        )}
                        <Txt
                          size={12}
                          weight="600"
                          color={isStaffReply ? c.primary : c.secondaryFg}
                        >
                          {a.by} · {a.role}
                        </Txt>
                      </Row>
                      {a.text ? (
                        <Txt size={13.5} color={c.fg} style={{ marginTop: 4 }}>
                          {a.text}
                        </Txt>
                      ) : null}
                      {a.img && (
                        <Image
                          source={{ uri: a.img }}
                          style={{ marginTop: 8, width: "100%", height: 200, borderRadius: 12 }}
                          resizeMode="cover"
                        />
                      )}
                      {a.audio && (
                        <View style={{ marginTop: 8 }}>
                          <AudioPlayer uri={a.audio} />
                        </View>
                      )}
                    </View>
                  );
                })}

                {t.answers.length === 0 && !staff && ownThread && (
                  <Row gap={6} style={{ marginTop: 12 }}>
                    <Clock size={14} color={c.mutedFg} />
                    <Txt size={12.5} muted>
                      Esperando respuesta
                    </Txt>
                  </Row>
                )}

                {mayAnswer(t) && (
                  <View style={{ marginTop: 12, gap: 8 }}>
                    <Row gap={8}>
                      <PhotoPicker
                        img={replyImg[t.id]}
                        onChange={(u) => setReplyImg((prev) => ({ ...prev, [t.id]: u }))}
                        label="Adjuntar foto a la respuesta"
                      />
                      <Field
                        round
                        height={40}
                        value={reply[t.id] || ""}
                        onChangeText={(v) => setReply((prev) => ({ ...prev, [t.id]: v }))}
                        onSubmitEditing={() => void answer(t.id)}
                        placeholder={
                          ownThread ? "Responder o repreguntar…" : "Escribe tu respuesta…"
                        }
                        style={{ flex: 1 }}
                      />
                      <Pressable
                        disabled={isReplying}
                        onPress={() => void answer(t.id)}
                        accessibilityLabel="Enviar respuesta"
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 20,
                          backgroundColor: c.primary,
                          opacity: isReplying ? 0.6 : 1,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Send size={16} color="#fff" />
                      </Pressable>
                    </Row>
                  </View>
                )}
              </Card>
            </View>
          );
        })}
      </View>
    </View>
  );
}