"use client";

import { useState, useSyncExternalStore } from "react";
import { AlarmClock } from "lucide-react";
import { REMINDERS_KEY } from "@/lib/notifications";
import { useToast } from "@/components/ToastContext";

const subscribeNoop = () => () => {};
const readPermission = (): NotificationPermission | "unsupported" =>
  "Notification" in window ? Notification.permission : "unsupported";

/** Evening study reminder, shown by the app while it's open. No server setup needed. */
export default function ReminderSettings({ cardClass }: { cardClass: string }) {
  const { showToast } = useToast();
  const initialPermission = useSyncExternalStore(subscribeNoop, readPermission, () => "default" as const);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported" | null>(null);
  const currentPermission = permission ?? initialPermission;
  const [on, setOn] = useState(() => typeof window !== "undefined" && window.localStorage.getItem(REMINDERS_KEY) === "on");

  const toggle = async () => {
    if (on) {
      localStorage.setItem(REMINDERS_KEY, "off");
      setOn(false);
      showToast({ type: "info", title: "Reminders off" });
      return;
    }
    if (currentPermission === "unsupported") {
      showToast({ type: "warning", title: "Not supported", message: "This browser can't show notifications." });
      return;
    }
    const result = currentPermission === "granted" ? "granted" : await Notification.requestPermission();
    setPermission(result);
    if (result !== "granted") {
      showToast({ type: "warning", title: "Notifications blocked", message: "Allow notifications for this site in your browser settings." });
      return;
    }
    localStorage.setItem(REMINDERS_KEY, "on");
    setOn(true);
    showToast({ type: "success", title: "Reminders on", message: "We'll nudge you in the evening if your goal isn't met." });
  };

  return (
    <div id="reminders" className={`${cardClass} scroll-mt-20`}>
      <h2 className="flex items-center gap-2 text-sm font-semibold text-fg">
        <AlarmClock size={15} className="text-primary" /> Study reminder
      </h2>
      <div className="mt-3 flex items-start justify-between gap-4">
        <p className="text-xs text-muted">
          After 6pm, if you haven&apos;t reached today&apos;s question goal, EduPrime shows a notification (once a day)
          while the app is open on this device.
        </p>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Study reminder"
          onClick={toggle}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${on ? "bg-primary" : "bg-line"}`}
        >
          <span className={`inline-block h-5 w-5 rounded-full bg-surface shadow transition ${on ? "translate-x-5" : "translate-x-0.5"}`} />
        </button>
      </div>
      {currentPermission === "denied" && <p className="mt-2 text-xs text-danger">Notifications are blocked in your browser.</p>}
    </div>
  );
}
