/**
 * GET /api/profiles/search
 * Groom search — returns MD cards of BRIDE profiles only.
 *
 * Rules enforced:
 *  - Only BRIDE profiles (profileType = BRIDE)
 *  - Only APPROVED profiles (profileStatus = APPROVED)
 *  - Frozen / auto-frozen profiles hidden
 *  - Newly uploaded first (createdAt DESC)
 *  - Filters: profileId, minAge, maxAge, caste, district, familyClass, religion
 */
import { getSession } from "@/lib/session";
import { blockedIds } from "@/lib/blocks";
import { connectToDatabase } from "@/lib/mongodb";
import { UserModel, ProfileModel } from "@/lib/models";
import { buildMDCard } from "@/lib/cardGenerator";
import { isLive, liveFilter } from "@/lib/activation";

/** Matches the text as typed: caste names contain brackets and dots. */
const contains = (text: string) => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");

export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectToDatabase();

    // Block suspended / banned accounts from browsing
    const groomUser = await UserModel.findById(session.user.id).select("status religion").lean() as any;
    if (!groomUser || groomUser.status !== "ACTIVE") {
      return Response.json(
        { error: "Your account is not active. Contact support for assistance." },
        { status: 403 },
      );
    }

    // Religion is stored on the Profile (required field), not the User — use it to
    // restrict matches to the same religion (e.g. a Christian groom sees only
    // Christian brides). Fall back to the User field if a profile isn't set yet.
    const groomProfile = await ProfileModel.findOne({ userId: session.user.id })
      .select("religion profileStatus liveAt").lean() as any;
    // Browsing opens once the member's own profile is live (Dashboard tasks)
    if (!isLive(groomProfile)) {
      return Response.json(
        { error: "Complete the steps on your Dashboard to make your profile live and start browsing.", activationRequired: true, liveAt: groomProfile?.liveAt ?? null },
        { status: 403 },
      );
    }
    const groomReligion = groomProfile?.religion ?? groomUser.religion ?? null;

    const { searchParams } = new URL(req.url);
    const familyClass     = searchParams.get("familyClass") ?? "";
    const profileIdFilter = searchParams.get("profileId")   ?? "";
    const minAge          = searchParams.get("minAge")  ? Number(searchParams.get("minAge"))  : null;
    const maxAge          = searchParams.get("maxAge")  ? Number(searchParams.get("maxAge"))  : null;
    const caste           = searchParams.get("caste")         ?? "";
    const state           = searchParams.get("state")         ?? "";
    const district        = searchParams.get("district")      ?? "";
    const nakshatra       = searchParams.get("nakshatra")     ?? "";
    const maritalStatus   = searchParams.get("maritalStatus") ?? "";
    const minHeight       = Number(searchParams.get("minHeight") ?? 0);
    const maxHeight       = Number(searchParams.get("maxHeight") ?? 0);
    const complexion      = searchParams.get("complexion")    ?? "";
    const page            = Number(searchParams.get("page") ?? 1);
    const limit           = 20;

    // Build profile query
    const profileQuery: any = {
      profileType:  "BRIDE",
      profileStatus:"APPROVED",
      isFrozen:     { $ne: true },
      isAutoFrozen: { $ne: true },
    };

    if (minAge !== null || maxAge !== null) {
      profileQuery.age = {};
      if (minAge !== null) profileQuery.age.$gte = minAge;
      if (maxAge !== null) profileQuery.age.$lte = maxAge;
    }
    if (caste)    profileQuery.caste = contains(caste);
    if (state)    profileQuery.state = state;
    // Only profiles that are live now
    profileQuery.$and = [liveFilter(), { userId: { $nin: await blockedIds(session.user.id) } }];
    if (district) profileQuery.$or = [
      { nativeDistrict: contains(district) },
      { location:       contains(district) },
    ];
    // Auto-restrict by groom's religion — only show brides of the same religion
    if (groomReligion) {
      profileQuery.religion = groomReligion;
    }
    if (familyClass)     profileQuery.familyClass   = familyClass;
    if (nakshatra)       profileQuery.nakshatra     = contains(nakshatra);
    if (maritalStatus)   profileQuery.maritalStatus = maritalStatus;
    if (complexion)      profileQuery.complexion    = contains(complexion);
    if (minHeight || maxHeight) {
      profileQuery.height = {};
      if (minHeight) profileQuery.height.$gte = minHeight;
      if (maxHeight) profileQuery.height.$lte = maxHeight;
    }

    // If searching by profile ID — find the user first
    if (profileIdFilter) {
      const matchedUser = await UserModel.findOne({ profileId: contains(profileIdFilter) }).lean() as any;
      if (matchedUser) {
        profileQuery.userId = matchedUser._id;
      } else {
        return Response.json({ profiles: [], total: 0 });
      }
    }

    const [profiles, total] = await Promise.all([
      ProfileModel.find(profileQuery)
        .sort({ createdAt: -1 }) // newest first
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      ProfileModel.countDocuments(profileQuery),
    ]);

    // Build MD cards
    const userIds = profiles.map((p: any) => p.userId);
    const users = await UserModel.find({ _id: { $in: userIds } }).lean() as any[];
    const userMap = Object.fromEntries(users.map((u) => [String(u._id), u]));

    // Filter out frozen users (double-check at user level)
    const mdCards = profiles
      .filter((p: any) => {
        const u = userMap[String(p.userId)];
        return u && !u.isFrozen && !u.isAutoFrozen;
      })
      .map((p: any) => {
        const u = userMap[String(p.userId)];
        return {
          _id:       String(p._id),
          userId:    String(p.userId),
          createdAt: p.createdAt,
          ...buildMDCard(u, p),
          // Browsing is by Profile ID only: the name and photo stay on the server
          name:      "",
          photo:     undefined,
        };
      });

    return Response.json({ profiles: mdCards, total, page, limit });
  } catch (error) {
    console.error("Profile search error:", error);
    return Response.json({ error: "Search failed" }, { status: 500 });
  }
}
