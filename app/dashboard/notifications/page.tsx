"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bell, CheckCircle2, BookOpen, Loader2, Hand, UserPlus, Award, Trophy, AlarmClock } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth";
import { loadNotifications, markNotificationsSeen, type NotificationItem } from "@/lib/notifications";

function itemIcon(item: NotificationItem) {
  if (item.icon) return <span className="text-base leading-none">{item.icon}</span>;
  switch (item.type) {
    case "wave":
      return <Hand size={18} className="text-primary" />;
    case "follow":
      return <UserPlus size={18} className="text-primary" />;
    case "badge":
      return <Award size={18} className="text-primary" />;
    default:
      break;
  }
  const title = item.title.toLowerCase();
  if (title.startsWith("completed")) return <CheckCircle2 size={18} className="text-primary" />;
  if (title.startsWith("studied")) return <BookOpen size={18} className="text-primary" />;
  if (title.includes("badge")) return <Trophy size={18} className="text-primary" />;
  return <Bell size={18} className="text-muted" />;
}

function dayLabel(dateKey: string) {
  const date = new Date(dateKey);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" });
}

export default function NotificationsPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async (uid: string) => {
    const list = await loadNotifications(uid);
    setItems(list.slice(0, 60));
    setLoading(false);
    // Compute unread first, then mark everything seen (also resets the bell).
    await markNotificationsSeen(uid);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await getCurrentUser();
      if (!active) return;
      if (!data.user) {
        setLoading(false);
        return;
      }
      setUserId(data.user.id);
      await refresh(data.user.id);
    })();
    return () => {
      active = false;
    };
  }, [refresh]);

  // New waves and follows appear live.
  useEffect(() => {
    if (!userId) return;
    const reload = () => void refresh(userId);
    const channel = supabase
      .channel(`notifications-page-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "user_waves", filter: `receiver_id=eq.${userId}` }, reload)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "user_follows", filter: `following_id=eq.${userId}` }, reload)
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, refresh]);

  const grouped = useMemo(() => {
    const groups: { key: string; items: NotificationItem[] }[] = [];
    items.forEach((item) => {
      const key = new Date(item.created_at).toDateString();
      const last = groups[groups.length - 1];
      if (last && last.key === key) last.items.push(item);
      else groups.push({ key, items: [item] });
    });
    return groups;
  }, [items]);

  const unreadCount = items.filter((i) => i.unread).length;

  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-semibold text-fg sm:text-xl">
            <Bell size={20} className="text-primary" /> Notifications
          </h1>
          <p className="mt-1 text-xs text-muted sm:text-sm">
            {unreadCount > 0 ? `${unreadCount} new since your last visit.` : "Waves, follows, badges and your recent activity."}
          </p>
        </div>
        <Link
          href="/dashboard/settings#reminders"
          className="inline-flex items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 py-2 text-xs font-medium text-fg transition hover:bg-raised"
        >
          <AlarmClock size={14} /> Study reminders
        </Link>
      </div>

      {loading ? (
        <div className="flex min-h-[30vh] items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-8 text-center">
          <Bell size={28} className="mx-auto text-muted opacity-60" />
          <p className="mt-3 text-sm font-medium text-fg">No notifications yet</p>
          <p className="mt-1 text-xs text-muted">Complete a CBT exam or study session to see activity here.</p>
        </div>
      ) : (
        grouped.map((group) => (
          <div key={group.key}>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{dayLabel(group.key)}</p>
            <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
              {group.items.map((item) => {
                const content = (
                  <>
                    <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-raised">{itemIcon(item)}</span>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm text-fg ${item.unread ? "font-semibold" : "font-medium"}`}>{item.title}</p>
                      {item.description && <p className="mt-0.5 text-xs text-muted">{item.description}</p>}
                    </div>
                    <div className="flex flex-shrink-0 items-center gap-2">
                      <span className="whitespace-nowrap text-[11px] text-muted">
                        {new Date(item.created_at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                      </span>
                      {item.unread && <span className="h-2 w-2 rounded-full bg-primary" aria-label="New" />}
                    </div>
                  </>
                );
                const className = `flex items-start gap-3 p-3.5 sm:p-4 ${item.unread ? "bg-primary-soft" : ""}`;
                return item.href ? (
                  <Link key={item.id} href={item.href} className={`${className} transition hover:bg-raised`}>
                    {content}
                  </Link>
                ) : (
                  <div key={item.id} className={className}>
                    {content}
                  </div>
                );
              })}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
