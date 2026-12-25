/**
 * DELETE /api/account { password } — a member deletes their own account.
 * Permanent: see lib/deleteAccount.ts for what is erased and what is kept.
 */
import bcrypt from "bcryptjs";
import { getSession } from "@/lib/session";
import { connectToDatabase } from "@/lib/mongodb";
import { PaymentModel, UserModel } from "@/lib/models";
import { deleteAccount } from "@/lib/deleteAccount";

export async function DELETE(req: Request) {
  try {
    const session = await getSession();
    if (!session?.user?.id || session.user.role === "ADMIN") {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json().catch(() => null);
    if (typeof body?.password !== "string" || !body.password) {
      return Response.json({ error: "Enter your password to delete your account." }, { status: 400 });
    }

    await connectToDatabase();
    const user = await UserModel.findById(session.user.id).lean() as any;
    if (!user || user.role === "ADMIN" || (user.status ?? "ACTIVE") !== "ACTIVE") {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!(await bcrypt.compare(body.password, user.passwordHash))) {
      return Response.json({ error: "Incorrect password" }, { status: 403 });
    }
    // Money sent but not checked yet: settle it before the account goes
    if (await PaymentModel.exists({ userId: user._id, approvalStatus: "PENDING_ADMIN_REVIEW" })) {
      return Response.json(
        { error: "You have a payment being checked. Please delete your account after it is approved or rejected." },
        { status: 409 },
      );
    }
    await deleteAccount(user);
    return Response.json({ ok: true, message: "Your account has been deleted." });
  } catch (error) {
    console.error("DELETE /api/account error:", error);
    return Response.json({ error: "Server error. Please try again." }, { status: 500 });
  }
}
