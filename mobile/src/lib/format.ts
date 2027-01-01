import { t } from "~/lib/strings";

export const formatDate = (value: string | Date) => {
  const d = new Date(value);
  return `${d.getDate()} ${t.months[d.getMonth()]} ${d.getFullYear()}`;
};
/** 150000 → 1,50,000 (Indian grouping, without depending on the phone's locale data) */
export const formatRupees = (value: number) => String(Math.round(value)).replace(/(\d)(?=(\d\d)+\d$)/g, "$1,");
/** "14:05" → "2:05 PM" */
export const formatTime = (value?: string) => {
  const m = value?.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return value ?? "";
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
};
/** The saved value as the member reads it: FULL → Full, 170 → 170 cm … */
export const optionLabel = (field: string, value?: string | null) => (value ? t.options[field]?.[value] ?? value : "");
