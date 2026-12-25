import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { isBlocked } from "@/lib/blocks";
import { connectToDatabase } from "@/lib/mongodb";
import { ConversationModel } from "@/lib/models";
import { toObjectId } from "@/lib/mongoUtils";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const otherUserId = String(body.otherUserId || "");
  if (!otherUserId) {
    return NextResponse.json({ message: "otherUserId is required" }, { status: 400 });
  }

  const selfId = toObjectId(session.user.id);
  const otherId = toObjectId(otherUserId);
  if (!selfId || !otherId) return NextResponse.json({ message: "Invalid user ID" }, { status: 400 });

  const [a, b] = [String(selfId), String(otherId)].sort();
  await connectToDatabase();
  if (await isBlocked(selfId, otherId)) {
    return NextResponse.json({ message: "This profile is not available" }, { status: 403 });
  }
  const conversation = await ConversationModel.findOneAndUpdate(
    { participantAId: toObjectId(a), participantBId: toObjectId(b) },
    { $setOnInsert: { participantAId: toObjectId(a), participantBId: toObjectId(b) } },
    { upsert: true, new: true },
  ).lean();

  return NextResponse.json({ conversation });
}
