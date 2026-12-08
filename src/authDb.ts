import { supabase } from "./supabase";
import type { LoginPayload } from "./Auth";

export interface UserProfileUpdatePayload {
  bio: string;
  photo: string | null;
}

export async function updateUserProfileInDb(
  userId: number,
  payload: UserProfileUpdatePayload
): Promise<{ error: unknown | null }> {
  try {
    const { error } = await supabase
      .from("usuarios")
      .update({
        bio: payload.bio,
        foto_url: payload.photo,
      })
      .eq("id_usuario", userId);

    return { error };
  } catch (error) {
    return { error };
  }
}

export async function resolveOrCreateUserFromAuth(authUser: {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, any>;
}): Promise<{ payload: LoginPayload | null; error: string | null }> {
  const cleanEmail = (authUser.email ?? "").trim().toLowerCase();
  if (!cleanEmail) {
    return { payload: null, error: "La cuenta de Google no devolvió un correo válido" };
  }

  const fullName =
    String(
      authUser.user_metadata?.full_name ??
        authUser.user_metadata?.name ??
        cleanEmail.split("@")[0]
    ).trim() || "Usuario";

  let usuario: any = null;

  // 1. Buscar por auth_user_id
  const byAuthId = await supabase
    .from("usuarios")
    .select("*")
    .eq("auth_user_id", authUser.id)
    .maybeSingle();

  if (byAuthId.data) {
    usuario = byAuthId.data;
  }

  // 2. Buscar por correo exacto
  if (!usuario) {
    const byEmail = await supabase
      .from("usuarios")
      .select("*")
      .ilike("correo", cleanEmail)
      .maybeSingle();

    if (byEmail.data) {
      usuario = byEmail.data;
    }
  }

  // 3. Si entró con Gmail personal, intentar vincular con su registro UCAB existente por nombre
  if (!usuario && fullName.length >= 4) {
    const firstPart = fullName.split(/\s+/).slice(0, 2).join(" ");
    const byName = await supabase
      .from("usuarios")
      .select("*")
      .ilike("nombre", `%${firstPart}%`)
      .limit(1)
      .maybeSingle();

    if (byName.data) {
      usuario = byName.data;
    }
  }

  // Vincular auth_user_id si encontramos un usuario existente
  if (usuario && usuario.auth_user_id !== authUser.id) {
    await supabase
      .from("usuarios")
      .update({ auth_user_id: authUser.id })
      .eq("id_usuario", usuario.id_usuario);
  }

  // 4. Si realmente no existe en usuarios, crear perfil base con el semestre correcto
  if (!usuario) {
    const avatarUrl =
      typeof authUser.user_metadata?.avatar_url === "string"
        ? authUser.user_metadata.avatar_url
        : null;

    const lower = `${fullName} ${cleanEmail}`.toLowerCase();
    const defaultSem = lower.includes("albany")
      ? 4
      : lower.includes("santiago")
      ? 1
      : lower.includes("daniela")
      ? 2
      : 1;

    const { data: created, error: createErr } = await supabase
      .from("usuarios")
      .insert({
        auth_user_id: authUser.id,
        nombre: fullName,
        correo: cleanEmail,
        carrera: "Ing. Informática",
        semestre: defaultSem,
        bio: "",
        foto_url: avatarUrl,
      })
      .select("*")
      .single();

    if (createErr || !created) {
      const retry = await supabase
        .from("usuarios")
        .select("*")
        .ilike("correo", cleanEmail)
        .maybeSingle();

      if (retry.data) {
        usuario = retry.data;
      } else {
        return {
          payload: null,
          error: `No se pudo registrar tu cuenta (${createErr?.message ?? "sin permisos"})`,
        };
      }
    } else {
      usuario = created;
    }

    const { data: studentRole } = await supabase
      .from("roles")
      .select("id_rol")
      .ilike("nombre_rol", "estudiante")
      .maybeSingle();

    if (studentRole?.id_rol) {
      await supabase.from("usuario_roles").upsert(
        {
          id_usuario: usuario.id_usuario,
          id_rol: studentRole.id_rol,
        },
        { onConflict: "id_usuario,id_rol" }
      );
    }
  }

  const { data: userRolesRows } = await supabase
    .from("usuario_roles")
    .select("roles(nombre_rol)")
    .eq("id_usuario", usuario.id_usuario);

  const roles = (userRolesRows ?? [])
    .map((row: any) =>
      Array.isArray(row.roles) ? row.roles[0]?.nombre_rol : row.roles?.nombre_rol
    )
    .filter((r: unknown): r is string => typeof r === "string" && r.length > 0);

  return {
    payload: {
      usuario: {
        id_usuario: Number(usuario.id_usuario),
        nombre: usuario.nombre,
        correo: usuario.correo,
        carrera: usuario.carrera ?? "Ing. Informática",
        semestre: Number(usuario.semestre) || 1,
        bio: usuario.bio ?? "",
        foto_url: usuario.foto_url ?? null,
      },
      roles: roles.length > 0 ? roles : ["Estudiante"],
    },
    error: null,
  };
}