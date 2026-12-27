"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { Award, Check, ChevronLeft, ChevronRight, Clock3, Flag, RotateCcw, X } from "lucide-react";
import QuestionActions from "@/components/QuestionActions";
import { useToast } from "@/components/ToastContext";
import { correctIndex, optionsOf, type Question } from "@/lib/questions";
import { submitExam } from "@/lib/progress";
import { chipButton, formatClock, formatDuration, primaryButton, secondaryButton } from "./data";

type Props = {
  title: string;
  questions: Question[];
  durationMinutes: number;
  userId: string | null;
  subjectIdByTopic: Record<string, string>;
  subjectNameById?: Record<string, string>;
  topicId?: string | null;
  backLabel: string;
  onBack: () => void;
  onRetake: () => void;
};

type Outcome = {
  score: number;
  total: number;
  percentage: number;
  timeTaken: number;
  newBadges: string[];
  saved: boolean;
  saveError: string | null;
};

type ReviewFilter = "all" | "wrong" | "flagged";

export default function ExamRunner(props: Props) {
  const { title, questions, durationMinutes, userId, subjectIdByTopic, subjectNameById, topicId, backLabel, onBack, onRetake } = props;
  const { showToast } = useToast();

  const totalSeconds = durationMinutes * 60;
  const [answers, setAnswers] = useState<Record<string, number | null>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [current, setCurrent] = useState(0);
  const [timeLeft, setTimeLeft] = useState(totalSeconds);
  const [phase, setPhase] = useState<"exam" | "submitting" | "results">("exam");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [filter, setFilter] = useState<ReviewFilter>("all");

  const submittingRef = useRef(false);
  const timeLeftRef = useRef(totalSeconds);

  const answeredCount = questions.filter((q) => answers[q.id] !== undefined && answers[q.id] !== null).length;
  const unanswered = questions.length - answeredCount;
  const question = questions[current] ?? null;

  const submit = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setConfirmOpen(false);
    setPhase("submitting");

    const timeTaken = Math.min(totalSeconds, totalSeconds - timeLeftRef.current);
    const local = questions.reduce(
      (n, q) => n + (answers[q.id] !== undefined && answers[q.id] !== null && answers[q.id] === correctIndex(q.correct_option) ? 1 : 0),
      0
    );
    let result: Outcome = {
      score: local,
      total: questions.length,
      percentage: questions.length ? Math.round((local / questions.length) * 100) : 0,
      timeTaken,
      newBadges: [],
      saved: false,
      saveError: null,
    };

    if (userId) {
      try {
        const saved = await submitExam({
          userId,
          questions,
          answers,
          timeTakenSeconds: timeTaken,
          subjectIdByTopic,
          title,
          topicId: topicId ?? null,
        });
        result = { ...result, score: saved.score, total: saved.total, percentage: saved.percentage, newBadges: saved.newBadges, saved: true };
      } catch (err) {
        result.saveError = err instanceof Error ? err.message : "Your result could not be saved.";
      }
    } else {
      result.saveError = "You are not signed in, so this result was not saved.";
    }

    setOutcome(result);
    setPhase("results");
    window.scrollTo({ top: 0, behavior: "smooth" });

    if (result.newBadges.length > 0) {
      showToast({ type: "success", title: "New badge earned!", message: result.newBadges.join(", ") });
    }
    if (result.saveError) {
      showToast({ type: "warning", title: "Result not saved", message: result.saveError });
    }
  };

  const onTimeUp = useEffectEvent(() => {
    showToast({ type: "info", title: "Time's up", message: "Your exam was submitted automatically." });
    void submit();
  });

  // Countdown from a fixed deadline so a throttled background tab stays accurate.
  useEffect(() => {
    if (phase !== "exam") return;
    const deadline = Date.now() + timeLeftRef.current * 1000;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.round((deadline - Date.now()) / 1000));
      timeLeftRef.current = remaining;
      setTimeLeft(remaining);
      if (remaining <= 0) {
        window.clearInterval(timer);
        onTimeUp();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  // Warn before leaving the page mid-exam.
  useEffect(() => {
    if (phase !== "exam") return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [phase]);

  const choose = (index: number) => {
    if (phase !== "exam" || !question) return;
    setAnswers((prev) => ({ ...prev, [question.id]: prev[question.id] === index ? null : index }));
  };

  const goTo = (index: number) => setCurrent(Math.max(0, Math.min(questions.length - 1, index)));

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (phase !== "exam" || confirmOpen) return;
    const target = e.target as HTMLElement | null;
    if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
    const key = e.key.toUpperCase();
    const letter = ["A", "B", "C", "D", "E"].indexOf(key);
    const digit = ["1", "2", "3", "4", "5"].indexOf(key);
    const pick = letter >= 0 ? letter : digit;
    if (pick >= 0 && question && optionsOf(question).some((o) => o.index === pick)) choose(pick);
    else if (e.key === "ArrowRight") goTo(current + 1);
    else if (e.key === "ArrowLeft") goTo(current - 1);
    else if (key === "F" && question) setFlagged((prev) => ({ ...prev, [question.id]: !prev[question.id] }));
  });

  useEffect(() => {
    const handler = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const subjectBreakdown = useMemo(() => {
    if (!subjectNameById) return [];
    const rows: Record<string, { name: string; score: number; total: number }> = {};
    questions.forEach((q) => {
      const sid = subjectIdByTopic[q.topic_id] ?? "";
      rows[sid] ??= { name: subjectNameById[sid] ?? "Other", score: 0, total: 0 };
      rows[sid].total += 1;
      const picked = answers[q.id];
      if (picked !== undefined && picked !== null && picked === correctIndex(q.correct_option)) rows[sid].score += 1;
    });
    return Object.values(rows);
  }, [questions, answers, subjectIdByTopic, subjectNameById]);

  if (questions.length === 0) return null;

  // ---------------------------------------------------------------- results
  if (phase === "results" && outcome) {
    const reviewItems = questions
      .map((q, i) => ({ q, i, picked: answers[q.id] ?? null, right: correctIndex(q.correct_option) }))
      .filter(({ q, picked, right }) => {
        if (filter === "wrong") return picked === null || picked !== right;
        if (filter === "flagged") return !!flagged[q.id];
        return true;
      });
    const wrongCount = questions.filter((q) => (answers[q.id] ?? null) !== correctIndex(q.correct_option)).length;
    const flaggedCount = questions.filter((q) => flagged[q.id]).length;
    const verdict = outcome.percentage >= 80 ? "Excellent work!" : outcome.percentage >= 60 ? "Good effort!" : "Keep practising — you'll get there.";

    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <p className="text-xs text-muted">{title}</p>
          <div className="mt-3 flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="flex h-28 w-28 flex-shrink-0 flex-col items-center justify-center rounded-full border-4 border-primary bg-primary-soft">
              <span className="text-3xl font-semibold text-fg">{outcome.percentage}%</span>
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-fg">{verdict}</h2>
              <p className="text-sm text-muted">
                You scored <span className="font-medium text-fg">{outcome.score}</span> out of {outcome.total}
                {unanswered > 0 ? ` (${unanswered} unanswered)` : ""}.
              </p>
              <p className="flex items-center gap-1.5 text-sm text-muted">
                <Clock3 size={14} /> Time taken: {formatDuration(outcome.timeTaken)}
              </p>
              {outcome.saved && <p className="text-xs text-primary">Result saved to your progress.</p>}
              {outcome.saveError && <p className="text-xs text-danger">{outcome.saveError}</p>}
            </div>
          </div>

          {outcome.newBadges.length > 0 && (
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-primary-soft p-3 text-sm text-fg">
              <Award size={18} className="text-primary" />
              New badge{outcome.newBadges.length > 1 ? "s" : ""}: <span className="font-medium">{outcome.newBadges.join(", ")}</span>
            </div>
          )}

          {subjectBreakdown.length > 1 && (
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              {subjectBreakdown.map((s) => (
                <div key={s.name} className="rounded-xl border border-line bg-canvas p-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-fg">{s.name}</span>
                    <span className="text-muted">
                      {s.score}/{s.total} · {Math.round((s.score / s.total) * 100)}%
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${(s.score / s.total) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" onClick={onRetake} className={primaryButton}>
              <RotateCcw size={16} /> Retake
            </button>
            <button type="button" onClick={onBack} className={secondaryButton}>
              {backLabel}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm font-medium text-fg">Review answers</span>
          <button type="button" onClick={() => setFilter("all")} className={chipButton(filter === "all")}>
            All ({questions.length})
          </button>
          <button type="button" onClick={() => setFilter("wrong")} className={chipButton(filter === "wrong")}>
            Wrong or skipped ({wrongCount})
          </button>
          <button type="button" onClick={() => setFilter("flagged")} className={chipButton(filter === "flagged")}>
            Flagged ({flaggedCount})
          </button>
        </div>

        {reviewItems.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted">Nothing to show here.</div>
        ) : (
          <div className="space-y-3">
            {reviewItems.map(({ q, i, picked, right }) => {
              const isRight = picked !== null && picked === right;
              const subjectName = subjectNameById?.[subjectIdByTopic[q.topic_id] ?? ""];
              return (
                <div key={q.id} className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-medium text-muted">Question {i + 1}</span>
                      {subjectName && <span className="rounded-full bg-raised px-2 py-0.5 text-muted">{subjectName}</span>}
                      <span
                        className={`rounded-full px-2 py-0.5 font-medium ${
                          isRight ? "bg-primary-soft text-primary" : "bg-danger-soft text-danger"
                        }`}
                      >
                        {isRight ? "Correct" : picked === null ? "Not answered" : "Wrong"}
                      </span>
                      {flagged[q.id] && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-raised px-2 py-0.5 text-muted">
                          <Flag size={11} /> Flagged
                        </span>
                      )}
                    </div>
                    <QuestionActions questionId={q.id} userId={userId} />
                  </div>
                  <p className="whitespace-pre-line mt-2 text-[15px] font-medium leading-relaxed text-fg">{q.question}</p>
                  <div className="mt-3 space-y-2">
                    {optionsOf(q).map((o) => {
                      const isCorrect = o.index === right;
                      const isPicked = o.index === picked;
                      const tone = isCorrect
                        ? "border-primary bg-primary-soft text-fg"
                        : isPicked
                          ? "border-danger bg-danger-soft text-fg"
                          : "border-line bg-surface text-muted";
                      return (
                        <div key={o.index} className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm ${tone}`}>
                          <span
                            className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-xs font-medium ${
                              isCorrect ? "bg-primary text-on-primary" : isPicked ? "bg-danger text-on-danger" : "border border-line bg-canvas"
                            }`}
                          >
                            {isCorrect ? <Check size={13} /> : isPicked ? <X size={13} /> : o.label}
                          </span>
                          <span className="flex-1">{o.text}</span>
                          {isPicked && <span className="text-xs text-muted">Your answer</span>}
                        </div>
                      );
                    })}
                  </div>
                  {q.explanation && (
                    <div className="mt-3 rounded-xl bg-raised p-3">
                      <p className="text-xs font-medium text-muted">Explanation</p>
                      <p className="whitespace-pre-line mt-1 text-sm leading-relaxed text-fg">{q.explanation}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------- exam
  const lowTime = timeLeft <= 60;
  const subjectLabel = question ? subjectNameById?.[subjectIdByTopic[question.topic_id] ?? ""] : undefined;

  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-fg">{title}</p>
          <p className="text-xs text-muted">
            {answeredCount} of {questions.length} answered
          </p>
        </div>
        <div
          className={`flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-sm font-semibold tabular-nums ${
            lowTime ? "bg-danger-soft text-danger" : "bg-primary-soft text-primary"
          }`}
          aria-live="polite"
        >
          <Clock3 size={15} />
          {formatClock(timeLeft)}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
        <div className="space-y-4">
          {question && (
            <div className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-muted">
                  <span className="font-medium">
                    Question {current + 1} of {questions.length}
                  </span>
                  {subjectLabel && <span className="rounded-full bg-raised px-2 py-0.5">{subjectLabel}</span>}
                </div>
                <button
                  type="button"
                  onClick={() => setFlagged((prev) => ({ ...prev, [question.id]: !prev[question.id] }))}
                  aria-pressed={!!flagged[question.id]}
                  className={`inline-flex items-center gap-1.5 rounded-[10px] border px-3 py-1.5 text-xs font-medium transition ${
                    flagged[question.id] ? "border-primary bg-primary-soft text-primary" : "border-line text-muted hover:bg-raised"
                  }`}
                >
                  <Flag size={13} /> {flagged[question.id] ? "Flagged" : "Flag for review"}
                </button>
              </div>

              <p className="whitespace-pre-line mt-3 text-[17px] font-medium leading-relaxed text-fg sm:text-lg">{question.question}</p>

              <div className="mt-5 space-y-2.5">
                {optionsOf(question).map((o) => {
                  const selected = answers[question.id] === o.index;
                  return (
                    <button
                      key={o.index}
                      type="button"
                      onClick={() => choose(o.index)}
                      disabled={phase !== "exam"}
                      aria-pressed={selected}
                      className={`flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left text-[15px] leading-snug transition ${
                        selected ? "border-primary bg-primary-soft text-fg" : "border-line bg-surface text-fg hover:border-primary hover:bg-raised"
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-xs font-medium ${
                          selected ? "bg-primary text-on-primary" : "border border-line bg-canvas text-muted"
                        }`}
                      >
                        {o.label}
                      </span>
                      <span className="flex-1">{o.text}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-4 hidden text-xs text-muted sm:block">Tip: press A–E to answer, ← → to move, F to flag.</p>
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={() => goTo(current - 1)} disabled={current === 0} className={secondaryButton}>
              <ChevronLeft size={16} /> Previous
            </button>
            {current < questions.length - 1 ? (
              <button type="button" onClick={() => goTo(current + 1)} className={primaryButton}>
                Next <ChevronRight size={16} />
              </button>
            ) : (
              <button type="button" onClick={() => setConfirmOpen(true)} disabled={phase !== "exam"} className={primaryButton}>
                Submit exam
              </button>
            )}
          </div>
        </div>

        <aside className="h-fit space-y-3 rounded-2xl border border-line bg-surface p-4 lg:sticky lg:top-20">
          <p className="text-sm font-medium text-fg">Questions</p>
          <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-10 lg:grid-cols-5">
            {questions.map((q, i) => {
              const answered = answers[q.id] !== undefined && answers[q.id] !== null;
              const isCurrent = i === current;
              const tone = answered ? "bg-primary text-on-primary border-primary" : "bg-canvas text-muted border-line";
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => goTo(i)}
                  aria-label={`Question ${i + 1}${answered ? ", answered" : ""}${flagged[q.id] ? ", flagged" : ""}`}
                  aria-current={isCurrent ? "step" : undefined}
                  className={`relative flex h-8 items-center justify-center rounded-lg border text-xs font-medium transition ${tone} ${
                    isCurrent ? "ring-2 ring-primary ring-offset-1 ring-offset-[var(--color-surface)]" : ""
                  }`}
                >
                  {i + 1}
                  {flagged[q.id] && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border border-surface bg-danger" />}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-primary" /> Answered
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm border border-line bg-canvas" /> Not answered
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-danger" /> Flagged
            </span>
          </div>
          <button type="button" onClick={() => setConfirmOpen(true)} disabled={phase !== "exam"} className={`${primaryButton} w-full`}>
            {phase === "submitting" ? "Submitting..." : "Submit exam"}
          </button>
        </aside>
      </div>

      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-5 shadow-xl">
            <h2 className="text-base font-semibold text-fg">Submit your exam?</h2>
            <p className="mt-2 text-sm text-muted">
              {unanswered > 0
                ? `You still have ${unanswered} unanswered question${unanswered === 1 ? "" : "s"}. Unanswered questions are marked wrong.`
                : "You have answered every question."}
              {Object.values(flagged).some(Boolean) ? " Some questions are flagged for review." : ""}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmOpen(false)} className={secondaryButton}>
                Keep going
              </button>
              <button type="button" onClick={() => void submit()} className={primaryButton}>
                Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
