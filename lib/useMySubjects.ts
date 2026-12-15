"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth";

export type Subject = { id: string; name: string; description: string | null };

async function fetchMySubjects(): Promise<{ subjects: Subject[]; ids: string[] }> {
  const { data: authData } = await getCurrentUser();
  const { data: subjectData } = await supabase.from("subjects").select("id, name, description").order("name");

  let ids: string[] = [];
  if (authData.user) {
    const { data: chosen } = await supabase.from("user_subjects").select("subject_id").eq("user_id", authData.user.id);
    ids = (chosen || []).map((row: { subject_id: string | number }) => String(row.subject_id));
  }

  return { subjects: ((subjectData as Subject[]) || []).map((s) => ({ ...s, id: String(s.id) })), ids };
}

/**
 * Returns the subjects a student has chosen to offer.
 * Until they choose any, it falls back to every subject so nothing breaks.
 */
export function useMySubjects() {
  const [allSubjects, setAllSubjects] = useState<Subject[]>([]);
  const [chosenIds, setChosenIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchMySubjects().then(({ subjects, ids }) => {
      if (!active) return;
      setAllSubjects(subjects);
      setChosenIds(ids);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    const { subjects, ids } = await fetchMySubjects();
    setAllSubjects(subjects);
    setChosenIds(ids);
    setLoading(false);
  }, []);

  const hasChosen = chosenIds.length > 0;
  const subjects = hasChosen ? allSubjects.filter((s) => chosenIds.includes(s.id)) : allSubjects;

  const saveChoice = useCallback(
    async (ids: string[]): Promise<{ error: string | null }> => {
      const { data: authData } = await getCurrentUser();
      const user = authData.user;
      if (!user) return { error: "You are not signed in." };

      const toRemove = chosenIds.filter((id) => !ids.includes(id));
      const toAdd = ids.filter((id) => !chosenIds.includes(id));

      if (toRemove.length > 0) {
        const { error } = await supabase
          .from("user_subjects")
          .delete()
          .eq("user_id", user.id)
          .in("subject_id", toRemove);
        if (error) return { error: error.message };
      }

      if (toAdd.length > 0) {
        const { error } = await supabase
          .from("user_subjects")
          .insert(toAdd.map((subject_id) => ({ user_id: user.id, subject_id })));
        if (error) return { error: error.message };
      }

      await load();
      return { error: null };
    },
    [chosenIds, load]
  );

  return { subjects, allSubjects, chosenIds, hasChosen, loading, refresh: load, saveChoice };
}