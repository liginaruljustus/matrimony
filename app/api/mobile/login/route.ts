/**
 * POST /api/mobile/login { profileId, password, device? }
 * Mobile app sign-in. Returns a token the app sends on every request as
 * "Authorization: Bearer <token>" (see lib/session.ts).
 */
import { checkCredentials } from "@/lib/credentials";
import { connectToDatabase } from "@/lib/mongodb";
import { MobileLoginFailureModel } from "@/lib/models";
import { createMobileSession } from "@/lib/session";

const MAX_FAILURES = 10;   // per Profile ID in 15 minutes — passwords are short

const ACCOUNT_ERRORS: Record<string, string> = {
  PLEASE_USE_PROFILE_ID: "Please sign in with your Profile ID.",
  ACCOUNT_SUSPENDED:     "Your account is suspended. Please contact support.",
  ACCOUNT_BANNED:        "Your account is banned. Please contact support.",
  ACCOUNT_INACTIVE:      "Your account is not active. Please contact support.",
};

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const profileId = typeof body?.profileId === "string" ? body.profileId.trim().toUpperCase().slice(0, 100) : "";
  const password  = typeof body?.password === "string" ? body.password : "";
  if (!profileId || !password) {
    return Response.json({ error: "Enter your Profile ID and password.", code: "MISSING_FIELDS" }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const since = new Date(Date.now() - 15 * 60 * 1000);
    if (await MobileLoginFailureModel.countDocuments({ profileId, at: { $gt: since } }) >= MAX_FAILURES) {
      return Response.json({ error: "Too many attempts. Please try again in 15 minutes.", code: "TOO_MANY_ATTEMPTS" }, { status: 429 });
    }

    const user = await checkCredentials(profileId, password);
    if (!user) {
      await MobileLoginFailureModel.create({ profileId });
      return Response.json({ error: "Incorrect Profile ID or password.", code: "INVALID_CREDENTIALS" }, { status: 401 });
    }
    if (user.role === "ADMIN") {
      return Response.json({ error: "Admins sign in on the website.", code: "ADMIN_NOT_ALLOWED" }, { status: 403 });
    }

    await MobileLoginFailureModel.deleteMany({ profileId });
    const device = typeof body.device === "string" ? body.device.slice(0, 100) : undefined;
    const { token, expiresAt } = await createMobileSession(user._id, device);
    return Response.json({
      token,
      expiresAt,
      user: {
        id:          String(user._id),
        name:        user.name,
        profileId:   user.profileId,
        profileType: user.profileType ?? null,
        familyClass: user.familyClass ?? null,
      },
    });
  } catch (error: any) {
    const message = ACCOUNT_ERRORS[error?.message];
    if (message) return Response.json({ error: message, code: error.message }, { status: 403 });
    console.error("POST /api/mobile/login error:", error);
    return Response.json({ error: "Server error. Please try again.", code: "SERVER_ERROR" }, { status: 500 });
  }
}
