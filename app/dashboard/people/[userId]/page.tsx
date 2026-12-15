"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, UserPlus, UserCheck, Hand, Trophy } from "lucide-react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth";
import { isRecentlyOnline, type PresenceRow } from "@/lib/notifications";
import { useToast } from "@/components/ToastContext";

type Profile = {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
};

type Score = { id: string; percentage: number | string | null; created_at: string; subject_id: string | null };

export default function UserProfilePage() {
  const { showToast } = useToast();
  const params = useParams<{ userId: string }>();
  const userId = params.userId;

  const [profile, setProfile] = useState<Profile | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [hasWaved, setHasWaved] = useState(false);
  const [followers, setFollowers] = useState(0);
  const [following, setFollowing] = useState(0);
  const [presence, setPresence] = useState<PresenceRow | null>(null);
  const [scores, setScores] = useState<Score[]>([]);
  const [subjectNames, setSubjectNames] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!userId) return;
    let active = true;

    const load = async () => {
      const { data: me } = await getCurrentUser();
      const myId = me.user?.id ?? null;
      const head = { count: "exact" as const, head: true };

      const [profileRes, myFollowRes, followersRes, followingRes, presenceRes, scoresRes, waveRes] = await Promise.all([
        supabase.from("profiles").select("id, username, full_name, avatar_url, bio").eq("id", userId).maybeSingle(),
        myId
          ? supabase.from("user_follows").select("id").eq("follower_id", myId).eq("following_id", userId).maybeSingle()
          : Promise.resolve({ data: null }),
        supabase.from("user_follows").select("id", head).eq("following_id", userId),
        supabase.from("user_follows").select("id", head).eq("follower_id", userId),
        supabase.from("user_presence").select("user_id, is_online, last_seen").eq("user_id", userId).maybeSingle(),
        supabase
          .from("cbt_results")
          .select("id, percentage, created_at, subject_id")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(5),
        myId
          ? supabase.from("user_waves").select("id").eq("sender_id", myId).eq("receiver_id", userId).limit(1)
          : Promise.resolve({ data: [] }),
      ]);

      const scoreRows = (scoresRes.data ?? []) as Score[];
      const subjectIds = Array.from(new Set(scoreRows.map((s) => s.subject_id).filter((id): id is string => !!id)));
      const names: Record<string, string> = {};
      if (subjectIds.length > 0) {
        const { data } = await supabase.from("subjects").select("id, name").in("id", subjectIds);
        ((data ?? []) as { id: string; name: string }[]).forEach((s) => (names[s.id] = s.name));
      }

      if (!active) return;
      setCurrentUserId(myId);
      setProfile((profileRes.data as Profile | null) ?? null);
      setNotFound(!profileRes.data);
      setIsFollowing(!!myFollowRes.data);
      setFollowers(followersRes.count ?? 0);
      setFollowing(followingRes.count ?? 0);
      setPresence((presenceRes.data as PresenceRow | null) ?? null);
      setScores(scoreRows);
      setSubjectNames(names);
      setHasWaved(((waveRes.data as unknown[] | null) ?? []).length > 0);
    };

    void load();
    return () => {
      active = false;
    };
  }, [userId]);

  const handleFollow = async () => {
    if (!currentUserId) return;
    const was = isFollowing;
    setIsFollowing(!was);
    setFollowers((c) => Math.max(0, c + (was ? -1 : 1)));
    const { error } = was
      ? await supabase.from("user_follows").delete().eq("follower_id", currentUserId).eq("following_id", userId)
      : await supabase.from("user_follows").insert({ follower_id: currentUserId, following_id: userId });
    if (error) {
      setIsFollowing(was);
      setFollowers((c) => Math.max(0, c + (was ? 1 : -1)));
      showToast({ type: "error", title: "Couldn't update follow", message: error.message });
    }
  };

  const handleWave = async () => {
    if (!currentUserId || hasWaved) return;
    setHasWaved(true);
    const { error } = await supabase.from("user_waves").insert({ sender_id: currentUserId, receiver_id: userId });
    if (error) {
      setHasWaved(false);
      showToast({ type: "error", title: "Couldn't send wave", message: error.message });
      return;
    }
    showToast({ type: "success", title: "Wave sent 👋" });
  };

  if (notFound) {
    return (
      <div className="m-4 rounded-xl border border-line bg-surface p-10 text-center text-sm text-muted sm:m-6">
        This profile doesn&apos;t exist.{" "}
        <Link href="/dashboard/people" className="font-medium text-primary">
          Back to people
        </Link>
      </div>
    );
  }

  if (!profile) {
    return <div className="m-4 h-48 animate-pulse rounded-xl border border-line bg-surface sm:m-6" />;
  }

  const displayName = profile.full_name || profile.username || "Learner";
  const online = isRecentlyOnline(presence);
  const isMe = currentUserId === profile.id;
  const lastSeen =
    !online && presence?.last_seen
      ? `Last seen ${new Date(presence.last_seen).toLocaleDateString(undefined, { day: "numeric", month: "short" })}`
      : null;

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <Link href="/dashboard/people" className="inline-flex items-center gap-2 text-sm font-medium text-fg hover:text-primary">
        <ArrowLeft size={16} /> Back to people
      </Link>

      <div className="rounded-2xl border border-line bg-surface p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative">
              <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-primary-soft text-lg font-bold text-primary">
                {profile.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  displayName.slice(0, 2).toUpperCase()
                )}
              </div>
              {online && <span className="absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full border-2 border-surface bg-primary" />}
            </div>
            <div>
              <h1 className="text-xl font-bold text-fg">{displayName}</h1>
              <p className="text-sm text-muted">
                {profile.username ? `@${profile.username} · ` : ""}
                {online ? "Online now" : lastSeen ?? "Offline"}
              </p>
            </div>
          </div>

          {!isMe && (
            <div className="flex gap-2">
              <button
                onClick={handleFollow}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  isFollowing ? "border border-primary text-primary hover:bg-primary-soft" : "bg-primary text-on-primary hover:bg-primary-hover"
                }`}
              >
                {isFollowing ? <UserCheck size={14} /> : <UserPlus size={14} />} {isFollowing ? "Following" : "Follow"}
              </button>
              <button
                onClick={handleWave}
                disabled={hasWaved}
                className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                  hasWaved ? "border-line bg-raised text-muted" : "border-primary text-primary hover:bg-primary-soft"
                }`}
              >
                <Hand size={14} /> {hasWaved ? "Waved" : "Wave"}
              </button>
            </div>
          )}
        </div>

        <p className="mt-4 text-sm text-muted">{profile.bio || "No bio yet."}</p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {[
          { label: "Followers", value: followers },
          { label: "Following", value: following },
          { label: "Exams taken", value: scores.length === 5 ? "5+" : scores.length },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-line bg-surface p-4">
            <p className="text-xs uppercase tracking-wide text-muted">{item.label}</p>
            <p className="mt-2 text-xl font-bold text-fg">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-line bg-surface p-4">
        <div className="mb-3 flex items-center gap-2">
          <Trophy size={16} className="text-primary" />
          <h2 className="font-semibold text-fg">Recent CBT scores</h2>
        </div>

        {scores.length === 0 ? (
          <p className="text-sm text-muted">No CBT results yet.</p>
        ) : (
          <div className="space-y-2">
            {scores.map((score) => (
              <div key={score.id} className="flex items-center justify-between gap-3 rounded-lg bg-raised px-3 py-2">
                <span className="min-w-0 truncate text-sm text-fg">
                  {(score.subject_id && subjectNames[score.subject_id]) || "CBT exam"}
                  <span className="ml-2 text-xs text-muted">{new Date(score.created_at).toLocaleDateString()}</span>
                </span>
                <span className="text-sm font-semibold text-primary">{Math.round(Number(score.percentage || 0))}%</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
