/**
 * POST /api/profile/self-edit — the member unlocks their own submitted profile
 * so they can edit it. Allowed once PROFILE_EDIT_GAP_DAYS have passed since
 * they last submitted; submitting again locks it and starts a new gap.
 */
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { ProfileModel } from "@/lib/models";
import { nextSelfEditDate, PROFILE_EDIT_GAP_DAYS } from "@/lib/profileEdit";

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.user.role === "ADMIN") {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  await connectToDatabase();

  const profile = await ProfileModel.findOne({ userId: session.user.id })
    .select("isLocked lockedAt approvalDate").lean() as any;
  if (!profile) return Response.json({ error: "Profile not found" }, { status: 404 });
  if (!profile.isLocked) return Response.json({ ok: true });

  const openFrom = nextSelfEditDate(profile)!;
  if (openFrom > new Date()) {
    return Response.json({
      error: `You can edit your profile once every ${PROFILE_EDIT_GAP_DAYS} days. Next edit: ${openFrom.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}.`,
      openFrom,
    }, { status: 403 });
  }

  // Only unlock if still locked with the same submission (no double unlock race)
  await ProfileModel.updateOne({ _id: profile._id, isLocked: true }, { $set: { isLocked: false } });
  return Response.json({ ok: true });
}
