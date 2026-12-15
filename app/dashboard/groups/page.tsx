"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, Check, LogOut, Loader2, MessagesSquare, Plus, UsersRound, KeyRound } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth";
import { awardBadges } from "@/lib/progress";
import { useToast } from "@/components/ToastContext";

type Group = { id: string; name: string; invite_code: string; created_by: string | null; created_at: string };
type GroupWithCount = Group & { memberCount: number };

const input =
  "w-full rounded-[10px] border border-line bg-canvas px-3.5 py-2.5 text-sm text-fg placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary";
const primaryButton =
  "inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-primary px-4 py-2.5 text-sm font-medium text-on-primary transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50";

export default function GroupsPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [userId, setUserId] = useState<string | null>(null);
  const [groups, setGroups] = useState<GroupWithCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [code, setCode] = useState("");
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const loadGroups = useCallback(async (uid: string) => {
    const { data: memberships } = await supabase.from("study_group_members").select("group_id").eq("user_id", uid);
    const ids = ((memberships ?? []) as { group_id: string }[]).map((m) => m.group_id);
    if (ids.length === 0) {
      setGroups([]);
      setLoading(false);
      return;
    }
    const [{ data: groupRows }, { data: memberRows }] = await Promise.all([
      supabase.from("study_groups").select("id, name, invite_code, created_by, created_at").in("id", ids).order("created_at", { ascending: false }),
      supabase.from("study_group_members").select("group_id").in("group_id", ids),
    ]);
    const counts: Record<string, number> = {};
    ((memberRows ?? []) as { group_id: string }[]).forEach((m) => (counts[m.group_id] = (counts[m.group_id] ?? 0) + 1));
    setGroups(((groupRows ?? []) as Group[]).map((g) => ({ ...g, memberCount: counts[g.id] ?? 1 })));
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await getCurrentUser();
      if (!active || !data.user) return;
      setUserId(data.user.id);
      await loadGroups(data.user.id);
    })();
    return () => {
      active = false;
    };
  }, [loadGroups]);

  const afterJoin = async (group: Group, verb: string) => {
    if (!userId) return;
    const badges = await awardBadges(userId);
    showToast({
      type: "success",
      title: `${verb} ${group.name}`,
      message: badges.length ? `New badge: ${badges.join(", ")}` : undefined,
    });
    router.push(`/dashboard/groups/${group.id}`);
  };

  const createGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || creating) return;
    setCreating(true);
    const { data, error } = await supabase.rpc("create_study_group", { p_name: newName.trim() });
    setCreating(false);
    if (error || !data) {
      showToast({ type: "error", title: "Couldn't create group", message: error?.message });
      return;
    }
    setNewName("");
    await afterJoin(data as Group, "Created");
  };

  const joinGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || joining) return;
    setJoining(true);
    const { data, error } = await supabase.rpc("join_study_group", { p_code: code.trim() });
    setJoining(false);
    if (error || !data) {
      showToast({ type: "error", title: "Couldn't join", message: error?.message ?? "Check the code and try again." });
      return;
    }
    setCode("");
    await afterJoin(data as Group, "Joined");
  };

  const leaveGroup = async (group: Group) => {
    if (!userId) return;
    if (!window.confirm(`Leave "${group.name}"? You can rejoin later with the invite code.`)) return;
    const { error } = await supabase.from("study_group_members").delete().eq("group_id", group.id).eq("user_id", userId);
    if (error) {
      showToast({ type: "error", title: "Couldn't leave group", message: error.message });
      return;
    }
    setGroups((gs) => gs.filter((g) => g.id !== group.id));
    showToast({ type: "info", title: `You left ${group.name}` });
  };

  const copyCode = async (group: Group) => {
    try {
      await navigator.clipboard.writeText(group.invite_code);
      setCopied(group.id);
      setTimeout(() => setCopied((c) => (c === group.id ? null : c)), 1500);
    } catch {
      showToast({ type: "warning", title: "Copy failed", message: `The code is ${group.invite_code}` });
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 p-4 sm:p-6">
      <div>
        <h1 className="flex items-center gap-2 text-lg font-semibold text-fg sm:text-xl">
          <UsersRound size={20} className="text-primary" /> Study groups
        </h1>
        <p className="mt-1 text-xs text-muted sm:text-sm">
          Study with classmates: create a group, share its code, and chat in real time.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <form onSubmit={createGroup} className="rounded-2xl border border-line bg-surface p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-fg">
            <Plus size={15} className="text-primary" /> Create a group
          </h2>
          <div className="mt-3 flex gap-2">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Anatomy 200L squad"
              maxLength={60}
              className={input}
              aria-label="Group name"
            />
            <button type="submit" disabled={creating || !newName.trim()} className={primaryButton}>
              {creating ? <Loader2 size={14} className="animate-spin" /> : "Create"}
            </button>
          </div>
        </form>

        <form onSubmit={joinGroup} className="rounded-2xl border border-line bg-surface p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-fg">
            <KeyRound size={15} className="text-primary" /> Join with a code
          </h2>
          <div className="mt-3 flex gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="6-character code"
              maxLength={12}
              className={`${input} font-mono uppercase tracking-widest`}
              aria-label="Invite code"
            />
            <button type="submit" disabled={joining || !code.trim()} className={primaryButton}>
              {joining ? <Loader2 size={14} className="animate-spin" /> : "Join"}
            </button>
          </div>
        </form>
      </div>

      <div>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">My groups</h2>
        {loading ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {[0, 1].map((i) => (
              <div key={i} className="h-28 animate-pulse rounded-2xl border border-line bg-surface" />
            ))}
          </div>
        ) : groups.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface p-8 text-center">
            <MessagesSquare size={28} className="mx-auto text-muted opacity-60" />
            <p className="mt-3 text-sm font-medium text-fg">You&apos;re not in any groups yet</p>
            <p className="mt-1 text-xs text-muted">Create one above, or ask a classmate for their invite code.</p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {groups.map((group) => (
              <div key={group.id} className="flex flex-col rounded-2xl border border-line bg-surface p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/dashboard/groups/${group.id}`} className="block truncate font-semibold text-fg hover:text-primary">
                      {group.name}
                    </Link>
                    <p className="text-xs text-muted">
                      {group.memberCount} member{group.memberCount === 1 ? "" : "s"}
                      {group.created_by === userId ? " · You created this" : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyCode(group)}
                    title="Copy invite code"
                    className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-lg border border-line bg-canvas px-2.5 py-1.5 font-mono text-xs tracking-widest text-fg hover:bg-raised"
                  >
                    {group.invite_code}
                    {copied === group.id ? <Check size={13} className="text-primary" /> : <Copy size={13} className="text-muted" />}
                  </button>
                </div>
                <div className="mt-4 flex gap-2">
                  <Link href={`/dashboard/groups/${group.id}`} className={`${primaryButton} flex-1`}>
                    <MessagesSquare size={14} /> Open chat
                  </Link>
                  <button
                    type="button"
                    onClick={() => leaveGroup(group)}
                    className="inline-flex items-center gap-1.5 rounded-[10px] border border-line px-3 py-2 text-sm text-muted transition hover:border-danger hover:text-danger"
                  >
                    <LogOut size={14} /> Leave
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
