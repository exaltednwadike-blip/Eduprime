"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import PictureCard, { PICTURE_GRID } from "@/components/PictureCard";
import { fetchCatalog, partHref, partsOfSubject, type Catalog } from "@/lib/catalog";
import { PART_PICTURES } from "@/lib/partPictures";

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
  const parts = useMemo(() => (catalog ? partsOfSubject(catalog, subjectId) : []), [catalog, subjectId]);
  const credited = parts.filter((part) => PART_PICTURES[part.slug]);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 p-4 sm:p-6">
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
        <div className={PICTURE_GRID}>
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="aspect-[3/4] animate-pulse rounded-2xl bg-line" />
          ))}
        </div>
      ) : parts.length === 0 ? (
        <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted">No topics here yet.</p>
      ) : (
        <div className={PICTURE_GRID}>
          {parts.map((part, index) => (
            <PictureCard
              key={part.slug}
              href={partHref(subjectId, part.slug)}
              title={part.title}
              note={`${part.topics.length} ${part.topics.length === 1 ? "topic" : "topics"}`}
              picture={PART_PICTURES[part.slug] ? `/parts/${part.slug}.jpg` : undefined}
              eager={index < 8}
            />
          ))}
        </div>
      )}

      {credited.length > 0 && (
        <details className="text-xs text-muted">
          <summary className="cursor-pointer py-2">Picture credits</summary>
          <ul className="space-y-1 pb-2">
            {credited.map((part) => {
              const credit = PART_PICTURES[part.slug];
              return (
                <li key={part.slug}>
                  {part.title}:{" "}
                  <a href={credit.page} target="_blank" rel="noopener noreferrer" className="underline hover:text-fg">
                    {credit.author}
                  </a>
                  , {credit.licence}
                  {credit.changes && ` (${credit.changes})`}
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </div>
  );
}
