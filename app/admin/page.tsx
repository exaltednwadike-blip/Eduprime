"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertCircle, BookOpen, Layers, Tag, List, Users, Activity, ClipboardCheck, Flag, Info, Monitor } from "lucide-react";
import { supabase } from "@/lib/supabase";

const contentStats = [
  { label: "Subjects", table: "subjects", icon: BookOpen },
  { label: "Categories", table: "categories", icon: Layers },
  { label: "Topics", table: "topics", icon: Tag },
  { label: "Questions", table: "questions", icon: List },
] as const;

type Analytics = {
  total_users: number;
  active_users_7d: number;
  attempts_7d: number;
  exams_7d: number;
  open_reports: number;
  daily_active: { day: string; users: number }[];
  hardest_questions: { id: string; question: string; topic: string | null; attempts: number; correct_rate: number }[];
  thin_topics: { id: string; topic: string; subject: string; questions: number }[];
};

const MIGRATION_NOTICE =
  "Run supabase/migrations/20261215000000_security_and_features.sql in the Supabase SQL editor to enable analytics.";

function StatTile({ label, value, icon: Icon }: { label: string; value: string; icon: typeof BookOpen }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted">{label}</span>
        <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-primary-soft text-primary">
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-2 text-2xl font-semibold text-fg">{value}</div>
    </div>
  );
}

function DailyActiveChart({ data }: { data: Analytics["daily_active"] }) {
  // Fill in the last 14 days so quiet days show as empty bars.
  const byDay = new Map(data.map((d) => [d.day.slice(0, 10), d.users]));
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - i));
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return { key, label: d.toLocaleDateString(undefined, { day: "numeric", month: "short" }), users: byDay.get(key) ?? 0 };
  });
  const max = Math.max(1, ...days.map((d) => d.users));

  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <p className="text-sm font-semibold text-fg">Daily active students</p>
      <p className="text-xs text-muted">Students who answered at least one question, last 14 days</p>
      <div className="mt-4 flex h-40 items-end gap-1.5" role="img" aria-label="Daily active students bar chart">
        {days.map((d) => (
          <div key={d.key} className="group flex h-full flex-1 flex-col items-center justify-end gap-1">
            <span className="text-[10px] text-muted opacity-0 transition group-hover:opacity-100">{d.users}</span>
            <div
              className="w-full rounded-t-md bg-primary transition group-hover:bg-primary-hover"
              style={{ height: `${Math.max(2, (d.users / max) * 100)}%`, opacity: d.users === 0 ? 0.25 : 1 }}
              title={`${d.label}: ${d.users} student${d.users === 1 ? "" : "s"}`}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-muted">
        <span>{days[0].label}</span>
        <span>{days[days.length - 1].label}</span>
      </div>
    </div>
  );
}

export default function AdminHomePage() {
  const [counts, setCounts] = useState<number[] | null>(null);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [analyticsMissing, setAnalyticsMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    // The admin layout already guards this page, so only load the numbers here.
    const load = async () => {
      const [countResults, analyticsRes] = await Promise.all([
        Promise.all(contentStats.map((stat) => supabase.from(stat.table).select("id", { count: "exact", head: true }))),
        supabase.rpc("admin_analytics"),
      ]);
      if (!active) return;

      const failed = countResults.find((r) => r.error);
      if (failed?.error) setError(failed.error.message);
      setCounts(countResults.map((r) => r.count ?? 0));

      if (analyticsRes.error || !analyticsRes.data) setAnalyticsMissing(true);
      else setAnalytics(analyticsRes.data as Analytics);
    };

    void load();
    return () => {
      active = false;
    };
  }, []);

  const fmt = (n: number | undefined) => (n === undefined ? "..." : n.toLocaleString());

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 p-4 sm:p-6">
      <div>
        <h1 className="text-xl font-semibold text-fg sm:text-2xl">Analytics</h1>
        <p className="mt-1 text-sm text-muted">How students are using EduPrime, and where the question bank needs work.</p>
      </div>

      {analyticsMissing && (
        <div className="flex items-start gap-2 rounded-xl border border-line bg-raised p-4 text-sm text-fg">
          <Info size={16} className="mt-0.5 flex-shrink-0 text-primary" />
          <span>{MIGRATION_NOTICE}</span>
        </div>
      )}

      {analytics && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatTile label="Students" value={fmt(analytics.total_users)} icon={Users} />
          <StatTile label="Active (7 days)" value={fmt(analytics.active_users_7d)} icon={Activity} />
          <StatTile label="Answers (7 days)" value={fmt(analytics.attempts_7d)} icon={ClipboardCheck} />
          <StatTile label="CBT exams (7 days)" value={fmt(analytics.exams_7d)} icon={Monitor} />
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {contentStats.map((stat, index) => (
          <StatTile key={stat.label} label={stat.label} value={fmt(counts?.[index])} icon={stat.icon} />
        ))}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-danger bg-danger-soft p-4 text-sm text-fg">
          <AlertCircle size={16} className="mt-0.5 flex-shrink-0 text-danger" />
          <span>{error}</span>
        </div>
      )}

      {analytics && (
        <>
          {analytics.open_reports > 0 && (
            <Link
              href="/admin/reports"
              className="flex items-center gap-3 rounded-2xl border border-danger bg-danger-soft p-4 text-sm text-fg transition hover:opacity-90"
            >
              <Flag size={18} className="text-danger" />
              <span>
                <strong>{analytics.open_reports}</strong> open question report{analytics.open_reports === 1 ? "" : "s"} waiting for review
              </span>
            </Link>
          )}

          <DailyActiveChart data={analytics.daily_active} />

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-line bg-surface p-4">
              <p className="text-sm font-semibold text-fg">Hardest questions</p>
              <p className="text-xs text-muted">Lowest correct rate, at least 5 attempts. Check these for mistakes.</p>
              {analytics.hardest_questions.length === 0 ? (
                <p className="mt-4 text-sm text-muted">Not enough attempts yet.</p>
              ) : (
                <ul className="mt-3 divide-y divide-line">
                  {analytics.hardest_questions.map((q) => (
                    <li key={q.id} className="flex items-start gap-3 py-2.5">
                      <span
                        className={`mt-0.5 w-12 flex-shrink-0 rounded-md px-1.5 py-0.5 text-center text-xs font-semibold ${
                          q.correct_rate < 30 ? "bg-danger-soft text-danger" : "bg-raised text-fg"
                        }`}
                      >
                        {q.correct_rate}%
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-sm text-fg">{q.question}</p>
                        <p className="text-xs text-muted">
                          {q.topic ?? "No topic"} · {q.attempts} attempts
                        </p>
                      </div>
                      <Link href={`/admin/questions?edit=${q.id}`} className="flex-shrink-0 text-xs font-medium text-primary hover:underline">
                        Edit
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-line bg-surface p-4">
              <p className="text-sm font-semibold text-fg">Topics that need more questions</p>
              <p className="text-xs text-muted">Fewest questions first.</p>
              {analytics.thin_topics.length === 0 ? (
                <p className="mt-4 text-sm text-muted">No topics yet.</p>
              ) : (
                <ul className="mt-3 divide-y divide-line">
                  {analytics.thin_topics.map((t) => (
                    <li key={t.id} className="flex items-center gap-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-fg">{t.topic}</p>
                        <p className="truncate text-xs text-muted">{t.subject}</p>
                      </div>
                      <span
                        className={`flex-shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold ${
                          t.questions === 0 ? "bg-danger-soft text-danger" : "bg-raised text-fg"
                        }`}
                      >
                        {t.questions} question{t.questions === 1 ? "" : "s"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <Link href="/admin/bulk-upload" className="mt-3 inline-block text-xs font-medium text-primary hover:underline">
                Bulk upload questions →
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
