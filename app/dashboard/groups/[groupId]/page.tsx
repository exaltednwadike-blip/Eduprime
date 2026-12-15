"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Send, Loader2, Copy, Check, UsersRound } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth";
import { onlineMap, profileNames } from "@/lib/notifications";
import { useToast } from "@/components/ToastContext";

type Group = { id: string; name: string; invite_code: string; created_by: string | null };
type Message = { id: string; group_id: string; user_id: string; message: string; created_at: string };

const timeLabel = (iso: string) => {
  const d = new Date(iso);
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay
    ? d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
    : d.toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
};

export default function GroupChatPage() {
  const params = useParams<{ groupId: string }>();
  const groupId = params.groupId;
  const { showToast } = useToast();

  const [userId, setUserId] = useState<string | null>(null);
  const [group, setGroup] = useState<Group | null>(null);
  const [notMember, setNotMember] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [online, setOnline] = useState<Record<string, boolean>>({});
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const namesRef = useRef(names);
  useEffect(() => {
    namesRef.current = names;
  }, [names]);

  // Initial load: group, members, last 100 messages.
  useEffect(() => {
    if (!groupId) return;
    let active = true;
    (async () => {
      const { data: me } = await getCurrentUser();
      const myId = me.user?.id ?? null;

      const [{ data: groupRow }, { data: members }, { data: msgRows }] = await Promise.all([
        supabase.from("study_groups").select("id, name, invite_code, created_by").eq("id", groupId).maybeSingle(),
        supabase.from("study_group_members").select("user_id").eq("group_id", groupId),
        supabase
          .from("group_messages")
          .select("id, group_id, user_id, message, created_at")
          .eq("group_id", groupId)
          .order("created_at", { ascending: false })
          .limit(100),
      ]);

      const ids = ((members ?? []) as { user_id: string }[]).map((m) => m.user_id);
      const msgs = ((msgRows ?? []) as Message[]).reverse();
      const [nameMap, presence] = await Promise.all([
        profileNames([...ids, ...msgs.map((m) => m.user_id)]),
        onlineMap(ids),
      ]);

      if (!active) return;
      setUserId(myId);
      setGroup((groupRow as Group | null) ?? null);
      setNotMember(!groupRow || (!!myId && !ids.includes(myId)));
      setMemberIds(ids);
      setMessages(msgs);
      setNames(nameMap);
      setOnline(presence);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [groupId]);

  // Live messages.
  useEffect(() => {
    if (!groupId) return;
    const channel = supabase
      .channel(`group-chat-${groupId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "group_messages", filter: `group_id=eq.${groupId}` },
        async (payload) => {
          const msg = payload.new as Message;
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          if (!namesRef.current[msg.user_id]) {
            const n = await profileNames([msg.user_id]);
            setNames((p) => ({ ...p, ...n }));
          }
        }
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [groupId]);

  // Refresh who's online every minute.
  useEffect(() => {
    if (memberIds.length === 0) return;
    const interval = setInterval(() => void onlineMap(memberIds).then(setOnline), 60_000);
    return () => clearInterval(interval);
  }, [memberIds]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  const send = async () => {
    const text = draft.trim();
    if (!text || !userId || sending) return;
    setSending(true);
    const { data, error } = await supabase
      .from("group_messages")
      .insert({ group_id: groupId, user_id: userId, message: text.slice(0, 2000) })
      .select("id, group_id, user_id, message, created_at")
      .single();
    setSending(false);
    if (error) {
      showToast({ type: "error", title: "Message not sent", message: error.message });
      return;
    }
    setDraft("");
    if (data) setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data as Message]));
  };

  const sortedMembers = useMemo(
    () =>
      [...memberIds].sort((a, b) => Number(!!online[b]) - Number(!!online[a]) || (names[a] ?? "").localeCompare(names[b] ?? "")),
    [memberIds, online, names]
  );

  const copyCode = async () => {
    if (!group) return;
    try {
      await navigator.clipboard.writeText(group.invite_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      showToast({ type: "warning", title: "Copy failed", message: `The code is ${group.invite_code}` });
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (notMember || !group) {
    return (
      <div className="m-4 rounded-2xl border border-line bg-surface p-8 text-center sm:m-6">
        <p className="text-sm font-medium text-fg">You&apos;re not a member of this group.</p>
        <p className="mt-1 text-xs text-muted">Ask a member for the invite code and join from the Groups page.</p>
        <Link href="/dashboard/groups" className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary">
          <ArrowLeft size={14} /> Back to groups
        </Link>
      </div>
    );
  }

  const onlineCount = memberIds.filter((id) => online[id]).length;

  return (
    <div className="mx-auto flex h-[calc(100dvh-3.5rem)] w-full max-w-5xl flex-col gap-3 p-3 sm:p-6 md:h-[calc(100vh-3.5rem)]">
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/dashboard/groups" className="rounded-lg p-1.5 text-muted hover:bg-raised hover:text-fg" aria-label="Back to groups">
            <ArrowLeft size={18} />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold text-fg">{group.name}</h1>
            <p className="text-xs text-muted">
              {memberIds.length} member{memberIds.length === 1 ? "" : "s"} · {onlineCount} online
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={copyCode}
          title="Copy invite code"
          className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-lg border border-line bg-canvas px-2.5 py-1.5 font-mono text-xs tracking-widest text-fg hover:bg-raised"
        >
          {group.invite_code}
          {copied ? <Check size={13} className="text-primary" /> : <Copy size={13} className="text-muted" />}
        </button>
      </div>

      <div className="flex min-h-0 flex-1 gap-3">
        <div className="flex min-h-0 flex-1 flex-col rounded-2xl border border-line bg-surface">
          <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
            {messages.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted">No messages yet. Say hello 👋</p>
            ) : (
              messages.map((m) => {
                const mine = m.user_id === userId;
                return (
                  <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 ${mine ? "bg-primary text-on-primary" : "bg-raised text-fg"}`}>
                      {!mine && <p className="mb-0.5 text-xs font-semibold text-primary">{names[m.user_id] ?? "Member"}</p>}
                      <p className="whitespace-pre-wrap break-words text-sm">{m.message}</p>
                      <p className={`mt-1 text-[10px] ${mine ? "text-on-primary/70" : "text-muted"}`}>{timeLabel(m.created_at)}</p>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
            className="flex items-end gap-2 border-t border-line p-3"
          >
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              rows={1}
              maxLength={2000}
              placeholder="Message the group (Enter to send, Shift+Enter for a new line)"
              aria-label="Message"
              className="max-h-32 min-h-10 flex-1 resize-none rounded-[10px] border border-line bg-canvas px-3 py-2 text-sm text-fg outline-none placeholder:text-muted focus:border-primary"
            />
            <button
              type="submit"
              disabled={!draft.trim() || sending}
              className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] bg-primary text-on-primary transition hover:bg-primary-hover disabled:opacity-50"
              aria-label="Send"
            >
              {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            </button>
          </form>
        </div>

        <aside className="hidden w-56 flex-shrink-0 overflow-y-auto rounded-2xl border border-line bg-surface p-3 md:block">
          <h2 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
            <UsersRound size={13} /> Members
          </h2>
          <ul className="space-y-1">
            {sortedMembers.map((id) => (
              <li key={id}>
                <Link href={id === userId ? "/dashboard/profile" : `/dashboard/people/${id}`} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-fg hover:bg-raised">
                  <span className={`h-2 w-2 flex-shrink-0 rounded-full ${online[id] ? "bg-primary" : "bg-line"}`} />
                  <span className="truncate">
                    {names[id] ?? "Member"}
                    {id === userId ? " (you)" : ""}
                    {id === group.created_by ? " ★" : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
