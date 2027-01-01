/** The 5-step profile form. Same rules as the website: ../lib/validators.ts. */
import { useEffect, useRef, useState } from "react";
import { BackHandler, KeyboardAvoidingView, ScrollView, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { Controller, useForm, type Control } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { calculateAge } from "@/lib/age";
import { districtsOf } from "@/lib/districts";
import { PROFILE_EDIT_GAP_DAYS } from "@/lib/profileEdit";
import { matrimonyProfileSchema, underAgeMessage } from "@/lib/validators";
import { ProfileSections } from "~/components/Details";
import { DateInput, PhoneField, TimeInput } from "~/components/inputs";
import { Select, toOptions } from "~/components/Select";
import { Button, Card, Confirm, Field, Heading, Hint, Input, Notice } from "~/components/ui";
import { api, imageForm, messageOf } from "~/lib/api";
import { FORM_STEPS, initialValues, registeredValues, type FieldDef, type FieldName, type FormValues } from "~/lib/profileFields";
import { useSession, type Member, type Profile } from "~/lib/session";
import { clearDraft, saveDraft } from "~/lib/storage";
import { t } from "~/lib/strings";
import { colors } from "~/lib/theme";

const PHOTO_STEP = 3;
const REVIEW_STEP = 4;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
/** Zod's own wording ("Invalid input: expected…") isn't meant for members */
const friendly = (message: string | undefined, text: string) =>
  !message ? undefined : !/^(Invalid|Too|Expected)/.test(message) ? message : text.trim() ? t.common.checkAnswer : t.common.required;

export function ProfileForm({ userId, member, profile, draft, onDone }: {
  userId: string; member: Member; profile: Profile | null; draft: Record<string, unknown> | null; onDone: () => void;
}) {
  const { reload } = useSession();
  const [step, setStep] = useState(0);
  const [photos, setPhotos] = useState<string[]>(profile?.photos ?? []);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [blocked, setBlocked] = useState(false);   // "Next" or "Submit" was refused on this step
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const locked = new Set(Object.keys(registeredValues(member)));

  const { control, trigger, getValues, setValue, setError: setFieldError, watch, handleSubmit, formState: { errors: fieldErrors } } = useForm<FormValues, unknown, any>({
    resolver: zodResolver(matrimonyProfileSchema) as any,
    defaultValues: initialValues(member, profile, draft) as FormValues,
  });

  // Keep what was typed on the phone: a call or a low battery must not lose it
  const submitted = useRef(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const write = () => { if (!submitted.current) void saveDraft(userId, getValues()); };
    const sub = watch(() => { clearTimeout(timer); timer = setTimeout(write, 500); });
    return () => { sub.unsubscribe(); if (timer) { clearTimeout(timer); write(); } };
  }, [watch, getValues, userId]);

  const dateOfBirth = watch("dateOfBirth");
  useEffect(() => { setValue("age", calculateAge(dateOfBirth) ?? NaN, { shouldValidate: !!dateOfBirth }); }, [dateOfBirth, setValue]);

  const go = (next: number) => { setStep(next); setBlocked(false); setError(""); scroll.current?.scrollTo({ y: 0, animated: false }); };

  // The phone's back button goes to the previous step first
  useEffect(() => {
    if (step === 0) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { if (!saving) go(step - 1); return true; });
    return () => sub.remove();
  }, [step, saving]);

  const next = async () => {
    const names = FORM_STEPS[step].map((f) => f.name);
    const ok = await trigger(names);
    const noPhoto = step === PHOTO_STEP && !photos.length;
    if (noPhoto) setPhotoError(t.form.photoMissing);
    // The schema checks the minimum age only once the whole form is filled in; say so here
    const tooYoung = step === 0 ? underAgeMessage(Number(getValues("age")), getValues("gender")) : null;
    if (tooYoung) setFieldError("age", { message: tooYoung });
    if (!ok || noPhoto || tooYoung) setBlocked(true);
    else go(step + 1);
  };

  const pickPhoto = async () => {
    setPhotoError("");
    let picked: ImagePicker.ImagePickerResult;
    try { picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 }); } catch { setPhotoError(t.errors.server); return; }
    const asset = picked.assets?.[0];
    if (picked.canceled || !asset) return;
    if (asset.fileSize && asset.fileSize > MAX_PHOTO_BYTES) { setPhotoError(t.form.photoBig); return; }
    setPhotoBusy(true);
    try {
      const { url } = await api<{ url: string }>("/api/photos", { method: "POST", form: imageForm(asset) });
      setPhotos([url]);
      void reload();
    } catch (e) { setPhotoError(messageOf(e)); } finally { setPhotoBusy(false); }
  };
  const removePhoto = async () => {
    setPhotoBusy(true);
    setPhotoError("");
    try {
      await api("/api/photos", { method: "DELETE", body: { url: photos[0] } });
      setPhotos([]);
      void reload();
    } catch (e) { setPhotoError(messageOf(e)); } finally { setPhotoBusy(false); }
  };

  const submit = handleSubmit(async (values) => {
    setSaving(true);
    setError("");
    try {
      await api("/api/profile", { method: "PUT", body: { profile: { ...values, photos }, submit: true } });
      submitted.current = true;
      await clearDraft(userId);
      await reload();
      onDone();
    } catch (e) { setError(messageOf(e)); } finally { setSaving(false); setConfirming(false); }
  }, (errors) => {
    setConfirming(false);
    go(Math.max(0, FORM_STEPS.findIndex((fields) => fields.some((f) => f.name in errors))));
    setBlocked(true);
  });

  // Worked out from the current errors, so each one goes away as it is corrected
  const problems = blocked && step < REVIEW_STEP
    ? [...FORM_STEPS[step].filter((f) => fieldErrors[f.name]).map((f) => t.fields[f.name]), ...(step === PHOTO_STEP && !photos.length ? [t.form.photo] : [])]
    : [];

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior="padding" keyboardVerticalOffset={90}>
      <View style={s.progress}>
        <View style={s.progressText}><Heading style={{ color: colors.primary }}>{t.form.steps[step]}</Heading><Hint>{t.form.stepOf(step + 1, t.form.steps.length)}</Hint></View>
        <View style={s.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: t.form.steps.length, now: step + 1 }}>
          <View style={[s.bar, { width: `${((step + 1) / t.form.steps.length) * 100}%` }]} />
        </View>
      </View>

      <ScrollView ref={scroll} contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        {step === 0 && <Hint>{t.form.draftSaved}</Hint>}

        {step === PHOTO_STEP && (
          <Card>
            <Field label={t.form.photo} required error={photoError} hint={photos.length ? undefined : t.form.photoHint}>
              {photos[0] && <Image source={photos[0]} style={s.photo} contentFit="contain" accessibilityLabel={t.form.photo} />}
              {photos[0]
                ? <Button title={t.form.removePhoto} icon="trash-2" variant="outline" busy={photoBusy} onPress={removePhoto} />
                : <Button title={photoBusy ? t.form.uploading : t.form.addPhoto} icon="image" variant="outline" busy={photoBusy} onPress={pickPhoto} />}
            </Field>
          </Card>
        )}

        {step < REVIEW_STEP && (
          <Card style={{ gap: 18 }}>
            {FORM_STEPS[step].map((def) => (
              <FormField key={def.name} def={def} control={control} locked={locked.has(def.name)} state={watch("state")} recheck={() => void trigger(def.name)}
                onPicked={(value) => { if (def.name === "state" && !districtsOf(value).includes(getValues("nativeDistrict"))) setValue("nativeDistrict", ""); }} />
            ))}
            {step === 2 && <Notice>{t.form.contactNote}</Notice>}
          </Card>
        )}

        {step === REVIEW_STEP && <>
          <Notice tone="warning">{t.form.reviewText(PROFILE_EDIT_GAP_DAYS)}</Notice>
          {photos[0] && <Image source={photos[0]} style={[s.photo, { alignSelf: "center" }]} contentFit="contain" accessibilityLabel={t.form.photo} />}
          <ProfileSections values={getValues()} />
        </>}

        {problems.length > 0 && <Notice tone="error">{`${t.form.fix} ${problems.join(", ")}`}</Notice>}
        {error ? <Notice tone="error">{error}</Notice> : null}

        <View style={{ flexDirection: "row", gap: 12 }}>
          {step > 0 && <Button style={{ flex: 1 }} variant="outline" title={t.common.previous} onPress={() => go(step - 1)} disabled={saving || photoBusy} />}
          {step < REVIEW_STEP
            ? <Button style={{ flex: 1 }} title={t.common.next} onPress={next} disabled={photoBusy} />
            : <Button style={{ flex: 1.4 }} title={t.form.submit} onPress={() => setConfirming(true)} />}
        </View>
      </ScrollView>

      <Confirm visible={confirming} title={t.form.confirmTitle} text={t.form.confirm(PROFILE_EDIT_GAP_DAYS)} yes={saving ? t.form.submitting : t.form.confirmYes}
        busy={saving} onYes={() => void submit()} onCancel={() => setConfirming(false)} />
    </KeyboardAvoidingView>
  );
}

function FormField({ def, control, locked, state, recheck, onPicked }: {
  def: FieldDef; control: Control<FormValues, unknown, any>; locked: boolean; state?: string; recheck: () => void; onPicked: (value: string) => void;
}) {
  const label = t.fields[def.name];
  return (
    <Controller
      name={def.name as FieldName} control={control}
      render={({ field, fieldState }) => {
        const invalid = !!fieldState.error;
        const change = (v: unknown) => { field.onChange(v); if (invalid) recheck(); };
        const value = field.value as any;
        const text = value === undefined || value === null || Number.isNaN(value) ? "" : String(value);
        let input: React.ReactNode;
        switch (def.kind) {
          case "select":
            input = <Select label={label} value={text} options={def.options!} allowTyped={def.allowTyped} prefix={def.prefix} clearable={def.optional} disabled={locked} invalid={invalid}
              onChange={(v) => { change(v); onPicked(v); }} />;
            break;
          case "district":
            input = <Select label={label} value={text} options={toOptions(districtsOf(state))} disabled={!state} placeholder={state ? undefined : t.form.selectStateFirst} invalid={invalid} onChange={change} />;
            break;
          case "date": input = <DateInput value={text} onChange={change} invalid={invalid} maxYear={new Date().getFullYear() - 18} />; break;
          case "time": input = <TimeInput value={text} onChange={change} invalid={invalid} />; break;
          case "phone": input = <PhoneField label={label} value={text} onChange={change} invalid={invalid} />; break;
          case "number":
            input = <Input accessibilityLabel={label} keyboardType="number-pad" value={text} maxLength={def.maxLength} invalid={invalid} onBlur={field.onBlur}
              onChangeText={(v) => { const digits = v.replace(/\D/g, ""); change(digits ? Number(digits) : NaN); }} />;
            break;
          default:
            input = <Input accessibilityLabel={label} value={text} onChangeText={change} onBlur={field.onBlur} invalid={invalid} locked={locked || def.kind === "age"}
              maxLength={def.maxLength} multiline={def.kind === "long"} placeholder={t.placeholders[def.name]}
              {...(def.kind === "email" ? { keyboardType: "email-address" as const, autoCapitalize: "none" as const } : {})} />;
        }
        return (
          <Field label={label} required={!def.optional} error={friendly(fieldState.error?.message, text)}
            hint={locked ? t.form.fromRegistration : def.kind === "age" ? t.form.ageHint : undefined}>{input}</Field>
        );
      }}
    />
  );
}

const s = StyleSheet.create({
  progress: { paddingHorizontal: 16, paddingVertical: 12, gap: 8, backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border },
  progressText: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: "hidden" },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.accent },
  scroll: { padding: 16, gap: 16, paddingBottom: 48, width: "100%", maxWidth: 560, alignSelf: "center" },
  photo: { width: 180, height: 220, borderRadius: 14, backgroundColor: colors.disabled },
});
