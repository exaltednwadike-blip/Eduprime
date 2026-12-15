import type { SupabaseClient } from "@supabase/supabase-js";

export async function updatePresence(supabase: SupabaseClient, userId: string) {
  const now = new Date().toISOString();
  const { error } = await supabase
    .from("user_presence")
    .upsert({ user_id: userId, is_online: true, last_seen: now, updated_at: now }, { onConflict: "user_id" });
  if (error) console.error("Presence update failed:", error.message);
}

export async function setOffline(supabase: SupabaseClient, userId: string) {
  const { error } = await supabase
    .from("user_presence")
    .update({ is_online: false, last_seen: new Date().toISOString() })
    .eq("user_id", userId);
  if (error) console.error("Presence offline update failed:", error.message);
}
