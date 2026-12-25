/**
 * GET    /api/block            — members I blocked
 * POST   /api/block { userId } — block a member (see lib/blocks.ts for what it does)
 * DELETE /api/block { userId } — unblock
 */
import { getSession } from "@/lib/session";
import { connectToDatabase } from "@/lib/mongodb";
import { BlockModel, UserModel } from "@/lib/models";
import { toObjectId } from "@/lib/mongoUtils";

async function memberId() {
  const session = await getSession();
  return session?.user?.id && session.user.role !== "ADMIN" ? session.user.id : null;
}
async function targetId(req: Request) {
  const body = await req.json().catch(() => null);
  return typeof body?.userId === "string" ? toObjectId(body.userId) : null;
}
const unauthorized = () => Response.json({ error: "Unauthorized" }, { status: 401 });
const serverError = (error: unknown) => {
  console.error("/api/block error:", error);
  return Response.json({ error: "Server error. Please try again." }, { status: 500 });
};

export async function GET() {
  try {
    const me = await memberId();
    if (!me) return unauthorized();
    await connectToDatabase();
    const rows = await BlockModel.find({ blockerId: me }).sort({ createdAt: -1 })
      .populate("blockedId", "profileId").lean() as any[];
    // Profile ID only: names stay behind the Final Payment
    return Response.json({
      blocked: rows.filter((r) => r.blockedId).map((r) => ({
        userId: String(r.blockedId._id), profileId: r.blockedId.profileId ?? "", blockedAt: r.createdAt,
      })),
    });
  } catch (error) { return serverError(error); }
}

export async function POST(req: Request) {
  try {
    const me = await memberId();
    if (!me) return unauthorized();
    const target = await targetId(req);
    if (!target) return Response.json({ error: "userId is required" }, { status: 400 });
    if (String(target) === me) return Response.json({ error: "You can't block yourself" }, { status: 400 });

    await connectToDatabase();
    if (!(await UserModel.exists({ _id: target, role: { $ne: "ADMIN" } }))) {
      return Response.json({ error: "Profile not found" }, { status: 404 });
    }
    const pair = { blockerId: me, blockedId: target };
    await BlockModel.updateOne(pair, { $setOnInsert: pair }, { upsert: true });
    return Response.json({ ok: true, message: "Profile blocked" });
  } catch (error) { return serverError(error); }
}

export async function DELETE(req: Request) {
  try {
    const me = await memberId();
    if (!me) return unauthorized();
    const target = await targetId(req);
    if (!target) return Response.json({ error: "userId is required" }, { status: 400 });
    await connectToDatabase();
    await BlockModel.deleteOne({ blockerId: me, blockedId: target });
    return Response.json({ ok: true, message: "Profile unblocked" });
  } catch (error) { return serverError(error); }
}
