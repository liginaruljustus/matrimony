/** Date of birth, time of birth and phone number inputs (same stored formats as the website). */
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Input } from "~/components/ui";
import { Select, type Option } from "~/components/Select";
import { t } from "~/lib/strings";
import { CODES_BY_LENGTH, COUNTRY_CODES } from "@/lib/countryCodes";

const range = (from: number, to: number): Option[] =>
  Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => String(from + (to >= from ? i : -i))).map((v) => ({ value: v, label: v }));
const pad = (v: string) => v.padStart(2, "0");
type Common = { value?: string; onChange: (value: string) => void; invalid?: boolean };

/** YYYY-MM-DD, or "" until all three are chosen. */
export function DateInput({ value, onChange, invalid, maxYear }: Common & { maxYear: number }) {
  const [parts, setParts] = useState(() => {
    const m = value?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? { y: m[1], m: String(Number(m[2])), d: String(Number(m[3])) } : { y: "", m: "", d: "" };
  });
  const daysIn = (p: typeof parts) => (p.m ? new Date(Number(p.y) || 2000, Number(p.m), 0).getDate() : 31);
  const set = (change: Partial<typeof parts>) => {
    const next = { ...parts, ...change };
    if (Number(next.d) > daysIn(next)) next.d = "";
    setParts(next);
    onChange(next.y && next.m && next.d ? `${next.y}-${pad(next.m)}-${pad(next.d)}` : "");
  };
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      <View style={{ flex: 1 }}><Select label={t.form.day} placeholder={t.form.day} value={parts.d} options={range(1, daysIn(parts))} onChange={(d) => set({ d })} invalid={invalid} /></View>
      <View style={{ flex: 1.1 }}><Select label={t.form.month} placeholder={t.form.month} value={parts.m} options={t.months.map((label, i) => ({ value: String(i + 1), label }))} onChange={(m) => set({ m })} invalid={invalid} /></View>
      <View style={{ flex: 1.2 }}><Select label={t.form.year} placeholder={t.form.year} value={parts.y} options={range(Math.max(maxYear, Number(parts.y) || 0), 1940)} onChange={(y) => set({ y })} invalid={invalid} /></View>
    </View>
  );
}

/** HH:MM (24-hour), chosen as hour, minute and AM/PM; "" until complete. */
export function TimeInput({ value, onChange, invalid }: Common) {
  const [parts, setParts] = useState(() => {
    const m = value?.match(/^(\d{1,2}):(\d{2})/);
    if (!m) return { h: "", min: "", ap: "" };
    const h = Number(m[1]);
    return { h: String(h % 12 || 12), min: m[2], ap: h < 12 ? "AM" : "PM" };
  });
  const set = (change: Partial<typeof parts>) => {
    let next = { ...parts, ...change };
    if (Object.values(change).includes("")) next = { h: "", min: "", ap: "" };   // clearing one clears the time
    setParts(next);
    onChange(next.h && next.min && next.ap ? `${pad(String((Number(next.h) % 12) + (next.ap === "PM" ? 12 : 0)))}:${next.min}` : "");
  };
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      <View style={{ flex: 1 }}><Select clearable label={t.form.hour} placeholder={t.form.hour} value={parts.h} options={range(1, 12)} onChange={(h) => set({ h })} invalid={invalid} /></View>
      <View style={{ flex: 1 }}><Select clearable label={t.form.minute} placeholder={t.form.minute} value={parts.min} options={range(0, 59).map((o) => ({ value: pad(o.value), label: pad(o.label) }))} onChange={(min) => set({ min })} invalid={invalid} /></View>
      <View style={{ flex: 1 }}><Select clearable label={t.form.ampm} placeholder={t.form.ampm} value={parts.ap} options={[{ value: "AM", label: "AM" }, { value: "PM", label: "PM" }]} onChange={(ap) => set({ ap })} invalid={invalid} /></View>
    </View>
  );
}

const parsePhone = (value = "") => {
  const code = CODES_BY_LENGTH.find((c) => value.startsWith(c));   // longest code first
  return code ? { code, number: value.slice(code.length) } : { code: "+91", number: value.replace(/\D/g, "") };
};
const COUNTRY_OPTIONS: Option[] = COUNTRY_CODES.map((c) => ({ value: c.code, label: c.label }));

/** "+91XXXXXXXXXX", or "". */
export function PhoneField({ value, onChange, invalid, label }: Common & { label: string }) {
  const [phone, setPhone] = useState(() => parsePhone(value));
  useEffect(() => {   // value changed from outside (a restored draft)
    if ((value ?? "") !== (phone.number ? phone.code + phone.number : "")) setPhone(parsePhone(value));
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (next: typeof phone) => { setPhone(next); onChange(next.number ? next.code + next.number : ""); };
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      <View style={{ width: 120 }}><Select label={label} value={phone.code} options={COUNTRY_OPTIONS} onChange={(code) => set({ ...phone, code })} /></View>
      <Input style={{ flex: 1 }} accessibilityLabel={label} keyboardType="phone-pad" maxLength={10} placeholder={t.placeholders.phone} invalid={invalid}
        value={phone.number} onChangeText={(v) => set({ ...phone, number: v.replace(/\D/g, "").slice(0, 10) })} />
    </View>
  );
}
