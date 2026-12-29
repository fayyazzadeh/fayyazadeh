import { NextRequest, NextResponse } from "next/server";

const COOKIE = "__Secure-management_session";
const SESSION_SECONDS = 8 * 60 * 60;

async function callAuth(payload: Record<string, unknown>) {
  const baseUrl = process.env.SUPABASE_URL;
  const apiKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!baseUrl || !apiKey) throw new Error("AUTH_SERVICE_NOT_CONFIGURED");
  const response = await fetch(`${baseUrl}/functions/v1/management-auth`, {
    method: "POST",
    headers: { "content-type": "application/json", apikey: apiKey },
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  const data = await response.json().catch(() => ({}));
  return { response, data };
}

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get(COOKIE)?.value;
    if (token) {
      const { response, data } = await callAuth({ action: "session", sessionToken: token });
      return NextResponse.json(data, { status: response.status, headers: { "cache-control": "no-store" } });
    }
    const { response, data } = await callAuth({ action: "status" });
    return NextResponse.json(data, { status: response.status, headers: { "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "auth_service_unavailable" }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: "origin_not_allowed" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "invalid_request" }, { status: 400 }); }
  const action = body.action;
  if (!["login", "bootstrap", "change-password", "logout"].includes(String(action))) {
    return NextResponse.json({ error: "invalid_action" }, { status: 400 });
  }

  const payload: Record<string, unknown> = { action };
  if (action === "login") {
    payload.username = body.username;
    payload.password = body.password;
  } else if (action === "bootstrap") {
    const bootstrapToken = process.env.MANAGEMENT_BOOTSTRAP_TOKEN;
    if (!bootstrapToken) return NextResponse.json({ error: "setup_not_configured" }, { status: 503 });
    payload.token = bootstrapToken;
    payload.hdPassword = body.hdPassword;
    payload.pwmgmtPassword = body.pwmgmtPassword;
  } else {
    const token = request.cookies.get(COOKIE)?.value;
    if (!token) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    payload.sessionToken = token;
    if (action === "change-password") {
      payload.currentPassword = body.currentPassword;
      payload.newPassword = body.newPassword;
    }
  }

  try {
    const { response, data } = await callAuth(payload);
    const result = NextResponse.json(data, { status: response.status, headers: { "cache-control": "no-store" } });
    if (action === "login" && response.ok && typeof data.sessionToken === "string") {
      result.cookies.set(COOKIE, data.sessionToken, {
        httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: SESSION_SECONDS,
      });
      const { sessionToken: _secret, ...safeData } = data;
      return NextResponse.json(safeData, {
        status: response.status,
        headers: { "cache-control": "no-store", "set-cookie": result.cookies.toString() },
      });
    }
    if (action === "logout" && response.ok) {
      result.cookies.set(COOKIE, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
    }
    return result;
  } catch {
    return NextResponse.json({ error: "auth_service_unavailable" }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
