import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";

const PROTECTED_ROLE_PREFIXES = [
  { prefix: "/donor", login: "/donor/login" },
  { prefix: "/ngo", login: "/ngo/login" },
  { prefix: "/rider", login: "/rider/login" },
  { prefix: "/admin", login: "/admin/login" },
];

export async function proxy(request) {
  const { pathname } = request.nextUrl;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
        if (headers) {
          Object.entries(headers).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value)
          );
        }
      },
    },
  });

  // Do NOT put any logic between createServerClient and supabase.auth.getUser()
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const matchedProtected = PROTECTED_ROLE_PREFIXES.find(
    ({ prefix, login }) =>
      pathname !== login &&
      (pathname === prefix || pathname.startsWith(`${prefix}/`))
  );

  if (matchedProtected && !user) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = matchedProtected.login;
    redirectUrl.search = "";
    const redirectResponse = NextResponse.redirect(redirectUrl);

    // Copy refreshed cookies and cache-control headers onto redirect
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie);
    });
    supabaseResponse.headers.forEach((value, key) => {
      if (key.toLowerCase() === "cache-control" || key.toLowerCase() === "vary") {
        redirectResponse.headers.set(key, value);
      }
    });

    return redirectResponse;
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
