/**
 * Who is calling a member API: the website (NextAuth cookie) or the mobile app
 * ("Authorization: Bearer <token>" from /api/mobile/login). Both give the same
 * session shape, so routes don't need to know which one it is.
 */
import { createHash, randomBytes } from "crypto";
import { headers } from "next/headers";
import { getServerSession, type Session } from "next-auth";
import { authOptions } from "@/lib/auth";
import { runAutoFreezeIfDue } from "@/lib/autoFreeze";
import { connectToDatabase } from "@/lib/mongodb";
import { MobileSessionModel, UserModel } from "@/lib/models";

const DAY_MS = 24 * 3600 * 1000;
const SESSION_DAYS = 90;                      // counted from the last use
const ACTIVITY_INTERVAL_MS = 5 * 60 * 1000;   // same as the website

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const newExpiry = () => new Date(Date.now() + SESSION_DAYS * DAY_MS);

function bearerToken(): string | null {
  const value = headers().get("authorization");
  return value?.match(/^Bearer\s+(\S+)$/i)?.[1] ?? null;
}

export async function createMobileSession(userId: unknown, device?: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = newExpiry();
  await MobileSessionModel.create({ userId, tokenHash: hash(token), device, expiresAt });
  return { token, expiresAt };
}

/** Signs out the phone that made this request. */
export async function endMobileSession() {
  const token = bearerToken();
  if (!token) return;
  await connectToDatabase();
  await MobileSessionModel.deleteOne({ tokenHash: hash(token) });
}

/** Where to send this phone's alerts; null stops them. */
export async function setPushToken(pushToken: string | null) {
  const token = bearerToken();
  if (!token) return;
  await connectToDatabase();
  // A phone belongs to one member at a time: the last one who signed in
  if (pushToken) await MobileSessionModel.updateMany({ pushToken, tokenHash: { $ne: hash(token) } }, { $unset: { pushToken: "" } });
  await MobileSessionModel.updateOne({ tokenHash: hash(token) }, pushToken ? { $set: { pushToken } } : { $unset: { pushToken: "" } });
}

async function sessionFromToken(token: string): Promise<Session | null> {
  await connectToDatabase();
  const now = Date.now();
  const row = await MobileSessionModel.findOne({ tokenHash: hash(token), expiresAt: { $gt: new Date(now) } }).lean() as any;
  if (!row) return null;

  const user = await UserModel.findById(row.userId)
    .select("name email image role status profileType familyClass profileId lastActivity").lean() as any;
  // Suspended and banned members lose access at once; admins use the website only
  if (!user || (user.status ?? "ACTIVE") !== "ACTIVE" || user.role === "ADMIN") return null;

  if (now - new Date(user.lastActivity ?? 0).getTime() > ACTIVITY_INTERVAL_MS) {
    await UserModel.updateOne({ _id: user._id }, { $set: { lastActivity: new Date(now) } });
    await runAutoFreezeIfDue();
  }
  // Keep a phone in use signed in, writing at most once a day
  if (new Date(row.expiresAt).getTime() - now < (SESSION_DAYS - 1) * DAY_MS) {
    await MobileSessionModel.updateOne({ _id: row._id }, { $set: { expiresAt: newExpiry() } });
  }

  return {
    expires: new Date(row.expiresAt).toISOString(),
    user: {
      id:          String(user._id),
      name:        user.name,
      email:       user.email,
      image:       user.image ?? null,
      role:        user.role ?? "USER",
      status:      user.status ?? "ACTIVE",
      profileType: user.profileType ?? null,
      familyClass: user.familyClass ?? null,
      profileId:   user.profileId ?? null,
    },
  } as Session;
}

export async function getSession(): Promise<Session | null> {
  // An Authorization header means the app: never fall back to a cookie
  if (headers().has("authorization")) {
    const token = bearerToken();
    return token ? sessionFromToken(token) : null;
  }
  return getServerSession(authOptions);
}
