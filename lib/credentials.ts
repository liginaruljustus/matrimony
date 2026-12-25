import bcrypt from "bcryptjs";
import { connectToDatabase } from "@/lib/mongodb";
import { UserModel } from "@/lib/models";
import { runAutoFreezeIfDue } from "@/lib/autoFreeze";

/**
 * Sign-in check shared by the website (lib/auth.ts) and the mobile app
 * (/api/mobile/login). Returns the user, null when the ID or password is wrong,
 * or throws a code: PLEASE_USE_PROFILE_ID, ACCOUNT_SUSPENDED / _BANNED / _INACTIVE.
 */
export async function checkCredentials(profileId: string, password: string): Promise<any | null> {
  await connectToDatabase();

  const identifier = profileId.trim();
  const isEmail = identifier.includes("@");
  const user = await UserModel.findOne(
    isEmail ? { email: identifier.toLowerCase() } : { profileId: identifier.toUpperCase() },
  ).lean<any>();
  if (!user) return null;

  // Email sign-in is reserved for admins — every regular user has a
  // Profile ID from the moment they register and must use it.
  if (isEmail && user.role !== "ADMIN") {
    throw new Error("PLEASE_USE_PROFILE_ID");
  }

  // Block suspended / banned accounts before password check
  if (user.status && user.status !== "ACTIVE") {
    // Throw so NextAuth surfaces a specific error the login page can read
    throw new Error(
      user.status === "SUSPENDED"
        ? "ACCOUNT_SUSPENDED"
        : user.status === "BANNED"
        ? "ACCOUNT_BANNED"
        : "ACCOUNT_INACTIVE",
    );
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) return null;

  // Update lastActivity on login
  await UserModel.findByIdAndUpdate(user._id, { $set: { lastActivity: new Date(), lastLogin: new Date() } });
  await runAutoFreezeIfDue();

  return user;
}
