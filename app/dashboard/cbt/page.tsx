"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, GraduationCap, Monitor } from "lucide-react";
import { supabase } from "@/lib/supabase";

type Subject = { id: string; name: string };

export default function CbtPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    supabase
      .from("subjects")
      .select("id, name")
      .order("name")
      .then(({ data }) => {
        if (!active) return;
        setSubjects(((data ?? []) as Subject[]).map((s) => ({ ...s, id: String(s.id) })));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <Monitor size={20} />
        </div>
        <div>
          <h1 className="text-xl font-semibold text-fg">CBT Simulator</h1>
          <p className="text-sm text-muted">Timed exams with answers revealed only after you submit.</p>
        </div>
      </div>

      <Link
        href="/dashboard/cbt/mock"
        className="group flex items-center gap-4 rounded-2xl border border-primary bg-primary-soft p-5 transition hover:bg-raised"
      >
        <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary">
          <GraduationCap size={24} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold text-fg">Take a mock exam</p>
          <p className="text-sm text-muted">Mix up to 4 subjects in one timed paper, JAMB/WAEC style, with a per-subject breakdown.</p>
        </div>
        <ChevronRight size={20} className="flex-shrink-0 text-primary transition group-hover:translate-x-0.5" />
      </Link>

      <div>
        <h2 className="mb-2 text-sm font-semibold text-fg">Or practise one subject</h2>
        <div className="overflow-hidden rounded-2xl border border-line bg-surface">
          {loading ? (
            <div className="animate-pulse space-y-2 p-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-10 rounded-xl bg-raised" />
              ))}
            </div>
          ) : subjects.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted">No subjects available yet.</p>
          ) : (
            <div className="max-h-[70vh] divide-y divide-[var(--color-line)] overflow-y-auto">
              {subjects.map((subject, index) => (
                <Link
                  key={subject.id}
                  href={`/dashboard/cbt/${subject.id}`}
                  className="flex items-center justify-between px-5 py-4 transition hover:bg-raised"
                >
                  <span className="flex items-center gap-4">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary">
                      {index + 1}
                    </span>
                    <span className="text-sm font-medium text-fg">{subject.name}</span>
                  </span>
                  <ChevronRight size={18} className="text-muted" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
