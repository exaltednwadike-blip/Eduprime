"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Check, ChevronRight, NotebookText, PartyPopper, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth";
import { QUESTION_FIELDS, correctIndex, isMcq, optionsOf, type Question } from "@/lib/questions";
import { awardBadges, checkTopicCompletion, recordPracticeAttempt } from "@/lib/progress";
import QuestionActions from "@/components/QuestionActions";
import { useToast } from "@/components/ToastContext";

type Subject = { id: string; name: string };
type Category = { id: string; subject_id: string; name: string };
type Topic = { id: string; category_id: string; name: string };

/** What the student did with one question during this visit. */
type Response = { selected?: number; revealed?: boolean; correct?: boolean };

type OptionState = "idle" | "correct" | "wrong" | "dim";

const optionStyles: Record<OptionState, string> = {
  idle: "border-line bg-surface text-fg hover:border-primary hover:bg-primary-soft",
  correct: "border-primary bg-primary-soft text-fg",
  wrong: "border-danger bg-danger-soft text-fg",
  dim: "border-line bg-surface text-muted",
};

const badgeStyles: Record<OptionState, string> = {
  idle: "border border-line bg-canvas text-muted",
  correct: "bg-primary text-on-primary",
  wrong: "bg-danger text-on-danger",
  dim: "border border-line bg-canvas text-muted",
};

const secondaryButton =
  "inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-line bg-surface px-4 py-2.5 text-sm font-medium text-fg transition hover:bg-raised disabled:cursor-not-allowed disabled:opacity-40";
const primaryButton =
  "inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-primary px-5 py-2.5 text-sm font-medium text-on-primary transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-40";

export default function StudyHubTopicPage() {
  const router = useRouter();
  const params = useParams();
  const { showToast } = useToast();

  const subjectId = Array.isArray(params.subject) ? params.subject[0] : params.subject ?? "";
  const categoryId = Array.isArray(params.category) ? params.category[0] : params.category ?? "";
  const topicId = Array.isArray(params.topic) ? params.topic[0] : params.topic ?? "";

  const [userId, setUserId] = useState<string | null>(null);
  const [subject, setSubject] = useState<Subject | null>(null);
  const [category, setCategory] = useState<Category | null>(null);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [hasNote, setHasNote] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [responses, setResponses] = useState<Record<string, Response>>({});
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [finishing, setFinishing] = useState(false);

  const loading = loadedFor !== topicId;

  useEffect(() => {
    getCurrentUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  useEffect(() => {
    if (!subjectId || !categoryId || !topicId) return;
    let active = true;

    (async () => {
      const [subjectRes, categoryRes, topicRes, questionsRes, noteRes] = await Promise.all([
        supabase.from("subjects").select("id, name").eq("id", subjectId).single(),
        supabase.from("categories").select("id, subject_id, name").eq("id", categoryId).single(),
        supabase.from("topics").select("id, category_id, name").eq("id", topicId).single(),
        supabase.from("questions").select(QUESTION_FIELDS).eq("topic_id", topicId).order("created_at"),
        supabase.from("study_notes").select("topic_id").eq("topic_id", topicId).maybeSingle(),
      ]);
      if (!active) return;

      const loadedQuestions = (questionsRes.data as Question[] | null) ?? [];
      const startAt = Number(new URLSearchParams(window.location.search).get("q"));
      setSubject((subjectRes.data as Subject | null) ?? null);
      setCategory((categoryRes.data as Category | null) ?? null);
      setTopic((topicRes.data as Topic | null) ?? null);
      setQuestions(loadedQuestions);
      setHasNote(!!noteRes.data);
      setResponses({});
      setFinished(false);
      setCurrentIndex(Number.isInteger(startAt) && startAt > 0 && startAt < loadedQuestions.length ? startAt : 0);
      setLoadedFor(topicId);
    })();

    return () => {
      active = false;
    };
  }, [subjectId, categoryId, topicId]);

  // Remember where the student is so the dashboard can offer "resume".
  useEffect(() => {
    if (!subject || !topic || questions.length === 0) return;
    if (String(topic.id) !== String(topicId)) return;
    try {
      localStorage.setItem(
        "eduprimeLastStudy",
        JSON.stringify({
          subjectId,
          categoryId,
          topicId,
          subjectName: subject.name,
          topicName: topic.name,
          index: currentIndex,
          total: questions.length,
        })
      );
    } catch {
      // storage can be unavailable (private mode); resuming is only a convenience
    }
  }, [subject, topic, questions.length, currentIndex, subjectId, categoryId, topicId]);

  const currentQuestion = questions[currentIndex] ?? null;
  const response: Response = currentQuestion ? responses[currentQuestion.id] ?? {} : {};
  const isMcqQuestion = currentQuestion ? isMcq(currentQuestion) : false;
  const rightIndex = currentQuestion ? correctIndex(currentQuestion.correct_option) : null;
  const progressPercent = questions.length ? ((currentIndex + 1) / questions.length) * 100 : 0;
  const isLastQuestion = currentIndex >= questions.length - 1;
  const answeredCount = Object.values(responses).filter((r) => r.correct !== undefined).length;
  const correctCount = Object.values(responses).filter((r) => r.correct).length;

  /** Saves the result once per question per visit. */
  const record = (question: Question, correct: boolean, extra: Response) => {
    if (responses[question.id]?.correct !== undefined) return;
    setResponses((prev) => ({ ...prev, [question.id]: { ...prev[question.id], ...extra, correct } }));
    if (userId) {
      void recordPracticeAttempt(userId, question.id, subject?.id ?? subjectId ?? null, correct);
    }
  };

  const handleOptionSelect = (index: number) => {
    if (!currentQuestion || response.selected !== undefined) return;
    record(currentQuestion, index === rightIndex, { selected: index });
  };

  const revealTheory = () => {
    if (!currentQuestion) return;
    setResponses((prev) => ({ ...prev, [currentQuestion.id]: { ...prev[currentQuestion.id], revealed: true } }));
  };

  const getOptionState = (index: number): OptionState => {
    if (response.selected === undefined) return "idle";
    if (index === rightIndex) return "correct";
    if (index === response.selected) return "wrong";
    return "dim";
  };

  const finishTopic = async () => {
    setFinishing(true);
    if (userId && topic) {
      const completed = await checkTopicCompletion(userId, topic.id, topic.name);
      if (completed) {
        showToast({ type: "success", title: "Topic complete!", message: `You've answered every question in ${topic.name} correctly.` });
      }
      const newBadges = await awardBadges(userId);
      newBadges.forEach((name) => showToast({ type: "success", title: "Badge earned", message: name }));
    }
    setFinishing(false);
    setFinished(true);
  };

  const restart = () => {
    setResponses({});
    setCurrentIndex(0);
    setFinished(false);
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
          onClick={() => router.push(`/dashboard/study-hub/${subjectId}/${categoryId}`)}
          className={`${secondaryButton} flex-shrink-0 self-start`}
        >
          <ArrowLeft size={16} />
          Back to topics
        </button>
      </div>

      {!loading && hasNote && (
        <Link
          href={`/dashboard/study-hub/${subjectId}/${categoryId}/${topicId}/notes`}
          className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 transition hover:border-primary"
        >
          <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <NotebookText size={18} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-fg">Read the study note</span>
            <span className="block text-xs text-muted">A short, clear summary of this topic</span>
          </span>
          <ChevronRight size={18} className="flex-shrink-0 text-muted" />
        </Link>
      )}

      {loading ? (
        <div className="animate-pulse space-y-4">
          <div className="h-1 rounded-full bg-line" />
          <div className="space-y-3 rounded-2xl border border-line bg-surface p-4 sm:p-6">
            <div className="h-5 w-3/4 rounded bg-line" />
            <div className="h-12 rounded-xl bg-raised" />
            <div className="h-12 rounded-xl bg-raised" />
            <div className="h-12 rounded-xl bg-raised" />
            <div className="h-12 rounded-xl bg-raised" />
          </div>
        </div>
      ) : questions.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center">
          <p className="text-sm text-muted">No questions found for this topic yet.</p>
        </div>
      ) : finished ? (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <PartyPopper size={22} />
          </div>
          <p className="mt-4 text-xl font-semibold text-fg">Session complete</p>
          <p className="mt-2 text-sm text-muted">
            You answered {answeredCount} of {questions.length} questions and got {correctCount} right.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={restart} className={secondaryButton}>
              Practise again
            </button>
            <button type="button" onClick={() => router.push("/dashboard/review")} className={primaryButton}>
              Review mistakes
            </button>
          </div>
        </div>
      ) : (
        <>
          <div>
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="text-muted">
                Question {currentIndex + 1} of {questions.length}
              </span>
              <span className="rounded-full bg-primary-soft px-2.5 py-0.5 font-medium text-primary">
                {isMcqQuestion ? "MCQ" : "Theory"}
              </span>
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${progressPercent}%` }} />
            </div>
          </div>

          {currentQuestion && (
            <div className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <p className="text-[17px] font-medium leading-relaxed text-fg sm:text-lg">{currentQuestion.question}</p>
                <QuestionActions questionId={currentQuestion.id} userId={userId} />
              </div>

              {isMcqQuestion ? (
                <div className="mt-5 space-y-2.5">
                  {optionsOf(currentQuestion).map((option) => {
                    const state = getOptionState(option.index);
                    return (
                      <button
                        key={option.label}
                        type="button"
                        onClick={() => handleOptionSelect(option.index)}
                        disabled={response.selected !== undefined}
                        className={`flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left text-[15px] leading-snug transition disabled:cursor-default ${optionStyles[state]}`}
                      >
                        <span className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-xs font-medium ${badgeStyles[state]}`}>
                          {state === "correct" ? <Check size={14} /> : state === "wrong" ? <X size={14} /> : option.label}
                        </span>
                        <span className="flex-1">{option.text}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-5">
                  {!response.revealed ? (
                    <button
                      type="button"
                      onClick={revealTheory}
                      className="w-full rounded-xl border border-dashed border-primary/50 bg-primary-soft px-4 py-3 text-sm font-medium text-primary transition hover:border-primary"
                    >
                      Reveal answer
                    </button>
                  ) : (
                    <div className="space-y-3">
                      <div className="rounded-xl border border-primary/30 bg-primary-soft p-3 sm:p-4">
                        <p className="text-xs font-medium text-primary">Answer</p>
                        <p className="mt-1.5 text-[15px] leading-relaxed text-fg">{currentQuestion.answer}</p>
                      </div>

                      {currentQuestion.explanation && (
                        <div className="rounded-xl bg-raised p-3 sm:p-4">
                          <p className="text-xs font-medium text-muted">Explanation</p>
                          <p className="mt-1.5 text-sm leading-relaxed text-fg">{currentQuestion.explanation}</p>
                        </div>
                      )}

                      {response.correct === undefined ? (
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <p className="text-sm text-muted sm:mr-auto sm:self-center">How did you do?</p>
                          <button
                            type="button"
                            onClick={() => record(currentQuestion, false, { revealed: true })}
                            className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-danger px-4 py-2 text-sm font-medium text-danger transition hover:bg-danger-soft"
                          >
                            <X size={15} /> I missed it
                          </button>
                          <button type="button" onClick={() => record(currentQuestion, true, { revealed: true })} className={primaryButton}>
                            <Check size={15} /> I got it
                          </button>
                        </div>
                      ) : (
                        <p className={`text-sm font-medium ${response.correct ? "text-primary" : "text-danger"}`}>
                          {response.correct ? "Marked as correct" : "Marked for review"}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {isMcqQuestion && response.selected !== undefined && (
                <div className="mt-4 space-y-3">
                  <p className={`text-sm font-medium ${response.correct ? "text-primary" : "text-danger"}`}>
                    {response.correct
                      ? "Correct"
                      : `Incorrect. The correct answer is ${rightIndex !== null ? ["A", "B", "C", "D"][rightIndex] : "not set"}.`}
                  </p>

                  {currentQuestion.explanation && (
                    <div className="rounded-xl bg-raised p-3 sm:p-4">
                      <p className="text-xs font-medium text-muted">Explanation</p>
                      <p className="mt-1.5 text-sm leading-relaxed text-fg">{currentQuestion.explanation}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setCurrentIndex((index) => Math.max(0, index - 1))}
              disabled={currentIndex === 0}
              className={secondaryButton}
            >
              Previous
            </button>

            {isLastQuestion ? (
              <button type="button" onClick={finishTopic} disabled={finishing} className={primaryButton}>
                {finishing ? "Saving..." : "Finish"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCurrentIndex((index) => Math.min(questions.length - 1, index + 1))}
                className={primaryButton}
              >
                Next question
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
