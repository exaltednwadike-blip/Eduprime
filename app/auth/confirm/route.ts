import type { EmailOtpType } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/supabase";

/**
 * Handles links from Supabase emails (confirm signup, reset password, magic link,
 * change email) using a token hash. Unlike the ?code= flow, this works even when
 * the link is opened on a different device or browser from the one that asked for it.
 *
 * Email templates should link to:
 *   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=<type>&next=<path>
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const fallbackNext = type === "recovery" ? "/reset-password" : "/dashboard";
  const next = safeNextPath(url.searchParams.get("next"), fallbackNext);

  if (!tokenHash || !type) {
    return NextResponse.redirect(new URL("/signin?error=link_expired", url.origin));
  }

  let response = NextResponse.redirect(new URL(next, url.origin));

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.redirect(new URL(next, url.origin));
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );

  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) {
    const errorUrl = new URL("/signin", url.origin);
    errorUrl.searchParams.set("error", type === "recovery" ? "reset_expired" : "link_expired");
    return NextResponse.redirect(errorUrl);
  }

  return response;
}
