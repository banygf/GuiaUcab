import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ArrowLeft, BookOpen, CalendarDays, ChevronDown, ChevronRight, Clock, MessageCircle, Users, type LucideIcon } from "lucide-react-native";
import { useTheme } from "./theme";
import { Btn, Card, Divider, LinkText, Pill, Row, Txt, Avatar } from "./ui";
import { Assignment, CapBar, Scrim, TImg } from "./parts";
import { AttendanceStats, ManageTut, ProgressPanel } from "./Tutorias";
import { COMMON, SEM, KIND, TODAY, fmtDate, parse, type CalEvent, type Role, type Tut, type UpdateTut } from "./data";

const attPct = (t: Tut) => {
  const total = t.meets.length * t.enrolled.length;
  return total ? Math.round((t.meets.reduce((a, m) => a + m.present.length, 0) / total) * 100) : 0;
};

const Block = ({ title, icon: I, action, children }: { title: string; icon: LucideIcon; action?: React.ReactNode; children: React.ReactNode }) => {
  const { c } = useTheme();
  return (
    <View>
      <Row style={{ justifyContent: "space-between", marginBottom: 10 }}>
        <Row gap={8}><I size={18} color={c.primary} /><Txt size={17} weight="600">{title}</Txt></Row>
        {action}
      </Row>
      {children}
    </View>
  );
};

/** Vista de una sola materia: muestra solo lo que el rol actual puede ver. */
export function CourseDetail({
  role,
  name,
  course,
  tuts,
  update,
  events,
  onBack,
  go,
  userId,
  career,
}: {
  role: Role;
  name: string;
  course: string;
  tuts: Tut[];
  update: UpdateTut;
  events: CalEvent[];
  onBack: () => void;
  go: (t: "tutorias" | "material" | "forum" | "agenda") => void;
  userId?: number | string;
  career?: string;
}) {
  const { c } = useTheme();
  const [showEnrolled, setShowEnrolled] = useState<number | null>(null);
  const inSem = tuts.filter((t) => t.sem === SEM && t.name === course);
  const list =
    role === "student"
      ? inSem.filter((t) => !career || t.career === career || t.career === COMMON)
      : role === "coord"
      ? inSem
      : inSem.filter((t) => t.tutor === name || t.prep === name);

  const upcoming = events
    .filter((e) => e.course === course && parse(e.date).getTime() >= TODAY.getTime())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 4);

  const chipsOf = (t: Tut) =>
    t.materials.length > 0 && (
      <Row gap={6} style={{ flexWrap: "wrap" }}>
        {t.materials.map((m) => (
          <View key={m} style={{ backgroundColor: c.muted, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 3 }}>
            <Txt size={12}>{m}</Txt>
          </View>
        ))}
      </Row>
    );

  const currentStuKey = userId !== undefined && userId !== null ? String(userId) : "";

  return (
    <View style={{ gap: 24 }}>
      <Pressable onPress={onBack} style={{ alignSelf: "flex-start", height: 36, paddingLeft: 10, paddingRight: 16, borderRadius: 18, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, flexDirection: "row", alignItems: "center", gap: 6 }}>
        <ArrowLeft size={16} color={c.fg} />
        <Txt size={13.5} weight="600">Volver</Txt>
      </Pressable>

      <View style={{ borderRadius: 32, overflow: "hidden" }}>
        <TImg name={course} height={176}>
          <Scrim />
          <View style={{ position: "absolute", left: 20, right: 20, bottom: 16 }} pointerEvents="none">
            <Text style={{ color: "#fff", fontSize: 26, fontWeight: "700" }}>{course}</Text>
          </View>
        </TImg>
      </View>

      <Block title={role === "coord" ? "Tutorías de esta materia" : "Información de la tutoría"} icon={Users}>
        <View style={{ gap: 12 }}>
          {list.length === 0 && (
            <Card pad={16}>
              <Txt size={13.5} muted>No hay una tutoría de esta materia disponible para tu vista.</Txt>
            </Card>
          )}
          {list.map((t) => {
            const isIn = t.enrolled.some(
              (e) => (currentStuKey && String(e.id) === currentStuKey) || e.name === name
            );
            return (
              <Card key={t.id} style={{ gap: 16 }}>
                <View>
                  <Txt size={11.5} muted style={{ letterSpacing: 1.5 }}>{t.code} · {t.career}</Txt>
                  <Txt size={17} weight="700">{t.name}</Txt>
                </View>
                <Assignment t={t} />
                <CapBar t={t} />

                {role === "student" &&
                  (isIn ? (
                    <ProgressPanel t={t} editable={false} update={() => {}} meId={currentStuKey || name} />
                  ) : (
                    <Btn label="Ir a inscribirme" onPress={() => go("tutorias")} />
                  ))}

                {(role === "tutor" || role === "prep") && (
                  <>
                    <ProgressPanel t={t} editable={role === "prep"} canMark={role === "prep"} update={(p) => update(t.id, p)} />
                    {role === "prep" && chipsOf(t)}
                    <AttendanceStats t={t} />
                  </>
                )}

                {role === "coord" && (
                  <>
                    <Row gap={8}>
                      <View style={{ flex: 1, backgroundColor: c.secondary, borderRadius: 16, padding: 10, alignItems: "center" }}>
                        <Txt size={20} weight="700" color={c.secondaryFg}>{t.applicants.length}</Txt>
                        <Txt size={11.5} color={c.secondaryFg}>postulantes</Txt>
                      </View>
                      <View style={{ flex: 1, backgroundColor: c.muted, borderRadius: 16, padding: 10, alignItems: "center" }}>
                        <Txt size={20} weight="700">{attPct(t)}%</Txt>
                        <Txt size={11.5} muted>asistencia media</Txt>
                      </View>
                    </Row>
                    {chipsOf(t)}
                    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: c.border, overflow: "hidden" }}>
                      <Pressable onPress={() => setShowEnrolled(showEnrolled === t.id ? null : t.id)} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 12 }}>
                        <Row gap={8}><Users size={16} color={c.primary} /><Txt size={14} weight="600">Inscritos ({t.enrolled.length})</Txt></Row>
                        {showEnrolled === t.id ? <ChevronDown size={20} color={c.mutedFg} /> : <ChevronRight size={20} color={c.mutedFg} />}
                      </Pressable>
                      {showEnrolled === t.id && (
                        <View style={{ borderTopWidth: 1, borderTopColor: c.border }}>
                          {t.enrolled.length === 0 && <Txt size={13} muted style={{ padding: 12 }}>Aún no hay inscritos.</Txt>}
                          {t.enrolled.map((s, i) => (
                            <View key={s.id}>
                              {i > 0 && <Divider />}
                              <Row gap={12} style={{ padding: 12 }}>
                                <Avatar letter={s.name[0]} size={32} />
                                <View style={{ flex: 1 }}>
                                  <Txt size={13.5} weight="600" numberOfLines={1}>{s.name}</Txt>
                                  <Txt size={12} muted>Carnet {s.id}</Txt>
                                </View>
                              </Row>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                    <ManageTut t={t} update={update} />
                  </>
                )}
              </Card>
            );
          })}
        </View>
      </Block>

      {role !== "coord" && (
        <Block title="Próximas fechas" icon={CalendarDays} action={<LinkText label="Calendario" onPress={() => go("agenda")} />}>
          <View style={{ gap: 8 }}>
            {upcoming.length === 0 && <Txt size={13.5} muted>No hay fechas próximas.</Txt>}
            {upcoming.map((e) => (
              <Card key={e.id} pad={12} radius={16}>
                <Row gap={12}>
                  <Pill label={KIND[e.kind].label} bg={KIND[e.kind].bg} fg={KIND[e.kind].fg} />
                  <View style={{ flex: 1 }}>
                    <Txt size={13.5} weight="600" numberOfLines={1}>{e.title}</Txt>
                    <Row gap={4}><Clock size={12} color={c.mutedFg} /><Txt size={12} muted>{fmtDate(e.date)}{e.time ? ` · ${e.time}` : ""}</Txt></Row>
                  </View>
                </Row>
              </Card>
            ))}
          </View>
        </Block>
      )}

      {role !== "coord" && (
        <Row gap={10}>
          <Btn label="Material" icon={BookOpen} variant="secondary" height={48} style={{ flex: 1 }} onPress={() => go("material")} />
          <Btn label="Foro" icon={MessageCircle} variant="accent" height={48} style={{ flex: 1 }} onPress={() => go("forum")} />
        </Row>
      )}
    </View>
  );
}