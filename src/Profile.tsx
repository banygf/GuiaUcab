import React, { useEffect, useState } from "react";
import { Image, Pressable, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Camera, ChevronLeft, Lock, LogOut, Mail, Moon, Phone, Save, Sun, User } from "lucide-react-native";
import { useTheme } from "./theme";
import { Btn, Card, Field, Row, Txt, toast } from "./ui";
import { ROLES, type Profile, type Role } from "./data";
import { updateUserProfileInDb } from "./userProfileDb";

const ReadOnly = ({ icon: I, value, label }: { icon: typeof User; value: string; label: string }) => {
  const { c } = useTheme();
  return (
    <View>
      <Txt size={12} muted style={{ marginLeft: 4, marginBottom: 4 }}>{label}</Txt>
      <Row gap={12} style={{ backgroundColor: c.muted, borderWidth: 1, borderColor: c.border, borderRadius: 16, paddingHorizontal: 16, height: 48 }}>
        <I size={18} color={c.mutedFg} />
        <Txt size={14} numberOfLines={1} style={{ flex: 1, opacity: 0.85 }}>{value}</Txt>
        <Lock size={14} color={c.mutedFg} />
      </Row>
    </View>
  );
};

export function ProfileView({
  role,
  profile,
  userId,
  onSave,
  onSwitch,
  onLogout,
  onHome,
  onSync,
}: {
  role: Role;
  profile: Profile;
  userId?: number;
  onSave: (p: Profile) => void;
  onSwitch?: (r: Role) => void;
  onLogout: () => void;
  onHome: () => void;
  onSync?: () => Promise<void> | void;
}) {
  const { c, dark, toggle } = useTheme();
  const [draft, setDraft] = useState(profile);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  const dirty = draft.bio !== profile.bio || draft.photo !== profile.photo;

  const save = async () => {
    const nextProfile: Profile = {
      ...profile,
      bio: draft.bio,
      photo: draft.photo,
    };
    const snapshot = profile;

    onSave(nextProfile);

    if (!userId) {
      toast.success("Perfil actualizado");
      return;
    }

    setSaving(true);
    try {
      const { error } = await updateUserProfileInDb(userId, {
        bio: nextProfile.bio,
        photo: nextProfile.photo ?? null,
      });

      if (error) {
        onSave(snapshot);
        setDraft(snapshot);
        toast.error("No se pudo guardar el perfil en Supabase");
        return;
      }

      if (onSync) await onSync();
      toast.success("Perfil actualizado");
    } finally {
      setSaving(false);
    }
  };

  const pickPhoto = async () => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (!r.canceled && r.assets[0]) {
        setDraft({ ...draft, photo: r.assets[0].uri });
      }
    } catch {
      toast.error("No se pudo abrir la galería");
    }
  };

  return (
    <View style={{ gap: 20 }}>
      <Pressable onPress={onHome} style={{ alignSelf: "flex-start", height: 36, paddingLeft: 10, paddingRight: 16, borderRadius: 18, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, flexDirection: "row", alignItems: "center", gap: 6 }}>
        <ChevronLeft size={16} color={c.fg} />
        <Txt size={13.5} weight="600">Inicio</Txt>
      </Pressable>

      <View>
        <Txt size={24} weight="700">Mi perfil</Txt>
        <Txt size={13} muted>{ROLES[role].label} · {ROLES[role].sub}</Txt>
      </View>

      {onSwitch && (
        <Card>
          <Txt size={15} weight="600">Perspectivas de tu cuenta</Txt>
          <Txt size={12.5} muted style={{ marginTop: 2 }}>Tienes dos roles. Elige cómo quieres ver la app.</Txt>
          <Row gap={8} style={{ marginTop: 12 }}>
            {(["student", "prep"] as Role[]).map((r) => (
              <Pressable
                key={r}
                onPress={() => r !== role && onSwitch(r)}
                accessibilityState={{ selected: r === role }}
                style={{
                  flex: 1,
                  height: 44,
                  borderRadius: 22,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: r === role ? c.primary : c.card,
                  borderWidth: 1,
                  borderColor: r === role ? c.primary : c.border,
                }}
              >
                <Txt size={13.5} weight="600" color={r === role ? c.primaryFg : c.fg}>{ROLES[r].label}</Txt>
              </Pressable>
            ))}
          </Row>
        </Card>
      )}

      <View style={{ alignItems: "center", gap: 8 }}>
        <View>
          {draft.photo ? (
            <Image source={{ uri: draft.photo }} style={{ width: 96, height: 96, borderRadius: 48, borderWidth: 4, borderColor: "rgba(242,193,78,0.7)" }} />
          ) : (
            <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: c.primary, alignItems: "center", justifyContent: "center", borderWidth: 4, borderColor: "rgba(242,193,78,0.7)" }}>
              <Txt size={38} weight="700" color="#fff">{(draft.name.trim()[0] || "?").toUpperCase()}</Txt>
            </View>
          )}
          <Pressable
            onPress={() => void pickPhoto()}
            accessibilityLabel="Cambiar foto de perfil"
            style={{
              position: "absolute",
              right: -4,
              bottom: -4,
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: c.accent,
              borderWidth: 2,
              borderColor: c.bg,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Camera size={16} color={c.accentFg} />
          </Pressable>
        </View>
        {draft.photo && (
          <Pressable onPress={() => setDraft({ ...draft, photo: undefined })}>
            <Txt size={12.5} muted style={{ textDecorationLine: "underline" }}>Quitar foto</Txt>
          </Pressable>
        )}
      </View>

      <View style={{ gap: 12 }}>
        <ReadOnly icon={User} label="Nombre completo" value={profile.name} />
        <ReadOnly icon={Mail} label="Correo UCAB" value={profile.email} />
        <ReadOnly icon={Phone} label="Teléfono" value={profile.phone} />
        <View>
          <Txt size={12} muted style={{ marginLeft: 4, marginBottom: 4 }}>Descripción</Txt>
          <Field multiline value={draft.bio} onChangeText={(v) => setDraft({ ...draft, bio: v })} height={80} style={{ borderRadius: 16 }} />
        </View>
      </View>

      <Row gap={8}>
        <Btn label="Descartar" variant="outline" disabled={!dirty || saving} height={48} onPress={() => setDraft(profile)} />
        <Btn
          label={saving ? "Guardando…" : "Guardar cambios"}
          icon={Save}
          disabled={!dirty || saving}
          height={48}
          style={{ flex: 1 }}
          onPress={() => void save()}
        />
      </Row>

      <View style={{ gap: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: c.border }}>
        <Card pad={12} radius={16}>
          <Row style={{ justifyContent: "space-between" }}>
            <Row gap={12}>
              {dark ? <Moon size={18} color={c.mutedFg} /> : <Sun size={18} color={c.mutedFg} />}
              <Txt size={14} weight="500">{dark ? "Modo oscuro" : "Modo claro"}</Txt>
            </Row>
            <Pressable
              onPress={toggle}
              accessibilityLabel="Cambiar tema"
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: c.card,
                borderWidth: 1,
                borderColor: c.border,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {dark ? <Sun size={16} color={c.fg} /> : <Moon size={16} color={c.fg} />}
            </Pressable>
          </Row>
        </Card>
        <Pressable
          onPress={onLogout}
          style={{
            height: 44,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: c.border,
            backgroundColor: c.card,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
          }}
        >
          <LogOut size={16} color={c.destructive} />
          <Txt size={14} weight="600" color={c.destructive}>Cerrar sesión</Txt>
        </Pressable>
      </View>
    </View>
  );
}