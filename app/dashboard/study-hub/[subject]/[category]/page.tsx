"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { supabase } from "@/lib/supabase";

type Subject = { id: string; name: string };
type Category = { id: string; subject_id: string; name: string };
type Topic = { id: string; category_id: string; name: string };

export default function StudyHubCategoryPage() {
  const router = useRouter();
  const params = useParams();

  const subjectId = Array.isArray(params.subject) ? params.subject[0] : params.subject ?? "";
  const categoryId = Array.isArray(params.category) ? params.category[0] : params.category ?? "";

  const [subject, setSubject] = useState<Subject | null>(null);
  const [category, setCategory] = useState<Category | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [noteTopics, setNoteTopics] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const panel = "bg-surface border border-line";
  const heading = "text-fg";
  const body = "text-muted";
  const muted = "text-muted";
  const rowHover = "hover:bg-raised";
  const divider = "divide-line";

  useEffect(() => {
    if (!subjectId || !categoryId) return;

    let active = true;

    const fetchCategoryData = async () => {
      setLoading(true);
      const [subjectRes, categoryRes, topicsRes, notesRes] = await Promise.all([
        supabase.from("subjects").select("id, name").eq("id", subjectId).single(),
        supabase.from("categories").select("id, subject_id, name").eq("id", categoryId).single(),
        supabase.from("topics").select("id, category_id, name").eq("category_id", categoryId).order("name"),
        supabase.from("study_notes").select("topic_id"),
      ]);

      if (!active) return;

      setSubject((subjectRes.data as Subject | null) ?? null);
      setCategory((categoryRes.data as Category | null) ?? null);
      setTopics((topicsRes.data as Topic[]) || []);
      setNoteTopics(new Set(((notesRes.data ?? []) as { topic_id: string }[]).map((n) => n.topic_id)));
      setLoading(false);
    };

    fetchCategoryData();

    return () => {
      active = false;
    };
  }, [subjectId, categoryId]);

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className={`rounded-xl ${panel} p-4`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className={`text-xs font-semibold uppercase tracking-wide ${muted}`}>
              {subject?.name || "Subject"} / {category?.name || "Category"}
            </p>
            <h1 className={`mt-1 text-xl font-bold ${heading}`}>
              {loading ? "Loading..." : category?.name || "Category"}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => router.push(`/dashboard/study-hub/${subjectId}`)}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary transition hover:bg-primary-hover"
          >
            <ArrowLeft size={16} />
            Back to Categories
          </button>
        </div>
      </div>

      <div className={`rounded-xl ${panel} overflow-hidden`}>
        {loading ? (
          <div className="flex items-center justify-center p-12">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        ) : topics.length === 0 ? (
          <div className={`p-8 text-center ${body}`}>
            <p className="text-sm">No topics found for this category yet.</p>
          </div>
        ) : (
          <div className={`max-h-[70vh] divide-y overflow-y-auto ${divider}`}>
            {topics.map((topic, index) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => router.push(`/dashboard/study-hub/${subjectId}/${categoryId}/${topic.id}`)}
                className={`flex w-full items-center justify-between px-5 py-4 text-left transition ${rowHover}`}
              >
                <div className="flex items-center gap-4">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary">
                    {index + 1}
                  </div>
                  <span className={`text-sm font-medium ${heading}`}>{topic.name}</span>
                  {noteTopics.has(topic.id) && (
                    <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary">Notes</span>
                  )}
                </div>
                <ChevronRight size={18} className={muted} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
