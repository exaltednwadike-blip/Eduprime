"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookmarkX, Brain, CalendarClock, Database, RotateCcw, Trash2, XCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth";
import { QUESTION_FIELDS, type Question } from "@/lib/questions";
import { recordPracticeAttempt, bumpDailyGoal, touchStreak } from "@/lib/progress";
import { recordReview } from "@/lib/srs";
import FlashcardGrader, { type Grade, type GradableCard } from "@/app/dashboard/flashcards/FlashcardGrader";
import PracticeQuestion from "./PracticeQuestion";

type Tab = "due" | "mistakes" | "bookmarks";

type Item = { kind: "question"; question: Question } | { kind: "flashcard"; card: GradableCard };

type TabData = {
  status: "ready" | "unavailable";
  items: Item[];
  subjectByTopic: Record<string, string>;
};

const TABS: { key: Tab; label: string; icon: typeof Brain }[] = [
  { key: "due", label: "Due now", icon: CalendarClock },
  { key: "mistakes", label: "Mistakes", icon: XCircle },
  { key: "bookmarks", label: "Bookmarks", icon: BookmarkX },
];

const primaryButton =
  "inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-primary px-5 py-2.5 text-sm font-medium text-on-primary transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-40";
const secondaryButton =
  "inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-line bg-surface px-4 py-2.5 text-sm font-medium text-fg transition hover:bg-raised disabled:cursor-not-allowed disabled:opacity-40";

async function fetchQuestions(ids: string[]): Promise<Question[]> {
  if (ids.length === 0) return [];
  const { data } = await supabase.from("questions").select(QUESTION_FIELDS).in("id", ids);
  const byId = new Map(((data as Question[] | null) ?? []).map((q) => [String(q.id), q]));
  return ids.map((id) => byId.get(id)).filter((q): q is Question => !!q);
}

/** topic_id -> subject_id, needed to file attempts under the right subject. */
async function subjectsForTopics(topicIds: string[]): Promise<Record<string, string>> {
  const unique = Array.from(new Set(topicIds));
  if (unique.length === 0) return {};
  const { data: topics } = await supabase.from("topics").select("id, category_id").in("id", unique);
  const catIds = Array.from(new Set((topics ?? []).map((t) => String(t.category_id))));
  const { data: cats } = catIds.length
    ? await supabase.from("categories").select("id, subject_id").in("id", catIds)
    : { data: [] as { id: string; subject_id: string }[] };
  const subjectByCat = new Map((cats ?? []).map((c) => [String(c.id), String(c.subject_id)]));
  const result: Record<string, string> = {};
  (topics ?? []).forEach((t) => {
    const s = subjectByCat.get(String(t.category_id));
    if (s) result[String(t.id)] = s;
  });
  return result;
}

async function loadTab(tab: Tab, userId: string): Promise<TabData> {
  let items: Item[] = [];

  if (tab === "due") {
    const { data, error } = await supabase
      .from("review_items")
      .select("item_type, item_id, due_at")
      .eq("user_id", userId)
      .lte("due_at", new Date().toISOString())
      .order("due_at")
      .limit(50);
    if (error) return { status: "unavailable", items: [], subjectByTopic: {} };

    const rows = data ?? [];
    const questionIds = rows.filter((r) => r.item_type === "question").map((r) => String(r.item_id));
    const cardIds = rows.filter((r) => r.item_type === "flashcard").map((r) => String(r.item_id));
    const [questions, cardsRes] = await Promise.all([
      fetchQuestions(questionIds),
      cardIds.length
        ? supabase.from("flashcards").select("id, front, back, explanation").in("id", cardIds)
        : Promise.resolve({ data: [] as GradableCard[] }),
    ]);
    const qById = new Map(questions.map((q) => [String(q.id), q]));
    const cById = new Map(((cardsRes.data as GradableCard[] | null) ?? []).map((c) => [String(c.id), c]));
    rows.forEach((r) => {
      const id = String(r.item_id);
      if (r.item_type === "question" && qById.has(id)) items.push({ kind: "question", question: qById.get(id)! });
      if (r.item_type === "flashcard" && cById.has(id)) items.push({ kind: "flashcard", card: cById.get(id)! });
    });
  }

  if (tab === "mistakes") {
    const { data } = await supabase
      .from("question_attempts")
      .select("question_id, correct, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(2000);
    const latest = new Map<string, boolean>();
    (data ?? []).forEach((a) => {
      const id = String(a.question_id);
      if (!latest.has(id)) latest.set(id, !!a.correct);
    });
    const wrongIds = Array.from(latest.entries())
      .filter(([, correct]) => !correct)
      .map(([id]) => id)
      .slice(0, 100);
    items = (await fetchQuestions(wrongIds)).map((question) => ({ kind: "question", question }));
  }

  if (tab === "bookmarks") {
    const { data, error } = await supabase
      .from("question_bookmarks")
      .select("question_id, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) return { status: "unavailable", items: [], subjectByTopic: {} };
    items = (await fetchQuestions((data ?? []).map((b) => String(b.question_id)))).map((question) => ({ kind: "question", question }));
  }

  const topicIds = items.flatMap((i) => (i.kind === "question" ? [String(i.question.topic_id)] : []));
  return { status: "ready", items, subjectByTopic: await subjectsForTopics(topicIds) };
}

export default function ReviewPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("due");
  const [reloadKey, setReloadKey] = useState(0);
  const [data, setData] = useState<TabData | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  // Practice session
  const [session, setSession] = useState<Item[] | null>(null);
  const [index, setIndex] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);

  const currentKey = `${tab}:${reloadKey}`;
  const loading = !userId || loadedKey !== currentKey;

  useEffect(() => {
    getCurrentUser().then(({ data: auth }) => setUserId(auth.user?.id ?? null));
  }, []);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    const key = `${tab}:${reloadKey}`;
    loadTab(tab, userId).then((result) => {
      if (!active) return;
      setData(result);
      setLoadedKey(key);
    });
    return () => {
      active = false;
    };
  }, [tab, reloadKey, userId]);

  const startSession = (items: Item[]) => {
    setSession(items);
    setIndex(0);
    setAnswered(false);
    setRevealed(false);
    setCorrectCount(0);
  };

  const endSession = () => {
    setSession(null);
    setReloadKey((k) => k + 1);
  };

  const next = () => {
    setIndex((i) => i + 1);
    setAnswered(false);
    setRevealed(false);
  };

  const onQuestionAnswered = (question: Question, correct: boolean) => {
    setAnswered(true);
    if (correct) setCorrectCount((n) => n + 1);
    if (userId) {
      void recordPracticeAttempt(userId, question.id, data?.subjectByTopic[String(question.topic_id)] ?? null, correct);
    }
  };

  const onCardGraded = (card: GradableCard, grade: Grade) => {
    if (grade > 0) setCorrectCount((n) => n + 1);
    if (userId) {
      void recordReview(userId, "flashcard", card.id, grade);
      void touchStreak(userId);
      void bumpDailyGoal(userId, 1);
    }
    next();
  };

  const removeBookmark = async (questionId: string) => {
    if (!userId) return;
    await supabase.from("question_bookmarks").delete().eq("user_id", userId).eq("question_id", questionId);
    setData((prev) =>
      prev ? { ...prev, items: prev.items.filter((i) => !(i.kind === "question" && i.question.id === questionId)) } : prev
    );
  };

  // ------------------------------------------------------------------ session view
  if (session) {
    const item = session[index];
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-muted">Review · {TABS.find((t) => t.key === tab)?.label}</p>
            <h1 className="mt-1 text-xl font-semibold text-fg">
              {item ? `${index + 1} of ${session.length}` : "Session complete"}
            </h1>
          </div>
          <button type="button" onClick={endSession} className={secondaryButton}>
            {item ? "End session" : "Back to Review"}
          </button>
        </div>

        <div className="h-1 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(Math.min(index, session.length) / session.length) * 100}%` }} />
        </div>

        {!item ? (
          <div className="rounded-2xl border border-line bg-surface p-8 text-center">
            <p className="text-xl font-semibold text-fg">Nice work!</p>
            <p className="mt-2 text-sm text-muted">
              You got {correctCount} of {session.length} right. Items you missed will come back sooner.
            </p>
            <button type="button" onClick={endSession} className={`${primaryButton} mt-5`}>
              <RotateCcw size={15} /> Back to Review
            </button>
          </div>
        ) : item.kind === "question" ? (
          <>
            <PracticeQuestion
              key={item.question.id + index}
              question={item.question}
              userId={userId}
              onAnswered={(correct) => onQuestionAnswered(item.question, correct)}
            />
            <div className="flex justify-end">
              <button type="button" onClick={next} disabled={!answered} className={primaryButton}>
                {index === session.length - 1 ? "Finish" : "Next"}
              </button>
            </div>
          </>
        ) : (
          <FlashcardGrader card={item.card} revealed={revealed} onReveal={() => setRevealed(true)} onGrade={(g) => onCardGraded(item.card, g)} />
        )}
      </div>
    );
  }

  // ------------------------------------------------------------------ list view
  const items = data?.items ?? [];

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 p-4 sm:p-6">
      <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <Brain size={20} />
        </div>
        <div>
          <h1 className="text-lg font-semibold text-fg">Review</h1>
          <p className="text-xs text-muted">Spaced repetition, your mistakes and your saved questions</p>
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1" role="tablist">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.key)}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
                active ? "bg-primary text-on-primary" : "text-muted hover:bg-raised hover:text-fg"
              }`}
            >
              <Icon size={15} />
              {t.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-line bg-surface p-12">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      ) : data?.status === "unavailable" ? (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center">
          <Database className="mx-auto text-muted" size={28} />
          <p className="mt-3 text-sm font-medium text-fg">This feature needs a database update</p>
          <p className="mt-1 text-sm text-muted">
            Ask an admin to run the latest Supabase migration to turn on {tab === "due" ? "spaced repetition" : "bookmarks"}.
          </p>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center">
          <p className="text-sm font-medium text-fg">
            {tab === "due" ? "Nothing due right now" : tab === "mistakes" ? "No mistakes to review" : "No bookmarks yet"}
          </p>
          <p className="mt-1 text-sm text-muted">
            {tab === "due"
              ? "Questions and flashcards you practise will come back here when it's time to review them."
              : tab === "mistakes"
                ? "Questions you get wrong will show up here until you get them right."
                : "Tap the bookmark icon on any question to save it here."}
          </p>
          <Link href="/dashboard/study-hub" className={`${primaryButton} mt-5`}>
            Go to Study Hub
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-fg">
              <span className="font-semibold">{items.length}</span>{" "}
              {tab === "due" ? "item" : "question"}
              {items.length === 1 ? "" : "s"} {tab === "due" ? "due for review" : tab === "mistakes" ? "to fix" : "saved"}
            </p>
            <button type="button" onClick={() => startSession(items)} className={primaryButton}>
              Start practising
            </button>
          </div>

          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {items.map((item, i) => (
              <li key={item.kind === "question" ? `q-${item.question.id}` : `c-${item.card.id}`} className="flex items-center gap-3 px-4 py-3">
                <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-medium text-primary">
                  {item.kind === "question" ? "Question" : "Card"}
                </span>
                <p className="min-w-0 flex-1 truncate text-sm text-fg">
                  {item.kind === "question" ? item.question.question : item.card.front}
                </p>
                <button
                  type="button"
                  onClick={() => startSession([...items.slice(i), ...items.slice(0, i)])}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Practise
                </button>
                {tab === "bookmarks" && item.kind === "question" && (
                  <button
                    type="button"
                    onClick={() => removeBookmark(item.question.id)}
                    className="rounded-lg p-1.5 text-muted transition hover:bg-raised hover:text-danger"
                    title="Remove bookmark"
                    aria-label="Remove bookmark"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
