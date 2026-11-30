import { supabase } from "./supabase";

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