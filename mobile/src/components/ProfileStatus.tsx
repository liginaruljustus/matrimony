/** Status badge, and the edit / locked / unlock card, used on Home and My Profile. */
import { useState } from "react";
import { router } from "expo-router";
import { PROFILE_EDIT_GAP_DAYS, nextSelfEditDate } from "@/lib/profileEdit";
import { Badge, Body, Button, Card, Heading, Hint, Notice, type Tone } from "~/components/ui";
import { api, messageOf } from "~/lib/api";
import { formatDate } from "~/lib/format";
import { useSession, type Profile } from "~/lib/session";
import { t } from "~/lib/strings";

export const isWaiting = (p: Profile | null) => p?.profileStatus === "APPROVED" && !!p.liveAt && new Date(p.liveAt) > new Date();
export const statusKey = (p: Profile | null): string => (isWaiting(p) ? "WAITING" : p?.profileStatus ?? "DRAFT");
const TONES: Record<string, Tone> = { APPROVED: "success", REJECTED: "error", DRAFT: "info" };
export const StatusBadge = ({ profile }: { profile: Profile | null }) => {
  const key = statusKey(profile);
  return <Badge tone={TONES[key] ?? "warning"}>{(t.status[key] ?? t.status.DRAFT).label}</Badge>;
};

export function EditCard() {
  const { profile, reload } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const edit = () => router.push("/edit-profile");

  if (!profile?.isLocked) {
    // A photo alone creates an empty draft on the server; "caste" means it was really filled in
    const started = !!profile?.caste;
    return (
      <Card>
        <Heading>{started ? t.home.continueEdit : t.home.complete}</Heading>
        <Body>{started ? t.home.continueHint : t.home.completeHint}</Body>
        <Button title={t.home.openForm} icon="edit-2" onPress={edit} />
      </Card>
    );
  }
  const openFrom = nextSelfEditDate(profile)!;
  const unlock = async () => {
    setBusy(true);
    setError("");
    try { await api("/api/profile/self-edit", { method: "POST" }); await reload(); edit(); } catch (e) { setError(messageOf(e)); } finally { setBusy(false); }
  };
  return (
    <Card>
      <Heading>{t.home.lockedTitle}</Heading>
      <Body>{t.home.locked(PROFILE_EDIT_GAP_DAYS)}</Body>
      {openFrom > new Date() ? <Notice tone="warning">{t.home.nextEdit(formatDate(openFrom))}</Notice> : <>
        <Button title={t.home.unlock} icon="edit-2" busy={busy} onPress={unlock} />
        <Hint>{t.home.unlockHint(PROFILE_EDIT_GAP_DAYS)}</Hint>
      </>}
      {error ? <Notice tone="error">{error}</Notice> : null}
    </Card>
  );
}
