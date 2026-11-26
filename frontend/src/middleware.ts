import { NextResponse, type NextRequest } from "next/server";

// UX-only guard: sends signed-out visitors to the sign-in page instead of showing a blank dashboard.
// Real access control is enforced by the API on every request.
export function middleware(req: NextRequest) {
  if (!req.cookies.get("sr_token")) {
    const url = req.nextUrl.clone();
    url.pathname = "/auth/signin";
    url.search = `?next=${encodeURIComponent(req.nextUrl.pathname)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/dashboard/:path*"] };
