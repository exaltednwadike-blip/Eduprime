"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, UserPlus, UserCheck, ArrowUpRight, Hand, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth";
import { onlineMap } from "@/lib/notifications";
import { useToast } from "@/components/ToastContext";

type ProfileCard = {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
};

const initials = (p: ProfileCard) =>
  (p.full_name || p.username || "ST")
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

function Avatar({ person, size = 48 }: { person: ProfileCard; size?: number }) {
  return (
    <div
      className="flex flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-soft text-sm font-bold text-primary"
      style={{ width: size, height: size }}
    >
      {person.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={person.avatar_url} alt="" className="h-full w-full object-cover" />
      ) : (
        initials(person)
      )}
    </div>
  );
}

export default function PeoplePage() {
  const { showToast } = useToast();
  const [userId, setUserId] = useState<string | null>(null);
  const [people, setPeople] = useState<ProfileCard[]>([]);
  const [online, setOnline] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [followingMap, setFollowingMap] = useState<Record<string, boolean>>({});
  const [waveMap, setWaveMap] = useState<Record<string, boolean>>({});

  // Debounce the search box.
  useEffect(() => {
    const t = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    let active = true;

    const load = async () => {
      const { data: userData } = await getCurrentUser();
      const user = userData.user;
      if (!active) return;
      setUserId(user?.id ?? null);

      let request = supabase
        .from("profiles")
        .select("id, username, full_name, avatar_url, bio")
        .neq("id", user?.id || "00000000-0000-0000-0000-000000000000")
        .order("full_name", { ascending: true })
        .limit(40);

      // Strip characters that would break the PostgREST "or" filter.
      const term = search.replace(/[,()%*\\]/g, " ").trim();
      if (term) request = request.or(`full_name.ilike.%${term}%,username.ilike.%${term}%`);

      const { data: profileData } = await request;
      const list = (profileData ?? []) as ProfileCard[];
      const ids = list.map((p) => p.id);

      const follows: Record<string, boolean> = {};
      const waves: Record<string, boolean> = {};
      if (user && ids.length > 0) {
        const [{ data: followData }, { data: waveData }] = await Promise.all([
          supabase.from("user_follows").select("following_id").eq("follower_id", user.id).in("following_id", ids),
          supabase.from("user_waves").select("receiver_id").eq("sender_id", user.id).in("receiver_id", ids),
        ]);
        ((followData ?? []) as { following_id: string }[]).forEach((r) => (follows[r.following_id] = true));
        ((waveData ?? []) as { receiver_id: string }[]).forEach((r) => (waves[r.receiver_id] = true));
      }
      const presence = await onlineMap(ids);

      if (!active) return;
      setPeople(list);
      setOnline(presence);
      setFollowingMap(follows);
      setWaveMap(waves);
      setLoading(false);
    };

    void load();
    return () => {
      active = false;
    };
  }, [search]);

  const toggleFollow = async (profileId: string) => {
    if (!userId) return;
    const isFollowing = !!followingMap[profileId];
    setFollowingMap((prev) => ({ ...prev, [profileId]: !isFollowing }));

    const { error } = isFollowing
      ? await supabase.from("user_follows").delete().eq("follower_id", userId).eq("following_id", profileId)
      : await supabase.from("user_follows").insert({ follower_id: userId, following_id: profileId });

    if (error) {
      setFollowingMap((prev) => ({ ...prev, [profileId]: isFollowing }));
      showToast({ type: "error", title: "Couldn't update follow", message: error.message });
    }
  };

  const sendWave = async (profileId: string) => {
    if (!userId || waveMap[profileId]) return;
    setWaveMap((prev) => ({ ...prev, [profileId]: true }));
    const { error } = await supabase.from("user_waves").insert({ sender_id: userId, receiver_id: profileId });
    if (error) {
      setWaveMap((prev) => ({ ...prev, [profileId]: false }));
      showToast({ type: "error", title: "Couldn't send wave", message: error.message });
      return;
    }
    showToast({ type: "success", title: "Wave sent 👋" });
  };

  const onlineCount = people.filter((p) => online[p.id]).length;

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="rounded-xl border border-line bg-surface p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-lg font-bold text-fg">People</h1>
            <p className="text-xs text-muted">
              Connect with classmates and study partners{onlineCount > 0 ? ` · ${onlineCount} online now` : ""}.
            </p>
          </div>
          <label className="flex items-center gap-2 rounded-lg border border-line bg-canvas px-3 py-2 sm:w-72">
            <Search size={16} className="text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or username"
              aria-label="Search people"
              className="w-full bg-transparent text-sm text-fg outline-none placeholder:text-muted"
            />
            {loading && search && <Loader2 size={14} className="animate-spin text-muted" />}
          </label>
        </div>
      </div>

      {loading && people.length === 0 ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-xl border border-line bg-surface" />
          ))}
        </div>
      ) : people.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-10 text-center text-sm text-muted">
          {search ? `No one matches "${search}".` : "No other students yet."}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {people.map((person) => (
            <div key={person.id} className="flex flex-col rounded-xl border border-line bg-surface p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="relative">
                    <Avatar person={person} />
                    {online[person.id] && (
                      <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-surface bg-primary" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <Link href={`/dashboard/people/${person.id}`} className="block truncate font-semibold text-fg hover:text-primary">
                      {person.full_name || person.username || "Learner"}
                    </Link>
                    {person.username && <p className="truncate text-xs text-muted">@{person.username}</p>}
                  </div>
                </div>
                <span
                  className={`flex-shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${
                    online[person.id] ? "bg-primary-soft text-primary" : "bg-raised text-muted"
                  }`}
                >
                  {online[person.id] ? "Online" : "Offline"}
                </span>
              </div>

              <p className="mt-3 line-clamp-2 flex-1 text-sm text-muted">{person.bio || "No bio yet."}</p>

              <div className="mt-4 flex gap-2">
                <button
                  onClick={() => toggleFollow(person.id)}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    followingMap[person.id]
                      ? "border border-primary text-primary hover:bg-primary-soft"
                      : "bg-primary text-on-primary hover:bg-primary-hover"
                  }`}
                >
                  {followingMap[person.id] ? <UserCheck size={14} /> : <UserPlus size={14} />}
                  {followingMap[person.id] ? "Following" : "Follow"}
                </button>
                <button
                  onClick={() => sendWave(person.id)}
                  disabled={!!waveMap[person.id]}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                    waveMap[person.id] ? "border-line bg-raised text-muted" : "border-primary text-primary hover:bg-primary-soft"
                  }`}
                >
                  <Hand size={14} /> {waveMap[person.id] ? "Waved" : "Wave"}
                </button>
              </div>

              <Link href={`/dashboard/people/${person.id}`} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary">
                View profile <ArrowUpRight size={14} />
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
