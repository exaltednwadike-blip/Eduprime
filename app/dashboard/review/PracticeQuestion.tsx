"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { correctIndex, isMcq, optionsOf, OPTION_LABELS, type Question } from "@/lib/questions";
import QuestionActions from "@/components/QuestionActions";

/**
 * Practise one question: pick an option (MCQ) or reveal and self-mark (theory).
 * Calls onAnswered once with whether it was right. Remount with a key per question.
 */
export default function PracticeQuestion({
  question,
  userId,
  onAnswered,
}: {
  question: Question;
  userId: string | null;
  onAnswered: (correct: boolean) => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [selfMark, setSelfMark] = useState<boolean | null>(null);

  const mcq = isMcq(question);
  const right = correctIndex(question.correct_option);

  const pick = (index: number) => {
    if (selected !== null) return;
    setSelected(index);
    onAnswered(index === right);
  };

  const mark = (correct: boolean) => {
    if (selfMark !== null) return;
    setSelfMark(correct);
    onAnswered(correct);
  };

  const optionClass = (index: number) => {
    if (selected === null) return "border-line bg-surface text-fg hover:border-primary hover:bg-primary-soft";
    if (index === right) return "border-primary bg-primary-soft text-fg";
    if (index === selected) return "border-danger bg-danger-soft text-fg";
    return "border-line bg-surface text-muted";
  };

  const showExplanation = (mcq && selected !== null) || (!mcq && revealed);

  return (
    <div className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <p className="whitespace-pre-line text-[17px] font-medium leading-relaxed text-fg">{question.question}</p>
        <QuestionActions questionId={question.id} userId={userId} />
      </div>

      {mcq ? (
        <div className="mt-5 space-y-2.5">
          {optionsOf(question).map((o) => (
            <button
              key={o.label}
              type="button"
              disabled={selected !== null}
              onClick={() => pick(o.index)}
              className={`flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left text-[15px] leading-snug transition disabled:cursor-default ${optionClass(o.index)}`}
            >
              <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border border-line bg-canvas text-xs font-medium text-muted">
                {selected !== null && o.index === right ? <Check size={14} className="text-primary" /> : selected === o.index ? <X size={14} className="text-danger" /> : o.label}
              </span>
              <span className="flex-1">{o.text}</span>
            </button>
          ))}
          {selected !== null && (
            <p className={`text-sm font-medium ${selected === right ? "text-primary" : "text-danger"}`}>
              {selected === right ? "Correct" : `Incorrect. The correct answer is ${right !== null ? OPTION_LABELS[right] : "not set"}.`}
            </p>
          )}
        </div>
      ) : !revealed ? (
        <button
          type="button"
          onClick={() => setRevealed(true)}
          className="mt-5 w-full rounded-xl border border-dashed border-primary/50 bg-primary-soft px-4 py-3 text-sm font-medium text-primary transition hover:border-primary"
        >
          Reveal answer
        </button>
      ) : (
        <div className="mt-5 space-y-3">
          <div className="rounded-xl border border-primary/30 bg-primary-soft p-3 sm:p-4">
            <p className="text-xs font-medium text-primary">Answer</p>
            <p className="whitespace-pre-line mt-1.5 text-[15px] leading-relaxed text-fg">{question.answer}</p>
          </div>
          {selfMark === null ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => mark(false)}
                className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-danger px-4 py-2 text-sm font-medium text-danger hover:bg-danger-soft"
              >
                <X size={15} /> I missed it
              </button>
              <button
                type="button"
                onClick={() => mark(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-hover"
              >
                <Check size={15} /> I got it
              </button>
            </div>
          ) : (
            <p className={`text-sm font-medium ${selfMark ? "text-primary" : "text-danger"}`}>{selfMark ? "Marked as correct" : "Marked for review"}</p>
          )}
        </div>
      )}

      {showExplanation && question.explanation && (
        <div className="mt-3 rounded-xl bg-raised p-3 sm:p-4">
          <p className="text-xs font-medium text-muted">Explanation</p>
          <p className="whitespace-pre-line mt-1.5 text-sm leading-relaxed text-fg">{question.explanation}</p>
        </div>
      )}
    </div>
  );
}
