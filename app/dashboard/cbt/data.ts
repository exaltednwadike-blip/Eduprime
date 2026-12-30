import { supabase } from "@/lib/supabase";
import { QUESTION_FIELDS, type Question } from "@/lib/questions";

const CHUNK = 80; // ids per .in() filter, keeps request URLs short
const PAGE = 1000; // Supabase returns at most 1000 rows per request

export type McqRef = { id: string; topic_id: string };

/** Which MCQs exist in the given topics, without their text, so big courses stay light on data. */
export async function listMcqs(topicIds: string[]): Promise<McqRef[]> {
  const rows: McqRef[] = [];
  for (let i = 0; i < topicIds.length; i += CHUNK) {
    const ids = topicIds.slice(i, i + CHUNK);
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase
        .from("questions")
        .select("id, topic_id")
        .in("topic_id", ids)
        .ilike("type", "mcq")
        .not("option_a", "is", null)
        .neq("option_a", "")
        .order("id")
        .range(from, from + PAGE - 1);
      if (error) throw new Error(error.message);
      const page = data ?? [];
      rows.push(...page.map((q) => ({ id: String(q.id), topic_id: String(q.topic_id) })));
      if (page.length < PAGE) break;
    }
  }
  return rows;
}

/** The full questions for the chosen refs, in the same order. */
export async function fetchQuestions(refs: McqRef[]): Promise<Question[]> {
  const chunks: McqRef[][] = [];
  for (let i = 0; i < refs.length; i += CHUNK) chunks.push(refs.slice(i, i + CHUNK));
  const byId = new Map<string, Question>();
  await Promise.all(
    chunks.map(async (part) => {
      const { data, error } = await supabase
        .from("questions")
        .select(QUESTION_FIELDS)
        .in("id", part.map((r) => r.id));
      if (error) throw new Error(error.message);
      ((data ?? []) as Question[]).forEach((q) => byId.set(String(q.id), { ...q, id: String(q.id), topic_id: String(q.topic_id) }));
    })
  );
  return refs.flatMap((r) => byId.get(r.id) ?? []);
}

export const formatClock = (seconds: number) => {
  const s = Math.max(0, seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  return `${h > 0 ? `${h}:` : ""}${mm}:${String(sec).padStart(2, "0")}`;
};

export const formatDuration = (seconds: number) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m === 0) return `${s}s`;
  return s === 0 ? `${m} min` : `${m} min ${s}s`;
};

export const primaryButton =
  "inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-primary px-5 py-2.5 text-sm font-medium text-on-primary transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-40";
export const secondaryButton =
  "inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-line bg-surface px-4 py-2.5 text-sm font-medium text-fg transition hover:bg-raised disabled:cursor-not-allowed disabled:opacity-40";
export const chipButton = (active: boolean) =>
  `rounded-[10px] border px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
    active ? "border-primary bg-primary-soft text-primary" : "border-line bg-surface text-fg hover:bg-raised"
  }`;
