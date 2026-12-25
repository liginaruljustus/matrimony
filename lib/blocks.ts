/**
 * Members blocking each other. A block works both ways: neither sees the other
 * in browse, matches or profile pages, and there are no new favourites, payments,
 * proposals or messages between them. The blocked member is never told; the
 * profile just looks inactive. Contact details already paid for stay available.
 */
import { BlockModel } from "@/lib/models";

/** Everyone this member blocked, or who blocked them. */
export async function blockedIds(userId: unknown): Promise<string[]> {
  const rows = await BlockModel.find({ $or: [{ blockerId: userId }, { blockedId: userId }] })
    .select("blockerId blockedId").lean() as any[];
  return rows.map((r) => String(String(r.blockerId) === String(userId) ? r.blockedId : r.blockerId));
}

export async function isBlocked(a: unknown, b: unknown): Promise<boolean> {
  return !!(await BlockModel.exists({
    $or: [{ blockerId: a, blockedId: b }, { blockerId: b, blockedId: a }],
  }));
}
