"use client";

import { useEffect, useMemo, useState } from "react";
import { Crown, Medal, Trophy } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth";

type ViewRow = {
  user_id: string;
  full_name: string | null;
  subject_id: string | null;
  subject_name: string | null;
  best_score: number | string;
  tests_taken: number | string;
  avg_score: number | string | null;
};

type Entry = {
  user_id: string;
  full_name: string;
  subject_name: string;
  best_score: number;
  tests_taken: number;
  avg_score: number;
};

type Subject = { id: string; name: string };

const TOP_N = 20;
const FETCH_LIMIT = 1000;
const COLUMNS = "user_id, full_name, subject_id, subject_name, best_score, tests_taken, avg_score";

const byRank = (a: Entry, b: Entry) =>
  b.best_score - a.best_score || b.avg_score - a.avg_score || b.tests_taken - a.tests_taken;

/** Combines one-row-per-subject view rows into one row per student. */
function aggregate(rows: ViewRow[], perSubject: boolean): Entry[] {
  const map = new Map<string, Entry & { weighted: number }>();
  rows.forEach((r) => {
    const best = Number(r.best_score) || 0;
    const tests = Number(r.tests_taken) || 0;
    const avg = Number(r.avg_score) || 0;
    const key = String(r.user_id);
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        user_id: key,
        full_name: (r.full_name || "").trim() || "Student",
        subject_name: perSubject ? r.subject_name || "" : "",
        best_score: best,
        tests_taken: tests,
        avg_score: avg,
        weighted: avg * tests,
      });
      return;
    }
    existing.best_score = Math.max(existing.best_score, best);
    existing.tests_taken += tests;
    existing.weighted += avg * tests;
    existing.avg_score = existing.tests_taken > 0 ? existing.weighted / existing.tests_taken : 0;
  });
  return Array.from(map.values())
    .map((e) => ({
      user_id: e.user_id,
      full_name: e.full_name,
      subject_name: e.subject_name,
      best_score: e.best_score,
      tests_taken: e.tests_taken,
      avg_score: e.avg_score,
    }))
    .sort(byRank);
}

export default function LeaderboardPage() {
  const [tab, setTab] = useState<"alltime" | "weekly">("alltime");
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string>("all");
  const [ranked, setRanked] = useState<Entry[]>([]);
  const [myFallback, setMyFallback] = useState<Entry | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string>("");

  useEffect(() => {
    (async () => {
      const [{ data: userData }, { data: subjectData }] = await Promise.all([
        getCurrentUser(),
        supabase.from("subjects").select("id, name").order("name"),
      ]);
      if (userData.user) setCurrentUserId(userData.user.id);
      setSubjects(((subjectData ?? []) as Subject[]).map((s) => ({ ...s, id: String(s.id) })));
    })();
  }, []);

  useEffect(() => {
    let active = true;

    (async () => {
      setLoading(true);
      const view = tab === "alltime" ? "leaderboard_alltime" : "leaderboard_weekly";

      let query = supabase.from(view).select(COLUMNS).order("best_score", { ascending: false }).limit(FETCH_LIMIT);
      if (selectedSubject !== "all") query = query.eq("subject_id", selectedSubject);
      const { data, error: loadError } = await query;
      if (!active) return;

      if (loadError) {
        setError("Couldn't load the leaderboard. Please try again.");
        setRanked([]);
        setMyFallback(null);
        setLoading(false);
        return;
      }

      const entries = aggregate((data ?? []) as ViewRow[], selectedSubject !== "all");
      setRanked(entries);
      setError(null);

      // If you're not in the fetched rows, still show your own numbers (without a rank).
      if (currentUserId && !entries.some((e) => e.user_id === currentUserId)) {
        let mine = supabase.from(view).select(COLUMNS).eq("user_id", currentUserId);
        if (selectedSubject !== "all") mine = mine.eq("subject_id", selectedSubject);
        const { data: myRows } = await mine;
        if (!active) return;
        setMyFallback(aggregate((myRows ?? []) as ViewRow[], selectedSubject !== "all")[0] ?? null);
      } else {
        setMyFallback(null);
      }
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [tab, selectedSubject, currentUserId]);

  const top = ranked.slice(0, TOP_N);
  const myIndex = useMemo(() => ranked.findIndex((e) => e.user_id === currentUserId), [ranked, currentUserId]);
  const showMyRow = currentUserId && (myIndex >= TOP_N || (myIndex === -1 && myFallback));
  const myEntry = myIndex >= 0 ? ranked[myIndex] : myFallback;

  const tabClass = (active: boolean) =>
    `px-4 py-2 text-sm font-medium transition ${active ? "bg-primary text-on-primary" : "bg-raised text-muted hover:text-fg"}`;

  const row = (entry: Entry, rank: number | null, highlight: boolean) => (
    <div
      key={`${entry.user_id}-${rank ?? "me"}`}
      className={`grid grid-cols-12 items-center gap-2 px-4 py-3 ${highlight ? "bg-primary-soft" : ""}`}
    >
      <div className="col-span-2 flex items-center justify-center sm:col-span-1">
        {rank === 1 ? (
          <Crown size={18} className="text-highlight" />
        ) : rank === 2 || rank === 3 ? (
          <Medal size={18} className={rank === 2 ? "text-muted" : "text-highlight"} />
        ) : (
          <span className="text-xs font-bold text-muted">{rank ? `#${rank}` : "-"}</span>
        )}
      </div>
      <div className="col-span-6 min-w-0 sm:col-span-5">
        <p className="truncate text-sm font-semibold text-fg">
          {entry.full_name}
          {highlight && <span className="ml-1.5 text-[11px] font-medium text-primary">(you)</span>}
        </p>
        <p className="truncate text-[11px] text-muted sm:hidden">
          {entry.tests_taken} test{entry.tests_taken === 1 ? "" : "s"}
          {entry.subject_name ? ` · ${entry.subject_name}` : ""}
        </p>
      </div>
      <div className="hidden truncate text-xs text-muted sm:col-span-3 sm:block">
        {entry.subject_name || `${entry.tests_taken} test${entry.tests_taken === 1 ? "" : "s"}`}
      </div>
      <div className="col-span-4 text-right sm:col-span-3">
        <p className="text-sm font-semibold text-primary">{Math.round(entry.best_score)}%</p>
        <p className="text-[11px] text-muted">avg {Math.round(entry.avg_score)}%</p>
      </div>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-primary-soft text-primary">
          <Trophy size={20} />
        </span>
        <div>
          <h1 className="text-xl font-semibold text-fg">Leaderboard</h1>
          <p className="text-xs text-muted">Ranked by best CBT score, then average score</p>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex w-fit overflow-hidden rounded-[10px] border border-line">
          <button onClick={() => setTab("alltime")} className={tabClass(tab === "alltime")}>
            All time
          </button>
          <button onClick={() => setTab("weekly")} className={tabClass(tab === "weekly")}>
            This week
          </button>
        </div>

        <select
          value={selectedSubject}
          onChange={(e) => setSelectedSubject(e.target.value)}
          aria-label="Filter by subject"
          className="rounded-[10px] border border-line bg-surface px-3 py-2 text-sm text-fg focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <option value="all">All subjects</option>
          {subjects.map((subject) => (
            <option key={subject.id} value={subject.id}>
              {subject.name}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        {loading ? (
          <div className="flex items-center justify-center p-10">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        ) : error ? (
          <p className="p-8 text-center text-sm text-danger">{error}</p>
        ) : top.length === 0 ? (
          <div className="p-8 text-center text-muted">
            <Trophy size={32} className="mx-auto mb-3 opacity-40" />
            <p className="text-sm font-medium">
              {tab === "weekly" ? "No CBT exams taken this week yet." : "No leaderboard entries yet."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-line">
            {top.map((entry, index) => row(entry, index + 1, entry.user_id === currentUserId))}
            {showMyRow && myEntry && (
              <>
                <div className="px-4 py-1 text-center text-xs text-muted">···</div>
                {row(myEntry, myIndex >= 0 ? myIndex + 1 : null, true)}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
