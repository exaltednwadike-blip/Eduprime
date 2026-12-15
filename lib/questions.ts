export type Question = {
  id: string;
  topic_id: string;
  question: string;
  answer: string | null;
  explanation: string | null;
  type: string;
  option_a: string | null;
  option_b: string | null;
  option_c: string | null;
  option_d: string | null;
  correct_option: number | string | null;
};

export const QUESTION_FIELDS =
  "id, topic_id, question, answer, explanation, type, option_a, option_b, option_c, option_d, correct_option";

export const OPTION_LABELS = ["A", "B", "C", "D"] as const;

export const isMcq = (q: Pick<Question, "type">) => (q.type ?? "").trim().toLowerCase() === "mcq";

/** correct_option may be stored as 0-3, "0"-"3" or "A"-"D". Returns 0-3 or null. */
export function correctIndex(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return value >= 0 && value <= 3 ? value : null;
  const v = value.trim().toUpperCase();
  if (/^[0-3]$/.test(v)) return Number(v);
  const letter = ["A", "B", "C", "D"].indexOf(v);
  return letter >= 0 ? letter : null;
}

/** The non-empty options of an MCQ, keeping their original 0-3 index. */
export function optionsOf(q: Question): { index: number; label: string; text: string }[] {
  return [q.option_a, q.option_b, q.option_c, q.option_d]
    .map((text, index) => ({ index, label: OPTION_LABELS[index], text: (text ?? "").trim() }))
    .filter((o) => o.text !== "");
}

/** Fisher-Yates shuffle, returns a new array. */
export function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const todayDateString = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
