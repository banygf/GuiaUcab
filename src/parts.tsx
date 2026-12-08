import React, { createContext, useContext, useState } from "react";
import { Image, Pressable, View } from "react-native";
import { BadgeCheck, Clock, MapPin } from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "./theme";
import { Row, Txt } from "./ui";
import { courseImg, formatRoom, sched, type Tut } from "./data";

/** Abre la vista de una sola materia; la provee App y la usan las imágenes de materia. */
export const CourseOpenContext = createContext<(course: string) => void>(() => {});

/** Foto de materia: al tocarla abre la vista individual de la materia. */
export function TImg({
  name,
  height,
  radius = 0,
  children,
}: {
  name: string;
  height: number;
  radius?: number;
  children?: React.ReactNode;
}) {
  const { c } = useTheme();
  const open = useContext(CourseOpenContext);
  const [imgError, setImgError] = useState(false);
  const uri = courseImg(name);

  return (
    <Pressable
      onPress={() => open(name)}
      accessibilityLabel={`Abrir ${name}`}
      style={{
        height,
        backgroundColor: c.secondary,
        borderRadius: radius,
        overflow: "hidden",
      }}
    >
      {Boolean(uri) && !imgError && (
        <Image
          source={{ uri }}
          onError={() => setImgError(true)}
          style={{ position: "absolute", width: "100%", height: "100%" }}
          resizeMode="cover"
        />
      )}
      {children}
    </Pressable>
  );
}

export function CapBar({ t }: { t: Tut }) {
  const { c } = useTheme();
  const enrolledCount = Array.isArray(t.enrolled) ? t.enrolled.length : 0;
  const cap = Math.max(Number(t.cap) || 0, 0);
  const pct = cap > 0 ? Math.round((enrolledCount / cap) * 100) : 0;
  const free = Math.max(cap - enrolledCount, 0);

  return (
    <View>
      <View style={{ height: 10, borderRadius: 99, backgroundColor: c.muted, overflow: "hidden" }}>
        <View
          style={{
            height: 10,
            borderRadius: 99,
            width: `${Math.min(pct, 100)}%`,
            backgroundColor: pct >= 90 ? c.accent : c.primary,
          }}
        />
      </View>
      <Row style={{ justifyContent: "space-between", marginTop: 6 }}>
        <Txt size={12.5} weight="600">
          {enrolledCount} / {cap} inscritos
        </Txt>
        <Txt size={12.5} muted>
          {free} cupos libres
        </Txt>
      </Row>
    </View>
  );
}

export function Assignment({ t }: { t: Tut }) {
  const { c } = useTheme();
  const row = { flexDirection: "row" as const, alignItems: "flex-start" as const, gap: 8 };
  const roomLabel = formatRoom(t.room);

  return (
    <View style={{ gap: 6 }}>
      <View style={row}>
        <BadgeCheck size={14} color={c.mutedFg} style={{ marginTop: 2 }} />
        <Txt size={12.5} muted style={{ flex: 1 }}>
          <Txt size={12.5} weight="500">Tutor:</Txt> {t.tutor ?? "Por asignar"} ·{" "}
          <Txt size={12.5} weight="500">Preparador:</Txt> {t.prep ?? "Por asignar"}
        </Txt>
      </View>
      <View style={row}>
        <Clock size={14} color={c.mutedFg} style={{ marginTop: 2 }} />
        <Txt size={12.5} muted style={{ flex: 1 }}>
          {sched(t) || "Horario por asignar"}
        </Txt>
      </View>
      <View style={row}>
        <MapPin size={14} color={c.mutedFg} style={{ marginTop: 2 }} />
        <Txt size={12.5} muted style={{ flex: 1 }}>
          {roomLabel || "Salón por asignar"}
        </Txt>
      </View>
    </View>
  );
}

export const useOpenCourse = () => useContext(CourseOpenContext);

/** Degradado oscuro inferior para que el texto blanco se lea sobre las fotos. */
export function Scrim() {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={["transparent", "rgba(20,35,27,0.85)"]}
      locations={[0.2, 1]}
      style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
    />
  );
}

/** Permite a las pantallas hijas llevar el scroll principal al inicio (p. ej. al editar). */
export const ScrollCtx = createContext<{ toTop: () => void }>({ toTop: () => {} });

/* ───── Logo (recortes PNG en assets/) ───── */
const LOGOS = {
  full: {
    light: require("../assets/logo-full.png"),
    dark: require("../assets/logo-full-dark.png"),
    ratio: 1.56,
  },
  mark: {
    light: require("../assets/logo-mark.png"),
    dark: require("../assets/logo-mark-dark.png"),
    ratio: 1.27,
  },
};

export function Logo({ variant = "full", width }: { variant?: "full" | "mark"; width: number }) {
  const { c, dark } = useTheme();
  const L = LOGOS[variant];
  const safeWidth = Math.max(width || 0, 40);

  return (
    <View
      accessibilityLabel="Logo de GuiaUCAB"
      style={{
        width: safeWidth,
        height: safeWidth / L.ratio,
        borderRadius: 16,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: dark ? "#0f2754" : "#fff",
      }}
    >
      <Image
        source={dark ? L.dark : L.light}
        resizeMode="contain"
        style={{ width: "100%", height: "100%" }}
      />
    </View>
  );
}