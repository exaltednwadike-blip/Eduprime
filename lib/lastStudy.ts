export type LastStudy = {
  subjectId: string;
  categoryId: string;
  topicId: string;
  subjectName: string;
  topicName: string;
  /** Missing in positions saved before notes and flashcards were remembered too. */
  mode?: "note" | "cards" | "practice";
  /** Question the student had reached, practice only. */
  index?: number;
};

const KEY = "eduprimeLastStudy";

/** Remembers where the student is so the home page can offer "Continue". */
export function saveLastStudy(position: LastStudy) {
  try {
    localStorage.setItem(KEY, JSON.stringify(position));
  } catch {
    // storage can be unavailable (private mode); continuing is only a convenience
  }
}

export function readLastStudy(): LastStudy | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as LastStudy | null;
    return saved?.subjectId && saved.categoryId && saved.topicId && saved.topicName ? saved : null;
  } catch {
    return null;
  }
}

export function lastStudyLink(p: LastStudy): { href: string; label: string } {
  const path = `${p.subjectId}/${p.categoryId}/${p.topicId}`;
  if (p.mode === "note") return { href: `/dashboard/study-hub/${path}/notes`, label: "Study note" };
  if (p.mode === "cards") return { href: `/dashboard/flashcards/${path}`, label: "Flashcards" };
  return { href: `/dashboard/study-hub/${path}/practice${p.index ? `?q=${p.index}` : ""}`, label: "Study mode" };
}
