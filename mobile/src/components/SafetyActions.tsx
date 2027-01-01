/** Report and Block, at the bottom of another member's card. */
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Select, labelOptions } from "~/components/Select";
import { Button, Confirm, Dialog, Field, Input, LinkText, Notice } from "~/components/ui";
import { api, messageOf } from "~/lib/api";
import { t } from "~/lib/strings";
import { colors } from "~/lib/theme";

export function SafetyActions({ userId, profileId, onBlocked }: { userId: string; profileId: string; onBlocked: () => void }) {
  const [open, setOpen] = useState<"report" | "block" | null>(null);
  const [reason, setReason] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const send = async (path: string, body: object, after: () => void) => {
    setBusy(true);
    setError("");
    try { await api(path, { method: "POST", body: { userId, ...body } }); setOpen(null); after(); } catch (e) { setError(messageOf(e)); setOpen(path === "/api/block" ? null : "report"); } finally { setBusy(false); }
  };
  const show = (what: "report" | "block") => { setError(""); setDone(""); setOpen(what); };

  return (
    <View style={s.box}>
      <View style={s.links}>
        <LinkText title={t.safety.report} icon="flag" onPress={() => show("report")} />
        <LinkText title={t.safety.block} icon="slash" onPress={() => show("block")} />
      </View>
      {done ? <Notice tone="success">{done}</Notice> : null}
      {error && !open ? <Notice tone="error">{error}</Notice> : null}
      <Dialog visible={open === "report"} title={t.safety.reportTitle(profileId)} onClose={busy ? undefined : () => setOpen(null)}>
        <Field label={t.safety.reason} required><Select label={t.safety.reason} value={reason} options={labelOptions(t.safety.reasons)} onChange={setReason} /></Field>
        <Field label={t.safety.describe} hint={t.safety.reportHint}>
          <Input accessibilityLabel={t.safety.describe} multiline maxLength={1000} value={description} onChangeText={setDescription} />
        </Field>
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Button title={t.safety.sendReport} disabled={!reason} busy={busy}
          onPress={() => void send("/api/report", { reason, description }, () => { setDone(t.safety.reported); setReason(""); setDescription(""); })} />
        <Button title={t.common.cancel} variant="outline" disabled={busy} onPress={() => setOpen(null)} />
      </Dialog>
      <Confirm visible={open === "block"} title={t.safety.blockTitle(profileId)} text={t.safety.blockText} yes={t.safety.block} busy={busy}
        onYes={() => void send("/api/block", {}, () => { setDone(t.safety.blocked); onBlocked(); })} onCancel={() => setOpen(null)} />
    </View>
  );
}
const s = StyleSheet.create({
  box: { gap: 10, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12 },
  links: { flexDirection: "row", gap: 24 },
});
