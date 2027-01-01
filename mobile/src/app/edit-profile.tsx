import { useEffect, useState } from "react";
import { router } from "expo-router";
import { ProfileForm } from "~/components/ProfileForm";
import { Loading } from "~/components/ui";
import { useSession } from "~/lib/session";
import { loadDraft } from "~/lib/storage";

export default function EditProfile() {
  const { userId, member, profile, error, reload } = useSession();
  const [draft, setDraft] = useState<Record<string, unknown> | null | undefined>(undefined);
  useEffect(() => { if (userId) void loadDraft(userId).then(setDraft); }, [userId]);
  const back = () => router.replace("/");

  // Submitted (locked) profiles can't be edited, however this screen was opened
  const locked = !!profile?.isLocked;
  useEffect(() => { if (locked) back(); }, [locked]);

  if (!userId || !member || draft === undefined || locked) return <Loading error={member ? undefined : error} onRetry={() => void reload()} />;
  return <ProfileForm userId={userId} member={member} profile={profile} draft={draft} onDone={back} />;
}
