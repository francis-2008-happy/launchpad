// Runs before every page request (Next.js 16 calls this "proxy"; it used to be "middleware").
// It does two jobs:
// 1. Keeps the Supabase login session fresh. Sessions expire, and Server Components
//    cannot save cookies, so the refreshed session is saved here.
// 2. Protects pages by role (#9): signed-out users cannot open dashboards, new users
//    pick a role at /onboarding first, and each role stays out of the other's pages.
//    Only admins can open /admin (#96).
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { dashboardPathFor } from "@/lib/roles";
import { safeNextPath } from "@/lib/safe-next";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          // Pass the refreshed cookies both to the page being rendered and to the browser.
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(headers ?? {}).forEach(([key, value]) =>
            response.headers.set(key, value),
          );
        },
      },
    },
  );

  // Checks the session and refreshes it if it has expired.
  // Do not put code between createServerClient and this call.
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub ?? null;

  // Redirect to another page, keeping any refreshed session cookies.
  const redirectWithCookies = (pathname: string, search = "") => {
    const url = request.nextUrl.clone();
    url.pathname = pathname;
    url.search = search;
    const redirect = NextResponse.redirect(url);

    // Copy each cookie with its options (expiry, httpOnly, secure, ...).
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));

    // Copy only the no-cache headers Supabase sets on a refresh, so a response
    // with a session cookie is never cached. Other headers are internal to Next.js.
    ["cache-control", "expires", "pragma"].forEach((name) => {
      const value = response.headers.get(name);
      if (value) redirect.headers.set(name, value);
    });

    return redirect;
  };

  const pathname = request.nextUrl.pathname;
  // Match whole path segments, so "/candidates/123" (the applicant profile employers
  // open) is not treated as the candidate-only "/candidate" area (#99).
  const isUnder = (section: string) => pathname === section || pathname.startsWith(`${section}/`);
  const isAdminPage = isUnder("/admin");
  const isProtected = isUnder("/candidate") || isUnder("/employer") || isAdminPage;
  const isOnboarding = pathname.startsWith("/onboarding");

  // Signed-out users cannot open dashboards.
  if (!userId && isProtected) {
    return redirectWithCookies("/sign-in", `?next=${encodeURIComponent(pathname)}`);
  }

  if (userId) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .single();
    const role = profile?.role ?? null;

    // New users (no role yet) go to onboarding.
    // Keep where they were heading (e.g. a job page), so onboarding can send them back (#99).
    if (!role && !isOnboarding) {
      const next = safeNextPath(pathname + request.nextUrl.search);
      return redirectWithCookies("/onboarding", next ? `?next=${encodeURIComponent(next)}` : "");
    }

    // A role can only be picked once, so users who have one skip onboarding.
    if (role && isOnboarding) {
      return redirectWithCookies(dashboardPathFor(role));
    }

    // Each role stays out of the other's pages.
    if (role === "candidate" && isUnder("/employer")) {
      return redirectWithCookies("/candidate/dashboard");
    }
    if (role === "employer" && isUnder("/candidate")) {
      return redirectWithCookies("/employer/dashboard");
    }

    // Only admins can open the moderation pages (#96).
    if (role !== "admin" && isAdminPage) {
      return redirectWithCookies(dashboardPathFor(role));
    }
  }

  return response;
}

export const config = {
  // Run on every route except static files and images.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
