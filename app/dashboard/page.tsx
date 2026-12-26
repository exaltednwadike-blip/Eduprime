"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Atom,
  Bone,
  BookOpen,
  Bug,
  ChevronRight,
  Dna,
  FlaskConical,
  HeartPulse,
  Languages,
  Leaf,
  Search,
  type LucideIcon,
} from "lucide-react";
import { fetchCatalog, topicHref, type Catalog } from "@/lib/catalog";
import { lastStudyLink, readLastStudy, type LastStudy } from "@/lib/lastStudy";

/** The subjects in the order they appear on the page. Any other subject comes after these. */
const KNOWN: [RegExp, LucideIcon][] = [
  [/anatomy/i, Bone],
  [/physiology/i, HeartPulse],
  [/biochem/i, Dna],
  [/biology/i, Leaf],
  [/physics/i, Atom],
  [/chemistry/i, FlaskConical],
  [/parasit/i, Bug],
  [/english/i, Languages],
];
const rank = (name: string) => {
  const index = KNOWN.findIndex(([pattern]) => pattern.test(name));
  return index < 0 ? KNOWN.length : index;
};
const iconFor = (name: string) => KNOWN[rank(name)]?.[1] ?? BookOpen;

const MAX_RESULTS = 20;

export default function HomePage() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [failed, setFailed] = useState(false);
  const [lastStudy, setLastStudy] = useState<LastStudy | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let active = true;
    fetchCatalog().then((loaded) => {
      if (!active) return;
      setLastStudy(readLastStudy());
      setCatalog(loaded);
      setFailed(!loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const searching = words.length > 0;

  const searchable = useMemo(() => {
    if (!catalog) return [];
    const subjectById = new Map(catalog.subjects.map((s) => [s.id, s]));
    const subjectByCourse = new Map(catalog.courses.map((c) => [c.id, subjectById.get(c.subject_id)]));
    return catalog.topics.flatMap((topic) => {
      const subject = subjectByCourse.get(topic.category_id);
      return subject ? [{ topic, subject, text: `${topic.name} ${subject.name}`.toLowerCase() }] : [];
    });
  }, [catalog]);

  const results = searching ? searchable.filter((r) => words.every((w) => r.text.includes(w))) : [];
  const resume = lastStudy ? lastStudyLink(lastStudy) : null;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 p-4 sm:p-6">
      <h1 className="text-2xl font-semibold text-fg">What are you studying?</h1>

      <label className="relative block" data-tour="search">
        <span className="sr-only">Search any topic</span>
        <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search any topic"
          className="w-full rounded-xl border border-line bg-surface py-3 pl-11 pr-3 text-base text-fg placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </label>

      {failed ? (
        <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted">
          Couldn&apos;t load the subjects. Check your connection and refresh the page.
        </p>
      ) : searching ? (
        <section aria-live="polite">
          {!catalog ? (
            <p className="p-4 text-center text-sm text-muted">Loading...</p>
          ) : results.length === 0 ? (
            <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted">No topic matches your search.</p>
          ) : (
            <>
              <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
                {results.slice(0, MAX_RESULTS).map(({ topic, subject }) => (
                  <li key={topic.id}>
                    <Link href={topicHref(subject.id, topic)} className="flex items-center gap-3 px-4 py-3 transition hover:bg-raised">
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-fg">{topic.name}</span>
                        <span className="block text-xs text-muted">{subject.name}</span>
                      </span>
                      <ChevronRight size={18} className="flex-shrink-0 text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
              {results.length > MAX_RESULTS && (
                <p className="mt-2 text-center text-xs text-muted">Showing {MAX_RESULTS} of {results.length}. Type more to narrow it down.</p>
              )}
            </>
          )}
        </section>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {catalog
              ? [...catalog.subjects].sort((a, b) => rank(a.name) - rank(b.name)).map((subject, index) => {
                  const Icon = iconFor(subject.name);
                  return (
                    <Link
                      key={subject.id}
                      href={`/dashboard/study-hub/${subject.id}`}
                      data-tour={index === 0 ? "subjects" : undefined}
                      className="flex min-h-28 flex-col items-center justify-center gap-2.5 rounded-2xl border border-line bg-surface p-4 text-center transition hover:border-primary"
                    >
                      <Icon size={28} strokeWidth={1.75} className="text-primary" />
                      <span className="text-sm font-semibold text-fg">{subject.name}</span>
                    </Link>
                  );
                })
              : Array.from({ length: 8 }, (_, i) => <div key={i} className="min-h-28 animate-pulse rounded-2xl border border-line bg-surface" />)}
          </section>

          {catalog && lastStudy && resume && (
            <Link href={resume.href} className="flex items-center gap-2 rounded-xl px-1 py-2 text-sm text-muted transition hover:text-fg">
              <span className="min-w-0 flex-1 truncate">
                Continue: <span className="font-medium text-fg">{lastStudy.topicName}</span> · {resume.label}
              </span>
              <ChevronRight size={16} className="flex-shrink-0" />
            </Link>
          )}
        </>
      )}
    </div>
  );
}
