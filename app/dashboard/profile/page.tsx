"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { Award, Camera, ClipboardList, Download, Loader2, Medal, Monitor, Settings, Trophy } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth";
import { useToast } from "@/components/ToastContext";

type Badge = { id: string; key: string | null; name: string; description: string | null; icon: string | null };
type EarnedBadge = { badge_id: string; earned_at: string | null };
type Certificate = { id: string; topic_id: string; topic_name: string; completed_at: string };

const card = "rounded-2xl border border-line bg-surface p-4";
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch] ?? ch);

export default function ProfilePage() {
  const { showToast } = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [level, setLevel] = useState<string>("");
  const [questionsAnswered, setQuestionsAnswered] = useState(0);
  const [cbtTestsTaken, setCbtTestsTaken] = useState(0);
  const [averageScore, setAverageScore] = useState(0);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [allBadges, setAllBadges] = useState<Badge[]>([]);
  const [earned, setEarned] = useState<Record<string, string | null>>({});
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [bio, setBio] = useState<string>("");
  const [followers, setFollowers] = useState(0);
  const [following, setFollowing] = useState(0);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [loading, setLoading] = useState(true);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;

    (async () => {
      const { data } = await getCurrentUser();
      const currentUser = data.user;
      if (!active) return;
      const stored = localStorage.getItem("eduprimeLevel");
      if (stored) setLevel(stored);
      setUser(currentUser);
      if (!currentUser) {
        setLoading(false);
        return;
      }
      const uid = currentUser.id;
      const head = { count: "exact" as const, head: true };

      const [attemptsRes, cbtRes, completionRes, badgeRes, earnedRes, profileRes, followersRes, followingRes] =
        await Promise.all([
          supabase.from("question_attempts").select("id", head).eq("user_id", uid),
          supabase.from("cbt_results").select("percentage").eq("user_id", uid),
          supabase
            .from("topic_completions")
            .select("id, topic_id, completed_at")
            .eq("user_id", uid)
            .order("completed_at", { ascending: false }),
          supabase.from("badges").select("id, key, name, description, icon").order("name"),
          supabase.from("user_badges").select("badge_id, earned_at").eq("user_id", uid),
          supabase.from("profiles").select("avatar_url, bio").eq("id", uid).maybeSingle(),
          supabase.from("user_follows").select("id", head).eq("following_id", uid),
          supabase.from("user_follows").select("id", head).eq("follower_id", uid),
        ]);
      if (!active) return;

      const cbtData = (cbtRes.data ?? []) as { percentage: number | string | null }[];
      setQuestionsAnswered(attemptsRes.count ?? 0);
      setCbtTestsTaken(cbtData.length);
      setAverageScore(
        cbtData.length ? Math.round(cbtData.reduce((sum, r) => sum + Number(r.percentage || 0), 0) / cbtData.length) : 0
      );

      setAllBadges(((badgeRes.data ?? []) as Badge[]).map((b) => ({ ...b, id: String(b.id) })));
      const earnedMap: Record<string, string | null> = {};
      ((earnedRes.data ?? []) as EarnedBadge[]).forEach((e) => {
        earnedMap[String(e.badge_id)] = e.earned_at;
      });
      setEarned(earnedMap);

      const profile = profileRes.data as { avatar_url: string | null; bio: string | null } | null;
      setAvatarUrl(profile?.avatar_url || null);
      setBio(profile?.bio || "");
      setFollowers(followersRes.count ?? 0);
      setFollowing(followingRes.count ?? 0);

      const completions = (completionRes.data ?? []) as { id: string; topic_id: string; completed_at: string }[];
      const topicIds = Array.from(new Set(completions.map((c) => String(c.topic_id))));
      const topicNames: Record<string, string> = {};
      if (topicIds.length > 0) {
        const { data: topicData } = await supabase.from("topics").select("id, name").in("id", topicIds);
        ((topicData ?? []) as { id: string; name: string }[]).forEach((t) => {
          topicNames[String(t.id)] = t.name;
        });
      }
      if (!active) return;
      setCertificates(
        completions.map((c) => ({
          id: String(c.id),
          topic_id: String(c.topic_id),
          topic_name: topicNames[String(c.topic_id)] || "Completed topic",
          completed_at: c.completed_at,
        }))
      );

      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, []);

  const displayName = useMemo(() => {
    const rawName: string = user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Student";
    return rawName
      .split(" ")
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(" ");
  }, [user]);

  const initials = useMemo(() => {
    const parts = displayName.split(" ").filter(Boolean);
    return parts.length ? parts.map((n) => n[0]).slice(0, 2).join("").toUpperCase() : "?";
  }, [displayName]);

  const sortedBadges = useMemo(
    () =>
      [...allBadges].sort((a, b) => {
        const ae = a.id in earned ? 0 : 1;
        const be = b.id in earned ? 0 : 1;
        return ae - be || a.name.localeCompare(b.name);
      }),
    [allBadges, earned]
  );
  const earnedCount = allBadges.filter((b) => b.id in earned).length;

  const generateCertificate = (certificate: Certificate) => {
    const win = window.open("", "_blank");
    if (!win) {
      showToast({ type: "warning", title: "Allow pop-ups to download your certificate" });
      return;
    }

    const date = new Date(certificate.completed_at).toLocaleDateString(undefined, {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    win.document.write(`<!DOCTYPE html>
      <html>
        <head>
          <title>EduPrime Certificate</title>
          <style>
            body { font-family: Georgia, serif; margin: 0; background: #f6f8f7; color: #0f172a; }
            .certificate { max-width: 760px; margin: 40px auto; border: 2px solid #16a34a; border-radius: 18px; padding: 48px 40px; background: white; text-align: center; }
            .logo { color: #166534; font-weight: 700; letter-spacing: 0.12em; font-family: Arial, sans-serif; }
            h1 { color: #166534; margin: 16px 0 24px; font-size: 28px; }
            p { font-size: 18px; margin: 8px 0; }
            h2 { font-size: 34px; margin: 8px 0; }
            h3 { font-size: 26px; color: #15803d; margin: 8px 0; }
          </style>
        </head>
        <body>
          <div class="certificate">
            <div class="logo">EDUPRIME</div>
            <h1>Certificate of Completion</h1>
            <p>This certifies that</p>
            <h2>${escapeHtml(displayName)}</h2>
            <p>answered every question correctly in</p>
            <h3>${escapeHtml(certificate.topic_name)}</h3>
            <p>on ${escapeHtml(date)}</p>
          </div>
        </body>
      </html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file || !user) return;

    if (!file.type.startsWith("image/")) {
      showToast({ type: "error", title: "Please choose an image file" });
      input.value = "";
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      showToast({ type: "error", title: "Image too large", message: "Choose a photo under 2 MB." });
      input.value = "";
      return;
    }

    setUploadingAvatar(true);
    try {
      const filePath = `${user.id}/avatar`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true, contentType: file.type });
      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage.from("avatars").getPublicUrl(filePath);
      // Cache-bust so the new photo shows straight away.
      const avatar = publicUrlData?.publicUrl ? `${publicUrlData.publicUrl}?v=${Date.now()}` : null;
      if (!avatar) throw new Error("Avatar URL not available");

      const { error: updateError } = await supabase
        .from("profiles")
        .upsert({ id: user.id, avatar_url: avatar }, { onConflict: "id" });
      if (updateError) throw updateError;

      setAvatarUrl(avatar);
      showToast({ type: "success", title: "Profile photo updated" });
    } catch (error) {
      showToast({
        type: "error",
        title: "Upload failed",
        message: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setUploadingAvatar(false);
      input.value = "";
    }
  };

  const stats = [
    { label: "Questions answered", value: questionsAnswered, icon: ClipboardList },
    { label: "CBT tests taken", value: cbtTestsTaken, icon: Monitor },
    { label: "Average score", value: cbtTestsTaken ? `${averageScore}%` : "-", icon: Trophy },
    { label: "Badges earned", value: `${earnedCount}/${allBadges.length}`, icon: Medal },
  ];

  return (
    <div className="mx-auto w-full max-w-2xl space-y-3 p-4 sm:p-6">
      {/* Profile header */}
      <div className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
        <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
          <div className="relative">
            <div className="flex h-20 w-20 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-soft text-2xl font-semibold text-primary">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- user-uploaded avatar from Supabase storage
                <img src={avatarUrl} alt="Profile photo" className="h-full w-full object-cover" />
              ) : (
                initials
              )}
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingAvatar}
              className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-surface bg-primary text-on-primary hover:bg-primary-hover"
              aria-label="Upload profile photo"
            >
              {uploadingAvatar ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
            </button>
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-xl font-semibold text-fg sm:text-2xl">{displayName}</h1>
            <p className="truncate text-sm text-muted">{user?.email}</p>
            {bio && <p className="mt-1 text-sm text-fg">{bio}</p>}
            <p className="mt-1 text-xs text-muted">
              <span className="font-semibold text-fg">{followers}</span> followers ·{" "}
              <span className="font-semibold text-fg">{following}</span> following
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <span className="inline-flex items-center rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
                {level || "Level not set"}
              </span>
              <Link
                href="/dashboard/settings"
                className="inline-flex items-center gap-1.5 rounded-full bg-raised px-3 py-1 text-xs font-semibold text-fg transition hover:bg-line"
              >
                <Settings size={12} />
                Edit profile
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-line bg-surface p-3 sm:p-4">
            <stat.icon size={18} className="text-primary" />
            <p className="mt-1.5 text-lg font-semibold text-fg sm:text-xl">{loading ? "..." : stat.value}</p>
            <p className="text-xs text-muted">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Achievements */}
      <div className={card}>
        <div className="mb-4 flex items-center gap-2">
          <Trophy className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-fg">Achievements</h2>
        </div>
        {loading ? (
          <div className="h-24 animate-pulse rounded-xl bg-raised" />
        ) : sortedBadges.length === 0 ? (
          <p className="text-sm text-muted">No badges have been set up yet.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {sortedBadges.map((badge) => {
              const isEarned = badge.id in earned;
              const earnedAt = earned[badge.id];
              return (
                <div
                  key={badge.id}
                  className={`rounded-xl border p-3 ${isEarned ? "border-primary/40 bg-primary-soft" : "border-line bg-raised opacity-60"}`}
                >
                  <div className={`flex items-center justify-center rounded-full p-3 text-3xl ${isEarned ? "" : "grayscale"}`}>
                    {badge.icon || "🏅"}
                  </div>
                  <p className="mt-2 text-sm font-semibold text-fg">{badge.name}</p>
                  <p className="mt-1 text-xs text-muted">{badge.description}</p>
                  <p className="mt-2 text-[10px] text-muted">
                    {isEarned
                      ? `Earned ${earnedAt ? new Date(earnedAt).toLocaleDateString() : "recently"}`
                      : "Not earned yet"}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Certificates */}
      <div className={card}>
        <div className="mb-4 flex items-center gap-2">
          <Award className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-fg">Certificates</h2>
        </div>
        {certificates.length === 0 ? (
          <p className="text-sm text-muted">
            Answer every question in a topic correctly to earn its certificate.
          </p>
        ) : (
          <div className="space-y-3">
            {certificates.map((certificate) => (
              <div
                key={certificate.id}
                className="flex flex-col gap-3 rounded-xl bg-raised p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-semibold text-fg">{certificate.topic_name}</p>
                  <p className="text-xs text-muted">
                    Completed {new Date(certificate.completed_at).toLocaleDateString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => generateCertificate(certificate)}
                  className="inline-flex items-center justify-center rounded-[10px] bg-primary px-3 py-2 text-xs font-semibold text-on-primary hover:bg-primary-hover"
                >
                  <Download className="mr-1.5 h-3.5 w-3.5" />
                  Download certificate
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
    </div>
  );
}
