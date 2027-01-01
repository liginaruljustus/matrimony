/** POST /api/mobile/push-token { token } — where to send this phone's alerts; null stops them. */
import { getSession, setPushToken } from "@/lib/session";

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session?.user?.id) return Response.json({ error: "Unauthorized" }, { status: 401 });
    const token = (await req.json().catch(() => null))?.token;
    if (token !== null && !(typeof token === "string" && /^Expo(nent)?PushToken\[[\w:-]{1,200}\]$/.test(token))) {
      return Response.json({ error: "Invalid token" }, { status: 400 });
    }
    await setPushToken(token);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("POST /api/mobile/push-token error:", error);
    return Response.json({ error: "Server error. Please try again." }, { status: 500 });
  }
}
