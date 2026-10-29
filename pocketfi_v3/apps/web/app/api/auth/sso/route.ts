import { NextResponse } from "next/server";

const API = process.env.API_INTERNAL_URL || "http://127.0.0.1:8000";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const token = typeof body.clerk_token === "string" ? body.clerk_token : "";
  if (!token) {
    return NextResponse.json({ detail: "SSO requires an authenticated provider token." }, { status: 401 });
  }
  const upstream = await fetch(`${API}/api/v1/auth/sso-login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ clerk_token: token }),
    cache: "no-store",
  });
  const payload = await upstream.json().catch(() => ({ detail: "SSO exchange failed." }));
  delete payload.token;
  delete payload.access_token;
  const response = NextResponse.json(payload, { status: upstream.status });
  const setCookie = upstream.headers.getSetCookie?.() ?? [];
  for (const cookie of setCookie) {
    response.headers.append("set-cookie", cookie);
  }
  return response;
}
