import Link from "next/link";
import { WifiOff } from "lucide-react";

export const metadata = { title: "Offline · EduPrime" };

export default function OfflinePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas p-6 text-fg">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
          <WifiOff size={22} />
        </div>
        <h1 className="mt-4 text-lg font-semibold">You&apos;re offline</h1>
        <p className="mt-2 text-sm text-muted">
          Pages and flashcards you&apos;ve opened before still work. Reconnect to save progress and load new topics.
        </p>
        <Link
          href="/dashboard/flashcards"
          className="mt-5 inline-flex items-center justify-center rounded-[10px] bg-primary px-5 py-2.5 text-sm font-medium text-on-primary hover:bg-primary-hover"
        >
          Open flashcards
        </Link>
      </div>
    </main>
  );
}
