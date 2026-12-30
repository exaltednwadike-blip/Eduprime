"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Play } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth";
import { shuffle, type Question } from "@/lib/questions";
import ExamRunner from "../../ExamRunner";
import { chipButton, fetchQuestions, listMcqs, type McqRef, primaryButton, secondaryButton } from "../../data";

type Topic = { id: string; name: string };

const COUNT_OPTIONS = [10, 20, 30, 40];
const TIME_OPTIONS = [10, 20, 30, 45, 60];
const ALL_TOPICS = "__all__";

export default function CategoryExamPage() {
  const router = useRouter();
  const params = useParams();
  const subjectId = String((Array.isArray(params.subject) ? params.subject[0] : params.subject) ?? "");
  const categoryId = String((Array.isArray(params.category) ? params.category[0] : params.category) ?? "");

  const [userId, setUserId] = useState<string | null>(null);
  const [subjectName, setSubjectName] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [topics, setTopics] = useState<Topic[]>([]);
  const [pool, setPool] = useState<McqRef[]>([]);
  const [starting, setStarting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [topicChoice, setTopicChoice] = useState<string>(ALL_TOPICS);
  /** Set when the student came here from a topic page, so "Back" returns there. */
  const [fromTopic, setFromTopic] = useState<string | null>(null);
  const [count, setCount] = useState<number | "all">(20);
  const [duration, setDuration] = useState(30);

  const [examQuestions, setExamQuestions] = useState<Question[] | null>(null);
  const [examKey, setExamKey] = useState(0);

  useEffect(() => {
    if (!subjectId || !categoryId) return;
    let active = true;

    (async () => {
      const [userRes, subjectRes, categoryRes, topicsRes] = await Promise.all([
        getCurrentUser(),
        supabase.from("subjects").select("id, name").eq("id", subjectId).maybeSingle(),
        supabase.from("categories").select("id, name").eq("id", categoryId).maybeSingle(),
        supabase.from("topics").select("id, name").eq("category_id", categoryId).order("name"),
      ]);
      if (!active) return;

      setUserId(userRes.data.user?.id ?? null);

      if (!subjectRes.data || !categoryRes.data) {
        setError("We couldn't find this subject or category.");
        setLoading(false);
        return;
      }

      const topicRows = ((topicsRes.data ?? []) as Topic[]).map((t) => ({ ...t, id: String(t.id) }));
      setSubjectName(subjectRes.data.name);
      setCategoryName(categoryRes.data.name);
      setTopics(topicRows);
      const wanted = new URLSearchParams(window.location.search).get("topic");
      if (wanted && topicRows.some((t) => t.id === wanted)) {
        setTopicChoice(wanted);
        setFromTopic(wanted);
      }

      try {
        const questions = await listMcqs(topicRows.map((t) => t.id));
        if (!active) return;
        setPool(questions);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Unable to load questions.");
      }
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [subjectId, categoryId]);

  const countByTopic = useMemo(() => {
    const map: Record<string, number> = {};
    pool.forEach((q) => {
      map[q.topic_id] = (map[q.topic_id] ?? 0) + 1;
    });
    return map;
  }, [pool]);

  const available = topicChoice === ALL_TOPICS ? pool.length : countByTopic[topicChoice] ?? 0;
  const examSize = count === "all" ? available : Math.min(count, available);

  const subjectIdByTopic = useMemo(() => {
    const map: Record<string, string> = {};
    topics.forEach((t) => {
      map[t.id] = subjectId;
    });
    return map;
  }, [topics, subjectId]);

  const selectedTopicName = topicChoice === ALL_TOPICS ? `All of ${categoryName}` : topics.find((t) => t.id === topicChoice)?.name ?? "";

  const startExam = async () => {
    const candidates = topicChoice === ALL_TOPICS ? pool : pool.filter((q) => q.topic_id === topicChoice);
    if (candidates.length === 0) {
      setError("There are no multiple-choice questions for this selection yet.");
      return;
    }
    setError(null);
    setStarting(true);
    try {
      setExamQuestions(await fetchQuestions(shuffle(candidates).slice(0, examSize)));
      setExamKey((k) => k + 1);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load questions.");
      setExamQuestions(null);
    } finally {
      setStarting(false);
    }
  };

  const backToSetup = () => setExamQuestions(null);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 p-4 sm:p-6">
      {!examQuestions && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs text-muted">
              CBT / {subjectName || "Subject"}
            </p>
            <h1 className="mt-1 text-xl font-semibold text-fg">{loading ? "Loading..." : categoryName || "Category"}</h1>
          </div>
          <button
            type="button"
            onClick={() => router.push(fromTopic ? `/dashboard/study-hub/${subjectId}/${categoryId}/${fromTopic}` : `/dashboard/cbt/${subjectId}`)}
            className={`${secondaryButton} self-start`}
          >
            <ArrowLeft size={16} /> {fromTopic ? "Back to topic" : "Back to categories"}
          </button>
        </div>
      )}

      {examQuestions ? (
        <ExamRunner
          key={examKey}
          title={`${subjectName} · ${selectedTopicName}`}
          questions={examQuestions}
          durationMinutes={duration}
          userId={userId}
          subjectIdByTopic={subjectIdByTopic}
          topicId={topicChoice === ALL_TOPICS ? null : topicChoice}
          backLabel="Change settings"
          onBack={backToSetup}
          onRetake={() => void startExam()}
        />
      ) : loading ? (
        <div className="animate-pulse space-y-3 rounded-2xl border border-line bg-surface p-5">
          <div className="h-5 w-1/3 rounded bg-line" />
          <div className="h-10 rounded-xl bg-raised" />
          <div className="h-10 rounded-xl bg-raised" />
          <div className="h-10 rounded-xl bg-raised" />
        </div>
      ) : (
        <div className="space-y-4 rounded-2xl border border-line bg-surface p-5 sm:p-6">
          {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}

          <section>
            <h2 className="text-sm font-semibold text-fg">1. Choose a topic</h2>
            {topics.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No topics in this category yet.</p>
            ) : (
              <div className="mt-3 divide-y divide-[var(--color-line)] overflow-hidden rounded-xl border border-line">
                {[{ id: ALL_TOPICS, name: `All topics in ${categoryName}` }, ...topics].map((t) => {
                  const n = t.id === ALL_TOPICS ? pool.length : countByTopic[t.id] ?? 0;
                  const selected = topicChoice === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTopicChoice(t.id)}
                      aria-pressed={selected}
                      className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm transition ${
                        selected ? "bg-primary-soft" : "bg-surface hover:bg-raised"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <span
                          className={`h-4 w-4 flex-shrink-0 rounded-full border-2 ${selected ? "border-primary bg-primary" : "border-line"}`}
                        />
                        <span className={`font-medium ${n === 0 ? "text-muted" : "text-fg"}`}>{t.name}</span>
                      </span>
                      <span className="flex-shrink-0 text-xs text-muted">
                        {n} question{n === 1 ? "" : "s"}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section>
            <h2 className="text-sm font-semibold text-fg">2. Number of questions</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {COUNT_OPTIONS.map((n) => (
                <button key={n} type="button" onClick={() => setCount(n)} disabled={available === 0} className={chipButton(count === n)}>
                  {n}
                </button>
              ))}
              <button type="button" onClick={() => setCount("all")} disabled={available === 0} className={chipButton(count === "all")}>
                All ({available})
              </button>
            </div>
            {count !== "all" && available > 0 && available < count && (
              <p className="mt-2 text-xs text-muted">Only {available} available, so the exam will have {available} questions.</p>
            )}
          </section>

          <section>
            <h2 className="text-sm font-semibold text-fg">3. Time limit</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {TIME_OPTIONS.map((t) => (
                <button key={t} type="button" onClick={() => setDuration(t)} className={chipButton(duration === t)}>
                  {t} min
                </button>
              ))}
            </div>
          </section>

          <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted">
              {available === 0
                ? "No multiple-choice questions for this selection yet."
                : `${examSize} questions · ${duration} minutes. Answers are revealed after you submit.`}
            </p>
            <button type="button" onClick={() => void startExam()} disabled={available === 0 || starting} className={primaryButton}>
              <Play size={16} /> {starting ? "Loading..." : "Start exam"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
