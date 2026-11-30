import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Pressable, ScrollView, Text, View, useColorScheme } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Bell,
  BookOpen,
  CalendarDays,
  Check,
  ClipboardList,
  FileText,
  GraduationCap,
  Home,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  User,
  Users,
  type LucideIcon,
} from "lucide-react-native";
import { supabase } from "./src/supabase";
import { DARK, LIGHT, ThemeContext } from "./src/theme";
import { ToastHost, Txt, toast, Row } from "./src/ui";
import { CourseOpenContext, Logo, ScrollCtx } from "./src/parts";
import { Landing, Login, type LoginPayload } from "./src/Auth";
import { HomeView } from "./src/Home";
import { MaterialView } from "./src/MaterialScreen";
import { ForumView } from "./src/ForumScreen";
import { CalendarView } from "./src/CalendarScreen";
import { CourseDetail } from "./src/CourseDetail";
import { LastMinute } from "./src/LastMinute";
import { ProfileView } from "./src/Profile";
import {
  CoordEnrolled,
  CoordHome,
  CoordTutorias,
  StaffTutorias,
  StudentTutorias,
  TutorChat,
} from "./src/Tutorias";
import { fetchChatMessagesFromDb, fetchTutoriasFromDb } from "./src/tutoriasDb";
import { fetchMaterialsFromDb } from "./src/materialDb";
import { fetchForumThreadsFromDb } from "./src/forumDb";
import { fetchCalendarEventsFromDb } from "./src/calendarDb";
import {
  EVENTS0,
  MATERIAL0,
  NOTIFS,
  ROLES,
  THREADS0,
  TUTS0,
  staffTuts,
  studentCourses,
  type CalEvent,
  type ChatMsg,
  type NotifIcon,
  type Profile,
  type Role,
  type Tab,
  type Tut,
} from "./src/data";

const NAV: Record<Role, { id: Tab; label: string; icon: LucideIcon }[]> = {
  student: [
    { id: "home", label: "Inicio", icon: Home },
    { id: "tutorias", label: "Tutorías", icon: GraduationCap },
    { id: "material", label: "Material", icon: BookOpen },
    { id: "forum", label: "Foro", icon: MessageCircle },
    { id: "agenda", label: "Calendario", icon: CalendarDays },
  ],
  tutor: [
    { id: "home", label: "Panel", icon: Home },
    { id: "tutorias", label: "Mi tutoría", icon: ClipboardList },
    { id: "material", label: "Material", icon: BookOpen },
    { id: "forum", label: "Dudas", icon: MessageCircle },
    { id: "agenda", label: "Calendario", icon: CalendarDays },
  ],
  prep: [
    { id: "home", label: "Panel", icon: Home },
    { id: "tutorias", label: "Mi tutoría", icon: ClipboardList },
    { id: "material", label: "Material", icon: BookOpen },
    { id: "forum", label: "Dudas", icon: MessageCircle },
    { id: "agenda", label: "Calendario", icon: CalendarDays },
  ],
  coord: [
    { id: "home", label: "Resumen", icon: LayoutDashboard },
    { id: "courses", label: "Tutorías", icon: ClipboardList },
    { id: "enrolled", label: "Inscritos", icon: Users },
  ],
};

const NOTIF_ICON: Record<NotifIcon, LucideIcon> = {
  bell: Bell,
  file: FileText,
  message: MessageCircle,
  calendar: CalendarDays,
  users: Users,
  check: Check,
};

const mapDbRoleToRole = (dbRole: string): Role | null => {
  const normalized = dbRole.trim().toLowerCase();
  if (normalized === "estudiante") return "student";
  if (normalized === "preparador") return "prep";
  if (normalized === "profesor" || normalized === "tutor") return "tutor";
  if (
    normalized === "coordinación" ||
    normalized === "coordinacion" ||
    normalized === "coord"
  )
    return "coord";
  return null;
};

function Root() {
  const system = useColorScheme();
  const [dark, setDark] = useState(system === "dark");
  const c = dark ? DARK : LIGHT;
  const insets = useSafeAreaInsets();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const [role, setRole] = useState<Role | null>(null);
  const [userRoles, setUserRoles] = useState<Role[]>([]);
  const [currentUser, setCurrentUser] = useState<{
    id: number;
    name: string;
    email: string;
  } | null>(null);
  const [tab, setTab] = useState<Tab>("home");
  const [landing, setLanding] = useState(true);
  const [openCourse, setOpenCourse] = useState<string | null>(null);
  const [focusCourse, setFocusCourse] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);

  const [chats, setChats] = useState<ChatMsg[]>([]);
  const [items, setItems] = useState(MATERIAL0);
  const [threads, setThreads] = useState(THREADS0);
  const [events, setEvents] = useState<CalEvent[]>(EVENTS0);
  const [tuts, setTuts] = useState<Tut[]>(TUTS0);
  const [coordCareer, setCoordCareer] = useState("Todas");

  const updateTut = useCallback(
    (id: number, patch: Partial<Tut>) =>
      setTuts((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t))),
    []
  );

  const syncAll = useCallback(async () => {
    const [dbTuts, dbChats, dbMaterials, dbThreads, dbEvents] = await Promise.all([
      fetchTutoriasFromDb(),
      fetchChatMessagesFromDb(),
      fetchMaterialsFromDb(),
      fetchForumThreadsFromDb(),
      fetchCalendarEventsFromDb(),
    ]);
    if (dbTuts.length > 0) setTuts(dbTuts);
    if (dbChats.length > 0) {
      setChats((prev) => {
        const prevSeenMap = new Map<number, string[]>();
        prev.forEach((m) => {
          if (m.seenBy?.length) prevSeenMap.set(m.id, m.seenBy);
        });
        return dbChats.map((m) => ({
          ...m,
          seenBy: Array.from(
            new Set([...(m.seenBy ?? []), ...(prevSeenMap.get(m.id) ?? [])])
          ),
        }));
      });
    }
    if (dbMaterials.length > 0) setItems(dbMaterials);
    if (dbThreads.length > 0) setThreads(dbThreads);
    if (dbEvents.length > 0) setEvents(dbEvents);
  }, []);

  useEffect(() => {
    void syncAll();
  }, [syncAll]);

  useEffect(() => {
    if (!role) return;

    const channel = supabase
      .channel("guiaucab-live-schedule")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tutorias" },
        () => {
          void syncAll();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "eventos_calendario" },
        () => {
          void syncAll();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "inscripciones" },
        () => {
          void syncAll();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "postulaciones_preparador" },
        () => {
          void syncAll();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "mensajes_tutoria" },
        () => {
          void syncAll();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "materiales" },
        () => {
          void syncAll();
        }
      )
      .subscribe();

    const appStateSub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void syncAll();
      }
    });

    return () => {
      appStateSub.remove();
      void supabase.removeChannel(channel);
    };
  }, [role, syncAll]);

  const activeName = role ? currentUser?.name ?? ROLES[role].name : "";

  const courses = useMemo(
    () =>
      role === "student"
        ? studentCourses(
            tuts,
            currentUser?.id ? String(currentUser.id) : undefined,
            activeName
          )
        : role
        ? [...new Set(staffTuts(tuts, activeName).map((t) => t.name))]
        : [],
    [tuts, role, activeName, currentUser?.id]
  );

  const [profiles, setProfiles] = useState<Record<Role, Profile>>(() => {
    return (Object.keys(ROLES) as Role[]).reduce((acc, r) => {
      acc[r] = {
        name: ROLES[r].name,
        email: "",
        phone: "",
        bio: ROLES[r].blurb,
      };
      return acc;
    }, {} as Record<Role, Profile>);
  });

  useEffect(() => {
    setOpenCourse(null);
  }, [tab, role]);

  const goTab = useCallback(
    (t: Tab) => {
      setFocusCourse(null);
      setNotifOpen(false);
      setTab(t);
      if (t === "tutorias" || t === "agenda" || t === "courses" || t === "enrolled") {
        void syncAll();
      }
    },
    [syncAll]
  );

  const enter = (r: Role) => {
    setRole(r);
    setTab("home");
    setNotifOpen(false);
  };

  const logout = () => {
    setRole(null);
    setUserRoles([]);
    setCurrentUser(null);
    setOpenCourse(null);
    setFocusCourse(null);
    setLanding(false);
    setNotifOpen(false);
  };

  const handleLoginSuccess = async ({ usuario, roles }: LoginPayload) => {
    const mapped = roles
      .map(mapDbRoleToRole)
      .filter((r): r is Role => r !== null);

    if (mapped.length === 0) {
      toast("Este correo no tiene roles asignados");
      return;
    }

    const dbUserId = Number((usuario as any).id_usuario ?? (usuario as any).id ?? 1);
    setCurrentUser({
      id: dbUserId,
      name: usuario.nombre,
      email: usuario.correo,
    });

    setUserRoles(mapped);
    const initialRole: Role = mapped.includes("student") ? "student" : mapped[0];

    setProfiles((prev) => {
      const next = { ...prev };
      mapped.forEach((r) => {
        next[r] = {
          ...next[r],
          name: usuario.nombre,
          email: usuario.correo,
          bio: (usuario as any).bio ?? next[r].bio,
          photo: (usuario as any).foto_url ?? next[r].photo,
        };
      });
      return next;
    });

    enter(initialRole);
    await syncAll();
  };

  const hasDualRole = userRoles.includes("student") && userRoles.includes("prep");
  const otherRole: Role = role === "student" ? "prep" : "student";
  const switchRole = (r: Role) => {
    if (!userRoles.includes(r)) return;
    enter(r);
    void syncAll();
    toast(`Ahora ves la app como ${ROLES[r].label}`);
  };

  const theme = { dark, toggle: () => setDark((d) => !d), c };

  let body: React.ReactNode;
  if (!role) {
    body = landing ? (
      <Landing onStart={() => setLanding(false)} />
    ) : (
      <Login onLoginSuccess={handleLoginSuccess} onBack={() => setLanding(true)} />
    );
  } else {
    const pill =
      role === "tutor"
        ? { bg: "#2a73c5", fg: "#fff" }
        : role === "prep"
        ? { bg: c.primary, fg: c.primaryFg }
        : role === "coord"
        ? { bg: dark ? "#475569" : "#334155", fg: "#fff" }
        : { bg: c.accent, fg: c.accentFg };
    const circle = {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: "center" as const,
      justifyContent: "center" as const,
    };
    body = (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <Row
          gap={12}
          style={{
            paddingHorizontal: 20,
            paddingTop: insets.top + 12,
            paddingBottom: 12,
            zIndex: 20,
          }}
        >
          <Logo variant="mark" width={44} />
          <View style={{ flex: 1 }}>
            <Txt size={15} weight="700">
              GuiaUCAB
            </Txt>
            <View
              style={{
                alignSelf: "flex-start",
                marginTop: 2,
                backgroundColor: pill.bg,
                borderRadius: 99,
                paddingHorizontal: 10,
                paddingVertical: 2,
              }}
            >
              <Text style={{ color: pill.fg, fontSize: 11.5, fontWeight: "600" }}>
                {ROLES[role].label}
              </Text>
            </View>
          </View>
          <Pressable
            onPress={() => setNotifOpen(!notifOpen)}
            accessibilityLabel="Notificaciones"
            style={circle}
          >
            <Bell size={18} color={c.fg} />
            <View
              style={{
                position: "absolute",
                top: 6,
                right: 6,
                width: 10,
                height: 10,
                borderRadius: 5,
                backgroundColor: c.accent,
                borderWidth: 2,
                borderColor: c.card,
              }}
            />
          </Pressable>
          <Pressable
            onPress={() => {
              goTab("profile");
              setNotifOpen(false);
            }}
            accessibilityLabel="Editar perfil"
            style={[
              circle,
              tab === "profile" && { backgroundColor: c.accent, borderColor: c.accent },
            ]}
          >
            <User size={18} color={tab === "profile" ? c.accentFg : c.fg} />
          </Pressable>
          <Pressable
            onPress={logout}
            accessibilityLabel="Cerrar sesión"
            style={circle}
          >
            <LogOut size={18} color={c.fg} />
          </Pressable>
        </Row>

        {notifOpen && (
          <>
            <Pressable
              onPress={() => setNotifOpen(false)}
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: 0,
                right: 0,
                zIndex: 25,
              }}
            />
            <View
              style={{
                position: "absolute",
                right: 20,
                top: insets.top + 68,
                width: 300,
                zIndex: 30,
                backgroundColor: c.card,
                borderRadius: 24,
                borderWidth: 1,
                borderColor: c.border,
                padding: 8,
                shadowColor: "#000",
                shadowOpacity: 0.2,
                shadowRadius: 16,
                elevation: 10,
              }}
            >
              <Text
                style={{
                  paddingHorizontal: 12,
                  paddingTop: 8,
                  paddingBottom: 4,
                  color: c.mutedFg,
                  fontSize: 12,
                  letterSpacing: 1,
                  textTransform: "uppercase",
                }}
              >
                Notificaciones
              </Text>
              {NOTIFS[role].map((n, i) => {
                const I = NOTIF_ICON[n.icon];
                return (
                  <Row key={i} gap={12} style={{ padding: 12, alignItems: "flex-start" }}>
                    <View
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 12,
                        backgroundColor: c.secondary,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <I size={16} color={c.secondaryFg} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Txt size={13.5} weight="600">
                        {n.t}
                      </Txt>
                      <Txt size={12} muted>
                        {n.d}
                      </Txt>
                    </View>
                  </Row>
                );
              })}
            </View>
          </>
        )}

        <ScrollView
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 8,
            paddingBottom: 120 + insets.bottom,
          }}
        >
          <ScrollCtx.Provider
            value={{ toTop: () => scroll.current?.scrollTo({ y: 0, animated: true }) }}
          >
            {openCourse ? (
              <CourseDetail
                role={role}
                name={profiles[role].name}
                userId={currentUser?.id}
                course={openCourse}
                tuts={tuts}
                update={updateTut}
                events={events.filter(
                  (e) => e.kind !== "personal" || role === "student"
                )}
                onBack={() => setOpenCourse(null)}
                go={(t) => {
                  setFocusCourse(t === "material" || t === "forum" ? openCourse : null);
                  setOpenCourse(null);
                  setTab(t);
                }}
              />
            ) : (
              <>
                {tab === "home" && role === "coord" && (
                  <CoordHome
                    name={profiles[role].name}
                    tuts={tuts}
                    career={coordCareer}
                    setCareer={setCoordCareer}
                    go={setTab}
                  />
                )}
                {tab === "home" && role !== "coord" && (
                  <HomeView
                    role={role}
                    go={goTab}
                    tuts={tuts}
                    onSwitch={hasDualRole ? () => switchRole(otherRole) : undefined}
                    items={items}
                    threads={threads}
                    name={profiles[role].name}
                    courses={courses}
                    events={events}
                  />
                )}
                {tab === "material" && role !== "coord" && (
                  <MaterialView
                    key={focusCourse ?? "all"}
                    initialCourse={focusCourse ?? undefined}
                    role={role}
                    items={items}
                    setItems={setItems}
                    courses={courses}
                    currentUserName={profiles[role].name}
                    onSync={syncAll}
                  />
                )}
                {tab === "forum" && role !== "coord" && (
                  <ForumView
                    key={focusCourse ?? "all"}
                    initialCourse={focusCourse ?? undefined}
                    role={role}
                    threads={threads}
                    setThreads={setThreads}
                    courses={courses}
                    currentUserId={currentUser?.id ?? 1}
                    currentUserName={profiles[role].name}
                    onSync={syncAll}
                  />
                )}
                {tab === "agenda" && role !== "coord" && (
                  <CalendarView
                    role={role}
                    name={profiles[role].name}
                    events={events}
                    setEvents={setEvents}
                    courses={courses}
                    currentUserId={currentUser?.id}
                    onSync={syncAll}
                  />
                )}
                {tab === "profile" && (
                  <ProfileView
                    key={role}
                    role={role}
                    profile={profiles[role]}
                    userId={currentUser?.id}
                    onSave={(p) =>
                      setProfiles(
                        hasDualRole
                          ? {
                              ...profiles,
                              [role]: p,
                              [otherRole]: {
                                ...profiles[otherRole],
                                bio: p.bio,
                                photo: p.photo,
                              },
                            }
                          : { ...profiles, [role]: p }
                      )
                    }
                    onSwitch={hasDualRole ? switchRole : undefined}
                    onLogout={logout}
                    onHome={() => goTab("home")}
                    onSync={syncAll}
                  />
                )}
                {tab === "tutorias" && role === "student" && (
                  <StudentTutorias
                    tuts={tuts}
                    update={updateTut}
                    chats={chats}
                    setChats={setChats}
                    currentUserId={currentUser?.id ?? 1}
                    currentUserName={profiles[role].name}
                    onSync={syncAll}
                  />
                )}
                {tab === "tutorias" && (role === "tutor" || role === "prep") && (
                  <StaffTutorias
                    name={profiles[role].name}
                    tuts={tuts}
                    update={updateTut}
                    canMark={role === "prep"}
                    onSync={syncAll}
                    extra={
                      role === "prep"
                        ? (t) => (
                            <>
                              <LastMinute
                                t={t}
                                tuts={tuts}
                                events={events}
                                setEvents={setEvents}
                                role="prep"
                                name={profiles[role].name}
                                currentUserId={currentUser?.id ?? 1}
                                onSync={syncAll}
                              />
                              <TutorChat
                                t={t}
                                msgs={chats}
                                setMsgs={setChats}
                                as="prep"
                                name={profiles[role].name}
                                userId={currentUser?.id ?? 1}
                                onSync={syncAll}
                              />
                            </>
                          )
                        : undefined
                    }
                  />
                )}
                {tab === "enrolled" && role === "coord" && (
                  <CoordEnrolled
                    tuts={tuts}
                    career={coordCareer}
                    setCareer={setCoordCareer}
                  />
                )}
                {tab === "courses" && role === "coord" && (
                  <CoordTutorias
                    tuts={tuts}
                    setTuts={setTuts}
                    update={updateTut}
                    career={coordCareer}
                    setCareer={setCoordCareer}
                    onSync={syncAll}
                  />
                )}
              </>
            )}
          </ScrollCtx.Provider>
        </ScrollView>

        <View
          style={{
            position: "absolute",
            left: 16,
            right: 16,
            bottom: insets.bottom + 12,
            zIndex: 20,
            borderRadius: 99,
            backgroundColor: c.nav,
            padding: 6,
            flexDirection: "row",
            shadowColor: "#000",
            shadowOpacity: 0.3,
            shadowRadius: 12,
            elevation: 12,
          }}
        >
          {NAV[role].map((n) => {
            const on = tab === n.id;
            return (
              <Pressable
                key={n.id}
                onPress={() => {
                  setOpenCourse(null);
                  setFocusCourse(null);
                  goTab(n.id);
                }}
                accessibilityState={{ selected: on }}
                accessibilityLabel={n.label}
                style={{
                  flex: on ? 2 : 1,
                  height: 48,
                  borderRadius: 24,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  backgroundColor: on ? c.accent : "transparent",
                }}
              >
                <n.icon
                  size={19}
                  color={on ? c.accentFg : "rgba(255,255,255,0.7)"}
                />
                {on && (
                  <Text
                    numberOfLines={1}
                    style={{ color: c.accentFg, fontSize: 13, fontWeight: "600" }}
                  >
                    {n.label}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }

  return (
    <ThemeContext.Provider value={theme}>
      <CourseOpenContext.Provider value={setOpenCourse}>
        <StatusBar style={dark ? "light" : "dark"} />
        {body}
        <ToastHost />
      </CourseOpenContext.Provider>
    </ThemeContext.Provider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Root />
    </SafeAreaProvider>
  );
}