import { useState } from "react";
import { Linking, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { RELIGIONS } from "@/lib/religions";
import { sendOtpSchema } from "@/lib/validators";
import { Body, Button, Card, Confirm, Dialog, Field, Hint, Input, LinkText, Notice, Screen, Title } from "~/components/ui";
import { Select, labelOptions, type Option } from "~/components/Select";
import { ApiError, SITE_URL, api, messageOf } from "~/lib/api";
import { useSession } from "~/lib/session";
import { t } from "~/lib/strings";
import { colors } from "~/lib/theme";

type Values = z.infer<typeof sendOtpSchema>;
const CHOICES: { name: "profileType" | "familyClass" | "religion"; label: string; options: Option[] }[] = [
  { name: "profileType", label: t.register.gender, options: [{ value: "GROOM", label: t.register.male }, { value: "BRIDE", label: t.register.female }] },
  { name: "familyClass", label: t.register.familyClass, options: labelOptions(t.options.familyStatus) },
  { name: "religion", label: t.register.religion, options: RELIGIONS.map(({ value, label }) => ({ value, label })) },
];

export default function Register() {
  const { signIn } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [duplicates, setDuplicates] = useState(0);
  const [created, setCreated] = useState<{ profileId: string; autoPassword: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const { control, handleSubmit } = useForm<Values>({ resolver: zodResolver(sendOtpSchema), defaultValues: { name: "", email: "", phone: "" } });

  const send = async (values: Values, confirmDuplicate: boolean) => {
    setBusy(true);
    setError("");
    try {
      const res = await api("/api/register", { method: "POST", body: { ...values, confirmDuplicate } });
      setDuplicates(0);
      setCreated(res.user);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && e.data.requiresConfirmation) setDuplicates(e.data.existingCount ?? 1);
      else { setDuplicates(0); setError(messageOf(e)); }
    } finally { setBusy(false); }
  };
  const enter = async () => {
    if (!created) return;
    setBusy(true);
    try { await signIn(created.profileId, created.autoPassword); } catch { setBusy(false); setCreated(null); router.replace("/login"); }
  };
  const page = (path: string) => void Linking.openURL(SITE_URL + path).catch(() => {});

  return (
    <Screen edges={["top", "bottom"]}>
      <View style={{ gap: 4, paddingTop: 12 }}><Title>{t.register.title}</Title><Hint>{t.register.subtitle}</Hint></View>
      <Card style={{ gap: 16 }}>
        <Controller name="name" control={control} render={({ field, fieldState }) => (
          <Field label={t.register.name} required error={fieldState.error?.message}>
            <Input accessibilityLabel={t.register.name} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} invalid={!!fieldState.error} autoComplete="name" autoCapitalize="words" />
          </Field>)} />
        <Controller name="email" control={control} render={({ field, fieldState }) => (
          <Field label={t.register.email} required error={fieldState.error?.message} hint={t.register.emailHint}>
            <Input accessibilityLabel={t.register.email} value={field.value} onChangeText={(v) => field.onChange(v.trim())} onBlur={field.onBlur} invalid={!!fieldState.error} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" />
          </Field>)} />
        <Controller name="phone" control={control} render={({ field, fieldState }) => (
          <Field label={t.register.phone} required error={fieldState.error?.message}>
            <Input accessibilityLabel={t.register.phone} value={field.value} onChangeText={(v) => field.onChange(v.replace(/\D/g, ""))} onBlur={field.onBlur} invalid={!!fieldState.error} keyboardType="phone-pad" maxLength={10} placeholder={t.register.phonePlaceholder} />
          </Field>)} />
        {CHOICES.map((c) => (
          <Controller key={c.name} name={c.name} control={control} render={({ field, fieldState }) => (
            <Field label={c.label} required error={fieldState.error?.message}>
              <Select label={c.label} value={field.value} options={c.options} onChange={field.onChange} invalid={!!fieldState.error} />
            </Field>)} />
        ))}
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Button title={busy ? t.register.busy : t.register.submit} busy={busy} onPress={() => void handleSubmit((v) => send(v, false))()} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
          <Hint>{t.register.agree}</Hint><LinkText title={t.register.terms} onPress={() => page("/terms-of-use")} /><Hint>{t.register.and}</Hint><LinkText title={t.register.privacy} onPress={() => page("/privacy-policy")} />
        </View>
      </Card>
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 6, alignItems: "center" }}>
        <Body>{t.register.haveAccount}</Body><LinkText title={t.register.signIn} onPress={() => (router.canGoBack() ? router.back() : router.replace("/login"))} />
      </View>

      <Confirm visible={duplicates > 0 && !created} title={t.register.duplicateTitle} text={t.register.duplicate(duplicates)} yes={t.register.duplicateYes} busy={busy}
        onYes={() => void handleSubmit((v) => send(v, true))()} onCancel={() => setDuplicates(0)} />
      <Dialog visible={!!created} title={t.register.doneTitle}>
        <Body>{t.register.done}</Body>
        <View style={{ gap: 2 }}><Hint>{t.account.profileId}</Hint><Text selectable style={{ fontSize: 20, fontWeight: "700", color: colors.primary }}>{created?.profileId}</Text></View>
        <View style={{ gap: 2 }}><Hint>{t.account.password}</Hint><Text selectable style={{ fontSize: 20, fontWeight: "700", color: colors.primary }}>{created?.autoPassword}</Text></View>
        <Button variant="outline" icon={copied ? "check" : "copy"} title={copied ? t.common.copied : t.common.copy}
          onPress={() => void Clipboard.setStringAsync(`${t.account.profileId}: ${created?.profileId}\n${t.account.password}: ${created?.autoPassword}`).then(() => setCopied(true))} />
        <Button title={t.register.doneButton} busy={busy} onPress={() => void enter()} />
      </Dialog>
    </Screen>
  );
}
