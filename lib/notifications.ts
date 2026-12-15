import { supabase } from "@/lib/supabase";

export type NotificationItem = {
  id: string;
  type: "activity" | "wave" | "follow" | "badge" | string;
  title: string;
  description: string | null;
  created_at: string;
  unread: boolean;
  href?: string;
  icon?: string | null;
};

const SEEN_KEY = "eduprimeNotificationsSeenAt";
export const NOTIFICATIONS_SEEN_EVENT = "eduprime:notifications-seen";

const readLocalSeen = () => {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(SEEN_KEY);
};

/** When the user last opened notifications (ISO string), or null if never. */
export async function getNotificationsSeenAt(userId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("notifications_seen_at")
    .eq("id", userId)
    .maybeSingle();
  if (error) return readLocalSeen();
  return (data?.notifications_seen_at as string | null) ?? readLocalSeen();
}

export async function markNotificationsSeen(userId: string) {
  const now = new Date().toISOString();
  if (typeof window !== "undefined") window.localStorage.setItem(SEEN_KEY, now);
  await supabase.from("profiles").update({ notifications_seen_at: now }).eq("id", userId);
  if (typeof window !== "undefined") window.dispatchEvent(new Event(NOTIFICATIONS_SEEN_EVENT));
  return now;
}

/** Unread = waves + follows received + badges earned since notifications were last opened. */
export async function countUnread(userId: string): Promise<number> {
  const seenAt = await getNotificationsSeenAt(userId);
  const head = { count: "exact" as const, head: true };

  let waves = supabase.from("user_waves").select("id", head).eq("receiver_id", userId);
  let follows = supabase.from("user_follows").select("id", head).eq("following_id", userId);
  let badges = supabase.from("user_badges").select("id", head).eq("user_id", userId);
  if (seenAt) {
    waves = waves.gt("created_at", seenAt);
    follows = follows.gt("created_at", seenAt);
    badges = badges.gt("earned_at", seenAt);
  }

  const [w, f, b] = await Promise.all([waves, follows, badges]);
  return (w.count ?? 0) + (f.count ?? 0) + (b.count ?? 0);
}

type ProfileName = { id: string; full_name: string | null; username: string | null };

export async function profileNames(ids: string[]): Promise<Record<string, string>> {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (unique.length === 0) return {};
  const { data } = await supabase.from("profiles").select("id, full_name, username").in("id", unique);
  const map: Record<string, string> = {};
  ((data ?? []) as ProfileName[]).forEach((p) => {
    map[String(p.id)] = (p.full_name || p.username || "A student").trim();
  });
  return map;
}

/** All notifications for the user, newest first. */
export async function loadNotifications(userId: string): Promise<NotificationItem[]> {
  const seenAt = await getNotificationsSeenAt(userId);
  const isUnread = (created: string) => !seenAt || new Date(created).getTime() > new Date(seenAt).getTime();

  const [activityRes, waveRes, followRes, badgeRes] = await Promise.all([
    supabase
      .from("user_activity")
      .select("id, type, title, description, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(30),
    supabase
      .from("user_waves")
      .select("id, sender_id, created_at")
      .eq("receiver_id", userId)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("user_follows")
      .select("id, follower_id, created_at")
      .eq("following_id", userId)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("user_badges")
      .select("id, badge_id, earned_at")
      .eq("user_id", userId)
      .order("earned_at", { ascending: false }),
  ]);

  const waves = (waveRes.data ?? []) as { id: string; sender_id: string; created_at: string }[];
  const follows = (followRes.data ?? []) as { id: string; follower_id: string; created_at: string }[];
  const userBadges = (badgeRes.data ?? []) as { id: string; badge_id: string; earned_at: string }[];

  const names = await profileNames([...waves.map((w) => w.sender_id), ...follows.map((f) => f.follower_id)]);

  const badgeIds = Array.from(new Set(userBadges.map((b) => b.badge_id)));
  const badgeMap: Record<string, { name: string; icon: string | null; description: string | null }> = {};
  if (badgeIds.length > 0) {
    const { data } = await supabase.from("badges").select("id, name, icon, description").in("id", badgeIds);
    ((data ?? []) as { id: string; name: string; icon: string | null; description: string | null }[]).forEach((b) => {
      badgeMap[String(b.id)] = b;
    });
  }

  const items: NotificationItem[] = [
    ...((activityRes.data ?? []) as { id: string; type: string | null; title: string; description: string | null; created_at: string }[])
      // Badge activity duplicates the badge entries below.
      .filter((a) => a.type !== "badge")
      .map((a) => ({
        id: `activity-${a.id}`,
        type: "activity",
        title: a.title,
        description: a.description,
        created_at: a.created_at,
        // Your own activity is never "unread".
        unread: false,
      })),
    ...waves.map((w) => ({
      id: `wave-${w.id}`,
      type: "wave",
      title: `${names[w.sender_id] ?? "A student"} waved at you`,
      description: "Say hi back from their profile.",
      created_at: w.created_at,
      unread: isUnread(w.created_at),
      href: `/dashboard/people/${w.sender_id}`,
    })),
    ...follows.map((f) => ({
      id: `follow-${f.id}`,
      type: "follow",
      title: `${names[f.follower_id] ?? "A student"} started following you`,
      description: null,
      created_at: f.created_at,
      unread: isUnread(f.created_at),
      href: `/dashboard/people/${f.follower_id}`,
    })),
    ...userBadges.map((b) => {
      const badge = badgeMap[String(b.badge_id)];
      return {
        id: `badge-${b.id}`,
        type: "badge",
        title: `You earned the ${badge?.name ?? "new"} badge`,
        description: badge?.description ?? null,
        created_at: b.earned_at,
        unread: isUnread(b.earned_at),
        href: "/dashboard/profile",
        icon: badge?.icon ?? null,
      };
    }),
  ];

  return items.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

// ---------------------------------------------------------------------------
// Presence
// ---------------------------------------------------------------------------

export type PresenceRow = { user_id: string; is_online: boolean | null; last_seen: string | null };

/** Online = flagged online and seen within the last 2 minutes (the heartbeat runs every 60s). */
export const isRecentlyOnline = (row: PresenceRow | null | undefined) =>
  !!row?.is_online && !!row.last_seen && Date.now() - new Date(row.last_seen).getTime() < 2 * 60 * 1000;

export async function onlineMap(userIds: string[]): Promise<Record<string, boolean>> {
  if (userIds.length === 0) return {};
  const { data } = await supabase.from("user_presence").select("user_id, is_online, last_seen").in("user_id", userIds);
  const map: Record<string, boolean> = {};
  ((data ?? []) as PresenceRow[]).forEach((row) => {
    map[String(row.user_id)] = isRecentlyOnline(row);
  });
  return map;
}

// ---------------------------------------------------------------------------
// Study reminder (shown by the open app; needs no server setup)
// ---------------------------------------------------------------------------

export const REMINDERS_KEY = "eduprimeReminders";
const REMINDER_SHOWN_KEY = "eduprimeReminderShownOn";

export const remindersEnabled = () =>
  typeof window !== "undefined" &&
  window.localStorage.getItem(REMINDERS_KEY) === "on" &&
  "Notification" in window &&
  Notification.permission === "granted";

/** At most once a day, after 6pm, if today's question goal isn't met yet. */
export async function maybeShowStudyReminder(userId: string) {
  if (!remindersEnabled()) return;
  const now = new Date();
  if (now.getHours() < 18) return;
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  if (window.localStorage.getItem(REMINDER_SHOWN_KEY) === today) return;

  const { data } = await supabase
    .from("daily_goals")
    .select("target, completed")
    .eq("user_id", userId)
    .eq("goal_date", today)
    .maybeSingle();
  const left = Number(data?.target ?? 25) - Number(data?.completed ?? 0);
  if (left <= 0) return;

  window.localStorage.setItem(REMINDER_SHOWN_KEY, today);
  const title = "EduPrime study reminder";
  const options = { body: `You're ${left} question${left === 1 ? "" : "s"} from today's goal.`, icon: "/logo-512.png" };
  try {
    // Phones only allow notifications through the service worker.
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration("/") : undefined;
    if (reg) await reg.showNotification(title, options);
    else new Notification(title, options);
  } catch {
    // Notifications unavailable; nothing else to do.
  }
}
