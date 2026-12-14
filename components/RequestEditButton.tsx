"use client";

/**
 * Shown on a submitted (locked) profile. The member edits it themselves once
 * every PROFILE_EDIT_GAP_DAYS: before that it shows the date the next edit
 * opens; after, an "Edit Profile" button that unlocks it.
 */
import { useState } from "react";
import { Clock, Pencil } from "lucide-react";
import { nextSelfEditDate, PROFILE_EDIT_GAP_DAYS } from "@/lib/profileEdit";

export function RequestEditButton({
  profile, onUnlocked,
}: {
  profile: { isLocked?: boolean; lockedAt?: string | Date | null; approvalDate?: string | Date | null } | null | undefined;
  onUnlocked: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const openFrom = nextSelfEditDate(profile);
  if (!openFrom) return null;

  if (openFrom > new Date()) {
    return (
      <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-amber-700">
        <Clock size={12} />
        You can edit your profile again from{" "}
        {openFrom.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
        {" "}(once every {PROFILE_EDIT_GAP_DAYS} days).
      </p>
    );
  }

  const unlock = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/profile/self-edit", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error ?? "Could not open the profile for editing"); return; }
      onUnlocked();
    } catch {
      setError("Network error — please try again");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-2">
      <button
        onClick={unlock}
        disabled={busy}
        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-amber-700 disabled:opacity-60"
      >
        <Pencil size={12} />
        {busy ? "Opening…" : "Edit Profile"}
      </button>
      <p className="mt-1.5 text-[11px] text-amber-700">
        After you submit your changes, the next edit opens {PROFILE_EDIT_GAP_DAYS} days later.
      </p>
      {error && <p className="mt-1 text-[11px] text-red-600">{error}</p>}
    </div>
  );
}
