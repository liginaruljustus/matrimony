/**
 * POST /api/report { userId, reason, description? } — report a member.
 * Shows in Admin → Reports, which ranks urgency from words in the reason.
 */
import { z } from "zod";
import { getSession } from "@/lib/session";
import { connectToDatabase } from "@/lib/mongodb";
import { ProfileModel, ReportModel, UserModel } from "@/lib/models";
import { toObjectId } from "@/lib/mongoUtils";

const REASONS = {
  FAKE:          "Fake profile",
  HARASSMENT:    "Harassment or abuse",
  FRAUD:         "Fraud or scam",
  INAPPROPRIATE: "Inappropriate photo or details",
  OTHER:         "Other",
} as const;

const schema = z.object({
  userId: z.string(),
  reason: z.enum(Object.keys(REASONS) as [keyof typeof REASONS, ...(keyof typeof REASONS)[]]),
  description: z.string().trim().max(1000).optional(),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session?.user?.id || session.user.role === "ADMIN") {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    const parsed = schema.safeParse(await req.json().catch(() => null));
    const target = parsed.success ? toObjectId(parsed.data.userId) : null;
    if (!parsed.success || !target) {
      return Response.json({ error: "Choose a reason for the report." }, { status: 400 });
    }
    if (String(target) === session.user.id) {
      return Response.json({ error: "You can't report yourself" }, { status: 400 });
    }

    await connectToDatabase();
    if (!(await UserModel.exists({ _id: target, role: { $ne: "ADMIN" } }))) {
      return Response.json({ error: "Profile not found" }, { status: 404 });
    }
    const already = await ReportModel.exists({
      reporterId: session.user.id, reportedUserId: target, status: { $in: ["OPEN", "INVESTIGATING"] },
    });
    if (already) {
      return Response.json({ error: "You already reported this profile. Our team is looking into it." }, { status: 409 });
    }
    const profile = await ProfileModel.findOne({ userId: target }).select("_id").lean() as any;
    await ReportModel.create({
      reporterId:        session.user.id,
      reportedUserId:    target,
      reportedProfileId: profile?._id,
      reason:            REASONS[parsed.data.reason],
      description:       parsed.data.description,
    });
    return Response.json({ ok: true, message: "Thank you. Our team will check this profile." });
  } catch (error) {
    console.error("POST /api/report error:", error);
    return Response.json({ error: "Server error. Please try again." }, { status: 500 });
  }
}
