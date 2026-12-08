import React, { useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import { ArrowLeftRight, CalendarDays, ChevronRight, MapPin, Users } from "lucide-react-native";
import { useTheme } from "./theme";
import { Card, Divider, LinkText, Pill, Row, ScrollRow, SectionTitle, Txt, Avatar } from "./ui";
import { Scrim, TImg, useOpenCourse } from "./parts";
import { TutorSummary } from "./Tutorias";
import { typeStyle } from "./MaterialScreen";
import {
  ROLES,
  SEM,
  attendance,
  canSee,
  fmtDate,
  nextTutoria,
  type CalEvent,
  type Material,
  type Role,
  type Tab,
  type Thread,
  type Tut,
} from "./data";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "Buenos días,";
  if (hour >= 12 && hour < 19) return "Buenas tardes,";
  return "Buenas noches,";
}

function Hero({
  role,
  go,
  events,
  courses,
  tuts,
  name,
}: {
  role: Role;
  go: (t: Tab, course?: string) => void;
  events: CalEvent[];
  courses: string[];
  tuts: Tut[];
  name: string;
}) {
  const { c } = useTheme();
  const white = "rgba(255,255,255,0.85)";
  const btn = (label: string, to: Tab, fg: string, h = 34) => (
    <Pressable
      onPress={() => go(to)}
      style={{
        alignSelf: "flex-start",
        marginTop: 12,
        height: h,
        paddingHorizontal: 16,
        borderRadius: 99,
        backgroundColor: "#fff",
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
      }}
    >
      <Text style={{ color: fg, fontWeight: "600", fontSize: 13 }}>{label}</Text>
      <ChevronRight size={16} color={fg} />
    </Pressable>
  );

  const next = nextTutoria(events, courses);
  const isPrep = role === "prep";

  const prepEnrolledCount = useMemo(() => {
    if (!isPrep) return 0;
    const match =
      tuts.find(
        (t) =>
          t.sem === SEM &&
          t.prep === name &&
          (!next || t.name === next.course)
      ) ?? tuts.find((t) => t.sem === SEM && t.prep === name);
    return match ? match.enrolled.length : 0;
  }, [isPrep, tuts, name, next]);

  if (role === "tutor") {
    const mine = tuts.filter((t) => t.sem === SEM && t.tutor === name);
    const uniqueStudents = new Set(mine.flatMap((t) => t.enrolled.map((s) => String(s.id))));
    const activeStudents = uniqueStudents.size;
    const avgAtt =
      mine.length > 0
        ? Math.round(mine.reduce((acc, t) => acc + attendance(t), 0) / mine.length)
        : 0;

    return (
      <View style={{ borderRadius: 24, backgroundColor: c.primary, padding: 16, overflow: "hidden" }}>
        <View style={{ position: "absolute", right: -40, top: -40, width: 144, height: 144, borderRadius: 72, backgroundColor: "rgba(255,255,255,0.1)" }} />
        <View style={{ position: "absolute", right: -8, top: 48, width: 64, height: 64, borderRadius: 32, backgroundColor: "rgba(42,115,197,0.8)" }} />
        <Text style={{ color: white, fontSize: 11, letterSpacing: 1.6, textTransform: "uppercase" }}>
          RESUMEN DE CÁTEDRA · {courses[0] ?? mine[0]?.name ?? "Tutorías"}
        </Text>
        <Row gap={10} style={{ marginTop: 10 }}>
          {[
            { n: String(activeStudents), l: "alumnos activos" },
            { n: `${avgAtt}%`, l: "asistencia en tutorías" },
          ].map((m) => (
            <View
              key={m.l}
              style={{
                flex: 1,
                backgroundColor: "rgba(255,255,255,0.12)",
                borderRadius: 16,
                paddingHorizontal: 12,
                paddingVertical: 8,
              }}
            >
              <Text style={{ color: "#fff", fontSize: 20, fontWeight: "700" }}>{m.n}</Text>
              <Text style={{ color: white, fontSize: 11.5 }}>{m.l}</Text>
            </View>
          ))}
        </Row>
        {btn("Ver asistencia", "tutorias", c.primary, 36)}
      </View>
    );
  }

  const bg = isPrep ? "#2a73c5" : c.primary;

  return (
    <View style={{ borderRadius: 16, backgroundColor: bg, padding: 14, overflow: "hidden" }}>
      <View style={{ position: "absolute", right: -40, top: -40, width: 128, height: 128, borderRadius: 64, backgroundColor: "rgba(255,255,255,0.1)" }} />
      <View style={{ position: "absolute", right: -8, top: 40, width: 56, height: 56, borderRadius: 28, backgroundColor: "rgba(242,193,78,0.9)" }} />
      <Text style={{ color: "rgba(255,255,255,0.75)", fontSize: 10.5, letterSpacing: 1.6, textTransform: "uppercase" }}>
        Próxima tutoría
      </Text>
      <Text style={{ color: "#fff", fontSize: 17.5, fontWeight: "700", marginTop: 2, maxWidth: "82%" }}>
        {next ? next.title : "Aún no hay tutorías programadas"}
      </Text>
      {next && (
        <View style={{ marginTop: 6, gap: 2 }}>
          <Row gap={6}>
            <CalendarDays size={14} color={white} />
            <Text style={{ color: white, fontSize: 12 }}>
              {fmtDate(next.date)}
              {next.time ? ` · ${next.time}` : ""}
            </Text>
          </Row>
          {next.place && (
            <Row gap={6}>
              <MapPin size={14} color={white} />
              <Text style={{ color: white, fontSize: 12 }}>{next.place}</Text>
            </Row>
          )}
          {isPrep && (
            <Row gap={6}>
              <Users size={14} color={white} />
              <Text style={{ color: white, fontSize: 12 }}>
                {prepEnrolledCount} {prepEnrolledCount === 1 ? "estudiante inscrito" : "estudiantes inscritos"}
              </Text>
            </Row>
          )}
        </View>
      )}
      {btn(
        isPrep ? "Pasar asistencia" : "Ver calendario",
        isPrep ? "tutorias" : "agenda",
        isPrep ? "#2a73c5" : c.primary,
        32
      )}
    </View>
  );
}

export function HomeView({
  role,
  go,
  tuts,
  items,
  threads,
  name,
  courses,
  events,
  onSwitch,
}: {
  role: Role;
  go: (t: Tab, course?: string) => void;
  tuts: Tut[];
  items: Material[];
  threads: Thread[];
  name: string;
  courses: string[];
  events: CalEvent[];
  onSwitch?: () => void;
}) {
  const { c } = useTheme();
  const openCourse = useOpenCourse();
  const greeting = getGreeting();
  const pending = threads.filter(
    (t) => courses.includes(t.course) && canSee(t, role, name) && t.answers.length === 0
  );
  const mat = items.filter((m) => courses.includes(m.course)).slice(0, 3);
  const staff = role !== "student";

  const prepTeam = useMemo(() => {
    if (role !== "tutor") return [];
    const mine = tuts.filter((t) => t.sem === SEM && t.tutor === name);
    const byPrep = new Map<string, { n: string; courses: Set<string>; students: number }>();

    mine.forEach((t) => {
      if (!t.prep) return;
      const current = byPrep.get(t.prep) ?? { n: t.prep, courses: new Set<string>(), students: 0 };
      current.courses.add(t.name);
      current.students += t.enrolled.length;
      byPrep.set(t.prep, current);
    });

    return [...byPrep.values()].map((item) => ({
      n: item.n,
      d: `${[...item.courses].join(", ")} · ${item.students} ${item.students === 1 ? "alumno" : "alumnos"}`,
    }));
  }, [role, tuts, name]);

  return (
    <View style={{ gap: 20 }}>
      <View>
        <Txt size={13} muted>{greeting}</Txt>
        <Txt size={26} weight="700">{name}</Txt>
      </View>

      {onSwitch && (
        <Row style={{ justifyContent: "space-between", gap: 8, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, borderRadius: 16, paddingLeft: 12, paddingRight: 6, paddingVertical: 6 }}>
          <Txt size={12.5} muted numberOfLines={1} style={{ flex: 1 }}>
            Estás en vista de <Txt size={12.5} weight="600">{ROLES[role].label}</Txt>
          </Txt>
          <Pressable
            onPress={onSwitch}
            style={{
              height: 32,
              paddingHorizontal: 12,
              borderRadius: 16,
              backgroundColor: c.secondary,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
            }}
          >
            <ArrowLeftRight size={14} color={c.secondaryFg} />
            <Text style={{ color: c.secondaryFg, fontWeight: "600", fontSize: 12.5 }}>
              Cambiar a {ROLES[role === "student" ? "prep" : "student"].label}
            </Text>
          </Pressable>
        </Row>
      )}

      <Hero role={role} go={go} events={events} courses={courses} tuts={tuts} name={name} />

      {role === "tutor" && (
        <View>
          <SectionTitle>Mis tutorías</SectionTitle>
          <TutorSummary tuts={tuts} name={name} />
        </View>
      )}

      {role !== "tutor" && courses.length > 0 && (
        <View>
          <SectionTitle>{staff ? "Mis tutorías" : "Tutorías inscritas"}</SectionTitle>
          <ScrollRow gap={12}>
            {courses.map((cr) => {
              const tutForCourse = tuts.find(
                (t) =>
                  t.sem === SEM &&
                  t.name === cr &&
                  (role === "prep"
                    ? t.prep === name
                    : t.enrolled.some((s) => s.name === name))
              ) ?? tuts.find((t) => t.sem === SEM && t.name === cr);

              return (
                <Pressable
                  key={cr}
                  onPress={() => openCourse(cr)}
                  style={{ width: 176, borderRadius: 24, overflow: "hidden" }}
                >
                  <TImg name={cr} height={role === "student" ? 96 : 112}>
                    <Scrim />
                    <View pointerEvents="none" style={{ position: "absolute", left: 12, right: 12, bottom: 10 }}>
                      <Text style={{ color: "#fff", fontSize: 14, fontWeight: "700" }}>{cr}</Text>
                      {role === "prep" && tutForCourse?.tutor && (
                        <Text style={{ color: "rgba(255,255,255,0.8)", fontSize: 11, marginTop: 2 }}>
                          Cátedra · {tutForCourse.tutor}
                        </Text>
                      )}
                    </View>
                  </TImg>
                </Pressable>
              );
            })}
          </ScrollRow>
        </View>
      )}

      {role === "tutor" && prepTeam.length > 0 && (
        <View>
          <SectionTitle>Mi equipo de preparadores</SectionTitle>
          <Card pad={0}>
            {prepTeam.map((p, i) => (
              <View key={p.n}>
                {i > 0 && <Divider />}
                <Row gap={12} style={{ padding: 14 }}>
                  <Avatar letter={p.n[0]} />
                  <View style={{ flex: 1 }}>
                    <Txt size={14.5} weight="600">{p.n}</Txt>
                    <Txt size={12} muted>{p.d}</Txt>
                  </View>
                  <Pill label="Activo" bg={c.okBg} fg={c.okFg} />
                </Row>
              </View>
            ))}
          </Card>
        </View>
      )}

      {staff && pending.length > 0 && (
        <View>
          <SectionTitle action={<LinkText label="Ver todas" onPress={() => go("forum")} />}>Dudas por responder</SectionTitle>
          <View style={{ gap: 8 }}>
            {pending.slice(0, 2).map((t) => (
              <Pressable key={t.id} onPress={() => go("forum")}>
                <Card pad={14} radius={16}>
                  <Txt size={14} weight="600">{t.q}</Txt>
                  <Txt size={12} muted style={{ marginTop: 4 }}>{t.author} · {t.time}</Txt>
                </Card>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {!staff && (
        <View>
          <SectionTitle action={<LinkText label="Ver todo" onPress={() => go("material")} />}>Material nuevo</SectionTitle>
          <Card pad={0}>
            {mat.length === 0 ? (
              <Txt size={13} muted style={{ padding: 14 }}>Aún no hay material publicado en tus materias.</Txt>
            ) : (
              mat.map((m, i) => {
                const fallbackStyle = Object.values(typeStyle)[0];
                const S =
                  typeStyle[m.type] ??
                  typeStyle[(m.type ?? "").toLowerCase() as keyof typeof typeStyle] ??
                  fallbackStyle;
                const IconComp = S?.icon;
                return (
                  <View key={m.id}>
                    {i > 0 && <Divider />}
                    <Pressable onPress={() => go("material", m.course)}>
                      <Row gap={12} style={{ padding: 12 }}>
                        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: S?.bg ?? c.secondary, alignItems: "center", justifyContent: "center" }}>
                          {IconComp && <IconComp size={18} color={S?.fg ?? c.primary} />}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Txt size={14} weight="600" numberOfLines={1}>{m.title}</Txt>
                          <Txt size={12} muted numberOfLines={1}>{m.course} · {m.date}</Txt>
                        </View>
                        <ChevronRight size={16} color={c.mutedFg} />
                      </Row>
                    </Pressable>
                  </View>
                );
              })
            )}
          </Card>
        </View>
      )}
    </View>
  );
}