"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ToastProvider } from "@/components/ToastContext";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import type { User as AuthUser } from "@supabase/supabase-js";
import {
  Home,
  BookOpen,
  Monitor,
  Users,
  BarChart2,
  Bell as BellIcon,
  Settings as SettingsIcon,
  User,
  ShieldAlert,
  X,
  Sun,
  Moon,
  BookMarked,
  Trophy,
  MoreHorizontal,
  RotateCcw,
  MessagesSquare,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { checkIsAdmin } from "@/lib/admin";
import { verifyUser } from "@/lib/auth";
import { setOffline, updatePresence } from "@/lib/presence";
import { NOTIFICATIONS_SEEN_EVENT, countUnread, maybeShowStudyReminder } from "@/lib/notifications";
import GuidedTour from "@/components/GuidedTour";

type Theme = "dark" | "light";

const ThemeContext = createContext({
  theme: "dark" as Theme,
  toggle: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}

const sidebarItems = [
  { key: "home", label: "Home", href: "/dashboard", icon: Home },
  { key: "study-hub", label: "Study Hub", href: "/dashboard/study-hub", icon: BookOpen },
  { key: "cbt", label: "CBT Simulator", href: "/dashboard/cbt", icon: Monitor },
  { key: "flashcards", label: "Flashcards", href: "/dashboard/flashcards", icon: BookMarked },
  { key: "review", label: "Review", href: "/dashboard/review", icon: RotateCcw },
  { key: "groups", label: "Groups", href: "/dashboard/groups", icon: MessagesSquare },
  { key: "people", label: "People", href: "/dashboard/people", icon: Users },
  { key: "leaderboard", label: "Leaderboard", href: "/dashboard/leaderboard", icon: Trophy },
  { key: "progress", label: "Progress", href: "/dashboard/progress", icon: BarChart2 },
  { key: "notifications", label: "Notifications", href: "/dashboard/notifications", icon: BellIcon },
  { key: "settings", label: "Settings", href: "/dashboard/settings", icon: SettingsIcon },
  { key: "profile", label: "Profile", href: "/dashboard/profile", icon: User },
];

const tabItems = [
  { key: "home", label: "Home", href: "/dashboard", icon: Home },
  { key: "study-hub", label: "Study", href: "/dashboard/study-hub", icon: BookOpen },
  { key: "cbt", label: "CBT", href: "/dashboard/cbt", icon: Monitor },
  { key: "flashcards", label: "Cards", href: "/dashboard/flashcards", icon: BookMarked },
];

const titleMap: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/dashboard/study-hub": "Study Hub",
  "/dashboard/cbt": "CBT Simulator",
  "/dashboard/flashcards": "Flashcards",
  "/dashboard/review": "Review",
  "/dashboard/groups": "Study Groups",
  "/dashboard/people": "People",
  "/dashboard/leaderboard": "Leaderboard",
  "/dashboard/progress": "Progress",
  "/dashboard/notifications": "Notifications",
  "/dashboard/settings": "Settings",
  "/dashboard/profile": "Profile",
};

const isActivePath = (pathname: string | null, href: string) =>
  pathname === href || (href !== "/dashboard" && !!pathname?.startsWith(href + "/"));

const getInitials = (name?: string | null, email?: string | null) => {
  if (name) return name.split(" ").filter(Boolean).map((n) => n[0]?.toUpperCase() ?? "").slice(0, 2).join("");
  if (email) return email.slice(0, 2).toUpperCase();
  return "?";
};

const getFirstName = (name?: string | null, email?: string | null) => {
  if (name) return name.split(" ")[0];
  if (email) return email.split("@")[0];
  return "Student";
};

function SidebarContent({
  isDark,
  isMobile,
  isAdmin,
  pathname,
  user,
  onClose,
}: {
  isDark: boolean;
  isMobile: boolean;
  isAdmin: boolean;
  pathname: string | null;
  user: AuthUser | null;
  onClose: () => void;
}) {
  const fullName = user?.user_metadata?.full_name as string | undefined;
  return (
    <div className="flex h-full flex-col border-r border-line bg-surface">
      <div className="flex h-16 items-center justify-between border-b border-line px-3">
        <Image
          src={isDark ? "/logo-mark-dark.png" : "/logo-mark-light.png"}
          alt="EduPrime"
          width={120}
          height={36}
          className="h-9 w-auto"
          priority
        />
        {isMobile && (
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-raised hover:text-fg" aria-label="Close menu">
            <X size={18} />
          </button>
        )}
      </div>

      <nav className="mt-3 flex-1 space-y-0.5 overflow-y-auto px-2">
        {sidebarItems.map((item) => {
          const active = isActivePath(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.key}
              href={item.href}
              data-tour={item.key}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                active ? "bg-primary-soft font-semibold text-primary" : "text-muted hover:bg-raised hover:text-fg"
              }`}
            >
              <Icon size={18} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}

        {isAdmin && (
          <Link
            href="/admin"
            className={`mt-2 flex items-center gap-3 rounded-lg border border-line px-3 py-2 text-sm font-medium transition-colors ${
              pathname?.startsWith("/admin") ? "bg-primary-soft text-primary" : "text-muted hover:bg-raised hover:text-fg"
            }`}
          >
            <ShieldAlert size={18} />
            <span className="truncate">Admin Panel</span>
          </Link>
        )}
      </nav>

      <div className="border-t border-line p-3">
        <Link href="/dashboard/profile" className="flex items-center gap-3 rounded-lg p-2 transition hover:bg-raised">
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
            {getInitials(fullName, user?.email)}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold capitalize text-fg">{getFirstName(fullName, user?.email)}</p>
            <p className="text-xs text-muted">View Profile</p>
          </div>
        </Link>
      </div>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationCount, setNotificationCount] = useState(0);
  const [showTour, setShowTour] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window === "undefined") return "light";
    const stored = window.localStorage.getItem("eduprimeTheme");
    return stored === "dark" ? "dark" : "light";
  });

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const apply = () => setIsMobile(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  // Close the drawer whenever the route changes.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    if (sidebarOpen) setSidebarOpen(false);
  }

  useEffect(() => {
    let active = true;
    (async () => {
      // verifyUser only reports "signed out" when the server says so; a network
      // failure falls back to the local session instead of logging the student out.
      const { user: verified } = await verifyUser();
      if (!active) return;
      if (!verified) {
        router.replace(`/signin?next=${encodeURIComponent(window.location.pathname)}`);
        return;
      }
      setUser(verified);
      const [admin, { data: profileData, error: profileError }] = await Promise.all([
        checkIsAdmin(verified.email),
        supabase.from("profiles").select("onboarded, tour_done, level").eq("id", verified.id).maybeSingle(),
      ]);
      if (!active) return;
      setIsAdmin(admin);
      // No profile row yet (or not onboarded): onboarding creates/completes it.
      if (!profileError && (!profileData || !profileData.onboarded)) {
        router.replace("/onboarding");
        return;
      }
      if (profileData?.onboarded && profileData.level) {
        localStorage.setItem("eduprimeLevel", `${profileData.level} Level`);
      }
      setShowTour(!!profileData?.onboarded && !profileData?.tour_done);
      setAuthChecked(true);
    })();
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || (!session && event !== "INITIAL_SESSION")) {
        router.push("/signin");
      } else if (session && event === "USER_UPDATED") {
        setUser(session.user);
      }
    });
    return () => subscription.unsubscribe();
  }, [router]);

  const userId = user?.id ?? null;

  const refreshUnread = useCallback(async () => {
    if (!userId) return;
    setNotificationCount(await countUnread(userId));
  }, [userId]);

  // Presence heartbeat, unread count and live notifications.
  useEffect(() => {
    if (!userId) return;

    const tick = () => {
      void updatePresence(supabase, userId);
      void refreshUnread();
      void maybeShowStudyReminder(userId);
    };
    tick();
    const interval = setInterval(tick, 60_000);

    const goOffline = () => void setOffline(supabase, userId);
    window.addEventListener("pagehide", goOffline);

    const onSeen = () => setNotificationCount(0);
    window.addEventListener(NOTIFICATIONS_SEEN_EVENT, onSeen);

    const bump = () => setNotificationCount((n) => n + 1);
    const channel = supabase
      .channel(`notify-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "user_waves", filter: `receiver_id=eq.${userId}` }, bump)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "user_follows", filter: `following_id=eq.${userId}` }, bump)
      .subscribe();

    return () => {
      clearInterval(interval);
      window.removeEventListener("pagehide", goOffline);
      window.removeEventListener(NOTIFICATIONS_SEEN_EVENT, onSeen);
      void supabase.removeChannel(channel);
      goOffline();
    };
  }, [userId, refreshUnread]);

  useEffect(() => {
    document.documentElement.style.background = theme === "dark" ? "#0B1210" : "#F6F8F7";
    localStorage.setItem("eduprimeTheme", theme);
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => () => document.documentElement.removeAttribute("data-theme"), []);

  const value = useMemo(() => ({ theme, toggle: () => setTheme((t) => (t === "dark" ? "light" : "dark")) }), [theme]);

  const pageTitle = useMemo(() => {
    const path = pathname || "";
    if (titleMap[path]) return titleMap[path];
    const match = Object.keys(titleMap)
      .filter((key) => key !== "/dashboard" && path.startsWith(key + "/"))
      .sort((a, b) => b.length - a.length)[0];
    return match ? titleMap[match] : "Dashboard";
  }, [pathname]);

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  const isDark = theme === "dark";
  const fullName = user?.user_metadata?.full_name as string | undefined;
  const sidebar = (
    <SidebarContent
      isDark={isDark}
      isMobile={isMobile}
      isAdmin={isAdmin}
      pathname={pathname}
      user={user}
      onClose={() => setSidebarOpen(false)}
    />
  );

  return (
    <ThemeContext.Provider value={value}>
      <ToastProvider>
        <div className="min-h-screen bg-canvas text-fg">
          <div className="flex">
            {!isMobile && <aside className="sticky top-0 z-20 h-screen w-56 flex-shrink-0">{sidebar}</aside>}

            {isMobile && sidebarOpen && (
              <>
                <div className="fixed inset-0 z-30 bg-black/60" onClick={() => setSidebarOpen(false)} />
                <aside className="fixed left-0 top-0 z-40 h-full w-64 shadow-xl">{sidebar}</aside>
              </>
            )}

            <div className="flex min-h-screen flex-1 flex-col overflow-hidden">
              <header className="flex h-14 flex-shrink-0 items-center justify-between border-b border-line bg-surface px-4 sm:px-6">
                <h2 className="text-base font-semibold text-fg">{pageTitle}</h2>

                <div className="flex items-center gap-1">
                  <button onClick={value.toggle} className="rounded-lg p-2 text-muted transition hover:bg-raised hover:text-fg" title="Toggle theme">
                    {isDark ? <Sun size={18} /> : <Moon size={18} />}
                  </button>
                  <Link
                    href="/dashboard/notifications"
                    className="relative rounded-lg p-2 text-muted transition hover:bg-raised hover:text-fg"
                    aria-label={notificationCount > 0 ? `${notificationCount} unread notifications` : "Notifications"}
                  >
                    <BellIcon size={18} />
                    {notificationCount > 0 && (
                      <span className="absolute right-0 top-0 inline-flex min-h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-on-primary">
                        {notificationCount > 99 ? "99+" : notificationCount}
                      </span>
                    )}
                  </Link>
                  <Link href="/dashboard/profile" className="ml-1 flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
                      {getInitials(fullName, user?.email)}
                    </div>
                    <span className="hidden text-sm font-medium capitalize text-fg sm:block">{getFirstName(fullName, user?.email)}</span>
                  </Link>
                </div>
              </header>

              <main className={`flex-1 overflow-auto bg-canvas ${isMobile ? "pb-20" : ""}`}>{children}</main>
            </div>
          </div>

          {isMobile && (
            <nav
              className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-surface px-1 pt-1.5"
              style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
            >
              {tabItems.map((item) => {
                const active = isActivePath(pathname, item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    data-tour={`tab-${item.key}`}
                    className={`flex flex-col items-center gap-0.5 rounded-lg py-1 text-[11px] font-medium ${active ? "text-primary" : "text-muted"}`}
                  >
                    <Icon size={20} />
                    {item.label}
                  </Link>
                );
              })}
              <button
                type="button"
                data-tour="tab-more"
                onClick={() => setSidebarOpen(true)}
                className="flex flex-col items-center gap-0.5 rounded-lg py-1 text-[11px] font-medium text-muted"
              >
                <MoreHorizontal size={20} />
                More
              </button>
            </nav>
          )}
        </div>
        {showTour && pathname === "/dashboard" && user && (
          <GuidedTour userId={user.id} isMobile={isMobile} onDone={() => setShowTour(false)} />
        )}
      </ToastProvider>
    </ThemeContext.Provider>
  );
}
