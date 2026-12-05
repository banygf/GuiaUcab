import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
  useColorScheme,
} from "react-native";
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
import { useNotificaciones, type Notificacion } from "./src/notificaciones";
import {
  EVENTS0,
  MATERIAL0,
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

const getNotifIcon = (n: Notificacion): LucideIcon => {
  const txt = `${n.titulo} ${n.detalle}`.toLowerCase();
  if (
    txt.includes("foro") ||
    txt.includes("mensaje") ||
    txt.includes("duda") ||
    txt.includes("chat")
  ) {
    return NOTIF_ICON.message;
  }
  if (
    txt.includes("material") ||
    txt.includes("guía") ||
    txt.includes("guia") ||
    txt.includes("resumen")
  ) {
    return NOTIF_ICON.file;
  }
  if (
    txt.includes("calendario") ||
    txt.includes("sesión") ||
    txt.includes("sesion") ||
    txt.includes("horario") ||
    txt.includes("recordatorio")
  ) {
    return NOTIF_ICON.calendar;
  }
  if (
    txt.includes("inscripci") ||
    txt.includes("postulaci") ||
    txt.includes("sección") ||
    txt.includes("seccion")
  ) {
    return NOTIF_ICON.users;
  }
  if (txt.includes("aprob") || txt.includes("asistencia") || txt.includes("complet")) {
    return NOTIF_ICON.check;
  }
  return NOTIF_ICON.bell;
};

const getNotifCourse = (n: Notificacion, allTuts: Tut[]): string | null => {
  const txt = `${n.titulo} ${n.detalle}`.toLowerCase();
  const sortedNames = [...new Set(allTuts.map((t) => t.name))].sort(
    (a, b) => b.length - a.length
  );
  for (const courseName of sortedNames) {
    if (txt.includes(courseName.toLowerCase())) {
      return courseName;
    }
  }
  return null;
};

const getNotifTargetTab = (n: Notificacion, currentRole: Role): Tab | null => {
  const txt = `${n.titulo} ${n.detalle}`.toLowerCase();

  if (currentRole === "coord") {
    if (txt.includes("inscripci") || txt.includes("inscrit")) return "enrolled";
    return "courses";
  }

  if (txt.includes("material") || txt.includes("guía") || txt.includes("guia")) {
    return "material";
  }
  if (txt.includes("foro") || txt.includes("duda") || txt.includes("respuesta")) {
    return "forum";
  }
  if (
    txt.includes("calendario") ||
    txt.includes("horario") ||
    txt.includes("recordatorio") ||
    txt.includes("exprés") ||
    txt.includes("expres")
  ) {
    return "agenda";
  }
  if (
    txt.includes("tutor") ||
    txt.includes("chat") ||
    txt.includes("mensaje") ||
    txt.includes("postulaci") ||
    txt.includes("inscripci") ||
    txt.includes("asistencia")
  ) {
    return "tutorias";
  }
  return null;
};

const mapDbRoleToRole = (dbRole: string): Role | null => {
  const normalized = dbRole.trim().toLowerCase();
  if (normalized === "estudiante" || normalized === "student") return "student";
  if (normalized === "preparador" || normalized === "prep") return "prep";
  if (normalized === "profesor" || normalized === "tutor") return "tutor";
  if (
    normalized === "coordinación" ||
    normalized === "coordinacion" ||
    normalized === "coord"
  ) {
    return "coord";
  }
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
  const [refreshing, setRefreshing] = useState(false);

  const {
    notificaciones,
    noLeidas,
    tieneSinLeer,
    recargar: recargarNotifs,
    marcarComoLeida,
    marcarTodasComoLeidas,
  } = useNotificaciones(currentUser?.id);

  const [chats, setChats] = useState<ChatMsg[]>([]);
  const [items, setItems] = useState(MATERIAL0);
  const [threads, setThreads] = useState(THREADS0);
  const [events, setEvents] = useState<CalEvent[]>(EVENTS0);
  const [tuts, setTuts] = useState<Tut[]>(TUTS0);
  const [coordCareer, setCoordCareer] = useState("Todas");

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

  const updateTut = useCallback(
    (id: number, patch: Partial<Tut>) =>
      setTuts((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t))),
    []
  );

  const syncAll = useCallback(async () => {
    const results = await Promise.allSettled([
      fetchTutoriasFromDb(),
      fetchChatMessagesFromDb(),
      fetchMaterialsFromDb(),
      fetchForumThreadsFromDb(),
      fetchCalendarEventsFromDb(),
    ]);

    const [tutsRes, chatsRes, matsRes, threadsRes, eventsRes] = results;

    if (tutsRes.status === "fulfilled" && tutsRes.value.length > 0) {
      setTuts(tutsRes.value);
    }

    if (chatsRes.status === "fulfilled" && chatsRes.value.length > 0) {
      const dbChats = chatsRes.value;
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

    if (matsRes.status === "fulfilled" && matsRes.value.length > 0) {
      setItems(matsRes.value);
    }

    if (threadsRes.status === "fulfilled" && threadsRes.value.length > 0) {
      setThreads(threadsRes.value);
    }

    if (eventsRes.status === "fulfilled" && eventsRes.value.length > 0) {
      setEvents(eventsRes.value);
    }
  }, []);

  const enter = useCallback((r: Role) => {
    setRole(r);
    setTab("home");
    setOpenCourse(null);
    setFocusCourse(null);
    setNotifOpen(false);
  }, []);

  const handleLoginSuccess = useCallback(
    async ({ usuario, roles }: LoginPayload) => {
      const mapped = Array.from(
        new Set(roles.map(mapDbRoleToRole).filter((r): r is Role => r !== null))
      );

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

      setLanding(false);
      enter(initialRole);
      await syncAll();
    },
    [enter, syncAll]
  );

  // Restaurar sesión activa de Supabase al abrir la app
  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        const email = session?.user?.email?.trim().toLowerCase();
        if (!email || !active) return;

        const { data: usuario } = await supabase
          .from("usuarios")
          .select("*")
          .eq("correo", email)
          .maybeSingle();

        if (!usuario || !active) return;

        const userId = Number((usuario as any).id_usuario ?? (usuario as any).id);
        let roleNames: string[] = [];

        if (!Number.isNaN(userId)) {
          const { data: ur } = await supabase
            .from("usuario_roles")
            .select("roles(nombre_rol)")
            .eq("id_usuario", userId);

          if (ur && ur.length > 0) {
            roleNames = ur
              .map((row: any) =>
                Array.isArray(row.roles) ? row.roles[0]?.nombre_rol : row.roles?.nombre_rol
              )
              .filter((x): x is string => typeof x === "string" && x.length > 0);
          }
        }

        if (roleNames.length === 0 && typeof (usuario as any).rol === "string") {
          roleNames = [(usuario as any).rol];
        }

        if (roleNames.length > 0 && active) {
          await handleLoginSuccess({ usuario, roles: roleNames });
        }
      } catch {
        // Si falla la restauración silenciosa, el usuario inicia sesión normalmente
      }
    };

    void restoreSession();
    return () => {
      active = false;
    };
  }, [handleLoginSuccess]);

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
        void recargarNotifs();
      }
    });

    return () => {
      appStateSub.remove();
      void supabase.removeChannel(channel);
    };
  }, [role, syncAll, recargarNotifs]);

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

  const goTab = useCallback(
    (t: Tab, course?: string) => {
      setOpenCourse(null);
      setFocusCourse(course ?? null);
      setNotifOpen(false);
      setTab(t);
      if (
        t === "tutorias" ||
        t === "agenda" ||
        t === "courses" ||
        t === "enrolled" ||
        t === "forum" ||
        t === "material"
      ) {
        void syncAll();
      }
    },
    [syncAll]
  );

  const openCourseDirectly = useCallback(
    (courseName: string) => {
      setNotifOpen(false);
      setFocusCourse(null);
      setTab("tutorias");
      setOpenCourse(courseName);
      scroll.current?.scrollTo({ y: 0, animated: false });
      void syncAll();
    },
    [syncAll]
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([syncAll(), recargarNotifs()]);
    } finally {
      setRefreshing(false);
    }
  }, [syncAll, recargarNotifs]);

  const logout = () => {
    void supabase.auth.signOut();
    setRole(null);
    setUserRoles([]);
    setCurrentUser(null);
    setTab("home");
    setOpenCourse(null);
    setFocusCourse(null);
    setLanding(false);
    setNotifOpen(false);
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
            onPress={() => {
              const next = !notifOpen;
              setNotifOpen(next);
              if (next) void recargarNotifs();
            }}
            accessibilityLabel={
              tieneSinLeer
                ? `Notificaciones, ${noLeidas} sin leer`
                : "Notificaciones"
            }
            style={circle}
          >
            <Bell size={18} color={c.fg} />
            {tieneSinLeer && (
              <View
                style={{
                  position: "absolute",
                  top: -2,
                  right: -2,
                  minWidth: 18,
                  height: 18,
                  borderRadius: 9,
                  backgroundColor: "#EF4444",
                  borderWidth: 2,
                  borderColor: c.card,
                  alignItems: "center",
                  justifyContent: "center",
                  paddingHorizontal: 3,
                }}
              >
                <Text style={{ color: "#FFFFFF", fontSize: 9.5, fontWeight: "700" }}>
                  {noLeidas > 9 ? "9+" : noLeidas}
                </Text>
              </View>
            )}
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
                width: 310,
                maxHeight: 380,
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
              <Row
                style={{
                  justifyContent: "space-between",
                  paddingHorizontal: 12,
                  paddingTop: 8,
                  paddingBottom: 6,
                }}
              >
                <Text
                  style={{
                    color: c.mutedFg,
                    fontSize: 12,
                    letterSpacing: 1,
                    textTransform: "uppercase",
                  }}
                >
                  Notificaciones {tieneSinLeer ? `(${noLeidas})` : ""}
                </Text>
                {tieneSinLeer && (
                  <Pressable onPress={() => void marcarTodasComoLeidas()}>
                    <Text
                      style={{
                        color: c.primary,
                        fontSize: 11.5,
                        fontWeight: "600",
                      }}
                    >
                      Marcar leídas
                    </Text>
                  </Pressable>
                )}
              </Row>

              <ScrollView style={{ maxHeight: 310 }} showsVerticalScrollIndicator={false}>
                {notificaciones.length === 0 ? (
                  <View style={{ padding: 16, alignItems: "center" }}>
                    <Txt size={13} muted>
                      No tienes notificaciones por ahora
                    </Txt>
                  </View>
                ) : (
                  notificaciones.map((n) => {
                    const I = getNotifIcon(n);
                    const sinLeer = !n.leida;
                    const targetCourse = getNotifCourse(n, tuts);
                    const targetTab = getNotifTargetTab(n, role);
                    return (
                      <Pressable
                        key={n.id_notificacion}
                        onPress={() => {
                          if (sinLeer) void marcarComoLeida(n.id_notificacion);
                          if (targetCourse && role !== "coord") {
                            openCourseDirectly(targetCourse);
                          } else if (targetTab) {
                            goTab(targetTab);
                          } else {
                            setNotifOpen(false);
                          }
                        }}
                        style={{
                          borderRadius: 16,
                          backgroundColor: sinLeer
                            ? dark
                              ? "rgba(255,255,255,0.06)"
                              : "rgba(42,115,197,0.08)"
                            : "transparent",
                          marginBottom: 4,
                        }}
                      >
                        <Row gap={12} style={{ padding: 12, alignItems: "flex-start" }}>
                          <View
                            style={{
                              width: 36,
                              height: 36,
                              borderRadius: 12,
                              backgroundColor: sinLeer ? c.primary : c.secondary,
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <I
                              size={16}
                              color={sinLeer ? c.primaryFg : c.secondaryFg}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Row gap={6} style={{ alignItems: "center" }}>
                              <Txt
                                size={13.5}
                                weight={sinLeer ? "700" : "600"}
                                style={{ flex: 1 }}
                              >
                                {n.titulo}
                              </Txt>
                              {sinLeer && (
                                <View
                                  style={{
                                    width: 8,
                                    height: 8,
                                    borderRadius: 4,
                                    backgroundColor: "#EF4444",
                                  }}
                                />
                              )}
                            </Row>
                            <Txt size={12} muted>
                              {n.detalle}
                            </Txt>
                          </View>
                        </Row>
                      </Pressable>
                    );
                  })
                )}
              </ScrollView>
            </View>
          </>
        )}

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            ref={scroll}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => void onRefresh()}
                tintColor={c.primary}
                colors={[c.primary]}
              />
            }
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
                      onSave={(p) => {
                        setCurrentUser((prev) =>
                          prev ? { ...prev, name: p.name } : prev
                        );
                        setProfiles((prev) =>
                          hasDualRole
                            ? {
                                ...prev,
                                [role]: p,
                                [otherRole]: {
                                  ...prev[otherRole],
                                  name: p.name,
                                  bio: p.bio,
                                  photo: p.photo,
                                },
                              }
                            : { ...prev, [role]: p }
                        );
                      }}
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
                      canMark={role === "prep" || role === "tutor"}
                      onSync={syncAll}
                      extra={(t) => (
                        <>
                          <LastMinute
                            t={t}
                            tuts={tuts}
                            events={events}
                            setEvents={setEvents}
                            role={role}
                            name={profiles[role].name}
                            currentUserId={currentUser?.id ?? 1}
                            onSync={syncAll}
                          />
                          {role === "prep" && (
                            <TutorChat
                              t={t}
                              msgs={chats}
                              setMsgs={setChats}
                              as="prep"
                              name={profiles[role].name}
                              userId={currentUser?.id ?? 1}
                              onSync={syncAll}
                            />
                          )}
                        </>
                      )}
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
        </KeyboardAvoidingView>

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