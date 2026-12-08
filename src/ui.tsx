import React, { useEffect, useRef, useState } from "react";
import {
  Animated, Modal, Pressable, ScrollView, StyleProp, Text, TextInput, TextInputProps, TextStyle, View, ViewStyle,
  NativeScrollEvent, NativeSyntheticEvent,
} from "react-native";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Lock, type LucideIcon } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "./theme";

/* ───── Texto y contenedores ───── */

type TxtProps = { children?: React.ReactNode; size?: number; weight?: TextStyle["fontWeight"]; color?: string; muted?: boolean; style?: StyleProp<TextStyle>; numberOfLines?: number; align?: TextStyle["textAlign"]; onPress?: () => void };
export function Txt({ children, size = 14, weight = "400", color, muted, style, numberOfLines, align, onPress }: TxtProps) {
  const { c } = useTheme();
  return (
    <Text onPress={onPress} numberOfLines={numberOfLines} style={[{ fontSize: size, fontWeight: weight, color: color ?? (muted ? c.mutedFg : c.fg), textAlign: align }, style]}>
      {children}
    </Text>
  );
}

export const Row = ({ children, style, gap = 0 }: { children?: React.ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) => (
  <View style={[{ flexDirection: "row", alignItems: "center", gap }, style]}>{children}</View>
);

export function Card({ children, style, radius = 24, pad = 16 }: { children?: React.ReactNode; style?: StyleProp<ViewStyle>; radius?: number; pad?: number }) {
  const { c } = useTheme();
  return <View style={[{ backgroundColor: c.card, borderWidth: 1, borderColor: c.border, borderRadius: radius, padding: pad }, style]}>{children}</View>;
}

export function Divider() {
  const { c } = useTheme();
  return <View style={{ height: 1, backgroundColor: c.border }} />;
}

export function Pill({ label, bg, fg, size = 11.5 }: { label: string; bg: string; fg: string; size?: number }) {
  return (
    <View style={{ backgroundColor: bg, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 3, alignSelf: "flex-start" }}>
      <Text style={{ color: fg, fontSize: size }}>{label}</Text>
    </View>
  );
}

export function IconCircle({ icon: I, bg, fg, size = 40, iconSize = 18, radius }: { icon: LucideIcon; bg: string; fg: string; size?: number; iconSize?: number; radius?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: radius ?? size / 2, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}>
      <I size={iconSize} color={fg} />
    </View>
  );
}

export function Avatar({ letter, size = 40 }: { letter: string; size?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.secondary, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: c.secondaryFg, fontWeight: "700", fontSize: size * 0.4 }}>{letter}</Text>
    </View>
  );
}

export function Progress({ pct, color, height = 8 }: { pct: number; color?: string; height?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ height, borderRadius: 99, backgroundColor: c.muted, overflow: "hidden" }}>
      <View style={{ height, width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: color ?? c.primary, borderRadius: 99 }} />
    </View>
  );
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Row style={{ justifyContent: "space-between", marginBottom: 12 }}>
      <Txt size={17} weight="600">{children}</Txt>
      {action}
    </Row>
  );
}

export const LinkText = ({ label, onPress }: { label: string; onPress: () => void }) => {
  const { c } = useTheme();
  return <Pressable onPress={onPress} hitSlop={8}><Text style={{ color: c.link, fontWeight: "600", fontSize: 13 }}>{label}</Text></Pressable>;
};

/* ───── Botones ───── */

type Variant = "primary" | "accent" | "secondary" | "outline" | "muted" | "dark" | "danger";
export function Btn({ label, onPress, variant = "primary", icon: I, height = 44, disabled, style, size = 14.5, trailing }: {
  label: string; onPress?: () => void; variant?: Variant; icon?: LucideIcon; height?: number; disabled?: boolean; style?: StyleProp<ViewStyle>; size?: number; trailing?: LucideIcon;
}) {
  const { c } = useTheme();
  const map: Record<Variant, { bg: string; fg: string; border?: string }> = {
    primary: { bg: c.primary, fg: c.primaryFg },
    accent: { bg: c.accent, fg: c.accentFg },
    secondary: { bg: c.secondary, fg: c.secondaryFg },
    outline: { bg: c.card, fg: c.fg, border: c.border },
    muted: { bg: c.muted, fg: c.fg },
    dark: { bg: c.fg, fg: c.bg },
    danger: { bg: c.destructive, fg: "#fff" },
  };
  const v = map[variant];
  const T = trailing;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        { height, borderRadius: 99, backgroundColor: v.bg, borderWidth: v.border ? 1 : 0, borderColor: v.border, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, opacity: disabled ? 0.4 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {I && <I size={size + 2} color={v.fg} />}
      <Text style={{ color: v.fg, fontWeight: "600", fontSize: size }}>{label}</Text>
      {T && <T size={size + 2} color={v.fg} />}
    </Pressable>
  );
}

export function RoundBtn({ icon: I, onPress, bg, fg, size = 40, label, border, children }: { icon?: LucideIcon; onPress: () => void; bg?: string; fg?: string; size?: number; label: string; border?: boolean; children?: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={label}
      style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, backgroundColor: bg ?? c.card, borderWidth: border === false ? 0 : 1, borderColor: c.border, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}
    >
      {I && <I size={size * 0.45} color={fg ?? c.fg} />}
      {children}
    </Pressable>
  );
}

export function Chip({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} style={{ borderRadius: 99, paddingHorizontal: 14, paddingVertical: 7, backgroundColor: active ? c.primary : c.card, borderWidth: active ? 0 : 1, borderColor: c.border }}>
      <Text style={{ fontSize: 13, color: active ? c.primaryFg : c.mutedFg }}>{label}</Text>
    </Pressable>
  );
}

/* ───── Campos ───── */

export function Field(props: TextInputProps & { height?: number; round?: boolean }) {
  const { c } = useTheme();
  const { height = 44, round, style, multiline, ...rest } = props;
  return (
    <TextInput
      placeholderTextColor={c.mutedFg}
      multiline={multiline}
      {...rest}
      style={[
        { backgroundColor: c.input, borderWidth: 1, borderColor: c.border, borderRadius: round ? 99 : 12, paddingHorizontal: 14, color: c.fg, fontSize: 14, minHeight: height, paddingVertical: multiline ? 10 : 0, textAlignVertical: multiline ? "top" : "center" },
        style,
      ]}
    />
  );
}

export type Opt = { label: string; value: string; group?: string; disabled?: boolean };
/** Lista desplegable (equivale al <select> web) como hoja inferior. */
export function Select({ value, options, onChange, placeholder = "Elegir…", title, round, style }: { value: string; options: Opt[]; onChange: (v: string) => void; placeholder?: string; title?: string; round?: boolean; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const cur = options.find((o) => o.value === value);
  let lastGroup: string | undefined;
  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={[{ minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, backgroundColor: c.input, borderWidth: 1, borderColor: c.border, borderRadius: round ? 99 : 12, paddingHorizontal: 14 }, style]}>
        <Text numberOfLines={1} style={{ flex: 1, color: cur ? c.fg : c.mutedFg, fontSize: 14 }}>{cur?.label ?? placeholder}</Text>
        <ChevronDown size={16} color={c.mutedFg} />
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: "rgba(20,35,27,0.5)", justifyContent: "flex-end" }} onPress={() => setOpen(false)}>
          <Pressable onPress={() => {}} style={{ backgroundColor: c.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: "75%", paddingBottom: insets.bottom + 12 }}>
            <Txt size={16} weight="700" style={{ padding: 18, paddingBottom: 8 }}>{title ?? placeholder}</Txt>
            <ScrollView contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 8 }}>
              {options.map((o) => {
                const head = o.group && o.group !== lastGroup ? o.group : null;
                lastGroup = o.group;
                const on = o.value === value;
                const isDisabled = Boolean(o.disabled);
                return (
                  <View key={(o.group ?? "") + o.value}>
                    {head && <Text style={{ color: c.mutedFg, fontSize: 11.5, letterSpacing: 1, textTransform: "uppercase", marginTop: 10, marginBottom: 4, marginLeft: 6 }}>{head}</Text>}
                    <Pressable
                      disabled={isDisabled}
                      onPress={() => {
                        if (isDisabled) return;
                        onChange(o.value);
                        setOpen(false);
                      }}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                        paddingVertical: 12,
                        paddingHorizontal: 12,
                        borderRadius: 12,
                        backgroundColor: isDisabled ? c.muted : on ? c.okBg : "transparent",
                        opacity: isDisabled ? 0.55 : 1,
                        marginVertical: isDisabled ? 2 : 0,
                      }}
                    >
                      <Text
                        style={{
                          flex: 1,
                          color: isDisabled ? c.mutedFg : c.fg,
                          fontSize: 14.5,
                          fontWeight: on ? "600" : "400",
                        }}
                      >
                        {o.label}
                      </Text>
                      {isDisabled ? (
                        <Row gap={4} style={{ backgroundColor: c.card, borderWidth: 1, borderColor: c.border, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2 }}>
                          <Lock size={11} color={c.mutedFg} />
                          <Text style={{ color: c.mutedFg, fontSize: 11, fontWeight: "600" }}>Bloqueado</Text>
                        </Row>
                      ) : (
                        on && <Check size={16} color={c.primary} />
                      )}
                    </Pressable>
                  </View>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

/** Lista desplegable que también permite escribir un valor propio. */
export function SelectOrType({ value, onChange, options, empty, placeholder, title }: { value: string; onChange: (v: string) => void; options: Opt[]; empty?: string; placeholder: string; title: string }) {
  const [typing, setTyping] = useState(false);
  const custom = typing || (value !== "" && !options.some((o) => o.value === value));
  const all: Opt[] = [...(empty !== undefined ? [{ label: empty, value: "" }] : []), ...options, { label: "Otro…", value: "__other" }];
  return (
    <View style={{ gap: 8 }}>
      <Select title={title} value={custom ? "__other" : value} options={all} onChange={(v) => { if (v === "__other") { setTyping(true); onChange(""); } else { setTyping(false); onChange(v); } }} />
      {custom && <Field value={value} onChangeText={onChange} placeholder={placeholder} />}
    </View>
  );
}

/* ───── Fila deslizable con flechas laterales ───── */

export function ScrollRow({ children, gap = 8, bleed = true }: { children: React.ReactNode; gap?: number; bleed?: boolean }) {
  const { c } = useTheme();
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [can, setCan] = useState({ left: false, right: false });
  const dims = useRef({ x: 0, w: 0, cw: 0 });
  const update = () => {
    const { x, w, cw } = dims.current;
    setCan({ left: x > 4, right: x + w < cw - 4 });
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => { dims.current.x = e.nativeEvent.contentOffset.x; update(); };
  const scroll = (dir: -1 | 1) => ref.current?.scrollTo({ x: Math.max(0, dims.current.x + dir * dims.current.w * 0.6), animated: true });
  const arrow = { position: "absolute" as const, top: "50%" as const, marginTop: -14, width: 28, height: 28, borderRadius: 14, backgroundColor: c.arrowBg, alignItems: "center" as const, justifyContent: "center" as const, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 3, borderWidth: 1, borderColor: "rgba(255,255,255,0.6)" };
  return (
    <View style={{ marginHorizontal: bleed ? -20 : 0 }}>
      <ScrollView
        ref={ref}
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        onLayout={(e) => { dims.current.w = e.nativeEvent.layout.width; update(); }}
        onContentSizeChange={(w) => { dims.current.cw = w; update(); }}
        contentContainerStyle={{ gap, paddingHorizontal: bleed ? 20 : 0, alignItems: "center" }}
      >
        {children}
      </ScrollView>
      {can.left && <Pressable onPress={() => scroll(-1)} accessibilityLabel="Ver anteriores" style={[arrow, { left: bleed ? 6 : 0 }]}><ChevronLeft size={16} color={c.arrowFg} /></Pressable>}
      {can.right && <Pressable onPress={() => scroll(1)} accessibilityLabel="Ver más" style={[arrow, { right: bleed ? 6 : 0 }]}><ChevronRight size={16} color={c.arrowFg} /></Pressable>}
    </View>
  );
}

/* ───── Avisos tipo toast ───── */

type ToastItem = { id: number; msg: string; desc?: string; kind: "ok" | "error" | "info" };
let push: ((t: ToastItem) => void) | null = null;
const send = (kind: ToastItem["kind"]) => (msg: string, o?: { description?: string }) => push?.({ id: Date.now() + Math.random(), msg, desc: o?.description, kind });
export const toast = Object.assign(send("info"), { success: send("ok"), error: send("error"), message: send("info") });

export function ToastHost() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<ToastItem[]>([]);
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  useEffect(() => {
    push = (t) => {
      setItems((p) => [...p.slice(-2), t]);
      const id = setTimeout(() => {
        timers.current.delete(id);
        setItems((p) => p.filter((x) => x.id !== t.id));
      }, 3200);
      timers.current.add(id);
    };
    return () => {
      push = null;
      timers.current.forEach(clearTimeout);
      timers.current.clear();
    };
  }, []);

  return (
    <View pointerEvents="none" style={{ position: "absolute", top: insets.top + 8, left: 16, right: 16, gap: 8, zIndex: 100 }}>
      {items.map((t) => (
        <FadeIn key={t.id}>
          <View style={{ backgroundColor: c.card, borderRadius: 16, borderWidth: 1, borderColor: t.kind === "error" ? c.destructive : t.kind === "ok" ? c.primary : c.border, padding: 12, shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 10, elevation: 6 }}>
            <Text style={{ color: c.fg, fontWeight: "600", fontSize: 14 }}>{t.msg}</Text>
            {t.desc ? <Text style={{ color: c.mutedFg, fontSize: 12.5, marginTop: 2 }}>{t.desc}</Text> : null}
          </View>
        </FadeIn>
      ))}
    </View>
  );
}

function FadeIn({ children }: { children: React.ReactNode }) {
  const o = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(o, { toValue: 1, duration: 180, useNativeDriver: true }).start(); }, [o]);
  return <Animated.View style={{ opacity: o }}>{children}</Animated.View>;
}