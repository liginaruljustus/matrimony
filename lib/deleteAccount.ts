/**
 * A member permanently deletes their own account (required by the app stores).
 *
 * Erased: profile, photos, messages, notifications, sign-ins, blocks, unpaid
 * favourites, and the name, email and phone on the account.
 * Kept: payments and the favourites they belong to, reports and the Profile ID,
 * for accounts and disputes. The empty account stays as INACTIVE + frozen, which
 * every screen already treats as "no longer available" and stops new payments.
 */
import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { cloudinary } from "@/lib/cloudinary";
import {
  BlockModel, ConversationModel, FavoriteModel, InterestModel, MessageModel, MobileLoginFailureModel,
  MobileSessionModel, NotificationModel, PaymentModel, ProfileEditRequestModel, ProfileModel, ShareProofModel, UserModel,
} from "@/lib/models";

/** Our own Cloudinary image → its public ID; null for any other address. */
function cloudinaryId(url: unknown): string | null {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  if (typeof url !== "string" || !cloud) return null;
  const prefix = `https://res.cloudinary.com/${cloud}/image/upload/`;
  if (!url.startsWith(prefix)) return null;
  const id = url.slice(prefix.length).match(/^(?:v\d+\/)?(regin_matrimony\/.+)\.\w+$/)?.[1];
  return id ? decodeURIComponent(id) : null;
}

export async function deleteAccount(user: any) {
  const userId = user._id;
  const now = new Date();

  // Close the account first: if a later step fails, nobody can see or use it
  await UserModel.updateOne({ _id: userId }, {
    $set: {
      status: "INACTIVE", isFrozen: true, frozenAt: now,
      name: "Deleted member",
      email: `deleted-${userId}@deleted.invalid`,
      passwordHash: await bcrypt.hash(randomBytes(32).toString("hex"), 10),
    },
    $unset: { phone: "", image: "", religion: "", verificationDocuments: "", notes: "", emailLog: "" },
  });
  await MobileSessionModel.deleteMany({ userId });

  const [profile, shares, conversations] = await Promise.all([
    ProfileModel.findOne({ userId }).select("photos").lean() as Promise<any>,
    ShareProofModel.find({ userId }).select("screenshotUrl").lean() as Promise<any[]>,
    ConversationModel.find({ $or: [{ participantAId: userId }, { participantBId: userId }] }).select("_id").lean() as Promise<any[]>,
  ]);

  const images = [...(profile?.photos ?? []), ...shares.map((s) => s.screenshotUrl)]
    .map(cloudinaryId).filter((id): id is string => !!id);
  const results = await Promise.allSettled(
    images.map((id) => cloudinary.uploader.destroy(id, { resource_type: "image", invalidate: true })),
  );
  results.forEach((r, i) => {
    if (r.status === "rejected") console.error(`[deleteAccount] photo ${images[i]} was not deleted:`, r.reason);
  });

  const conversationIds = conversations.map((c) => c._id);
  await Promise.all([
    ProfileModel.deleteOne({ userId }),
    MessageModel.deleteMany({ conversationId: { $in: conversationIds } }),
    ConversationModel.deleteMany({ _id: { $in: conversationIds } }),
    InterestModel.deleteMany({ $or: [{ senderId: userId }, { receiverId: userId }] }),
    NotificationModel.deleteMany({ userId }),
    ProfileEditRequestModel.deleteMany({ userId }),
    ShareProofModel.deleteMany({ userId }),
    BlockModel.deleteMany({ $or: [{ blockerId: userId }, { blockedId: userId }] }),
    FavoriteModel.deleteMany({ $or: [{ userId }, { favoriteUserId: userId }], firstPaidAt: null }),
    PaymentModel.updateMany({ userId }, { $unset: { payerPhone: "" } }),
    MobileLoginFailureModel.deleteMany({ profileId: user.profileId }),
  ]);
}
