/**
 * POST /api/favorites/move-to-payment
 *
 * Body: { favoriteIds: string[] }  — array of favorite document IDs to move
 *
 * Rules:
 *  - Each favorite must belong to the current user
 *  - Profile (bride) must NOT be frozen / auto-frozen
 *  - If paymentLock already active & not expired → 409
 *  - Sets movedToPayment=true, paymentLockExpiresAt = now + paymentLockDays (admin setting, default 3),
 *    status = PAYMENT_LOCKED
 *  - If not paid within the lock window, the favorite is NEVER deleted — it simply
 *    reverts to an unpaid/selectable state (see GET /api/favorites) so the groom
 *    can retry "Move to Payment" any time.
 *  - Returns total amount due (based on familyClass of each bride)
 */
import { getSession } from "@/lib/session";
import { blockedIds } from "@/lib/blocks";
import { connectToDatabase } from "@/lib/mongodb";
import { UserModel, ProfileModel, FavoriteModel, SettingsModel } from "@/lib/models";
import { addDays } from "@/lib/cardGenerator";
import { getPaymentAmounts } from "@/lib/paymentSettings";
import { isLive } from "@/lib/activation";

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { favoriteIds } = await req.json() as { favoriteIds: string[] };
    if (!Array.isArray(favoriteIds) || !favoriteIds.length) {
      return Response.json({ error: "favoriteIds array is required" }, { status: 400 });
    }

    await connectToDatabase();

    // Only members whose own profile is live can favourite / pay (Dashboard tasks)
    const ownProfile = await ProfileModel.findOne({ userId: session.user.id }).select("profileStatus liveAt").lean() as any;
    if (!isLive(ownProfile)) {
      return Response.json(
        { error: "Complete the steps on your Dashboard to make your profile live first.", activationRequired: true },
        { status: 403 },
      );
    }

    // Block suspended / banned accounts
    const groomUser = await UserModel.findById(session.user.id).select("status").lean() as any;
    if (!groomUser || groomUser.status !== "ACTIVE") {
      return Response.json(
        { error: "Your account is not active. Contact support for assistance." },
        { status: 403 },
      );
    }

    // Load favorites owned by this user
    const favs = await FavoriteModel.find({
      _id: { $in: favoriteIds },
      userId: session.user.id,
    }).lean() as any[];

    if (!favs.length) {
      return Response.json({ error: "No matching favorites found" }, { status: 404 });
    }

    const errors: string[] = [];
    const toProcess: any[] = [];
    const now = new Date();

    // Load target users + profiles for validation
    const targetUserIds = favs.map((f: any) => f.favoriteUserId);
    const [targetUsers, targetProfiles] = await Promise.all([
      UserModel.find({ _id: { $in: targetUserIds } }).lean() as Promise<any[]>,
      ProfileModel.find({ userId: { $in: targetUserIds } }).lean() as Promise<any[]>,
    ]);
    const userMap = Object.fromEntries(targetUsers.map((u: any) => [String(u._id), u]));
    const profileMap = Object.fromEntries(targetProfiles.map((p: any) => [String(p.userId), p]));

    const blocked = new Set(await blockedIds(session.user.id));
    for (const fav of favs) {
      const uid = String(fav.favoriteUserId);
      const u = userMap[uid];
      const p = profileMap[uid];

      if (!u || !p) { errors.push(`Profile ${uid} not found`); continue; }
      if (u.isFrozen || u.isAutoFrozen || p.isFrozen || p.isAutoFrozen || blocked.has(uid)) {
        errors.push(`${u.profileId ?? uid} profile is inactive`);
        continue;
      }
      if (fav.firstPaidAt) {
        errors.push(`${u.profileId ?? uid} is already paid`);
        continue;
      }
      // If lock still active — skip
      if (fav.movedToPayment && fav.paymentLockExpiresAt && new Date(fav.paymentLockExpiresAt) > now) {
        errors.push(`${u.profileId ?? uid} is already in Initial Payment`);
        continue;
      }
      toProcess.push({ fav, familyClass: u.familyClass ?? p.familyClass ?? "MC" });
    }

    if (!toProcess.length) {
      return Response.json({ error: "No profiles can be moved", details: errors }, { status: 400 });
    }

    // Payment lock window — admin-configurable (Settings → paymentLockDays)
    const settings = await SettingsModel.findOne().select("paymentLockDays").lean() as any;
    const lockDays = settings?.paymentLockDays ?? 3;

    const expiresAt = addDays(now, lockDays);
    const ids = toProcess.map((x) => x.fav._id);

    await FavoriteModel.updateMany(
      { _id: { $in: ids } },
      {
        $set: {
          movedToPayment:       true,
          movedToPaymentAt:     now,
          paymentLockExpiresAt: expiresAt,
          status:               "PAYMENT_LOCKED",
        },
      },
    );

    // Calculate total due
    const firstPaymentAmounts = await getPaymentAmounts("FIRST_PAYMENT");
    let totalAmount = 0;
    const breakdown: { profileId: string; familyClass: string; amount: number }[] = [];
    for (const { fav, familyClass } of toProcess) {
      const uid = String(fav.favoriteUserId);
      const u = userMap[uid];
      const amount = firstPaymentAmounts[familyClass] ?? 500;
      totalAmount += amount;
      breakdown.push({
        profileId: u?.profileId ?? uid,
        familyClass,
        amount,
      });
    }

    return Response.json({
      ok: true,
      movedCount:   toProcess.length,
      totalAmount,
      breakdown,
      expiresAt,
      errors: errors.length ? errors : undefined,
    });
  } catch (error) {
    console.error("POST /api/favorites/move-to-payment error:", error);
    return Response.json({ error: "Server error" }, { status: 500 });
  }
}

/**
 * DELETE /api/favorites/move-to-payment
 *
 * Body: { favoriteId: string } — takes an unpaid profile back out of the
 * Initial Payment list; it returns to Favourites as an ordinary favourite.
 */
export async function DELETE(req: Request) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { favoriteId } = await req.json() as { favoriteId?: string };
    if (!favoriteId) {
      return Response.json({ error: "favoriteId is required" }, { status: 400 });
    }

    await connectToDatabase();

    const result = await FavoriteModel.updateOne(
      { _id: favoriteId, userId: session.user.id, firstPaidAt: null },
      {
        $set:   { movedToPayment: false, status: "ACTIVE" },
        $unset: { movedToPaymentAt: "", paymentLockExpiresAt: "" },
      },
    );
    if (!result.matchedCount) {
      return Response.json({ error: "Profile not found or already paid" }, { status: 404 });
    }
    return Response.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/favorites/move-to-payment error:", error);
    return Response.json({ error: "Server error" }, { status: 500 });
  }
}
