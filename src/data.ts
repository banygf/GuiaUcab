/* Datos, tipos y lógica pura de GuiaUCAB. */
export const SEM = "Sep/Ene 26-27";
export const SEMESTERS = [SEM, "Mar/Jul 25-26"];
export const COMMON = "Materias comunes";
export const CAREERS = [
  "Ing. Informática",
  "Ing. Civil",
  "Ing. Industrial",
  "Comunicación Social",
  "Administración",
  "Contaduría",
  "Derecho",
  COMMON,
];

export const ME = { name: "", id: "", career: "" };
export const TUTOR_NAME = "";
export const PREP_NAME = "";

export const COMMON_SUBJECTS = [
  "Competencia Textual",
  "Innovación y Emprendimiento",
  "Identidad y Liderazgo I",
  "Identidad y Liderazgo II",
  "Identidad, Liderazgo y Compromiso I",
  "Identidad, Liderazgo y Compromiso II",
  "Ecología, Ambiente y Sustentabilidad",
];

export const isCommonCourse = (name: string, career?: string) => {
  if (career === COMMON || career === "Materia común") return true;
  const n = name.trim().toLowerCase();
  if (
    n.includes("cálculo") ||
    n.includes("calculo") ||
    n.includes("álgebra") ||
    n.includes("algebra") ||
    n.includes("matemática") ||
    n.includes("matematica")
  ) {
    return false;
  }
  return COMMON_SUBJECTS.some((s) => s.toLowerCase() === n);
};

export const CATALOG: Record<string, { name: string; code: string }[]> = {
  "Ing. Informática": [
    { name: "Cálculo I", code: "MAT-101" },
    { name: "Cálculo II", code: "MAT-102" },
    { name: "Cálculo Diferencial", code: "MAT-111" },
    { name: "Cálculo Integral", code: "MAT-112" },
    { name: "Cálculo Vectorial", code: "MAT-211" },
    { name: "Matemáticas Discretas", code: "MAT-120" },
    { name: "Lógica", code: "INF-110" },
    { name: "Algoritmos y Programación", code: "INF-120" },
    { name: "Programación I", code: "INF-101" },
    { name: "Programación Orientada a Objetos", code: "INF-210" },
    { name: "Probabilidad y Estadística", code: "EST-210" },
    { name: "Ingeniería Económica", code: "ECO-220" },
    { name: "Física I", code: "FIS-101" },
    { name: "Física General", code: "FIS-110" },
    { name: "Álgebra Lineal", code: "MAT-201" },
  ],
  "Ing. Civil": [
    { name: "Cálculo I", code: "MAT-101" },
    { name: "Física General", code: "FIS-110" },
    { name: "Estática", code: "CIV-201" },
  ],
  "Ing. Industrial": [
    { name: "Cálculo I", code: "MAT-101" },
    { name: "Álgebra Lineal", code: "MAT-201" },
    { name: "Investigación de Operaciones I", code: "IND-301" },
    { name: "Química General", code: "QUI-100" },
  ],
  "Comunicación Social": [
    { name: "Teoría de la Comunicación", code: "COM-301" },
    { name: "Redacción", code: "COM-110" },
    { name: "Fotografía", code: "COM-120" },
  ],
  "Administración": [
    { name: "Principios de Gerencia", code: "ADM-101" },
    { name: "Matemática Financiera", code: "ADM-110" },
    { name: "Contabilidad General I", code: "CON-101" },
    { name: "Economía", code: "ECO-100" },
  ],
  "Contaduría": [
    { name: "Contabilidad General I", code: "CON-101" },
    { name: "Costos", code: "CON-210" },
    { name: "Matemática Financiera", code: "ADM-110" },
  ],
  "Derecho": [
    { name: "Introducción al Derecho", code: "DER-101" },
    { name: "Derecho Civil I", code: "DER-210" },
    { name: "Derecho Constitucional", code: "DER-220" },
  ],
  [COMMON]: [
    { name: "Competencia Textual", code: "COM-101" },
    { name: "Innovación y Emprendimiento", code: "INE-100" },
    { name: "Identidad y Liderazgo I", code: "COM-102" },
    { name: "Identidad y Liderazgo II", code: "COM-201" },
    { name: "Identidad, Liderazgo y Compromiso I", code: "COM-103" },
    { name: "Identidad, Liderazgo y Compromiso II", code: "COM-203" },
    { name: "Ecología, Ambiente y Sustentabilidad", code: "COM-202" },
  ],
};

/** Normaliza cualquier salón al formato estándar "Aula AR-10" / "Aula A4-22". */
export const formatRoom = (room?: string | null) => {
  if (!room) return "";
  const clean = room.trim().replace(/^aula\s+/i, "").toUpperCase();
  return /^(AR|A4)-\d{2}$/.test(clean) ? `Aula ${clean}` : room.trim();
};

// Aulas: edificios AR y A4; piso 1 = 10–18, piso 2 = 20–28, piso 3 = 30–38.
const FLOORS = [
  { n: 1, from: 10 },
  { n: 2, from: 20 },
  { n: 3, from: 30 },
];
const BUILDINGS = ["AR", "A4"];
export const ROOM_GROUPS = BUILDINGS.flatMap((b) =>
  FLOORS.map((f) => ({
    label: `${b} · Piso ${f.n}`,
    rooms: Array.from({ length: 9 }, (_, i) => `Aula ${b}-${f.from + i}`),
  }))
);
export const DAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"];
export const HOURS = [
  "8:00 – 9:30 a. m.",
  "10:00 – 11:30 a. m.",
  "2:00 – 3:30 p. m.",
  "3:00 – 4:30 p. m.",
  "5:00 – 6:30 p. m.",
];

export const PROFS: string[] = [
  "Christian Metri",
  "Prof. Carlos Mendoza",
  "Prof. Franklin Bello",
  "Prof. Sara Bianco",
  "Prof. Elena Rojas",
  "Prof. Ricardo Navarro",
  "Prof. Patricia Lugo",
  "Prof. Laura Villalobos",
  "Prof. Héctor Zambrano",
  "Prof. Carmen Escalona",
  "Prof. Andrés Castellanos",
];

export const PREPS: string[] = [
  "Albany Gimón",
  "Andrés Herrera",
  "Gabriel Gutiérrez",
  "Sofía Delgado",
  "Mateo Villarroel",
  "Lucía Barreto",
  "María García",
];

export const SUGGESTED = [
  "Proyector",
  "Pizarra y marcadores",
  "Guías impresas",
  "Laptops",
  "Calculadoras",
];

export type Stu = { name: string; id: string };
export type Enrolled = Stu & { date: string };
export type Meet = { id: number; date: string; present: string[]; summary: string };
export type Tut = {
  id: number;
  name: string;
  code: string;
  career: string;
  sem: string;
  cap: number;
  enrolled: Enrolled[];
  applicants: Stu[];
  tutor: string | null;
  prep: string | null;
  room: string;
  day: string;
  hour: string;
  materials: string[];
  meets: Meet[];
  topics: { t: string; done: boolean }[];
};
export type UpdateTut = (id: number, patch: Partial<Tut>) => void;

export const base = {
  applicants: [],
  tutor: null,
  prep: null,
  room: "",
  day: "",
  hour: "",
  materials: [],
  meets: [],
  topics: [],
  sem: SEM,
};

export const TUTS0: Tut[] = [];

export const sched = (t: Tut) => (t.day ? `${t.day} · ${t.hour}` : "");
export const attendance = (t: Tut) => {
  const total = t.meets.length * t.enrolled.length;
  return total
    ? Math.round((t.meets.reduce((a, m) => a + m.present.length, 0) / total) * 100)
    : 0;
};
export const staffTuts = (tuts: Tut[], name: string) =>
  tuts.filter((t) => t.sem === SEM && (t.tutor === name || t.prep === name));

export const studentCourses = (tuts: Tut[], studentId?: string, studentName?: string) => {
  if (!studentId && !studentName) return [];
  return [
    ...new Set(
      tuts
        .filter(
          (t) =>
            t.sem === SEM &&
            t.enrolled.some(
              (e) =>
                (studentId && String(e.id) === String(studentId)) ||
                (studentName && e.name === studentName)
            )
        )
        .map((t) => t.name)
    ),
  ];
};

export const inScope = (t: Tut, career: string, sem: string) =>
  t.sem === sem && (career === "Todas" || t.career === career);

export type R = "student" | "tutor" | "prep" | "coord";
export type CalKind = "evaluacion" | "tutoria" | "personal";
export type CalEvent = {
  id: number;
  kind: CalKind;
  title: string;
  course: string;
  date: string;
  time?: string;
  place?: string;
  by: R;
  byName: string;
  confirmed: boolean;
  remind?: boolean;
  lastMinute?: boolean;
};

/* Fecha real de hoy (a medianoche). */
export const TODAY = (() => {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
})();
export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
export const parse = (s: string) => {
  const parts = s.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return new Date(TODAY);
  const [y, m, d] = parts;
  return new Date(y, m - 1, d);
};
export const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];
export const DOW = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
export const fmtDate = (s: string) => {
  const d = parse(s);
  return `${DOW[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
};
export const daysFrom = (s: string) =>
  Math.round((parse(s).getTime() - TODAY.getTime()) / 86400000);
export const when = (s: string) => {
  const n = daysFrom(s);
  return n === 0 ? "Hoy" : n === 1 ? "Mañana" : n < 0 ? "Pasó" : `En ${n} días`;
};

export const KIND: Record<
  CalKind,
  { label: string; bg: string; fg: string; dot: string }
> = {
  evaluacion: { label: "Evaluación", bg: "#fbeec7", fg: "#6b4a00", dot: "#f2c14e" },
  tutoria: { label: "Tutoría", bg: "#e1f1e6", fg: "#1c5a33", dot: "#23703e" },
  personal: { label: "Personal", bg: "#e8efeb", fg: "#3d4d44", dot: "#8a948f" },
};
export const PLURAL: Record<CalKind, string> = {
  evaluacion: "Evaluaciones",
  tutoria: "Tutorías",
  personal: "Personal",
};
/** Qué tipos de entrada puede crear cada rol. */
export const ALLOWED: Record<R, CalKind[]> = {
  student: ["personal", "evaluacion"],
  tutor: ["evaluacion"],
  prep: ["tutoria"],
  coord: [],
};

export const inDays = (n: number) => {
  const d = new Date(TODAY);
  d.setDate(d.getDate() + n);
  return iso(d);
};

export const EVENTS0: CalEvent[] = [];

export const visible = (e: CalEvent, role: R, courses: string[], userName?: string) =>
  e.kind === "personal"
    ? role === "student" && (!userName || e.byName === userName)
    : courses.includes(e.course);

export const canEdit = (e: CalEvent, role: R, userName?: string) => {
  if (role === "student")
    return e.by === "student" && (!userName || e.byName === userName);
  if (role === "tutor") return e.kind === "evaluacion";
  if (role === "prep") return e.kind === "tutoria";
  return false;
};

export const shown = (list: CalEvent[]) =>
  list.filter(
    (e) =>
      e.confirmed ||
      !list.some(
        (o) =>
          o.confirmed &&
          o.kind === "evaluacion" &&
          o.course === e.course &&
          o.date === e.date
      )
  );

export function nextTutoria(events: CalEvent[], courses: string[]) {
  return events
    .filter(
      (e) => e.kind === "tutoria" && courses.includes(e.course) && daysFrom(e.date) >= 0
    )
    .sort((a, b) => a.date.localeCompare(b.date))[0];
}
export function upcomingEvals(events: CalEvent[], courses: string[]) {
  return shown(
    events.filter(
      (e) =>
        e.kind === "evaluacion" && courses.includes(e.course) && daysFrom(e.date) >= 0
    )
  ).sort((a, b) => a.date.localeCompare(b.date));
}

export const to24 = (h: number, mer?: string) =>
  mer === "p" ? (h % 12) + 12 : mer === "a" ? h % 12 : h;
export const hhmm = (h: number, m: number) =>
  `${String(h).padStart(2, "0")}${String(m).padStart(2, "0")}00`;

export function parseTimes(time?: string): [string, string] | null {
  if (!time) return null;
  const toks = [
    ...time.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(?:([ap])\.?\s*m\.?)?/gi),
  ].filter((m) => m[2] || m[3]);
  if (!toks.length) return null;
  const t1 = toks[0],
    t2 = toks[1];
  const mer2 = t2?.[3]?.toLowerCase();
  const mer1 = t1[3]?.toLowerCase() ?? mer2;
  let h1 = to24(+t1[1], mer1);
  const m1 = +(t1[2] ?? 0);
  let h2 = t2 ? to24(+t2[1], mer2) : h1 + 1;
  const m2 = t2 ? +(t2[2] ?? 0) : m1;
  if (t2 && h2 * 60 + m2 <= h1 * 60 + m1 && !t1[3]) h1 = to24(+t1[1], "a");
  if (h1 > 23 || h2 > 23) return null;
  return [hhmm(h1, m1), hhmm(h2, m2)];
}

const toMinutes = (hhmmStr: string) =>
  Number(hhmmStr.slice(0, 2)) * 60 + Number(hhmmStr.slice(2, 4));

/** Devuelve el rango [inicio, fin) en minutos desde medianoche para un evento. */
export function eventRangeMinutes(time?: string): [number, number] | null {
  const parsed = parseTimes(time);
  if (!parsed) return null;
  const start = toMinutes(parsed[0]);
  let end = toMinutes(parsed[1]);
  if (end <= start) end = start + 60;
  return [start, end];
}

/** Busca si existe otro evento en la misma fecha cuya franja horaria se solape. */
export function findTimeConflict(
  events: CalEvent[],
  candidate: { id?: number; date: string; time?: string }
): CalEvent | null {
  const candRange = eventRangeMinutes(candidate.time);
  if (!candRange) return null;
  const [cStart, cEnd] = candRange;

  return (
    events.find((e) => {
      if (candidate.id !== undefined && e.id === candidate.id) return false;
      if (e.date !== candidate.date) return false;
      const evRange = eventRangeMinutes(e.time);
      if (!evRange) return false;
      const [eStart, eEnd] = evRange;
      return cStart < eEnd && cEnd > eStart;
    }) ?? null
  );
}

/**
- Devuelve un Set con los salones ("Aula AR-14", etc.) ocupados en una fecha/día y franja horaria.
- Revisa tanto las tutorías fijas semanales como los eventos agendados en el calendario.
 */
export function getOccupiedRooms(params: {
  tuts?: Tut[];
  events?: CalEvent[];
  date?: string; // YYYY-MM-DD
  day?: string; // "Lunes" | "Martes" | ...
  time?: string; // "2:00 – 3:30 p. m."
  sem?: string;
  ignoreTutId?: number;
  ignoreEventId?: number;
}): Set<string> {
  const occupied = new Set<string>();
  const targetRange = eventRangeMinutes(params.time);
  if (!targetRange) return occupied;
  const [tStart, tEnd] = targetRange;

  const overlaps = (otherTime?: string) => {
    const r = eventRangeMinutes(otherTime);
    if (!r) return false;
    return tStart < r[1] && tEnd > r[0];
  };

  const DAY_NAMES = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  const targetDay = params.date ? DAY_NAMES[parse(params.date).getDay()] : params.day;
  const activeSem = params.sem ?? SEM;

  for (const t of params.tuts ?? []) {
    if (params.ignoreTutId !== undefined && t.id === params.ignoreTutId) continue;
    if (t.sem && t.sem !== activeSem) continue;
    if (!t.room || !t.day || !t.hour) continue;
    if (targetDay && t.day.trim().toLowerCase() === targetDay.trim().toLowerCase() && overlaps(t.hour)) {
      occupied.add(formatRoom(t.room));
    }
  }

  if (params.date) {
    for (const e of params.events ?? []) {
      if (params.ignoreEventId !== undefined && e.id === params.ignoreEventId) continue;
      if (!e.place || e.date !== params.date) continue;
      if (overlaps(e.time)) {
        occupied.add(formatRoom(e.place));
      }
    }
  }

  return occupied;
}

export function googleUrl(e: CalEvent) {
  const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(e.date) ? e.date : iso(TODAY);
  const d = cleanDate.replace(/-/g, "");
  const t = parseTimes(e.time);
  let dates = `${d}/${d}`;
  if (t) dates = `${d}T${t[0]}/${d}T${t[1]}`;
  else {
    const n = parse(cleanDate);
    n.setDate(n.getDate() + 1);
    dates = `${d}/${iso(n).replace(/-/g, "")}`;
  }
  const q: Record<string, string> = {
    action: "TEMPLATE",
    text: e.kind === "personal" ? e.title : `${e.title} · ${e.course}`,
    dates,
    details: `${KIND[e.kind].label}${
      e.kind === "personal" ? "" : ` de ${e.course}`
    } · GuiaUCAB`,
    location: e.place ?? "",
  };
  return `https://calendar.google.com/calendar/render?${Object.entries(q)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&")}`;
}

/* ───────────── Roles, material, foro y notificaciones ───────────── */

export type Role = "student" | "tutor" | "prep" | "coord";
export type Tab =
  | "home"
  | "material"
  | "forum"
  | "agenda"
  | "enrolled"
  | "courses"
  | "tutorias"
  | "profile";

export const ROLES: Record<
  Role,
  { label: string; name: string; sub: string; blurb: string }
> = {
  student: {
    label: "Estudiante",
    name: "",
    sub: "Estudiante UCAB",
    blurb: "Material, foros y asesorías de tus tutorías inscritas.",
  },
  tutor: {
    label: "Profesor",
    name: "",
    sub: "Profesor Tutor",
    blurb: "Publica contenido y guía a tus preparadores y alumnos.",
  },
  prep: {
    label: "Preparador",
    name: "",
    sub: "Preparador académico",
    blurb: "Sube diapositivas extra y resuelve dudas de tu grupo.",
  },
  coord: {
    label: "Coordinación",
    name: "",
    sub: "Gestión de tutorías",
    blurb: "Controla inscritos y ocupación de cada tutoría.",
  },
};

export type MType = "Teoría" | "Ejercicios" | "Ejercicios resueltos" | "Video";
export type Material = {
  id: number;
  title: string;
  type: MType;
  course: string;
  by: string;
  date: string;
  size: string;
  url?: string;
  description?: string;
};
export const MTYPES: MType[] = [
  "Teoría",
  "Ejercicios",
  "Ejercicios resueltos",
  "Video",
];

export const MATERIAL0: Material[] = [];

export type Audience = "all" | "prep" | "students" | "tutor";
export const AUDIENCE: Record<Audience, string> = {
  all: "Todos",
  prep: "Solo preparador",
  students: "Solo estudiantes",
  tutor: "Solo profesor tutor",
};

export const canSee = (
  t: { audience?: Audience; author: string },
  role: Role,
  userName?: string
) => {
  const a = t.audience ?? "all";
  return (
    a === "all" ||
    (userName && t.author === userName) ||
    (a === "prep" && role === "prep") ||
    (a === "tutor" && role === "tutor") ||
    (a === "students" && role === "student")
  );
};

export type Thread = {
  id: number;
  q: string;
  img?: string;
  author: string;
  course: string;
  time: string;
  answers: { by: string; role: string; text: string; img?: string; audio?: string }[];
  faq?: boolean;
  audience?: Audience;
};

export const THREADS0: Thread[] = [];

export type NotifIcon = "bell" | "file" | "message" | "calendar" | "users" | "check";
export const NOTIFS: Record<Role, { icon: NotifIcon; t: string; d: string }[]> = {
  student: [],
  tutor: [],
  prep: [],
  coord: [],
};

export type Profile = {
  name: string;
  email: string;
  phone: string;
  bio: string;
  photo?: string;
};
export type ChatMsg = {
  id: number;
  tutId: number;
  from: "prep" | "student";
  name: string;
  text: string;
  at: string;
  seenBy?: string[];
};

const u = (id: string) =>
  `https://images.unsplash.com/${id}?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=75&w=700&h=400`;
export const COURSE_IMG: Record<string, string> = {
  "Cálculo I": u("photo-1635372722656-389f87a941b7"),
  "Cálculo II": u("photo-1635372722656-389f87a941b7"),
  "Cálculo Diferencial": u("photo-1509228468518-180dd4864904"),
  "Cálculo Integral": u("photo-1596495578065-6e0763fa1178"),
  "Cálculo Vectorial": u("photo-1635070041078-e363dbe005cb"),
  "Matemáticas Discretas": u("photo-1518133910546-b6c2fb7d79e3"),
  "Lógica": u("photo-1509228627152-72ae9ae6848d"),
  "Algoritmos y Programación": u("photo-1515879218367-8466d910aaa4"),
  "Programación I": u("photo-1515879218367-8466d910aaa4"),
  "Programación Orientada a Objetos": u("photo-1555066931-4365d14bab8c"),
  "Probabilidad y Estadística": u("photo-1551288049-bebda4e38f71"),
  "Ingeniería Económica": u("photo-1460925895917-afdab827c52f"),
  "Física I": u("photo-1633493702341-4d04841df53b"),
  "Física General": u("photo-1633493702341-4d04841df53b"),
  "Álgebra Lineal": u("photo-1524351543168-8e38787614e9"),
  "Estática": u("photo-1503387762-592deb58ef4e"),
  "Investigación de Operaciones I": u("photo-1551288049-bebda4e38f71"),
  "Teoría de la Comunicación": u("photo-1495020689067-958852a7765e"),
  "Principios de Gerencia": u("photo-1454165804606-c3d57bc86b40"),
  "Contabilidad General I": u("photo-1554224155-6726b3ff858f"),
  "Introducción al Derecho": u("photo-1589829545856-d10d557cf95f"),
  "Competencia Textual": u("photo-1455390582262-044cdead277a"),
  "Identidad y Liderazgo I": u("photo-1522202176988-66273c2fd55f"),
  "Identidad y Liderazgo II": u("photo-1517245386807-bb43f82c33c4"),
  "Identidad, Liderazgo y Compromiso I": u("photo-1522202176988-66273c2fd55f"),
  "Identidad, Liderazgo y Compromiso II": u("photo-1517245386807-bb43f82c33c4"),
  "Ecología, Ambiente y Sustentabilidad": u("photo-1441974231531-c6227db76b6e"),
};

const normCourse = (s?: string) =>
  (s ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

export const courseImg = (name?: string) => {
  const raw = (name ?? "").trim();
  if (COURSE_IMG[raw]) return COURSE_IMG[raw];

  const target = normCourse(raw);
  const foundKey = Object.keys(COURSE_IMG).find((k) => normCourse(k) === target);
  if (foundKey) return COURSE_IMG[foundKey];

  if (target.includes("logica")) return COURSE_IMG["Lógica"];
  return COURSE_IMG["Física General"];
};