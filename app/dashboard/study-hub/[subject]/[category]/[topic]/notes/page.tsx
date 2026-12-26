"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, EyeOff, Target } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { cleanNoteHtml, type StudyNote } from "@/lib/notes";
import { saveLastStudy } from "@/lib/lastStudy";
import "@/components/study-note.css";

export default function StudyNotePage() {
  const { subject, category, topic } = useParams<{ subject: string; category: string; topic: string }>();
  const [note, setNote] = useState<StudyNote | null>(null);
  const [questionCount, setQuestionCount] = useState(0);
  const [failed, setFailed] = useState(false);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  const topicPath = `/dashboard/study-hub/${subject}/${category}/${topic}`;
  const loading = loadedFor !== topic;

  useEffect(() => {
    let active = true;
    (async () => {
      const [noteRes, countRes, subjectRes, topicRes] = await Promise.all([
        supabase.from("study_notes").select("topic_id, title, course, source, body, published, updated_at").eq("topic_id", topic).maybeSingle(),
        supabase.from("questions").select("id", { count: "exact", head: true }).eq("topic_id", topic),
        supabase.from("subjects").select("name").eq("id", subject).maybeSingle(),
        supabase.from("topics").select("name").eq("id", topic).maybeSingle(),
      ]);
      if (!active) return;
      setNote((noteRes.data as StudyNote | null) ?? null);
      setFailed(!!noteRes.error);
      setQuestionCount(countRes.count ?? 0);
      setLoadedFor(topic);
      if (noteRes.data && topicRes.data) {
        saveLastStudy({
          subjectId: subject,
          categoryId: category,
          topicId: topic,
          subjectName: subjectRes.data?.name ?? "",
          topicName: topicRes.data.name,
          mode: "note",
        });
      }
    })();
    return () => {
      active = false;
    };
  }, [subject, category, topic]);

  const html = useMemo(() => (note ? cleanNoteHtml(note.body) : ""), [note]);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6">
      <Link href={topicPath} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-fg">
        <ArrowLeft size={16} /> Back to topic
      </Link>

      {loading ? (
        <div className="animate-pulse space-y-3 rounded-2xl border border-line bg-surface p-4 sm:p-6">
          <div className="h-6 w-2/3 rounded bg-line" />
          <div className="h-28 rounded-xl bg-raised" />
          <div className="h-48 rounded-xl bg-raised" />
        </div>
      ) : !note ? (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-muted">
          {failed ? "Couldn't load this note. Check your connection and try again." : "There's no study note for this topic yet."}
        </div>
      ) : (
        <>
          {!note.published && (
            <div className="flex items-center gap-2 rounded-xl border border-line bg-raised p-3 text-sm text-fg">
              <EyeOff size={16} className="flex-shrink-0 text-muted" /> Draft. Only admins can see this until it&apos;s published.
            </div>
          )}
          <article className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
            <header className="mb-4 border-b-2 border-primary pb-3">
              <p className="text-xs font-semibold text-primary">EduPrime Study Notes{note.course ? ` · ${note.course}` : ""}</p>
              <h1 className="mt-1 text-2xl font-bold text-fg">{note.title}</h1>
              {note.source && <p className="mt-1 text-xs text-muted">{note.source}</p>}
            </header>
            <div className="study-note" dangerouslySetInnerHTML={{ __html: html }} />
          </article>
          {questionCount > 0 && (
            <Link
              href={`${topicPath}/practice`}
              className="flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 text-sm font-medium text-on-primary transition hover:bg-primary-hover"
            >
              <Target size={17} /> Practise {questionCount} past question{questionCount === 1 ? "" : "s"} on this topic
            </Link>
          )}
        </>
      )}
    </div>
  );
}
