/**
 * PUT /api/profile { profile, submit? }
 * Saves the member's own profile with the same rules as the website form.
 * submit: true submits it, which locks it. Read it with GET /api/user/profile.
 */
import { getSession } from "@/lib/session";
import { saveMatrimonyProfile } from "@/lib/saveProfile";

export async function PUT(req: Request) {
  try {
    const session = await getSession();
    if (!session?.user?.id || session.user.role === "ADMIN") {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json().catch(() => null);
    if (!body?.profile || typeof body.profile !== "object") {
      return Response.json({ error: "Profile details are missing" }, { status: 400 });
    }
    const result = await saveMatrimonyProfile(session.user.id, body.profile, body.submit === true);
    if (!result.ok) {
      const locked = "locked" in result && !!result.locked;
      return Response.json({ error: result.message, locked }, { status: locked ? 403 : 400 });
    }
    return Response.json(result);
  } catch (error) {
    console.error("PUT /api/profile error:", error);
    return Response.json({ error: "Server error. Please try again." }, { status: 500 });
  }
}
