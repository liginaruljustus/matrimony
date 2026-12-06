/**
 * Go-live activation and the sharing rule.
 *
 *  - A newly submitted profile is not listed straight away: it goes live after
 *    `activationDays` (default 15).
 *  - Three Dashboard tasks bring that forward:
 *      1. join Lura NCS and enter the Lura NCS user ID  → live after `activationNcsDays` (7)
 *      2. follow our WhatsApp channel / social pages
 *      3. share the current poster or video
 *    All three done → live after `activationAllDoneDays` (0 = straight away).
 *  - Until the profile is live the member can't browse or send proposals.
 *  - Once live, a reminder asks them to share our content every
 *    `shareReminderDays` (7) — "Become an Ambassador for Lura". It can always be
 *    skipped; only members who share take part in the monthly lucky draw.
 *  - Auto-freeze for not sharing is off unless `shareFreezeEnabled` is switched on
 *    (then: no share for `shareFreezeDays` → frozen, lib/autoFreeze.ts).
 *  - Posters can be tagged with a State and a Language; the member picks theirs
 *    before sharing and gets the matching poster (blank = any).
 *
 * Profiles that went live before this rule existed have no `liveAt` and stay live.
 */
import { SettingsModel } from "@/lib/models";

const DAY_MS = 24 * 3600 * 1000;

export type SocialLink = { name: string; url: string };
export type PromoItem  = {
  category: string; title: string; mediaUrl: string; shareText?: string;
  state?: string;     // blank = every state
  language?: string;  // blank = every language
};

/** Languages a member can pick before sharing (posters are tagged with one). */
export const PROMO_LANGUAGES = [
  "Tamil", "English", "Hindi", "Malayalam", "Telugu", "Kannada", "Marathi", "Bengali",
  "Gujarati", "Punjabi", "Odia", "Urdu", "Assamese", "Konkani",
];

export type ActivationSettings = {
  activationEnabled: boolean;
  activationDays: number;
  activationNcsDays: number;
  activationAllDoneDays: number;
  ncsSiteUrl: string;
  socialLinks: SocialLink[];
  promoItems: PromoItem[];
  promoRotateDays: number;
  shareReminderDays: number;
  shareFreezeEnabled: boolean;
  shareFreezeDays: number;
  shareMaxSkips: number;   // no longer enforced — Skip is unlimited
};

export const ACTIVATION_DEFAULTS: ActivationSettings = {
  activationEnabled: true,
  activationDays: 15,
  activationNcsDays: 7,
  activationAllDoneDays: 0,
  ncsSiteUrl: "https://loorancsc.in",
  socialLinks: [],
  promoItems: [],
  promoRotateDays: 5,
  shareReminderDays: 7,
  shareFreezeEnabled: false,
  shareFreezeDays: 30,
  shareMaxSkips: 2,
};

export async function getActivationSettings(): Promise<ActivationSettings> {
  const s = await SettingsModel.findOne()
    .select(Object.keys(ACTIVATION_DEFAULTS).join(" "))
    .lean() as Partial<ActivationSettings> | null;
  const out = { ...ACTIVATION_DEFAULTS };
  for (const k of Object.keys(ACTIVATION_DEFAULTS) as (keyof ActivationSettings)[]) {
    if (s && s[k] !== undefined && s[k] !== null) (out as any)[k] = s[k];
  }
  return out;
}

/** Mongo filter: profiles that are live now (no liveAt, or liveAt has passed). */
export function liveFilter(now = new Date()) {
  return { $or: [{ liveAt: null }, { liveAt: { $lte: now } }] };
}

/** Is this (approved) profile visible to other members yet? */
export function isLive(profile: { profileStatus?: string; liveAt?: Date | string | null } | null | undefined, now = new Date()) {
  if (!profile || profile.profileStatus !== "APPROVED") return false;
  return !profile.liveAt || new Date(profile.liveAt) <= now;
}

export type ActivationState = {
  ncsUserId?: string | null;
  ncsAt?: Date | null;
  followed?: string[];
  followedAt?: Date | null;
  sharedAt?: Date | null;
};

export function tasksDone(a: ActivationState | null | undefined) {
  return {
    ncs:    !!a?.ncsAt,
    follow: !!a?.followedAt,
    share:  !!a?.sharedAt,
  };
}

/**
 * When the profile goes live, given when it was submitted and which tasks are done.
 * Never later than the date already set (completing a task only brings it forward).
 */
export function computeLiveAt(
  submittedAt: Date,
  activation: ActivationState | null | undefined,
  s: ActivationSettings,
  current?: Date | null,
  now = new Date(),
): Date {
  const done = tasksDone(activation);
  let at = new Date(submittedAt.getTime() + s.activationDays * DAY_MS);
  if (done.ncs) at = new Date(Math.min(at.getTime(), submittedAt.getTime() + s.activationNcsDays * DAY_MS));
  if (done.ncs && done.follow && done.share) {
    at = new Date(Math.min(at.getTime(), now.getTime() + s.activationAllDoneDays * DAY_MS));
  }
  if (current) at = new Date(Math.min(at.getTime(), new Date(current).getTime()));
  return at;
}

const same = (a?: string | null, b?: string | null) => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

/**
 * The poster / video to share right now — the list rotates every promoRotateDays.
 * With a state / language, only posters for that state (or every state) and that
 * language (or every language) are used; if none match, all posters are used.
 */
export function currentPromo(
  s: ActivationSettings,
  now = new Date(),
  pick: { state?: string | null; language?: string | null } = {},
): (PromoItem & { index: number; nextChangeAt: Date }) | null {
  const all = (s.promoItems ?? []).filter((p) => p?.mediaUrl || p?.title);
  const matching = all.filter((p) =>
    (!p.state || !pick.state || same(p.state, pick.state)) &&
    (!p.language || !pick.language || same(p.language, pick.language)));
  const items = matching.length ? matching : all;
  if (!items.length) return null;
  const period = Math.max(1, s.promoRotateDays) * DAY_MS;
  const slot = Math.floor(now.getTime() / period);
  const index = slot % items.length;
  return { ...items[index], index, nextChangeAt: new Date((slot + 1) * period) };
}

/**
 * Is a share due now (live members, every shareReminderDays)? A skip postpones
 * the reminder by another shareReminderDays (`snoozedUntil`).
 */
export function shareDue(
  shareClockFrom: Date | string | null | undefined,
  s: ActivationSettings,
  now = new Date(),
  snoozedUntil?: Date | string | null,
) {
  if (snoozedUntil && new Date(snoozedUntil) > now) return false;
  if (!shareClockFrom) return true;
  return now.getTime() - new Date(shareClockFrom).getTime() >= s.shareReminderDays * DAY_MS;
}

/** When the profile auto-freezes if no share is made (null while auto-freeze is off). */
export function freezeDate(shareClockFrom: Date | string | null | undefined, s: ActivationSettings) {
  if (!shareClockFrom || !s.shareFreezeEnabled) return null;
  return new Date(new Date(shareClockFrom).getTime() + s.shareFreezeDays * DAY_MS);
}
