import { NextRequest, NextResponse } from "next/server";
import { requireManagementAdmin } from "@/lib/management-session";

export const dynamic = "force-dynamic";
const COOKIE = "__Secure-management_session";

async function callData(request: NextRequest, body: Record<string, unknown>) {
  await requireManagementAdmin("organizations");
  const sessionToken = request.cookies.get(COOKIE)?.value;
  if (!sessionToken) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const baseUrl = process.env.MANAGEMENT_DATA_SUPABASE_URL;
  const apiKey = process.env.MANAGEMENT_DATA_SUPABASE_PUBLISHABLE_KEY;
  if (!baseUrl || !apiKey) return NextResponse.json({ error: "data_service_not_configured" }, { status: 503 });
  const functionName = process.env.MANAGEMENT_DATA_FUNCTION || "management-data";
  const response = await fetch(`${baseUrl}/functions/v1/${functionName}`, {
    method: "POST",
    headers: { "content-type": "application/json", apikey: apiKey },
    body: JSON.stringify({ ...body, sessionToken }),
    cache: "no-store",
  });
  const data = await response.json().catch(() => ({ error: "invalid_data_service_response" }));
  return NextResponse.json(data, { status: response.status, headers: { "cache-control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return NextResponse.json({ error: "origin_not_allowed" }, { status: 403 });
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "invalid_request" }, { status: 400 }); }
  const action = String(body.action);
  const entity = String(body.entity);
  const recordAction = ["list", "save", "delete"].includes(action) && ["organizations", "assets", "printers", "sheets", "services", "accounts"].includes(entity);
  const fileAction = ["file-list", "file-create-upload", "file-finalize-upload", "file-download", "file-rename", "file-delete"].includes(action) && entity === "organization_files";
  if (!recordAction && !fileAction) return NextResponse.json({ error: "invalid_action" }, { status: 400 });
  try { return await callData(request, body); }
  catch { return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: { "cache-control": "no-store" } }); }
}
