import React, { useState } from "react";
import { supabase } from "./supabase";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from "react-native";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { BookOpen, CalendarDays, Check, ChevronLeft, ChevronRight, Eye, EyeOff, Lock, Mail, MessageCircle, Moon, Sun, User } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "./theme";
import { Btn, Row, RoundBtn, Txt, toast } from "./ui";
import { Logo } from "./parts";
import { resolveOrCreateUserFromAuth } from "./authDb";

WebBrowser.maybeCompleteAuthSession();

export type LoginPayload = {
  usuario: {
    id_usuario: number;
    nombre: string;
    correo: string;
    carrera?: string | null;
    semestre?: number | null;
    bio?: string | null;
    foto_url?: string | null;
  };
  roles: string[];
};

const MOCK_LOGIN = false;

const MOCK_USERS: Record<string, LoginPayload> = {
  "ddgomez.25@est.ucab.edu.ve": {
    usuario: { id_usuario: 1, nombre: "Daniela Gómez", correo: "ddgomez.25@est.ucab.edu.ve", carrera: "Ing. Informática", semestre: 2, bio: "", foto_url: null },
    roles: ["Estudiante"],
  },
  "adgimon.23@est.ucab.edu.ve": {
    usuario: { id_usuario: 2, nombre: "Albany Gimón", correo: "adgimon.23@est.ucab.edu.ve", carrera: "Ing. Informática", semestre: 4, bio: "", foto_url: null },
    roles: ["Estudiante", "Preparador"],
  },
  "cjmetri.23@ucab.edu.ve": {
    usuario: { id_usuario: 3, nombre: "Christian Metri", correo: "cjmetri.23@ucab.edu.ve", carrera: "Ing. Informática", semestre: 6, bio: "", foto_url: null },
    roles: ["Profesor"],
  },
  "scedeno.24@ucab.edu.ve": {
    usuario: { id_usuario: 4, nombre: "Sebastián Cedeño", correo: "scedeno.24@ucab.edu.ve", carrera: "Ing. Informática", semestre: 6, bio: "", foto_url: null },
    roles: ["Coordinación"],
  },
};

function parseTokensFromCallbackUrl(url: string): {
  accessToken?: string;
  refreshToken?: string;
  code?: string;
} {
  const hashIdx = url.indexOf("#");
  const queryIdx = url.indexOf("?");
  const params = new URLSearchParams();

  if (queryIdx !== -1) {
    const qPart = hashIdx !== -1 && hashIdx > queryIdx ? url.slice(queryIdx + 1, hashIdx) : url.slice(queryIdx + 1);
    new URLSearchParams(qPart).forEach((v, k) => params.set(k, v));
  }
  if (hashIdx !== -1) {
    new URLSearchParams(url.slice(hashIdx + 1)).forEach((v, k) => params.set(k, v));
  }

  return {
    accessToken: params.get("access_token") ?? undefined,
    refreshToken: params.get("refresh_token") ?? undefined,
    code: params.get("code") ?? undefined,
  };
}

function getWebRedirectUrl(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, "");
  }
  return "https://guiaucab.vercel.app";
}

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
  const [googleLoading, setGoogleLoading] = useState(false);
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
    if (loading || googleLoading) return;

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

      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: pass,
      });

      if (authError || !authData.user) {
        toast("Correo o contraseña incorrectos");
        return;
      }

      const { payload, error } = await resolveOrCreateUserFromAuth(authData.user);
      if (error || !payload) {
        await supabase.auth.signOut();
        toast(error ?? "Tu cuenta no tiene perfil académico asignado");
        return;
      }

      onLoginSuccess(payload);
    } catch {
      toast("Error al conectar con el servidor");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (loading || googleLoading) return;

    if (MOCK_LOGIN) {
      toast("Desactiva MOCK_LOGIN para iniciar sesión con Google");
      return;
    }

    try {
      setGoogleLoading(true);
      const isWeb = Platform.OS === "web";
      const redirectTo = isWeb
        ? getWebRedirectUrl()
        : Linking.createURL("auth/callback");

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          skipBrowserRedirect: !isWeb,
          queryParams: {
            prompt: "select_account",
          },
        },
      });

      if (error) {
        toast("No se pudo iniciar sesión con Google");
        return;
      }

      if (!isWeb) {
        if (!data?.url) {
          toast("No se generó la URL de autenticación de Google");
          return;
        }

        const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
        if (result.type !== "success" || !result.url) {
          return;
        }

        const { accessToken, refreshToken, code } = parseTokensFromCallbackUrl(result.url);
        let authUser = null;

        if (accessToken && refreshToken) {
          const { data: sessionData, error: sessionErr } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (!sessionErr) authUser = sessionData.user;
        } else if (code) {
          const { data: exchangeData, error: exchangeErr } =
            await supabase.auth.exchangeCodeForSession(code);
          if (!exchangeErr) authUser = exchangeData.user;
        } else {
          const { data: currentSession } = await supabase.auth.getSession();
          authUser = currentSession.session?.user ?? null;
        }

        if (!authUser) {
          toast("No se pudo completar la sesión con Gmail");
          return;
        }

        const { payload, error: resolveErr } = await resolveOrCreateUserFromAuth(authUser);
        if (resolveErr || !payload) {
          await supabase.auth.signOut();
          toast(resolveErr ?? "No se pudo vincular tu cuenta de Gmail");
          return;
        }

        onLoginSuccess(payload);
      }
    } catch {
      toast("Error al conectar con Google");
    } finally {
      setGoogleLoading(false);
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
          <Txt size={13.5} muted style={{ marginTop: 6 }}>Ingresa con tu correo institucional o con Gmail</Txt>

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

        <View style={{ gap: 10, marginTop: 16 }}>
          <Btn
            label={loading ? "Ingresando..." : "Iniciar sesión"}
            height={48}
            size={15}
            disabled={loading || googleLoading}
            onPress={() => void handleSubmit()}
          />
          <Btn
            label={googleLoading ? "Conectando con Gmail..." : "Continuar con Google"}
            icon={Mail}
            variant="outline"
            height={48}
            size={14.5}
            disabled={loading || googleLoading}
            onPress={() => void handleGoogleSignIn()}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}