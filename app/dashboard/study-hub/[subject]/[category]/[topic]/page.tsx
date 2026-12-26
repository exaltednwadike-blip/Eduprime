"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, BookMarked, ChevronRight, Monitor, NotebookText, Target, type LucideIcon } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { isMcq } from "@/lib/questions";

type Loaded = { topicId: string; topicName: string; subjectName: string; hasNote: boolean; cards: number; questions: number; mcqs: number; failed: boolean };
type Option = { href: string; title: string; text: string; icon: LucideIcon };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export default function TopicPage() {
  const { subject, category, topic } = useParams<{ subject: string; category: string; topic: string }>();
  const [data, setData] = useState<Loaded | null>(null);

  useEffect(() => {
    let active = true;
    // Reads ids rather than counts: the service worker keeps these answers, so an opened topic works offline.
    Promise.all([
      supabase.from("subjects").select("name").eq("id", subject).maybeSingle(),
      supabase.from("topics").select("name").eq("id", topic).maybeSingle(),
      supabase.from("study_notes").select("topic_id").eq("topic_id", topic),
      supabase.from("flashcards").select("id").eq("topic_id", topic),
      supabase.from("questions").select("id, type").eq("topic_id", topic),
    ]).then(([subjectRes, topicRes, noteRes, cardRes, questionRes]) => {
      if (!active) return;
      setData({
        topicId: topic,
        topicName: topicRes.data?.name ?? "",
        subjectName: subjectRes.data?.name ?? "Subject",
        hasNote: (noteRes.data ?? []).length > 0,
        cards: (cardRes.data ?? []).length,
        questions: (questionRes.data ?? []).length,
        mcqs: (questionRes.data ?? []).filter(isMcq).length,
        failed: [topicRes, noteRes, cardRes, questionRes].some((r) => r.error),
      });
    });
    return () => {
      active = false;
    };
  }, [subject, topic]);

  const loaded = data?.topicId === topic ? data : null;
  const path = `${subject}/${category}/${topic}`;

  // Only what this topic really has. The first one becomes the main button.
  const options: Option[] = [];
  if (loaded?.hasNote) {
    options.push({ href: `/dashboard/study-hub/${path}/notes`, title: "Read the study note", text: "Start here", icon: NotebookText });
  }
  if (loaded?.cards) {
    options.push({ href: `/dashboard/flashcards/${path}`, title: "Flashcards", text: plural(loaded.cards, "card"), icon: BookMarked });
  }
  if (loaded?.questions) {
    options.push({
      href: `/dashboard/study-hub/${path}/practice`,
      title: "Study mode",
      text: `${plural(loaded.questions, "question")}, answers shown as you go`,
      icon: Target,
    });
  }
  if (loaded?.mcqs) {
    options.push({ href: `/dashboard/cbt/${subject}/${category}?topic=${topic}`, title: "CBT", text: "Timed, marked at the end", icon: Monitor });
  }
  const [main, ...others] = options;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 p-4 sm:p-6">
      <div>
        <Link
          href={`/dashboard/study-hub/${subject}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-fg"
        >
          <ArrowLeft size={16} /> {loaded?.subjectName ?? "Back"}
        </Link>
        <h1 className="mt-2 text-2xl font-semibold text-fg">{loaded ? loaded.topicName || "Topic" : "Loading..."}</h1>
      </div>

      {!loaded ? (
        <div className="animate-pulse space-y-3">
          <div className="h-20 rounded-2xl bg-line" />
          <div className="h-16 rounded-2xl border border-line bg-surface" />
          <div className="h-16 rounded-2xl border border-line bg-surface" />
        </div>
      ) : (
        <>
          {loaded.failed && (
            <p className="rounded-2xl border border-line bg-surface p-4 text-center text-sm text-muted">
              Some of this topic couldn&apos;t load. Check your connection and refresh the page.
            </p>
          )}
          {!main && !loaded.failed && (
            <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted">There&apos;s nothing in this topic yet.</p>
          )}
          {main && (
            <Link href={main.href} className="flex items-center gap-4 rounded-2xl bg-primary p-5 text-on-primary transition hover:bg-primary-hover">
              <main.icon size={26} className="flex-shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold">{main.title}</span>
                <span className="block text-sm">{main.text}</span>
              </span>
              <ChevronRight size={20} className="flex-shrink-0" />
            </Link>
          )}
          {others.length > 0 && (
            <div className="space-y-2.5">
              {loaded.hasNote && <p className="text-sm text-muted">Already read it? Test yourself.</p>}
              {others.map((option) => (
                <Link
                  key={option.title}
                  href={option.href}
                  className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 transition hover:border-primary"
                >
                  <option.icon size={22} className="flex-shrink-0 text-primary" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-fg">{option.title}</span>
                    <span className="block text-xs text-muted">{option.text}</span>
                  </span>
                  <ChevronRight size={18} className="flex-shrink-0 text-muted" />
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
