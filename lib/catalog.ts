import { supabase } from "@/lib/supabase";
import { OUTLINE } from "@/lib/outline";

export type Subject = { id: string; name: string };
export type Course = { id: string; subject_id: string; name: string };
export type Topic = { id: string; category_id: string; name: string };
export type Catalog = { subjects: Subject[]; courses: Course[]; topics: Topic[] };
/** One part of a subject, such as "Upper limb". The slug is its address and its picture's file name. */
export type TopicGroup = { slug: string; title: string; topics: Topic[] };

const slugOf = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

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
    if (found.length > 0) groups.push({ slug: slugOf(title), title, topics: found });
  });
  if (left.size > 0) groups.push({ slug: "more", title: groups.length > 0 ? "More topics" : "Topics", topics: [...left.values()] });
  return groups;
}

export const topicHref = (subjectId: string, topic: Topic) => `/dashboard/study-hub/${subjectId}/${topic.category_id}/${topic.id}`;

export const partHref = (subjectId: string, slug: string) => `/dashboard/study-hub/${subjectId}/part/${slug}`;

/** The part a topic belongs to, for the way back from its page. */
export function partOf(topicId: string): { slug: string; title: string } {
  const title = OUTLINE.find((group) => group.topicIds.includes(topicId))?.title;
  return title ? { slug: slugOf(title), title } : { slug: "more", title: "More topics" };
}

/** A subject's topics, sorted into its parts. */
export function partsOfSubject(catalog: Catalog, subjectId: string): TopicGroup[] {
  const courseIds = new Set(catalog.courses.filter((c) => c.subject_id === subjectId).map((c) => c.id));
  return groupTopics(catalog.topics.filter((t) => courseIds.has(t.category_id)));
}
