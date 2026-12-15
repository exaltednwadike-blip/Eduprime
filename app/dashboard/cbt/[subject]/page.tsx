"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { secondaryButton } from "../data";

type Category = { id: string; name: string };

export default function SubjectCategoriesPage() {
  const params = useParams();
  const subjectId = String((Array.isArray(params.subject) ? params.subject[0] : params.subject) ?? "");

  const [subjectName, setSubjectName] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!subjectId) return;
    let active = true;

    Promise.all([
      supabase.from("subjects").select("id, name").eq("id", subjectId).maybeSingle(),
      supabase.from("categories").select("id, name").eq("subject_id", subjectId).order("name"),
    ]).then(([subjectRes, categoryRes]) => {
      if (!active) return;
      setSubjectName(subjectRes.data?.name ?? null);
      setCategories(((categoryRes.data ?? []) as Category[]).map((c) => ({ ...c, id: String(c.id) })));
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [subjectId]);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs text-muted">CBT / Subject</p>
          <h1 className="mt-1 text-xl font-semibold text-fg">{loading ? "Loading..." : subjectName ?? "Subject not found"}</h1>
        </div>
        <Link href="/dashboard/cbt" className={`${secondaryButton} self-start`}>
          <ArrowLeft size={16} /> Back to subjects
        </Link>
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        {loading ? (
          <div className="animate-pulse space-y-2 p-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-10 rounded-xl bg-raised" />
            ))}
          </div>
        ) : categories.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted">No categories found for this subject yet.</p>
        ) : (
          <div className="max-h-[70vh] divide-y divide-[var(--color-line)] overflow-y-auto">
            {categories.map((category, index) => (
              <Link
                key={category.id}
                href={`/dashboard/cbt/${subjectId}/${category.id}`}
                className="flex items-center justify-between px-5 py-4 transition hover:bg-raised"
              >
                <span className="flex items-center gap-4">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary">
                    {index + 1}
                  </span>
                  <span className="text-sm font-medium text-fg">{category.name}</span>
                </span>
                <ChevronRight size={18} className="text-muted" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
