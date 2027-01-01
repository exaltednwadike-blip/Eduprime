"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { TopicThumb } from "@/components/TopicPicture";
import { fetchCatalog, partsOfSubject, topicHref, type Catalog } from "@/lib/catalog";

export default function PartPage() {
  const { subject: subjectId, part: slug } = useParams<{ subject: string; part: string }>();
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
  const part = useMemo(() => (catalog ? partsOfSubject(catalog, subjectId).find((p) => p.slug === slug) : undefined), [catalog, subjectId, slug]);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 p-4 sm:p-6">
      <div>
        <Link
          href={`/dashboard/study-hub/${subjectId}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-fg"
        >
          <ArrowLeft size={16} /> {subject?.name ?? "Back"}
        </Link>
        <h1 className="mt-2 text-2xl font-semibold text-fg">{catalog ? part?.title ?? "Not found" : failed ? "Topics" : "Loading..."}</h1>
      </div>

      {failed ? (
        <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted">
          Couldn&apos;t load the topics. Check your connection and refresh the page.
        </p>
      ) : !catalog ? (
        <div className="h-72 animate-pulse rounded-2xl border border-line bg-surface" />
      ) : !part ? (
        <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted">No topics here yet.</p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {part.topics.map((topic) => (
            <li key={topic.id}>
              <Link href={topicHref(subjectId, topic)} className="flex items-center gap-3.5 px-3.5 py-2.5 transition hover:bg-raised">
                <TopicThumb topicId={topic.id} />
                <span className="min-w-0 flex-1 text-sm font-medium text-fg">{topic.name}</span>
                <ChevronRight size={18} className="flex-shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
