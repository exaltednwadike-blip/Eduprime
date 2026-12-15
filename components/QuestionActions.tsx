"use client";

import { useEffect, useState } from "react";
import { Bookmark, BookmarkCheck, Flag, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/components/ToastContext";

const REASONS = ["Wrong answer", "Typo or unclear wording", "Options are wrong", "Bad explanation", "Other"];

/** Bookmark + "report this question" buttons, shown next to a question. */
export default function QuestionActions({ questionId, userId }: { questionId: string; userId: string | null }) {
  const { showToast } = useToast();
  const [bookmarked, setBookmarked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState("");

  useEffect(() => {
    if (!userId) return;
    let active = true;
    supabase
      .from("question_bookmarks")
      .select("question_id")
      .eq("user_id", userId)
      .eq("question_id", questionId)
      .maybeSingle()
      .then(({ data }) => {
        if (active) setBookmarked(!!data);
      });
    return () => {
      active = false;
    };
  }, [questionId, userId]);

  const toggleBookmark = async () => {
    if (!userId || busy) return;
    setBusy(true);
    const { error } = bookmarked
      ? await supabase.from("question_bookmarks").delete().eq("user_id", userId).eq("question_id", questionId)
      : await supabase.from("question_bookmarks").insert({ user_id: userId, question_id: questionId });
    setBusy(false);
    if (error) {
      showToast({ type: "error", title: "Couldn't update bookmark", message: error.message });
      return;
    }
    setBookmarked(!bookmarked);
    showToast({ type: "success", title: bookmarked ? "Bookmark removed" : "Question bookmarked" });
  };

  const submitReport = async () => {
    if (!userId || busy) return;
    setBusy(true);
    const { error } = await supabase
      .from("question_reports")
      .insert({ user_id: userId, question_id: questionId, reason, details: details.trim() || null });
    setBusy(false);
    if (error) {
      showToast({ type: "error", title: "Couldn't send report", message: error.message });
      return;
    }
    setReportOpen(false);
    setDetails("");
    showToast({ type: "success", title: "Thanks, report sent", message: "An admin will review this question." });
  };

  return (
    <>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={toggleBookmark}
          disabled={!userId || busy}
          aria-pressed={bookmarked}
          title={bookmarked ? "Remove bookmark" : "Bookmark this question"}
          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition hover:bg-raised disabled:opacity-40 ${bookmarked ? "text-primary" : "text-muted"}`}
        >
          {bookmarked ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
        </button>
        <button
          type="button"
          onClick={() => setReportOpen(true)}
          disabled={!userId}
          title="Report a problem with this question"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-raised hover:text-danger disabled:opacity-40"
        >
          <Flag size={16} />
        </button>
      </div>

      {reportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-fg">Report this question</h2>
              <button type="button" onClick={() => setReportOpen(false)} className="rounded-lg p-1 text-muted hover:bg-raised" aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div className="mt-4 space-y-2">
              {REASONS.map((r) => (
                <label key={r} className="flex cursor-pointer items-center gap-2 text-sm text-fg">
                  <input type="radio" name="report-reason" checked={reason === r} onChange={() => setReason(r)} className="accent-[var(--color-primary)]" />
                  {r}
                </label>
              ))}
            </div>
            <textarea
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="What's wrong? (optional)"
              rows={3}
              maxLength={500}
              className="mt-4 w-full rounded-[10px] border border-line bg-canvas px-3 py-2 text-sm text-fg outline-none focus:border-primary"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setReportOpen(false)} className="rounded-[10px] border border-line px-4 py-2 text-sm text-fg hover:bg-raised">
                Cancel
              </button>
              <button
                type="button"
                onClick={submitReport}
                disabled={busy}
                className="rounded-[10px] bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-hover disabled:opacity-50"
              >
                Send report
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
