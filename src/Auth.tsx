import React, { useState } from "react";
import { supabase } from "./supabase";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from "react-native";
import { BookOpen, CalendarDays, Check, ChevronLeft, ChevronRight, Eye, EyeOff, Lock, MessageCircle, Moon, Sun, User } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "./theme";
import { Btn, Row, RoundBtn, Txt, toast } from "./ui";
import { Logo } from "./parts";

export type LoginPayload = {
  usuario: {
    id_usuario: number;
    nombre: string;
    correo: string;
    bio?: string | null;
    foto_url?: string | null;
  };
  roles: string[];
};

// Cambia a true si quieres probar sin conexión a Supabase
const MOCK_LOGIN = false;

const MOCK_USERS: Record<string, LoginPayload> = {
  "ddgomez.25@est.ucab.edu.ve": {
    usuario: { id_usuario: 1, nombre: "Daniela Gómez", correo: "ddgomez.25@est.ucab.edu.ve", bio: "", foto_url: null },
    roles: ["Estudiante"],
  },
  "adgimon.23@est.ucab.edu.ve": {
    usuario: { id_usuario: 2, nombre: "Albany Gimón", correo: "adgimon.23@est.ucab.edu.ve", bio: "", foto_url: null },
    roles: ["Estudiante", "Preparador"],
  },
  "cjmetri.23@ucab.edu.ve": {
    usuario: { id_usuario: 3, nombre: "Christian Metri", correo: "cjmetri.23@ucab.edu.ve", bio: "", foto_url: null },
    roles: ["Profesor"],
  },
  "scedeno.24@ucab.edu.ve": {
    usuario: { id_usuario: 4, nombre: "Sebastián Cedeño", correo: "scedeno.24@ucab.edu.ve", bio: "", foto_url: null },
    roles: ["Coordinación"],
  },
};

export function ThemeToggle() {
  const { dark, toggle, c } = useTheme();
  return <RoundBtn onPress={toggle} label="Cambiar tema" icon={dark ? Sun : Moon} bg={c.card} />;
}

export function Landing({ onStart }: { onStart: () => void }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const features = [
    { i: BookOpen, t: "Tutorías por carrera", d: "Tutor, salón y horario", bg: c.primary, fg: c.primaryFg },
    { i: CalendarDays, t: "Calendario compartido", d: "Evaluaciones y tutorías", bg: c.secondary, fg: c.secondaryFg },
    { i: MessageCircle, t: "Foros", d: "Dudas con imágenes", bg: c.accent, fg: c.accentFg },
    { i: Check, t: "Asistencia en la app", d: "Pase de lista digital", bg: c.primary, fg: c.primaryFg },
  ];
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingHorizontal: 24, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }}>
      <Row style={{ justifyContent: "flex-end" }}><ThemeToggle /></Row>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", minHeight: 120 }}>
        <Logo width={Math.min(width * 0.7, 260)} />
      </View>
      <Text style={{ color: c.fg, fontSize: 30, fontWeight: "800", lineHeight: 33 }}>
        Las tutorías de la UCAB, <Text style={{ color: c.primary }}>en un solo lugar</Text>
      </Text>
      <Txt size={13.5} muted style={{ marginTop: 10 }}>Conecta estudiantes, preparadores y profesores sin mensajes sueltos</Txt>
      <View style={{ marginTop: 24, marginBottom: 16, gap: 14 }}>
        {features.map((f) => (
          <Row key={f.t} gap={14}>
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: f.bg, alignItems: "center", justifyContent: "center" }}><f.i size={16} color={f.fg} /></View>
            <View style={{ flex: 1 }}><Txt size={14.5} weight="600">{f.t}</Txt><Txt size={12.5} muted>{f.d}</Txt></View>
          </Row>
        ))}
      </View>
      <Btn label="Iniciar sesión" trailing={ChevronRight} height={48} size={15} onPress={onStart} />
    </View>
  );
}

export function Login({
  onLoginSuccess,
  onBack,
}: {
  onLoginSuccess: (payload: LoginPayload) => void;
  onBack: () => void;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [recovering, setRecovering] = useState(false);

  const field = {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 12,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 99,
    paddingHorizontal: 16,
    height: 48,
  };

  const handleSubmit = async () => {
    if (loading) return;

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      toast("Ingresa tu correo institucional");
      return;
    }
    if (!pass.trim()) {
      toast("Ingresa tu contraseña");
      return;
    }

    try {
      setLoading(true);

      if (MOCK_LOGIN) {
        const found = MOCK_USERS[cleanEmail];
        if (!found) {
          toast("Correo no registrado");
          return;
        }
        onLoginSuccess(found);
        return;
      }

      // 1. Validar correo y contraseña encriptada contra Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: pass,
      });

      if (authError || !authData.user) {
        toast("Correo o contraseña incorrectos");
        return;
      }

      // 2. Buscar perfil en public.usuarios (por auth_user_id y respaldo por correo)
      let { data: usuario, error: userError } = await supabase
        .from("usuarios")
        .select("id_usuario, nombre, correo, bio, foto_url")
        .eq("auth_user_id", authData.user.id)
        .maybeSingle();

      if (!usuario && !userError) {
        const fallback = await supabase
          .from("usuarios")
          .select("id_usuario, nombre, correo, bio, foto_url")
          .ilike("correo", cleanEmail)
          .maybeSingle();
        usuario = fallback.data;
        userError = fallback.error;
      }

      if (userError || !usuario) {
        await supabase.auth.signOut();
        toast("Tu cuenta no tiene perfil académico asignado");
        return;
      }

      // 3. Consultar roles asignados
      const { data: userRolesRows, error: rolesError } = await supabase
        .from("usuario_roles")
        .select("roles(nombre_rol)")
        .eq("id_usuario", usuario.id_usuario);

      if (rolesError) {
        toast("Error al consultar los roles");
        return;
      }

      const roles = (userRolesRows ?? [])
        .map((row: any) => row.roles?.nombre_rol)
        .filter((r: unknown): r is string => typeof r === "string" && r.length > 0);

      onLoginSuccess({ usuario, roles });
    } catch {
      toast("Error al conectar con el servidor");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (recovering) return;

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      toast("Escribe tu correo institucional primero");
      return;
    }

    if (MOCK_LOGIN) {
      toast("Modo sin conexión activo: desactiva MOCK_LOGIN para recuperar clave");
      return;
    }

    try {
      setRecovering(true);
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: "guiaucab://auth/reset-password",
      });

      if (error) {
        toast("No se pudo enviar el correo de recuperación");
        return;
      }

      toast("Enlace de recuperación enviado a tu correo institucional");
    } catch {
      toast("Error al conectar con el servidor");
    } finally {
      setRecovering(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }}>
        <Row style={{ justifyContent: "space-between" }}>
          <Pressable onPress={onBack} style={{ height: 40, paddingLeft: 8, paddingRight: 14, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.bg, flexDirection: "row", alignItems: "center", gap: 4 }}>
            <ChevronLeft size={16} color={c.fg} /><Txt size={13} weight="600">Inicio</Txt>
          </Pressable>
          <ThemeToggle />
        </Row>

        <View style={{ flex: 1, paddingTop: 24 }}>
          <Txt size={26} weight="700">Iniciar sesión</Txt>
          <Txt size={13.5} muted style={{ marginTop: 6 }}>Ingresa con tu correo institucional</Txt>

          <View style={{ gap: 12, marginTop: 24 }}>
            <View style={field}>
              <User size={18} color={c.mutedFg} />
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="Correo UCAB"
                placeholderTextColor={c.mutedFg}
                autoCapitalize="none"
                keyboardType="email-address"
                style={{ flex: 1, color: c.fg, fontSize: 14 }}
              />
            </View>
            <View style={field}>
              <Lock size={18} color={c.mutedFg} />
              <TextInput
                value={pass}
                onChangeText={setPass}
                placeholder="Contraseña"
                placeholderTextColor={c.mutedFg}
                secureTextEntry={!show}
                autoCapitalize="none"
                returnKeyType="done"
                onSubmitEditing={() => void handleSubmit()}
                style={{ flex: 1, color: c.fg, fontSize: 14 }}
              />
              <Pressable onPress={() => setShow(!show)} accessibilityLabel="Mostrar contraseña">
                {show ? <EyeOff size={18} color={c.mutedFg} /> : <Eye size={18} color={c.mutedFg} />}
              </Pressable>
            </View>
            <Pressable onPress={() => void handleForgotPassword()} style={{ alignSelf: "flex-end" }}>
              <Txt size={12.5} muted style={{ textDecorationLine: "underline" }}>
                {recovering ? "Enviando enlace..." : "¿Olvidé mi contraseña?"}
              </Txt>
            </Pressable>
          </View>
        </View>

        <Btn label={loading ? "Ingresando..." : "Iniciar sesión"} height={48} size={15} style={{ marginTop: 16 }} onPress={() => void handleSubmit()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}