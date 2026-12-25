/**
 * GET /api/inbox
 *
 * Groom's inbox — AD cards of brides who ACCEPTED his proposal, for which the
 * 1st payment was approved (manually by admin, or automatically via the SLA
 * fallback — see lib/paymentApproval.ts).
 *
 * Rules:
 *  - Only favorites where firstPaidAt is set AND payment approvalStatus=APPROVED
 *  - Shows AD card (additional details)
 *  - Profiles stay in the Inbox permanently (no expiry). The waiting period
 *    (inboxFrozenUntil) only delays the AD card; after it the groom can pay the Final Payment.
 *  - The bride's acceptance is shown immediately, even while
 *    the AD card is still locked, so the groom knows she has responded.
 *  - Recently paid first (firstPaidAt DESC)
 */
import { getSession } from "@/lib/session";
import { blockedIds } from "@/lib/blocks";
import { connectToDatabase } from "@/lib/mongodb";
import { UserModel, ProfileModel, FavoriteModel, PaymentModel } from "@/lib/models";
import { buildADCard } from "@/lib/cardGenerator";
import { autoApproveDuePayments } from "@/lib/paymentApproval";
import { getPaymentAmounts } from "@/lib/paymentSettings";

export async function GET() {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectToDatabase();

    // SLA fallback — approve any 1st/2nd payments that have sat unreviewed
    // past the admin-configured window.
    await Promise.all([
      autoApproveDuePayments("FIRST_PAYMENT"),
      autoApproveDuePayments("SECOND_PAYMENT"),
    ]);

    // Get approved 1st-payment favorites
    const favs = await FavoriteModel.find({
      userId:      session.user.id,
      firstPaidAt: { $exists: true, $ne: null },
    }).sort({ firstPaidAt: -1 }).lean() as any[];

    if (!favs.length) return Response.json({ inbox: [] });

    // Only show those whose payment is admin-approved
    const paymentIds = favs.map((f: any) => f.firstPaymentId).filter(Boolean);
    const payments   = await PaymentModel.find({
      _id: { $in: paymentIds },
      approvalStatus: "APPROVED",
    }).lean() as any[];
    const approvedPaymentIds = new Set(payments.map((p: any) => String(p._id)));

    const approvedFavs = favs.filter((f: any) =>
      f.firstPaymentId && approvedPaymentIds.has(String(f.firstPaymentId)),
    );

    if (!approvedFavs.length) return Response.json({ inbox: [], pendingApproval: favs.length });

    // Fetch target users + profiles
    const targetUserIds = approvedFavs.map((f: any) => f.favoriteUserId);
    const [targetUsers, targetProfiles] = await Promise.all([
      UserModel.find({ _id: { $in: targetUserIds } }).lean() as Promise<any[]>,
      ProfileModel.find({ userId: { $in: targetUserIds } }).lean() as Promise<any[]>,
    ]);
    const userMap    = Object.fromEntries(targetUsers.map((u: any) => [String(u._id), u]));
    const profileMap = Object.fromEntries(targetProfiles.map((p: any) => [String(p.userId), p]));

    // Final Payments already approved — name + parents' names unlock with them
    const secondPaymentIds = approvedFavs.map((f: any) => f.secondPaymentId).filter(Boolean);
    const approvedSecond   = secondPaymentIds.length
      ? await PaymentModel.find({ _id: { $in: secondPaymentIds }, approvalStatus: "APPROVED" }).select("_id").lean() as any[]
      : [];
    const approvedSecondSet = new Set(approvedSecond.map((p: any) => String(p._id)));

    const blocked = new Set(await blockedIds(session.user.id));
    const now = new Date();
    const allItems = approvedFavs.map((fav: any) => {
      const uid = String(fav.favoriteUserId);
      const u   = userMap[uid];
      const p   = profileMap[uid];
      const inboxFrozen = fav.inboxFrozenUntil && new Date(fav.inboxFrozenUntil) > now;

      const isBrideFrozen = !!(u?.isFrozen || u?.isAutoFrozen || p?.isFrozen || p?.isAutoFrozen || blocked.has(uid));

      // AD details are LOCKED during the waiting period — only the
      // bride's Profile ID is shown. After the window ends (or once the
      // 2nd payment is made) the AD card becomes visible.
      const adLocked = !!inboxFrozen && !fav.secondPaidAt;

      // While the bride's profile is frozen her details are withheld — only her
      // Profile ID stays. They come back when she unfreezes. Contact details the
      // groom already unlocked with an approved Final Payment are not affected.
      const finalApproved = !!fav.secondPaymentId && approvedSecondSet.has(String(fav.secondPaymentId));
      const detailsHidden = isBrideFrozen && !finalApproved;

      return {
        favoriteId:       String(fav._id),
        favoriteUserId:   uid,
        firstPaidAt:      fav.firstPaidAt,
        inboxFrozenUntil: fav.inboxFrozenUntil ?? null,
        inboxFrozen,
        adLocked,
        brideProfileId:   u?.profileId ?? "",
        brideFamilyClass: u?.familyClass ?? p?.familyClass ?? "MC",
        secondPaidAt:     fav.secondPaidAt ?? null,
        // Bride's response is shown straight away, even during the waiting period.
        isAccepted:       fav.isAccepted ?? false,
        acceptedAt:       fav.acceptedAt ?? null,
        // Whether the bride's profile is currently frozen (she may have frozen after groom paid)
        isBrideFrozen,
        detailsHidden,
        // AD card is only served after the waiting period
        // The bride's name and her parents' names are contact-level details —
        // withheld until the Final Payment is approved.
        adCard:           !(u && p) || adLocked || detailsHidden
                            ? null
                            : finalApproved
                              ? buildADCard(u, p)
                              : { ...buildADCard(u, p), name: "", fatherName: undefined, motherName: undefined },
      };
    });

    // The Inbox lists only brides who have ACCEPTED the proposal. Paid profiles
    // still awaiting her response stay on the Favourites page.
    const inbox            = allItems.filter((i: any) => i.isAccepted);
    const awaitingResponse = allItems.length - inbox.length;

    const secondPaymentAmounts = await getPaymentAmounts("SECOND_PAYMENT");

    return Response.json({
      inbox,
      pendingApproval: favs.length - approvedFavs.length,
      awaitingResponse,
      secondPaymentAmounts,
    });
  } catch (error) {
    console.error("GET /api/inbox error:", error);
    return Response.json({ error: "Server error" }, { status: 500 });
  }
}
