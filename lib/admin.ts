import { supabase } from "@/lib/supabase";

/**
 * True when the signed-in user is listed in the admins table.
 * Uses the is_admin() database function; falls back to an exact,
 * case-insensitive email lookup if the migration has not been run yet.
 */
export async function checkIsAdmin(email: string | null | undefined): Promise<boolean> {
  if (!email) return false;

  const { data, error } = await supabase.rpc("is_admin");
  if (!error) return data === true;

  const { data: rows } = await supabase
    .from("admins")
    .select("email")
    .in("email", Array.from(new Set([email, email.toLowerCase()])))
    .limit(1);
  return !!rows && rows.length > 0;
}
