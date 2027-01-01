import { useState } from "react";
import { PasswordInput } from "~/components/PasswordInput";
import { Body, Button, Card, Heading, Notice, Screen } from "~/components/ui";
import { api, messageOf } from "~/lib/api";
import { useSession } from "~/lib/session";
import { t } from "~/lib/strings";

export default function Freeze() {
  const { member, reload } = useSession();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  if (!member) return null;
  const frozen = member.isFrozen || member.isAutoFrozen;

  const submit = async () => {
    setBusy(true);
    setError("");
    setDone("");
    try {
      await api("/api/profile/freeze", { method: "POST", body: { action: frozen ? "unfreeze" : "freeze", password: password.trim() } });
      setPassword("");
      setDone(frozen ? t.safety.unfrozenDone : t.safety.frozenDone);
      await reload();
    } catch (e) { setError(messageOf(e)); } finally { setBusy(false); }
  };

  return (
    <Screen edges={["bottom"]}>
      {done ? <Notice tone="success">{done}</Notice> : <Notice tone={frozen ? "warning" : "success"}>{frozen ? (member.isAutoFrozen ? t.home.autoFrozen : t.home.frozen) : t.safety.active}</Notice>}
      <Card>
        <Heading>{frozen ? t.safety.unfreeze : t.safety.freeze}</Heading>
        <Body>{frozen ? t.safety.unfreezeText : t.safety.freezeText}</Body>
        <PasswordInput value={password} onChange={setPassword} />
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Button title={frozen ? t.safety.unfreeze : t.safety.freeze} icon={frozen ? "unlock" : "lock"} disabled={!password.trim()} busy={busy} onPress={() => void submit()} />
      </Card>
    </Screen>
  );
}
