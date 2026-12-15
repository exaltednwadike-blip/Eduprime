"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Award, BarChart2, Loader2, Target, TrendingDown, TrendingUp } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth";
import { getContentCounts, getWeakTopics, studyHubTopicHref, type WeakTopic } from "@/lib/insights";

type Subject = { id: string; name: string };
type CbtResult = {
  id: string;
  subject_id: string | null;
  percentage: number;
  score: number;
  total_questions: number;
  created_at: string;
};
type Attempt = { question_id: string; subject_id: string | null; correct: boolean };

const card = "rounded-2xl border border-line bg-surface p-4";

function scoreBadge(pct: number) {
  if (pct >= 70) return "bg-primary-soft text-primary";
  if (pct >= 50) return "bg-raised text-highlight";
  return "bg-danger-soft text-danger";
}

export default function ProgressPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [questionsBySubject, setQuestionsBySubject] = useState<Record<string, number>>({});
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [cbtResults, setCbtResults] = useState<CbtResult[]>([]);
  const [weakTopics, setWeakTopics] = useState<WeakTopic[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    (async () => {
      const { data: auth } = await getCurrentUser();
      const user = auth.user;
      if (!user) {
        if (active) setLoading(false);
        return;
      }

      const [counts, subjectRes, attemptsRes, cbtRes, weak] = await Promise.all([
        getContentCounts(),
        supabase.from("subjects").select("id, name"),
        supabase.from("question_attempts").select("question_id, subject_id, correct").eq("user_id", user.id),
        supabase
          .from("cbt_results")
          .select("id, subject_id, percentage, score, total_questions, created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: true }),
        getWeakTopics(user.id, 10),
      ]);
      if (!active) return;

      setQuestionsBySubject(counts.bySubject);
      setSubjects(((subjectRes.data ?? []) as Subject[]).map((s) => ({ ...s, id: String(s.id) })));
      setAttempts((attemptsRes.data ?? []) as Attempt[]);
      setCbtResults(
        ((cbtRes.data ?? []) as CbtResult[]).map((r) => ({ ...r, percentage: Number(r.percentage) || 0 }))
      );
      setWeakTopics(weak);
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, []);

  const subjectStats = useMemo(() => {
    const correctSets: Record<string, Set<string>> = {};
    const attemptCounts: Record<string, number> = {};
    const correctAttempts: Record<string, number> = {};
    attempts.forEach((a) => {
      if (!a.subject_id) return;
      const key = String(a.subject_id);
      attemptCounts[key] = (attemptCounts[key] || 0) + 1;
      if (a.correct) {
        correctAttempts[key] = (correctAttempts[key] || 0) + 1;
        correctSets[key] ??= new Set();
        correctSets[key].add(String(a.question_id));
      }
    });

    return subjects
      .map((s) => {
        const total = questionsBySubject[s.id] || 0;
        const correct = correctSets[s.id]?.size || 0;
        const attempted = attemptCounts[s.id] || 0;
        const mastery = total > 0 ? Math.min(100, Math.round((correct / total) * 100)) : 0;
        const accuracy = attempted > 0 ? Math.round(((correctAttempts[s.id] || 0) / attempted) * 100) : 0;
        return { id: s.id, name: s.name, total, correct, attempted, mastery, accuracy };
      })
      .filter((s) => s.total > 0)
      .sort((a, b) => b.mastery - a.mastery);
  }, [subjects, questionsBySubject, attempts]);

  const overallMastery = useMemo(() => {
    const studied = subjectStats.filter((s) => s.attempted > 0);
    if (studied.length === 0) return 0;
    return Math.round(studied.reduce((sum, s) => sum + s.mastery, 0) / studied.length);
  }, [subjectStats]);

  const cbtAverage =
    cbtResults.length > 0 ? Math.round(cbtResults.reduce((sum, r) => sum + r.percentage, 0) / cbtResults.length) : 0;
  const bestScore = cbtResults.length > 0 ? Math.max(...cbtResults.map((r) => r.percentage)) : 0;
  const recentScores = cbtResults.slice(-12);

  const subjectNameById = useMemo(() => {
    const map: Record<string, string> = {};
    subjects.forEach((s) => (map[s.id] = s.name));
    return map;
  }, [subjects]);

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
      </div>
    );
  }

  const stats = [
    { label: "Overall mastery", value: `${overallMastery}%`, icon: Target },
    { label: "Questions answered", value: attempts.length, icon: BarChart2 },
    { label: "CBT average", value: cbtResults.length ? `${cbtAverage}%` : "-", icon: TrendingUp },
    { label: "Best CBT score", value: cbtResults.length ? `${bestScore}%` : "-", icon: Award },
  ];

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-semibold text-fg">
          <BarChart2 size={20} className="text-primary" /> Progress
        </h1>
        <p className="mt-1 text-sm text-muted">Your performance across all subjects over time.</p>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-line bg-surface p-3 sm:p-4">
            <stat.icon size={18} className="text-primary" />
            <p className="mt-1.5 text-lg font-semibold text-fg sm:text-xl">{stat.value}</p>
            <p className="text-xs text-muted">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Weak topics */}
      <section className={card}>
        <div className="flex items-center gap-2">
          <TrendingDown size={18} className="text-danger" />
          <h2 className="text-sm font-semibold text-fg">Topics to work on</h2>
        </div>
        {weakTopics.length === 0 ? (
          <p className="mt-3 text-sm text-muted">
            Answer at least 3 questions in a topic and your weakest topics will show up here.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-line">
            {weakTopics.map((t) => (
              <Link
                key={t.topicId}
                href={studyHubTopicHref(t)}
                className="flex items-center justify-between gap-3 py-2.5 transition hover:text-primary"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-fg">{t.topicName}</span>
                  <span className="block truncate text-xs text-muted">
                    {t.subjectName} · {t.categoryName}
                  </span>
                </span>
                <span className={`flex-shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${scoreBadge(t.accuracy)}`}>
                  {t.correct}/{t.attempts} · {t.accuracy}%
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Per-subject breakdown */}
      <section className={card}>
        <h2 className="text-sm font-semibold text-fg">Mastery by subject</h2>
        <p className="mt-0.5 text-xs text-muted">Share of each subject&apos;s questions you have answered correctly.</p>
        {subjectStats.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No subjects have questions yet.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {subjectStats.map((s) => (
              <div key={s.id}>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-fg">{s.name}</span>
                  <span className="whitespace-nowrap text-muted">
                    {s.correct}/{s.total} · {s.mastery}%
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-line">
                  <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${s.mastery}%` }} />
                </div>
                {s.attempted > 0 && (
                  <p className="mt-1 text-[11px] text-muted">
                    {s.attempted} attempt{s.attempted !== 1 ? "s" : ""} · {s.accuracy}% accuracy
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* CBT trend + history */}
      <section className={card}>
        <h2 className="text-sm font-semibold text-fg">CBT exam history</h2>
        {cbtResults.length === 0 ? (
          <p className="mt-3 text-sm text-muted">
            No CBT exams taken yet.{" "}
            <Link href="/dashboard/cbt" className="font-medium text-primary hover:underline">
              Take one
            </Link>
          </p>
        ) : (
          <>
            {recentScores.length > 1 && (
              <div className="mt-4" aria-label="Recent CBT scores">
                <div className="flex h-24 items-end gap-1.5">
                  {recentScores.map((r) => (
                    <div
                      key={r.id}
                      title={`${r.percentage}% on ${new Date(r.created_at).toLocaleDateString()}`}
                      className={`flex-1 rounded-t ${r.percentage >= 50 ? "bg-primary" : "bg-danger"}`}
                      style={{ height: `${Math.max(4, r.percentage)}%` }}
                    />
                  ))}
                </div>
                <p className="mt-1 text-[11px] text-muted">Last {recentScores.length} exams, oldest to newest</p>
              </div>
            )}
            <div className="mt-4 space-y-2">
              {[...cbtResults].reverse().map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-3 rounded-xl bg-raised p-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-fg">
                      {(r.subject_id && subjectNameById[String(r.subject_id)]) || "Mixed subjects"}
                    </p>
                    <p className="text-[11px] text-muted">
                      {new Date(r.created_at).toLocaleDateString(undefined, {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}{" "}
                      · {r.score}/{r.total_questions} correct
                    </p>
                  </div>
                  <span className={`flex-shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${scoreBadge(r.percentage)}`}>
                    {r.percentage}%
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
