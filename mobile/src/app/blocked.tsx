import { useState } from "react";
import { Text, View } from "react-native";
import { ListScreen } from "~/components/MemberCard";
import { Button, Card, Hint, Notice } from "~/components/ui";
import { api, messageOf } from "~/lib/api";
import { formatDate } from "~/lib/format";
import { t } from "~/lib/strings";
import { colors } from "~/lib/theme";
import { useLoad } from "~/lib/useLoad";

export default function Blocked() {
  const from = useLoad<{ blocked: { userId: string; profileId: string; blockedAt: string }[] }>("/api/block");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const unblock = async (userId: string) => {
    setBusy(userId);
    setError("");
    try { await api("/api/block", { method: "DELETE", body: { userId } }); await from.load(); } catch (e) { setError(messageOf(e)); } finally { setBusy(""); }
  };
  const blocked = from.data?.blocked ?? [];
  return (
    <ListScreen edges={["bottom"]} subtitle={t.safety.blockedText} from={from}>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {!blocked.length && <Notice>{t.safety.noneBlocked}</Notice>}
      {blocked.map((b) => (
        <Card key={b.userId} style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={{ flex: 1, gap: 4 }}><Text selectable style={{ fontSize: 16, fontWeight: "700", color: colors.primary }}>{b.profileId}</Text><Hint>{t.safety.blockedOn(formatDate(b.blockedAt))}</Hint></View>
          <Button title={t.safety.unblock} variant="outline" busy={busy === b.userId} disabled={!!busy} onPress={() => void unblock(b.userId)} />
        </Card>
      ))}
    </ListScreen>
  );
}
