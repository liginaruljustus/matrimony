import { useState } from "react";
import { PasswordInput } from "~/components/PasswordInput";
import { Body, Button, Card, Confirm, Heading, Notice, Screen } from "~/components/ui";
import { api, messageOf } from "~/lib/api";
import { useSession } from "~/lib/session";
import { t } from "~/lib/strings";

export default function DeleteAccount() {
  const { signOut } = useSession();
  const [password, setPassword] = useState("");
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      await api("/api/account", { method: "DELETE", body: { password: password.trim() } });
      await signOut();   // also removes what the app kept on this phone
    } catch (e) { setError(messageOf(e)); setBusy(false); setAsking(false); }
  };

  return (
    <Screen edges={["bottom"]}>
      <Card>
        <Heading>{t.safety.deleteTitle}</Heading>
        {t.safety.deleteText.map((text) => <Body key={text}>{text}</Body>)}
      </Card>
      <Card>
        <PasswordInput value={password} onChange={setPassword} />
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Button title={t.safety.deleteAccount} icon="trash-2" variant="danger" disabled={!password.trim()} onPress={() => setAsking(true)} />
      </Card>
      <Confirm visible={asking} title={t.safety.deleteConfirm} text={t.safety.deleteConfirmText} yes={t.safety.deleteYes} busy={busy} onYes={() => void remove()} onCancel={() => setAsking(false)} />
    </Screen>
  );
}
