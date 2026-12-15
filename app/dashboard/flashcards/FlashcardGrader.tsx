"use client";

export type Grade = 0 | 3 | 4 | 5;

export type GradableCard = { id: string; front: string; back: string; explanation: string | null };

const GRADES: { value: Grade; label: string; hint: string; className: string }[] = [
  { value: 0, label: "Again", hint: "Forgot", className: "border-danger text-danger hover:bg-danger-soft" },
  { value: 3, label: "Hard", hint: "Barely", className: "border-line text-fg hover:bg-raised" },
  { value: 4, label: "Good", hint: "Got it", className: "border-primary text-primary hover:bg-primary-soft" },
  { value: 5, label: "Easy", hint: "Too easy", className: "border-primary bg-primary text-on-primary hover:bg-primary-hover" },
];

/** One flashcard: front, reveal, back, then Again / Hard / Good / Easy. */
export default function FlashcardGrader({
  card,
  revealed,
  onReveal,
  onGrade,
}: {
  card: GradableCard;
  revealed: boolean;
  onReveal: () => void;
  onGrade: (grade: Grade) => void;
}) {
  return (
    <div className="rounded-xl border border-line bg-canvas p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Front</p>
        <span className="rounded-full bg-primary-soft px-2 py-1 text-[10px] font-semibold text-primary">Flashcard</span>
      </div>
      <p className="text-lg font-semibold leading-relaxed text-fg">{card.front}</p>

      {!revealed ? (
        <button
          type="button"
          onClick={onReveal}
          className="mt-6 w-full rounded-xl border-2 border-dashed border-primary/50 bg-primary-soft px-4 py-3 text-sm font-medium text-primary transition hover:border-primary"
        >
          Reveal answer
        </button>
      ) : (
        <div className="mt-6 space-y-4">
          <div className="rounded-xl border border-primary/30 bg-primary-soft p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">Answer</p>
            <p className="mt-2 text-base font-medium leading-relaxed text-fg">{card.back}</p>
          </div>

          {card.explanation && (
            <div className="rounded-xl bg-raised p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Explanation</p>
              <p className="mt-2 text-sm leading-relaxed text-fg">{card.explanation}</p>
            </div>
          )}

          <div>
            <p className="mb-2 text-xs text-muted">How well did you remember it?</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {GRADES.map((g) => (
                <button
                  key={g.value}
                  type="button"
                  onClick={() => onGrade(g.value)}
                  className={`flex flex-col items-center rounded-[10px] border px-3 py-2 text-sm font-medium transition ${g.className}`}
                >
                  {g.label}
                  <span className="text-[11px] font-normal opacity-75">{g.hint}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
