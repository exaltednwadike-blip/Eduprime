import { supabase } from "@/lib/supabase";

export type ReviewItemType = "question" | "flashcard";

export type ReviewState = {
  ease: number;
  interval_days: number;
  repetitions: number;
  lapses: number;
};

const DAY_MS = 86_400_000;

/**
 * SM-2 spaced repetition. grade: 0 = forgot, 3 = hard, 4 = good, 5 = easy.
 * Returns the next state and when the item is due again.
 */
export function nextReview(prev: ReviewState | null, grade: 0 | 3 | 4 | 5) {
  const state: ReviewState = prev ?? { ease: 2.5, interval_days: 0, repetitions: 0, lapses: 0 };
  let { ease, interval_days, repetitions, lapses } = state;

  if (grade < 3) {
    repetitions = 0;
    lapses += 1;
    interval_days = 0; // see it again later today / next session
  } else {
    repetitions += 1;
    if (repetitions === 1) interval_days = 1;
    else if (repetitions === 2) interval_days = 3;
    else interval_days = Math.round(interval_days * ease);
    if (grade === 5) interval_days = Math.max(interval_days, 2) + 1;
  }

  ease = Math.max(1.3, ease + (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02)));

  const due = new Date(Date.now() + (interval_days === 0 ? 10 * 60 * 1000 : interval_days * DAY_MS));
  return { ease: Number(ease.toFixed(2)), interval_days, repetitions, lapses, due_at: due.toISOString() };
}

/** Records a review. Silently does nothing if the review_items table does not exist yet. */
export async function recordReview(userId: string, itemType: ReviewItemType, itemId: string, grade: 0 | 3 | 4 | 5) {
  const { data: existing, error: readError } = await supabase
    .from("review_items")
    .select("ease, interval_days, repetitions, lapses")
    .eq("user_id", userId)
    .eq("item_type", itemType)
    .eq("item_id", itemId)
    .maybeSingle();
  if (readError) return;

  const next = nextReview((existing as ReviewState | null) ?? null, grade);
  await supabase.from("review_items").upsert(
    {
      user_id: userId,
      item_type: itemType,
      item_id: itemId,
      ...next,
      last_reviewed_at: new Date().toISOString(),
    },
    { onConflict: "user_id,item_type,item_id" }
  );
}

/** Number of items due for review now. Returns 0 if the feature is not set up. */
export async function dueReviewCount(userId: string) {
  const { count, error } = await supabase
    .from("review_items")
    .select("item_id", { count: "exact", head: true })
    .eq("user_id", userId)
    .lte("due_at", new Date().toISOString());
  return error ? 0 : count ?? 0;
}
