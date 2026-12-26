export type StudyNote = {
  topic_id: string;
  title: string;
  course: string | null;
  source: string | null;
  body: string;
  published: boolean;
  updated_at: string;
};

const BLOCKED = "script, style, iframe, object, embed, link, meta, base, form, input, button, foreignObject, animate, set";

/** Notes are HTML written by admins. Strip anything that could run code before showing it. */
export function cleanNoteHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll(BLOCKED).forEach((el) => el.remove());
  doc.body.querySelectorAll("*").forEach((el) => {
    Array.from(el.attributes).forEach((attr) => {
      const name = attr.name.toLowerCase();
      const isUrl = name === "href" || name === "src" || name === "xlink:href";
      if (name.startsWith("on") || (isUrl && !/^(https?:\/\/|\/|#)/i.test(attr.value.trim()))) el.removeAttribute(attr.name);
    });
  });
  // Load pictures only as the reader reaches them, to save mobile data.
  doc.body.querySelectorAll("img").forEach((img) => img.setAttribute("loading", "lazy"));
  return doc.body.innerHTML;
}

/** Reads the "<!-- key: value -->" lines at the top of a note file. */
export function parseNoteFile(text: string): { topicId: string; title: string; course: string; source: string; body: string } | null {
  const meta: Record<string, string> = {};
  const body = text.replace(/<!--\s*(topic|link|title|course|source):\s*([\s\S]*?)\s*-->\s*/g, (_, key: string, value: string) => {
    meta[key] = value.replace(/&amp;/g, "&");
    return "";
  });
  if (!/^[0-9a-f-]{36}$/i.test(meta.topic ?? "") || !meta.title || !body.trim()) return null;
  return { topicId: meta.topic, title: meta.title, course: meta.course ?? "", source: meta.source ?? "", body: body.trim() };
}
