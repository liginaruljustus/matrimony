/** The profile form's steps and fields, in the website's order. */
import type { z } from "zod";
import { matrimonyProfileSchema } from "@/lib/validators";
import { LAGNAM_LIST, MANGLIK_OPTIONS, NAKSHATRA_LIST, RASHI_LIST, manglikLabel } from "@/lib/astroData";
import { CASTE_LIST } from "@/lib/casteData";
import { DEFAULT_STATE, STATES, normalizeState, stateOfDistrict } from "@/lib/districts";
import { OCCUPATION_LIST } from "@/lib/occupationData";
import { RELIGIONS, religionLabel } from "@/lib/religions";
import { labelOptions, toOptions, type Option } from "~/components/Select";
import { formatDate, formatRupees, formatTime, optionLabel } from "~/lib/format";
import type { Member, Profile } from "~/lib/session";
import { t } from "~/lib/strings";

export type FormValues = z.input<typeof matrimonyProfileSchema>;
export type FieldName = Exclude<keyof FormValues, "photos">;
export type FieldDef = {
  name: FieldName;
  kind: "text" | "long" | "number" | "select" | "date" | "time" | "phone" | "email" | "age" | "district";
  optional?: boolean; options?: Option[]; allowTyped?: boolean; prefix?: boolean; maxLength?: number;
};

const LISTS: FieldDef[][] = [
  [
    { name: "name", kind: "text" },
    { name: "dateOfBirth", kind: "date" },
    { name: "age", kind: "age" },
    { name: "address", kind: "text", maxLength: 200 },
    { name: "gender", kind: "select", options: labelOptions(t.options.gender) },
    { name: "maritalStatus", kind: "select", options: labelOptions(t.options.maritalStatus) },
    { name: "state", kind: "select", options: toOptions(STATES) },
    { name: "nativeDistrict", kind: "district" },
    { name: "religion", kind: "select", options: RELIGIONS.map(({ value, label }) => ({ value, label })) },
    { name: "caste", kind: "select", options: toOptions(CASTE_LIST), allowTyped: true, prefix: true },
    { name: "subCaste", kind: "text", maxLength: 80 },
    { name: "motherTongue", kind: "text" },
    { name: "height", kind: "number", maxLength: 3 },
    { name: "weight", kind: "number", maxLength: 3 },
    { name: "complexion", kind: "select", options: labelOptions(t.options.complexion), optional: true },
    { name: "education", kind: "text" },
    { name: "currentJob", kind: "select", options: toOptions(OCCUPATION_LIST) },
    { name: "monthlyIncome", kind: "number", maxLength: 9 },
    { name: "physicallyChallenge", kind: "select", options: [{ value: "false", label: t.common.no }, { value: "true", label: t.common.yes }] },
    { name: "placeOfBirth", kind: "text", optional: true },
    { name: "timeOfBirth", kind: "time", optional: true },
    { name: "rashi", kind: "select", options: toOptions(RASHI_LIST), optional: true },
    { name: "nakshatra", kind: "select", options: toOptions(NAKSHATRA_LIST), optional: true },
    { name: "lagnam", kind: "select", options: toOptions(LAGNAM_LIST), optional: true },
    { name: "manglik", kind: "select", options: MANGLIK_OPTIONS.map(({ value, label }) => ({ value, label })), optional: true },
    { name: "otherDetails", kind: "long", optional: true, maxLength: 500 },
  ],
  [
    { name: "fatherName", kind: "text" }, { name: "fatherOccupation", kind: "text" },
    { name: "motherName", kind: "text" }, { name: "motherOccupation", kind: "text" },
    { name: "totalBrothers", kind: "number", maxLength: 2 }, { name: "marriedBrothers", kind: "number", maxLength: 2 },
    { name: "totalSisters", kind: "number", maxLength: 2 }, { name: "marriedSisters", kind: "number", maxLength: 2 },
    { name: "houseDetails", kind: "select", options: labelOptions(t.options.houseDetails) },
    { name: "familyStatus", kind: "select", options: labelOptions(t.options.familyStatus) },
  ],
  [
    { name: "contactPersonName", kind: "text" }, { name: "contactNumber", kind: "phone" },
    { name: "whatsappNo", kind: "phone" }, { name: "emailId", kind: "email" },
  ],
  [
    { name: "bio", kind: "long", optional: true, maxLength: 500 },
    { name: "expectations", kind: "long", optional: true, maxLength: 1000 },
  ],
];
export const FORM_STEPS = LISTS;

/** Given at registration: shown, but never editable. */
export function registeredValues(member: Member): Partial<FormValues> {
  return {
    name: member.name,
    gender: member.profileType === "BRIDE" ? "FEMALE" : "MALE",
    ...(member.religion ? { religion: member.religion as FormValues["religion"] } : {}),
    ...(member.familyClass ? { familyStatus: member.familyClass } : {}),
    emailId: member.email,
  };
}

/** Starting values: what the server has, then the unsent draft, then the registered details. */
export function initialValues(member: Member, profile: Profile | null, draft: Record<string, unknown> | null): Partial<FormValues> {
  const values: Record<string, unknown> = { maritalStatus: "SINGLE", physicallyChallenge: "false", state: DEFAULT_STATE };
  for (const source of [profile, draft]) {
    for (const { name } of LISTS.flat()) {
      const v = source?.[name];
      if (v !== undefined && v !== null) values[name] = v;
    }
  }
  const dob = values.dateOfBirth ? new Date(values.dateOfBirth as string) : null;
  values.dateOfBirth = dob && !isNaN(dob.getTime()) ? dob.toISOString().slice(0, 10) : "";
  values.physicallyChallenge = String(values.physicallyChallenge);
  // Profiles saved before the State field existed
  if (!draft?.state) values.state = normalizeState(profile?.state) || stateOfDistrict(profile?.nativeDistrict) || DEFAULT_STATE;
  if (values.monthlyIncome === undefined && profile?.income != null) values.monthlyIncome = profile.income;
  return { ...values, ...registeredValues(member) } as Partial<FormValues>;
}

/** A value as the member reads it; "" when not given. */
export function displayValue(name: FieldName, value: unknown): string {
  if (value === undefined || value === null || value === "" || Number.isNaN(value)) return "";
  switch (name) {
    case "dateOfBirth": return formatDate(String(value).slice(0, 10) + "T00:00:00");
    case "age": return t.profile.yrs(Number(value));
    case "height": return t.profile.cm(value);
    case "weight": return t.profile.kg(value);
    case "monthlyIncome": return t.profile.perMonth(formatRupees(Number(value)));
    case "physicallyChallenge": return String(value) === "true" ? t.common.yes : t.common.no;
    case "timeOfBirth": return formatTime(String(value));
    case "manglik": return manglikLabel(String(value));
    case "religion": return religionLabel(String(value));
    default: return optionLabel(name, String(value));
  }
}
