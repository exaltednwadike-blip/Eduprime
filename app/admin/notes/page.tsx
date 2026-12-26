"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Eye, NotebookText, UploadCloud } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { parseNoteFile } from "@/lib/notes";

type Row = {
  topic_id: string;
  title: string;
  course: string | null;
  published: boolean;
  updated_at: string;
  topics: { category_id: string; categories: { subject_id: string } | null } | null;
};

const button =
  "inline-flex items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 py-1.5 text-xs font-medium text-fg transition hover:bg-raised disabled:opacity-40";

export default function AdminNotesPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error: loadError } = await supabase
      .from("study_notes")
      .select("topic_id, title, course, published, updated_at, topics(category_id, categories(subject_id))")
      .order("updated_at", { ascending: false });
    if (loadError) setError(loadError.message);
    setRows((data ?? []) as unknown as Row[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    const run = async () => {
      await load();
    };
    void run();
  }, [load]);

  const upload = async (files: File[]) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    const problems: string[] = [];
    let saved = 0;
    for (const file of files) {
      const note = parseNoteFile(await file.text());
      if (!note) {
        problems.push(`${file.name}: not an EduPrime note file`);
        continue;
      }
      // New content always goes back to draft so it can be checked first.
      const { error: saveError } = await supabase.from("study_notes").upsert({
        topic_id: note.topicId,
        title: note.title,
        course: note.course || null,
        source: note.source || null,
        body: note.body,
        published: false,
        updated_at: new Date().toISOString(),
      });
      if (saveError) problems.push(`${file.name}: ${saveError.message}`);
      else saved += 1;
    }
    if (saved) setMessage(`${saved} note${saved === 1 ? "" : "s"} saved as draft. Preview, then publish.`);
    if (problems.length) setError(problems.join(" · "));
    await load();
    setBusy(false);
  };

  const togglePublished = async (row: Row) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    const { error: saveError } = await supabase.from("study_notes").update({ published: !row.published }).eq("topic_id", row.topic_id);
    if (saveError) setError(saveError.message);
    await load();
    setBusy(false);
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <NotebookText size={18} />
        </span>
        <div>
          <h1 className="text-xl font-semibold text-fg sm:text-2xl">Study notes</h1>
          <p className="text-sm text-muted">Students only see notes you publish.</p>
        </div>
        <label className={`ml-auto inline-flex cursor-pointer items-center gap-2 rounded-[10px] bg-primary px-4 py-2.5 text-sm font-medium text-on-primary transition focus-within:ring-2 focus-within:ring-primary hover:bg-primary-hover ${busy ? "pointer-events-none opacity-50" : ""}`}>
          <UploadCloud size={16} /> Upload notes
          <input
            type="file"
            accept=".html"
            multiple
            disabled={busy}
            className="sr-only"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = "";
              if (files.length) void upload(files);
            }}
          />
        </label>
      </div>

      {message && (
        <div className="flex items-start gap-2 rounded-xl border border-line bg-primary-soft p-4 text-sm text-fg">
          <CheckCircle2 size={16} className="mt-0.5 flex-shrink-0 text-primary" /> {message}
        </div>
      )}
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-danger bg-danger-soft p-4 text-sm text-fg">
          <AlertCircle size={16} className="mt-0.5 flex-shrink-0 text-danger" /> {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-line bg-surface p-10">
          <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-10 text-center text-sm text-muted">No study notes yet.</div>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.topic_id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-4">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-fg">{row.title}</p>
                <p className="text-xs text-muted">
                  {row.course ? `${row.course} · ` : ""}Updated {new Date(row.updated_at).toLocaleDateString()}
                </p>
              </div>
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${row.published ? "bg-primary-soft text-primary" : "bg-raised text-muted"}`}>
                {row.published ? "Published" : "Draft"}
              </span>
              {row.topics?.categories && (
                <Link href={`/dashboard/study-hub/${row.topics.categories.subject_id}/${row.topics.category_id}/${row.topic_id}/notes`} className={button}>
                  <Eye size={14} /> Preview
                </Link>
              )}
              <button type="button" disabled={busy} onClick={() => togglePublished(row)} className={button}>
                {row.published ? "Unpublish" : "Publish"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
