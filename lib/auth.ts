import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

let pending: Promise<{ data: { user: User | null } }> | null = null;

/**
 * The signed-in user for page code. Reads the local session (refreshing the
 * token if needed) instead of calling the auth server on every page, so a slow
 * or flaky connection doesn't look like being signed out. proxy.ts and the
 * dashboard layout already verify the session with the server.
 */
export function getCurrentUser(): Promise<{ data: { user: User | null } }> {
  if (!pending) {
    pending = supabase.auth
      .getSession()
      .then(({ data }) => ({ data: { user: data.session?.user ?? null } }))
      .finally(() => {
        // Share one lookup between components mounting together, then re-check next time.
        setTimeout(() => {
          pending = null;
        }, 2000);
      });
  }
  return pending;
}

/**
 * Verifies the user with the auth server, but tells "signed out" apart from
 * "couldn't reach the server". Returns user: null only when really signed out.
 */
export async function verifyUser(): Promise<{ user: User | null; offline: boolean }> {
  const { data, error } = await supabase.auth.getUser();
  if (data.user) return { user: data.user, offline: false };

  const status = (error as { status?: number } | null)?.status;
  const definitelySignedOut =
    !error || error.name === "AuthSessionMissingError" || status === 401 || status === 403;
  if (definitelySignedOut) return { user: null, offline: false };

  // Network error, timeout or rate limit: trust the local session for now.
  const { data: session } = await supabase.auth.getSession();
  return { user: session.session?.user ?? null, offline: true };
}

const LOCAL_KEYS = ["eduprimeLevel", "eduprimeLastStudy", "eduprimeNotificationsSeenAt", "eduprimeReminders", "eduprimeReminderShownOn"];

/** Signs out and clears this device's per-user data (important on shared phones). */
export async function signOutAndClear() {
  await supabase.auth.signOut().catch(() => undefined);
  LOCAL_KEYS.forEach((key) => localStorage.removeItem(key));
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.controller?.postMessage("eduprime:clear-content");
  }
}
