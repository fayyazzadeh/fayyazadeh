"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ManagementLogoutButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  async function logout() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/management/auth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      });
      if (!response.ok) throw new Error("logout_failed");
      router.replace("/management");
      router.refresh();
    } catch {
      setError("خروج انجام نشد. دوباره تلاش کنید.");
      setBusy(false);
    }
  }

  return (
    <div className="managementLogout">
      {error && <span role="alert">{error}</span>}
      <button type="button" onClick={logout} disabled={busy}>
        {busy ? "در حال خروج…" : "خروج امن"}
      </button>
    </div>
  );
}
