import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { UserRole } from "@classefy/shared";

const ROLE_HOME: Record<UserRole, string> = {
  admin: "/admin/dashboard",
  teacher: "/teacher/dashboard",
  peon: "/peon/dashboard",
  student: "/student/dashboard",
};

const ROLE_PREFIXES: Array<{ prefix: string; allowed: UserRole[] }> = [
  { prefix: "/admin", allowed: ["admin"] },
  { prefix: "/gfm", allowed: ["teacher", "admin"] },
  { prefix: "/teacher", allowed: ["teacher"] },
  { prefix: "/peon", allowed: ["peon"] },
  { prefix: "/student", allowed: ["student"] },
];

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // If Supabase env is not yet configured (local UI dev before keys are added), allow public/dev routes
  if (!url || !anonKey) {
    return response;
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const matchedRule = ROLE_PREFIXES.find((r) => pathname.startsWith(r.prefix));

  if (matchedRule && !user) {
    const signInUrl = new URL("/sign-in", request.url);
    signInUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(signInUrl);
  }

  if (user && (matchedRule || pathname === "/sign-in")) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, is_active, approval_status")
      .eq("id", user.id)
      .single();

    if (profile && (profile.approval_status === "pending" || profile.approval_status === "rejected")) {
      return NextResponse.redirect(new URL("/pending-review", request.url));
    }

    if (profile && !profile.is_active) {
      return NextResponse.redirect(new URL("/sign-in?error=deactivated", request.url));
    }

    const role = profile?.role as UserRole | undefined;
    if (role) {
      if (pathname === "/sign-in") {
        return NextResponse.redirect(new URL(ROLE_HOME[role], request.url));
      }
      if (matchedRule && !matchedRule.allowed.includes(role)) {
        return NextResponse.redirect(new URL(ROLE_HOME[role], request.url));
      }
    }
  }

  return response;
}
