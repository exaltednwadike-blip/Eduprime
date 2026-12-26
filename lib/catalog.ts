import { supabase } from "@/lib/supabase";
import { OUTLINE } from "@/lib/outline";

export type Subject = { id: string; name: string };
export type Course = { id: string; subject_id: string; name: string };
export type Topic = { id: string; category_id: string; name: string };
export type Catalog = { subjects: Subject[]; courses: Course[]; topics: Topic[] };
export type TopicGroup = { title: string; topics: Topic[] };

/** Every subject, course and topic. The lists are small, so they load in one go. */
export async function fetchCatalog(): Promise<Catalog | null> {
  const [subjects, courses, topics] = await Promise.all([
    supabase.from("subjects").select("id, name").order("name"),
    supabase.from("categories").select("id, subject_id, name").order("name"),
    supabase.from("topics").select("id, category_id, name").order("name"),
  ]);
  if (subjects.error || courses.error || topics.error) return null;
  return { subjects: subjects.data as Subject[], courses: courses.data as Course[], topics: topics.data as Topic[] };
}

/** Sorts a subject's topics into its parts, in learning order. */
export function groupTopics(topics: Topic[]): TopicGroup[] {
  const left = new Map(topics.map((t) => [t.id, t]));
  const groups: TopicGroup[] = [];
  OUTLINE.forEach(({ title, topicIds }) => {
    const found = topicIds.flatMap((id) => left.get(id) ?? []);
    found.forEach((t) => left.delete(t.id));
    if (found.length > 0) groups.push({ title, topics: found });
  });
  if (left.size > 0) groups.push({ title: groups.length > 0 ? "More topics" : "Topics", topics: [...left.values()] });
  return groups;
}

export const topicHref = (subjectId: string, topic: Topic) => `/dashboard/study-hub/${subjectId}/${topic.category_id}/${topic.id}`;
