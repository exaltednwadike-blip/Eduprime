import { supabase } from "@/lib/supabase";
import { QUESTION_FIELDS, isMcq, type Question } from "@/lib/questions";

const CHUNK = 80; // ids per .in() filter, keeps request URLs short
const PAGE = 1000; // Supabase returns at most 1000 rows per request

/** Every MCQ in the given topics, paging past the 1000-row limit. */
export async function fetchMcqsForTopics(topicIds: string[]): Promise<Question[]> {
  const rows: Question[] = [];
  for (let i = 0; i < topicIds.length; i += CHUNK) {
    const ids = topicIds.slice(i, i + CHUNK);
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase
        .from("questions")
        .select(QUESTION_FIELDS)
        .in("topic_id", ids)
        .order("id")
        .range(from, from + PAGE - 1);
      if (error) throw new Error(error.message);
      const page = (data ?? []) as Question[];
      rows.push(...page);
      if (page.length < PAGE) break;
    }
  }
  return rows
    .map((q) => ({ ...q, id: String(q.id), topic_id: String(q.topic_id) }))
    .filter((q) => isMcq(q) && (q.option_a ?? "").trim() !== "");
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
