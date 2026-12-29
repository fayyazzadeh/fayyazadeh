import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const COOKIE_NAME = "__Secure-management_session";
export const MANAGEMENT_MODULE_KEYS = ["organizations", "users", "monitoring", "portal", "settings", "excel", "audit"] as const;
export type ManagementModuleKey = typeof MANAGEMENT_MODULE_KEYS[number];
export type ManagementAdmin = { username: string; role: string; permissions: string[]; isSuperAdmin: boolean };

export async function requireManagementAdmin(moduleKey?: ManagementModuleKey, superAdminOnly = false): Promise<ManagementAdmin> {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(COOKIE_NAME)?.value;
  if (!sessionToken) redirect("/management");

  const supabaseUrl = process.env.SUPABASE_URL;
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  const functionName = process.env.MANAGEMENT_AUTH_FUNCTION || "management-auth";
  if (!supabaseUrl || !publishableKey) redirect("/management");

  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/${functionName}`, {
      method: "POST",
      headers: { "content-type": "application/json", apikey: publishableKey },
      body: JSON.stringify({ action: "session", sessionToken }),
      cache: "no-store",
    });
    if (!response.ok) redirect("/management");
    const data = await response.json();
    if (!data.authenticated || data.mustChangePassword || typeof data.username !== "string") redirect("/management");
    const isSuperAdmin = data.role === "super_admin" || ["hd", "pwmgmt"].includes(data.username.toLowerCase());
    const permissions = isSuperAdmin ? [...MANAGEMENT_MODULE_KEYS] : Array.isArray(data.permissions) ? data.permissions.filter((key: unknown) => MANAGEMENT_MODULE_KEYS.includes(key as ManagementModuleKey)) : [];
    if (superAdminOnly && !isSuperAdmin) redirect("/management/dashboard?access=denied");
    if (moduleKey && !isSuperAdmin && !permissions.includes(moduleKey)) redirect("/management/dashboard?access=denied");
    return { username: data.username, role: String(data.role ?? "member"), permissions, isSuperAdmin };
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    redirect("/management");
  }
}
