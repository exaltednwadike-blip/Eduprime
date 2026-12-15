"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Flag, Info, RotateCcw, XCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";

type Status = "open" | "resolved" | "dismissed";
type Filter = Status | "all";

type Report = {
  id: string;
  question_id: string;
  user_id: string;
  reason: string;
  details: string | null;
  status: Status;
  created_at: string;
  resolved_at: string | null;
};

const MIGRATION_NOTICE =
  "Run supabase/migrations/20261215000000_security_and_features.sql in the Supabase SQL editor to enable question reports.";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "open", label: "Open" },
  { key: "resolved", label: "Resolved" },
  { key: "dismissed", label: "Dismissed" },
  { key: "all", label: "All" },
];

const statusStyle: Record<Status, string> = {
  open: "bg-danger-soft text-danger",
  resolved: "bg-primary-soft text-primary",
  dismissed: "bg-raised text-muted",
};

const actionButton =
  "inline-flex items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 py-1.5 text-xs font-medium text-fg transition hover:bg-raised disabled:opacity-40";

export default function AdminReportsPage() {
  const [filter, setFilter] = useState<Filter>("open");
  const [reports, setReports] = useState<Report[]>([]);
  const [questionText, setQuestionText] = useState<Record<string, string>>({});
  const [reporterName, setReporterName] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async (which: Filter) => {
    let query = supabase
      .from("question_reports")
      .select("id, question_id, user_id, reason, details, status, created_at, resolved_at")
      .order("created_at", { ascending: false })
      .limit(200);
    if (which !== "all") query = query.eq("status", which);

    const { data, error: queryError } = await query;
    if (queryError) {
      // PGRST205 / 42P01: the table doesn't exist yet.
      if (queryError.code === "PGRST205" || queryError.code === "42P01") setMissing(true);
      else setError(queryError.message);
      setReports([]);
      setLoading(false);
      return;
    }

    const rows = (data ?? []) as Report[];
    setReports(rows);
    setError(null);

    const questionIds = Array.from(new Set(rows.map((r) => r.question_id)));
    const userIds = Array.from(new Set(rows.map((r) => r.user_id)));
    const [questionsRes, profilesRes] = await Promise.all([
      questionIds.length
        ? supabase.from("questions").select("id, question").in("id", questionIds)
        : Promise.resolve({ data: [] as { id: string; question: string }[] }),
      userIds.length
        ? supabase.from("profiles").select("id, full_name, username").in("id", userIds)
        : Promise.resolve({ data: [] as { id: string; full_name: string | null; username: string | null }[] }),
    ]);

    setQuestionText(Object.fromEntries((questionsRes.data ?? []).map((q) => [String(q.id), q.question as string])));
    setReporterName(
      Object.fromEntries(
        (profilesRes.data ?? []).map((p) => [String(p.id), (p.full_name || p.username || "Student") as string])
      )
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    const run = async () => {
      await load(filter);
    };
    void run();
  }, [filter, load]);

  const changeFilter = (next: Filter) => {
    if (next === filter) return;
    setLoading(true);
    setFilter(next);
  };

  const setStatus = async (report: Report, status: Status) => {
    setBusyId(report.id);
    const { error: updateError } = await supabase
      .from("question_reports")
      .update({ status, resolved_at: status === "open" ? null : new Date().toISOString() })
      .eq("id", report.id);
    setBusyId(null);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    await load(filter);
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 p-4 sm:p-6">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <Flag size={18} />
        </span>
        <div>
          <h1 className="text-xl font-semibold text-fg sm:text-2xl">Question reports</h1>
          <p className="text-sm text-muted">Problems students flagged on questions.</p>
        </div>
      </div>

      <div className="flex w-fit overflow-hidden rounded-[10px] border border-line">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => changeFilter(f.key)}
            className={`px-4 py-2 text-sm font-medium transition ${
              filter === f.key ? "bg-primary text-on-primary" : "bg-surface text-muted hover:bg-raised hover:text-fg"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {missing && (
        <div className="flex items-start gap-2 rounded-xl border border-line bg-raised p-4 text-sm text-fg">
          <Info size={16} className="mt-0.5 flex-shrink-0 text-primary" />
          <span>{MIGRATION_NOTICE}</span>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-danger bg-danger-soft p-4 text-sm text-fg">
          <AlertCircle size={16} className="mt-0.5 flex-shrink-0 text-danger" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-line bg-surface p-10">
          <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      ) : !missing && reports.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-10 text-center text-sm text-muted">
          No {filter === "all" ? "" : filter} reports.
        </div>
      ) : (
        <ul className="space-y-3">
          {reports.map((report) => (
            <li key={report.id} className="rounded-2xl border border-line bg-surface p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${statusStyle[report.status]}`}>
                  {report.status}
                </span>
                <span className="text-sm font-semibold text-fg">{report.reason}</span>
                <span className="ml-auto text-xs text-muted">
                  {reporterName[report.user_id] ?? "Student"} · {new Date(report.created_at).toLocaleString()}
                </span>
              </div>

              <p className="mt-3 rounded-[10px] bg-raised p-3 text-sm text-fg">
                {questionText[report.question_id] ?? <span className="text-muted">Question no longer exists.</span>}
              </p>
              {report.details && <p className="mt-2 text-sm text-muted">&ldquo;{report.details}&rdquo;</p>}

              <div className="mt-3 flex flex-wrap gap-2">
                <Link href={`/admin/questions?edit=${report.question_id}`} className={actionButton}>
                  Edit question
                </Link>
                {report.status === "open" ? (
                  <>
                    <button type="button" disabled={busyId === report.id} onClick={() => setStatus(report, "resolved")} className={actionButton}>
                      <CheckCircle2 size={14} className="text-primary" /> Resolve
                    </button>
                    <button type="button" disabled={busyId === report.id} onClick={() => setStatus(report, "dismissed")} className={actionButton}>
                      <XCircle size={14} className="text-muted" /> Dismiss
                    </button>
                  </>
                ) : (
                  <button type="button" disabled={busyId === report.id} onClick={() => setStatus(report, "open")} className={actionButton}>
                    <RotateCcw size={14} /> Reopen
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
