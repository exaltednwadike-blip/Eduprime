"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, GraduationCap, Play } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth";
import { useMySubjects } from "@/lib/useMySubjects";
import { shuffle, type Question } from "@/lib/questions";
import ExamRunner from "../ExamRunner";
import { chipButton, fetchQuestions, listMcqs, type McqRef, primaryButton, secondaryButton } from "../data";

const MAX_SUBJECTS = 4;
const PER_SUBJECT_OPTIONS = [10, 20, 40, 60];
const TIME_OPTIONS = [15, 30, 45, 60, 90, 120];

const timeLabel = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return `${h} hr${h > 1 ? "s" : ""}${m ? ` ${m} min` : ""}`;
};

type Loaded = {
  questions: McqRef[];
  subjectIdByTopic: Record<string, string>;
};

export default function MockExamPage() {
  const router = useRouter();
  const { subjects, loading: subjectsLoading } = useMySubjects();

  const [userId, setUserId] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [perSubject, setPerSubject] = useState(20);
  const [duration, setDuration] = useState(60);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [examQuestions, setExamQuestions] = useState<Question[] | null>(null);
  const [examKey, setExamKey] = useState(0);

  useEffect(() => {
    getCurrentUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const subjectNameById = useMemo(() => {
    const map: Record<string, string> = {};
    subjects.forEach((s) => {
      map[s.id] = s.name;
    });
    return map;
  }, [subjects]);

  const toggleSubject = (id: string) => {
    setLoaded(null);
    setSelected((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : prev.length >= MAX_SUBJECTS ? prev : [...prev, id]));
  };

  /** Pick perSubject random questions from each subject, kept in subject sections like JAMB. */
  const buildExam = (data: Loaded) => {
    const sections = selected.map((sid) =>
      shuffle(data.questions.filter((q) => data.subjectIdByTopic[q.topic_id] === sid)).slice(0, perSubject)
    );
    return sections.flat();
  };

  const loadPool = async (): Promise<Loaded> => {
    const { data: categories, error: catError } = await supabase.from("categories").select("id, subject_id").in("subject_id", selected);
    if (catError) throw new Error(catError.message);
    const subjectByCategory: Record<string, string> = {};
    (categories ?? []).forEach((c) => {
      subjectByCategory[String(c.id)] = String(c.subject_id);
    });

    const categoryIds = Object.keys(subjectByCategory);
    const subjectIdByTopic: Record<string, string> = {};
    for (let i = 0; i < categoryIds.length; i += 80) {
      const { data: topics, error: topicError } = await supabase
        .from("topics")
        .select("id, category_id")
        .in("category_id", categoryIds.slice(i, i + 80));
      if (topicError) throw new Error(topicError.message);
      (topics ?? []).forEach((t) => {
        subjectIdByTopic[String(t.id)] = subjectByCategory[String(t.category_id)];
      });
    }

    const questions = await listMcqs(Object.keys(subjectIdByTopic));
    return { questions, subjectIdByTopic };
  };

  const start = async () => {
    if (selected.length === 0) return;
    setError(null);
    setPreparing(true);
    try {
      const data = loaded ?? (await loadPool());
      setLoaded(data);
      const exam = await fetchQuestions(buildExam(data));
      if (exam.length === 0) {
        setError("There are no multiple-choice questions for these subjects yet.");
        return;
      }
      const empty = selected.filter((sid) => !exam.some((q) => data.subjectIdByTopic[q.topic_id] === sid));
      if (empty.length > 0) {
        setError(`No questions yet for ${empty.map((id) => subjectNameById[id]).join(", ")}; they were left out.`);
      }
      setExamQuestions(exam);
      setExamKey((k) => k + 1);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to prepare the mock exam.");
    } finally {
      setPreparing(false);
    }
  };

  if (examQuestions && loaded) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-4 p-4 sm:p-6">
        {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
        <ExamRunner
          key={examKey}
          title={`Mock exam · ${selected.map((id) => subjectNameById[id]).join(", ")}`}
          questions={examQuestions}
          durationMinutes={duration}
          userId={userId}
          subjectIdByTopic={loaded.subjectIdByTopic}
          subjectNameById={subjectNameById}
          topicId={null}
          backLabel="Change settings"
          onBack={() => {
            setExamQuestions(null);
            setError(null);
          }}
          onRetake={() => void start()}
        />
      </div>
    );
  }

  const total = selected.length * perSubject;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <GraduationCap size={20} />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-fg">Mock exam</h1>
            <p className="text-sm text-muted">A timed, mixed-subject exam in the style of JAMB and WAEC.</p>
          </div>
        </div>
        <button type="button" onClick={() => router.push("/dashboard/cbt")} className={`${secondaryButton} self-start`}>
          <ArrowLeft size={16} /> Back
        </button>
      </div>

      <div className="space-y-5 rounded-2xl border border-line bg-surface p-5 sm:p-6">
        {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}

        <section>
          <h2 className="text-sm font-semibold text-fg">
            1. Pick up to {MAX_SUBJECTS} subjects <span className="font-normal text-muted">({selected.length} selected)</span>
          </h2>
          {subjectsLoading ? (
            <div className="mt-3 grid animate-pulse gap-2 sm:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-11 rounded-xl bg-raised" />
              ))}
            </div>
          ) : subjects.length === 0 ? (
            <p className="mt-2 text-sm text-muted">No subjects available yet.</p>
          ) : (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {subjects.map((s) => {
                const on = selected.includes(s.id);
                const blocked = !on && selected.length >= MAX_SUBJECTS;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleSubject(s.id)}
                    disabled={blocked}
                    aria-pressed={on}
                    className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      on ? "border-primary bg-primary-soft text-fg" : "border-line bg-surface text-fg hover:bg-raised"
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md border ${
                        on ? "border-primary bg-primary text-on-primary" : "border-line"
                      }`}
                    >
                      {on && <Check size={13} />}
                    </span>
                    <span className="font-medium">{s.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section>
          <h2 className="text-sm font-semibold text-fg">2. Questions per subject</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {PER_SUBJECT_OPTIONS.map((n) => (
              <button key={n} type="button" onClick={() => setPerSubject(n)} className={chipButton(perSubject === n)}>
                {n}
              </button>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-sm font-semibold text-fg">3. Total time</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {TIME_OPTIONS.map((t) => (
              <button key={t} type="button" onClick={() => setDuration(t)} className={chipButton(duration === t)}>
                {timeLabel(t)}
              </button>
            ))}
          </div>
        </section>

        <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted">
            {selected.length === 0
              ? "Select at least one subject to begin."
              : `Up to ${total} questions · ${duration} minutes. Answers are revealed after you submit.`}
          </p>
          <button type="button" onClick={() => void start()} disabled={selected.length === 0 || preparing} className={primaryButton}>
            <Play size={16} /> {preparing ? "Preparing..." : "Start mock exam"}
          </button>
        </div>
      </div>
    </div>
  );
}
