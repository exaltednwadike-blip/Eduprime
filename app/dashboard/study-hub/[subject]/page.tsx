"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { fetchCatalog, groupTopics, topicHref, type Catalog } from "@/lib/catalog";

export default function SubjectPage() {
  const { subject: subjectId } = useParams<{ subject: string }>();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetchCatalog().then((loaded) => {
      if (!active) return;
      setCatalog(loaded);
      setFailed(!loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  const subject = catalog?.subjects.find((s) => s.id === subjectId);
  const groups = useMemo(() => {
    if (!catalog) return [];
    const courseIds = new Set(catalog.courses.filter((c) => c.subject_id === subjectId).map((c) => c.id));
    return groupTopics(catalog.topics.filter((t) => courseIds.has(t.category_id)));
  }, [catalog, subjectId]);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 p-4 sm:p-6">
      <div>
        <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-fg">
          <ArrowLeft size={16} /> All subjects
        </Link>
        <h1 className="mt-2 text-2xl font-semibold text-fg">{catalog ? subject?.name ?? "Subject not found" : failed ? "Subject" : "Loading..."}</h1>
      </div>

      {failed ? (
        <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted">
          Couldn&apos;t load the topics. Check your connection and refresh the page.
        </p>
      ) : !catalog ? (
        <div className="animate-pulse space-y-3">
          <div className="h-48 rounded-2xl border border-line bg-surface" />
          <div className="h-48 rounded-2xl border border-line bg-surface" />
        </div>
      ) : groups.length === 0 ? (
        <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted">No topics here yet.</p>
      ) : (
        groups.map((group) => (
          <section key={group.title}>
            <h2 className="mb-2 text-sm font-semibold text-primary">{group.title}</h2>
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
              {group.topics.map((topic) => (
                <li key={topic.id}>
                  <Link href={topicHref(subjectId, topic)} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-raised">
                    <span className="min-w-0 flex-1 text-sm font-medium text-fg">{topic.name}</span>
                    <ChevronRight size={18} className="flex-shrink-0 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
