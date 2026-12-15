"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { ChevronRight, BookOpen } from "lucide-react";

type Subject = { id: string; name: string };

export default function StudyHubPage() {
  const router = useRouter();

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);

  const panel = "bg-surface border border-line";
  const heading = "text-fg";
  const body = "text-muted";
  const muted = "text-muted";
  const rowHover = "hover:bg-raised";
  const divider = "divide-line";

  useEffect(() => {
    const fetchSubjects = async () => {
      setLoading(true);
      const { data } = await supabase.from("subjects").select("id, name").order("name");
      setSubjects(data || []);
      setLoading(false);
    };
    fetchSubjects();
  }, []);

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className={`rounded-xl ${panel} p-4`}>
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft">
            <BookOpen size={20} className="text-primary" />
          </div>
          <div>
            <h1 className={`text-lg font-bold ${heading}`}>Study Hub</h1>
            <p className={`text-xs ${body}`}>Choose a subject to continue</p>
          </div>
        </div>
      </div>

      <div className={`rounded-xl ${panel} overflow-hidden`}>
        {loading ? (
          <div className="flex items-center justify-center p-12">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        ) : subjects.length === 0 ? (
          <div className={`p-8 text-center ${body}`}>
            <p className="text-sm">No subjects available yet.</p>
          </div>
        ) : (
          <div className={`max-h-[70vh] divide-y overflow-y-auto ${divider}`}>
            {subjects.map((subject, index) => (
              <button
                key={subject.id}
                type="button"
                onClick={() => router.push(`/dashboard/study-hub/${subject.id}`)}
                className={`flex w-full items-center justify-between px-5 py-4 text-left transition ${rowHover}`}
              >
                <div className="flex items-center gap-4">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary">
                    {index + 1}
                  </div>
                  <span className={`text-sm font-medium ${heading}`}>{subject.name}</span>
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
