import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const COOKIE_NAME = "__Secure-management_session";

export async function requireManagementAdmin(): Promise<{ username: string }> {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(COOKIE_NAME)?.value;
  if (!sessionToken) redirect("/management");

  const supabaseUrl = process.env.SUPABASE_URL;
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !publishableKey) redirect("/management");

  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/management-auth`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        apikey: publishableKey,
      },
      body: JSON.stringify({ action: "session", sessionToken }),
      cache: "no-store",
    });
    if (!response.ok) redirect("/management");
    const data = await response.json();
    if (!data.authenticated || data.mustChangePassword || typeof data.username !== "string") {
      redirect("/management");
    }
    return { username: data.username };
  } catch (error) {
    // Next.js redirect() throws internally; preserve its redirect response.
    if (error && typeof error === "object" && "digest" in error) throw error;
    redirect("/management");
  }
}
