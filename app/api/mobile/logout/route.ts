/** POST /api/mobile/logout — signs out this phone. Safe to call twice. */
import { endMobileSession } from "@/lib/session";

export async function POST() {
  try {
    await endMobileSession();
    return Response.json({ ok: true });
  } catch (error) {
    console.error("POST /api/mobile/logout error:", error);
    return Response.json({ error: "Server error. Please try again." }, { status: 500 });
  }
}
