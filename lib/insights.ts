import { supabase } from "@/lib/supabase";

export type WeakTopic = {
  topicId: string;
  topicName: string;
  categoryId: string;
  categoryName: string;
  subjectId: string;
  subjectName: string;
  attempts: number;
  correct: number;
  accuracy: number;
};

export type ContentCounts = {
  /** question count per subject id */
  bySubject: Record<string, number>;
  /** question count per topic id */
  byTopic: Record<string, number>;
  /** subject id per topic id */
  subjectByTopic: Record<string, string>;
};

const CHUNK = 200;

function chunk<T>(items: T[], size = CHUNK): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

// Reads every row of a query in pages of 1000.
async function fetchAllPages<T>(
  query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>
): Promise<T[]> {
  const pageSize = 1000;
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await query(from, from + pageSize - 1);
    if (error || !data || data.length === 0) break;
    rows.push(...data);
    if (data.length < pageSize) break;
  }
  return rows;
}

type CountRow = {
  subject_id: string;
  category_id: string;
  topic_id: string;
  question_count: number | string;
  mcq_count: number | string;
};

/**
 * Question counts per subject and topic. Uses the content_counts() database
 * function; falls back to paging through the tables if it isn't installed.
 */
export async function getContentCounts(): Promise<ContentCounts> {
  const bySubject: Record<string, number> = {};
  const byTopic: Record<string, number> = {};
  const subjectByTopic: Record<string, string> = {};

  const { data, error } = await supabase.rpc("content_counts");
  if (!error && Array.isArray(data)) {
    (data as CountRow[]).forEach((row) => {
      const subjectId = String(row.subject_id);
      const topicId = String(row.topic_id);
      const n = Number(row.question_count) || 0;
      subjectByTopic[topicId] = subjectId;
      byTopic[topicId] = n;
      bySubject[subjectId] = (bySubject[subjectId] || 0) + n;
    });
    return { bySubject, byTopic, subjectByTopic };
  }

  const [categoryRows, topicRows, questionRows] = await Promise.all([
    fetchAllPages<{ id: string; subject_id: string }>((a, b) =>
      supabase.from("categories").select("id, subject_id").order("id").range(a, b)
    ),
    fetchAllPages<{ id: string; category_id: string }>((a, b) =>
      supabase.from("topics").select("id, category_id").order("id").range(a, b)
    ),
    fetchAllPages<{ id: string; topic_id: string }>((a, b) =>
      supabase.from("questions").select("id, topic_id").order("id").range(a, b)
    ),
  ]);

  const categoryToSubject: Record<string, string> = {};
  categoryRows.forEach((c) => {
    categoryToSubject[String(c.id)] = String(c.subject_id);
  });
  topicRows.forEach((t) => {
    const subjectId = categoryToSubject[String(t.category_id)];
    if (subjectId) subjectByTopic[String(t.id)] = subjectId;
  });
  questionRows.forEach((q) => {
    const topicId = String(q.topic_id);
    byTopic[topicId] = (byTopic[topicId] || 0) + 1;
    const subjectId = subjectByTopic[topicId];
    if (subjectId) bySubject[subjectId] = (bySubject[subjectId] || 0) + 1;
  });

  return { bySubject, byTopic, subjectByTopic };
}

/** Topics the student gets wrong most often (at least 3 attempts), lowest accuracy first. */
export async function getWeakTopics(userId: string, limit = 5): Promise<WeakTopic[]> {
  const attempts = await fetchAllPages<{ question_id: string; correct: boolean }>((a, b) =>
    supabase
      .from("question_attempts")
      .select("question_id, correct")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .range(a, b)
  );
  if (attempts.length === 0) return [];

  const questionIds = Array.from(new Set(attempts.map((a) => String(a.question_id))));
  const topicByQuestion: Record<string, string> = {};
  const questionChunks = await Promise.all(
    chunk(questionIds).map((ids) => supabase.from("questions").select("id, topic_id").in("id", ids))
  );
  questionChunks.forEach(({ data }) => {
    (data ?? []).forEach((q: { id: string; topic_id: string }) => {
      topicByQuestion[String(q.id)] = String(q.topic_id);
    });
  });

  const stats: Record<string, { attempts: number; correct: number }> = {};
  attempts.forEach((a) => {
    const topicId = topicByQuestion[String(a.question_id)];
    if (!topicId) return;
    stats[topicId] ??= { attempts: 0, correct: 0 };
    stats[topicId].attempts += 1;
    if (a.correct) stats[topicId].correct += 1;
  });

  const candidates = Object.entries(stats)
    .filter(([, s]) => s.attempts >= 3)
    .map(([topicId, s]) => ({ topicId, ...s, accuracy: Math.round((s.correct / s.attempts) * 100) }))
    .sort((a, b) => a.accuracy - b.accuracy || b.attempts - a.attempts)
    .slice(0, limit);
  if (candidates.length === 0) return [];

  const { data: topics } = await supabase
    .from("topics")
    .select("id, name, category_id")
    .in("id", candidates.map((c) => c.topicId));
  const topicMap: Record<string, { name: string; category_id: string }> = {};
  (topics ?? []).forEach((t: { id: string; name: string; category_id: string }) => {
    topicMap[String(t.id)] = { name: t.name, category_id: String(t.category_id) };
  });

  const categoryIds = Array.from(new Set(Object.values(topicMap).map((t) => t.category_id)));
  const { data: categories } = categoryIds.length
    ? await supabase.from("categories").select("id, name, subject_id").in("id", categoryIds)
    : { data: [] };
  const categoryMap: Record<string, { name: string; subject_id: string }> = {};
  (categories ?? []).forEach((c: { id: string; name: string; subject_id: string }) => {
    categoryMap[String(c.id)] = { name: c.name, subject_id: String(c.subject_id) };
  });

  const subjectIds = Array.from(new Set(Object.values(categoryMap).map((c) => c.subject_id)));
  const { data: subjects } = subjectIds.length
    ? await supabase.from("subjects").select("id, name").in("id", subjectIds)
    : { data: [] };
  const subjectMap: Record<string, string> = {};
  (subjects ?? []).forEach((s: { id: string; name: string }) => {
    subjectMap[String(s.id)] = s.name;
  });

  return candidates
    .filter((c) => topicMap[c.topicId] && categoryMap[topicMap[c.topicId].category_id])
    .map((c) => {
      const topic = topicMap[c.topicId];
      const category = categoryMap[topic.category_id];
      return {
        topicId: c.topicId,
        topicName: topic.name,
        categoryId: topic.category_id,
        categoryName: category.name,
        subjectId: category.subject_id,
        subjectName: subjectMap[category.subject_id] ?? "",
        attempts: c.attempts,
        correct: c.correct,
        accuracy: c.accuracy,
      };
    });
}

export const studyHubTopicHref = (t: Pick<WeakTopic, "subjectId" | "categoryId" | "topicId">) =>
  `/dashboard/study-hub/${t.subjectId}/${t.categoryId}/${t.topicId}`;
