import { supabase } from "@/lib/supabase";
import { correctIndex, todayDateString, type Question } from "@/lib/questions";
import { recordReview } from "@/lib/srs";

/**
 * Everything that should happen when a student studies:
 * attempts, CBT results, streak, daily goal, activity feed, topic completion, badges.
 * All writes are scoped to the signed-in user (enforced again by RLS).
 */

export type ExamResult = {
  score: number;
  total: number;
  percentage: number;
  newBadges: string[];
};

// ---------------------------------------------------------------------------
// Streak, daily goal, activity
// ---------------------------------------------------------------------------

const dayNumber = (d: Date) => Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86_400_000);

/** Counts today as a study day. Only call after the student actually answered something. */
export async function touchStreak(userId: string) {
  const { data: row } = await supabase
    .from("study_streaks")
    .select("id, current_streak, longest_streak, last_study_date")
    .eq("user_id", userId)
    .maybeSingle();

  const now = new Date();
  const nowIso = now.toISOString();

  if (!row) {
    await supabase
      .from("study_streaks")
      .insert({ user_id: userId, current_streak: 1, longest_streak: 1, last_study_date: nowIso });
    return 1;
  }

  const last = row.last_study_date ? new Date(row.last_study_date) : null;
  const gap = last ? dayNumber(now) - dayNumber(last) : Infinity;
  if (gap === 0) return row.current_streak ?? 1;

  const current = gap === 1 ? (row.current_streak ?? 0) + 1 : 1;
  const longest = Math.max(row.longest_streak ?? 0, current);
  await supabase
    .from("study_streaks")
    .update({ current_streak: current, longest_streak: longest, last_study_date: nowIso })
    .eq("id", row.id);
  return current;
}

/** Reads the streak, resetting it to 0 for display if a day was missed. Does not count today. */
export async function readStreak(userId: string) {
  const { data } = await supabase
    .from("study_streaks")
    .select("current_streak, longest_streak, last_study_date")
    .eq("user_id", userId)
    .maybeSingle();
  if (!data) return { current: 0, longest: 0, studiedToday: false };
  const last = data.last_study_date ? new Date(data.last_study_date) : null;
  const gap = last ? dayNumber(new Date()) - dayNumber(last) : Infinity;
  return {
    current: gap <= 1 ? data.current_streak ?? 0 : 0,
    longest: data.longest_streak ?? 0,
    studiedToday: gap === 0,
  };
}

export async function bumpDailyGoal(userId: string, answered: number) {
  if (answered <= 0) return;
  const today = todayDateString();
  const { data: row } = await supabase
    .from("daily_goals")
    .select("id, completed")
    .eq("user_id", userId)
    .eq("goal_date", today)
    .maybeSingle();

  if (row) {
    await supabase.from("daily_goals").update({ completed: (row.completed ?? 0) + answered }).eq("id", row.id);
  } else {
    await supabase.from("daily_goals").insert({ user_id: userId, goal_date: today, target: 25, completed: answered });
  }
}

export async function logActivity(userId: string, type: string, title: string, description?: string) {
  await supabase.from("user_activity").insert({ user_id: userId, type, title, description: description ?? null });
}

// ---------------------------------------------------------------------------
// Practice (Study Hub, review, flashcards)
// ---------------------------------------------------------------------------

/** Saves one practice answer and updates spaced-repetition, streak and goal. */
export async function recordPracticeAttempt(
  userId: string,
  questionId: string,
  subjectId: string | null,
  correct: boolean
) {
  await supabase.from("question_attempts").insert({ user_id: userId, question_id: questionId, subject_id: subjectId, correct });
  await Promise.all([
    recordReview(userId, "question", questionId, correct ? 4 : 0),
    touchStreak(userId),
    bumpDailyGoal(userId, 1),
  ]);
}

/** Marks a topic complete once every question in it has been answered correctly at least once. */
export async function checkTopicCompletion(userId: string, topicId: string, topicName?: string) {
  const { data: existing } = await supabase
    .from("topic_completions")
    .select("id")
    .eq("user_id", userId)
    .eq("topic_id", topicId)
    .maybeSingle();
  if (existing) return false;

  const { data: questions } = await supabase.from("questions").select("id").eq("topic_id", topicId);
  const ids = (questions ?? []).map((q) => String(q.id));
  if (ids.length === 0) return false;

  // Asked in small groups: a big topic's ids don't fit in one request.
  const groups: string[][] = [];
  for (let i = 0; i < ids.length; i += 80) groups.push(ids.slice(i, i + 80));
  const results = await Promise.all(
    groups.map((group) =>
      supabase.from("question_attempts").select("question_id").eq("user_id", userId).eq("correct", true).in("question_id", group)
    )
  );
  const done = new Set(results.flatMap(({ data }) => (data ?? []).map((r) => String(r.question_id))));
  if (done.size < ids.length) return false;

  const row = { user_id: userId, topic_id: topicId, completed_at: new Date().toISOString() };
  const { error } = await supabase.from("topic_completions").insert({ ...row, score_percentage: 100 });
  if (error) return false;
  await logActivity(userId, "completion", `Completed ${topicName ?? "a topic"}`, "Every question answered correctly");
  return true;
}

// ---------------------------------------------------------------------------
// CBT exams
// ---------------------------------------------------------------------------

/**
 * Submits an exam. Scoring happens in the database (submit_cbt_exam) so results
 * can't be edited from the browser; falls back to client-side saving if the
 * migration hasn't been run yet.
 */
export async function submitExam(opts: {
  userId: string;
  questions: Question[];
  answers: Record<string, number | null>;
  timeTakenSeconds: number;
  subjectIdByTopic: Record<string, string>;
  title: string;
  topicId?: string | null;
}): Promise<ExamResult> {
  const { userId, questions, answers, timeTakenSeconds, subjectIdByTopic, title } = opts;

  const payload: Record<string, number | null> = {};
  questions.forEach((q) => {
    payload[q.id] = answers[q.id] ?? null;
  });

  let score = 0;
  let total = questions.length;
  let percentage = 0;

  const { data, error } = await supabase.rpc("submit_cbt_exam", { p_answers: payload, p_time_taken: timeTakenSeconds });

  if (!error && data) {
    score = Number(data.score);
    total = Number(data.total);
    percentage = Number(data.percentage);
  } else {
    // Fallback: score locally and save one result row per subject.
    const bySubject: Record<string, { score: number; total: number }> = {};
    const attempts: { user_id: string; question_id: string; subject_id: string | null; correct: boolean }[] = [];
    questions.forEach((q) => {
      const subjectId = subjectIdByTopic[q.topic_id] ?? "";
      const picked = answers[q.id];
      const right = picked !== null && picked !== undefined && picked === correctIndex(q.correct_option);
      bySubject[subjectId] ??= { score: 0, total: 0 };
      bySubject[subjectId].total += 1;
      if (right) {
        bySubject[subjectId].score += 1;
        score += 1;
      }
      if (picked !== null && picked !== undefined) {
        attempts.push({ user_id: userId, question_id: q.id, subject_id: subjectId || null, correct: right });
      }
    });
    percentage = total > 0 ? Math.round((score / total) * 100) : 0;

    await supabase.from("cbt_results").insert(
      Object.entries(bySubject).map(([subjectId, s]) => ({
        user_id: userId,
        subject_id: subjectId || null,
        topic_id: opts.topicId ?? null,
        score: s.score,
        total_questions: s.total,
        percentage: Math.round((s.score / s.total) * 100),
        time_taken: timeTakenSeconds,
      }))
    );
    if (attempts.length > 0) await supabase.from("question_attempts").insert(attempts);
  }

  const answeredCount = Object.values(payload).filter((v) => v !== null).length;

  // Wrong answers go into the review queue; right ones are pushed back.
  await Promise.all(
    questions
      .filter((q) => payload[q.id] !== null)
      .map((q) => recordReview(userId, "question", q.id, payload[q.id] === correctIndex(q.correct_option) ? 4 : 0))
  );

  await Promise.all([
    touchStreak(userId),
    bumpDailyGoal(userId, answeredCount),
    logActivity(userId, "cbt", `Completed ${title}`, `Score: ${score}/${total} (${percentage}%)`),
  ]);

  const newBadges = await awardBadges(userId);
  return { score, total, percentage, newBadges };
}

// ---------------------------------------------------------------------------
// Badges (definitions live in the badges table, matched by key)
// ---------------------------------------------------------------------------

export async function awardBadges(userId: string): Promise<string[]> {
  const [badgesRes, ownedRes] = await Promise.all([
    supabase.from("badges").select("id, key, name"),
    supabase.from("user_badges").select("badge_id").eq("user_id", userId),
  ]);
  const badges = (badgesRes.data ?? []) as { id: string; key: string; name: string }[];
  if (badges.length === 0) return [];
  const owned = new Set((ownedRes.data ?? []).map((r) => String(r.badge_id)));
  const missing = badges.filter((b) => !owned.has(String(b.id)));
  if (missing.length === 0) return [];

  const head = { count: "exact" as const, head: true };
  const [attempts, exams, best, completions, challenges, groups, streak] = await Promise.all([
    supabase.from("question_attempts").select("id", head).eq("user_id", userId),
    supabase.from("cbt_results").select("id", head).eq("user_id", userId),
    supabase.from("cbt_results").select("percentage").eq("user_id", userId).order("percentage", { ascending: false }).limit(1),
    supabase.from("topic_completions").select("id", head).eq("user_id", userId),
    supabase.from("daily_challenge_attempts").select("id", head).eq("user_id", userId),
    supabase.from("study_group_members").select("id", head).eq("user_id", userId),
    readStreak(userId),
  ]);

  const answered = attempts.count ?? 0;
  const bestScore = Number(best.data?.[0]?.percentage ?? 0);
  const longest = Math.max(streak.longest, streak.current);

  const earned: Record<string, boolean> = {
    first_cbt: (exams.count ?? 0) >= 1,
    streak_3: longest >= 3,
    streak_7: longest >= 7,
    streak_30: longest >= 30,
    questions_100: answered >= 100,
    questions_500: answered >= 500,
    questions_1000: answered >= 1000,
    score_90: bestScore >= 90,
    score_100: bestScore >= 100,
    topic_complete: (completions.count ?? 0) >= 1,
    daily_challenge: (challenges.count ?? 0) >= 1,
    group_join: (groups.count ?? 0) >= 1,
  };

  const toAward = missing.filter((b) => earned[b.key]);
  if (toAward.length === 0) return [];

  const { error } = await supabase
    .from("user_badges")
    .insert(toAward.map((b) => ({ user_id: userId, badge_id: b.id, earned_at: new Date().toISOString() })));
  if (error) return [];

  await Promise.all(toAward.map((b) => logActivity(userId, "badge", `Earned the ${b.name} badge`)));
  return toAward.map((b) => b.name);
}
