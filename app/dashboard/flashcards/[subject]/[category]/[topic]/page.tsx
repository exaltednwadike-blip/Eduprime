"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth";
import { saveLastStudy } from "@/lib/lastStudy";
import { recordReview } from "@/lib/srs";
import { bumpDailyGoal, touchStreak } from "@/lib/progress";
import FlashcardGrader, { type Grade } from "@/app/dashboard/flashcards/FlashcardGrader";

type Subject = { id: string; name: string };
type Category = { id: string; subject_id: string; name: string };
type Topic = { id: string; category_id: string; name: string };
type Flashcard = { id: string; front: string; back: string; explanation: string | null; topic_id: string };

const secondaryButton =
  "inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-line bg-surface px-4 py-2.5 text-sm font-medium text-fg transition hover:bg-raised disabled:cursor-not-allowed disabled:opacity-40";
const primaryButton =
  "inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-primary px-5 py-2.5 text-sm font-medium text-on-primary transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-40";

export default function FlashcardsTopicPage() {
  const router = useRouter();
  const params = useParams();

  const subjectId = Array.isArray(params.subject) ? params.subject[0] : params.subject ?? "";
  const categoryId = Array.isArray(params.category) ? params.category[0] : params.category ?? "";
  const topicId = Array.isArray(params.topic) ? params.topic[0] : params.topic ?? "";

  const [userId, setUserId] = useState<string | null>(null);
  const [subject, setSubject] = useState<Subject | null>(null);
  const [category, setCategory] = useState<Category | null>(null);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [cards, setCards] = useState<Flashcard[]>([]);
  /** Card ids still to go this session; "Again" sends a card to the back. */
  const [queue, setQueue] = useState<string[]>([]);
  const [reviewed, setReviewed] = useState(0);
  const [againCount, setAgainCount] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  const loading = loadedFor !== topicId;

  useEffect(() => {
    getCurrentUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  useEffect(() => {
    if (!subjectId || !categoryId || !topicId) return;
    let active = true;

    (async () => {
      const [subjectRes, categoryRes, topicRes, cardsRes] = await Promise.all([
        supabase.from("subjects").select("id, name").eq("id", subjectId).single(),
        supabase.from("categories").select("id, subject_id, name").eq("id", categoryId).single(),
        supabase.from("topics").select("id, category_id, name").eq("id", topicId).single(),
        supabase.from("flashcards").select("id, front, back, explanation, topic_id").eq("topic_id", topicId).order("created_at"),
      ]);
      if (!active) return;

      const loaded = (cardsRes.data as Flashcard[] | null) ?? [];
      setSubject((subjectRes.data as Subject | null) ?? null);
      setCategory((categoryRes.data as Category | null) ?? null);
      setTopic((topicRes.data as Topic | null) ?? null);
      setCards(loaded);
      setQueue(loaded.map((c) => c.id));
      setReviewed(0);
      setAgainCount(0);
      setRevealed(false);
      setLoadedFor(topicId);
      if (loaded.length > 0 && topicRes.data) {
        saveLastStudy({
          subjectId,
          categoryId,
          topicId,
          subjectName: subjectRes.data?.name ?? "",
          topicName: topicRes.data.name,
          mode: "cards",
        });
      }
    })();

    return () => {
      active = false;
    };
  }, [subjectId, categoryId, topicId]);

  const currentCard = cards.find((c) => c.id === queue[0]) ?? null;
  const isDone = cards.length > 0 && queue.length === 0;
  const progressPercent = cards.length ? Math.min(100, (reviewed / (cards.length + againCount)) * 100) : 0;

  const grade = (value: Grade) => {
    if (!currentCard) return;
    if (userId) {
      void recordReview(userId, "flashcard", currentCard.id, value);
      void touchStreak(userId);
      void bumpDailyGoal(userId, 1);
    }
    setReviewed((n) => n + 1);
    setRevealed(false);
    if (value === 0) setAgainCount((n) => n + 1);
    setQueue((prev) => {
      const [head, ...rest] = prev;
      return value === 0 ? [...rest, head] : rest;
    });
  };

  const restart = () => {
    setQueue(cards.map((c) => c.id));
    setReviewed(0);
    setAgainCount(0);
    setRevealed(false);
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs text-muted">
            {subject?.name || "Subject"} / {category?.name || "Category"}
          </p>
          <h1 className="mt-1 text-xl font-semibold text-fg">{loading ? "Loading..." : topic?.name || "Topic"}</h1>
        </div>
        <button
          type="button"
          onClick={() => router.push(`/dashboard/study-hub/${subjectId}/${categoryId}/${topicId}`)}
          className={`${secondaryButton} flex-shrink-0 self-start`}
        >
          <ArrowLeft size={16} />
          Back to topic
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-line bg-surface p-12">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      ) : cards.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center">
          <p className="text-sm text-muted">No flashcards found for this topic yet.</p>
        </div>
      ) : isDone ? (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center">
          <p className="text-2xl font-semibold text-fg">All done!</p>
          <p className="mt-2 text-sm text-muted">
            You reviewed all {cards.length} flashcards{againCount > 0 ? `, repeating ${againCount} you found tricky` : ""}. They&apos;ll come
            back in your Review queue when they&apos;re due.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={restart} className={secondaryButton}>
              <RotateCcw size={16} />
              Start over
            </button>
            <button type="button" onClick={() => router.push("/dashboard/review")} className={primaryButton}>
              Go to Review
            </button>
          </div>
        </div>
      ) : (
        currentCard && (
          <div className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
            <div className="mb-5">
              <div className="mb-2 flex items-center justify-between text-xs font-medium">
                <span className="text-muted">
                  {queue.length} card{queue.length === 1 ? "" : "s"} left
                </span>
                <button
                  type="button"
                  onClick={restart}
                  className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-1 text-primary"
                >
                  <RotateCcw size={12} /> Restart
                </button>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-line">
                <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${progressPercent}%` }} />
              </div>
            </div>

            <FlashcardGrader card={currentCard} revealed={revealed} onReveal={() => setRevealed(true)} onGrade={grade} />
          </div>
        )
      )}
    </div>
  );
}
