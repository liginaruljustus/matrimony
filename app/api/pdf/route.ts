/**
 * The website's PDFs, made on the server for the phone app.
 *   GET /api/pdf               — the member's own profile
 *   GET /api/pdf?favorite=<id> — the other person's Additional Details
 */
import { renderToBuffer } from "@react-pdf/renderer";
import { PDF_DEFAULTS, ProfileDocument, adCardProfile } from "@/components/ProfileDocument";
import { getSession } from "@/lib/session";
import { GET as brideInbox } from "@/app/api/bride/inbox/route";
import { GET as groomInbox } from "@/app/api/inbox/route";
import { GET as pdfSettings } from "@/app/api/settings/pdf/route";
import { GET as ownProfile } from "@/app/api/user/profile/route";

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session?.user?.id) return fail("Unauthorized", 401);
    const favoriteId = new URL(req.url).searchParams.get("favorite");

    let doc;
    if (favoriteId) {
      // Taken from the inbox itself, so the PDF never holds more than it shows
      const res = await ((session.user as any).profileType === "BRIDE" ? brideInbox() : groomInbox());
      const item = ((await res.json()).inbox ?? []).find((i: any) => i.favoriteId === favoriteId);
      const card = item?.adCard ?? item?.mdCard;
      if (!card) return fail("These details are not available now.", 404);
      doc = ProfileDocument({ profile: adCardProfile(card), user: { profileId: card.profileId }, pdfSettings: { ...PDF_DEFAULTS, adOnly: true } });
    } else {
      const settings = await (await pdfSettings()).json();
      if (!settings.pdfDownloadEnabled) return fail("PDF download is turned off.", 403);
      const { profile, user } = await (await ownProfile(new Request(new URL("/api/user/profile", req.url)))).json();
      if (!profile) return fail("Please fill in your profile first.", 404);
      doc = ProfileDocument({ profile, user, pdfSettings: settings });
    }
    return new Response(new Uint8Array(await renderToBuffer(doc)), {
      headers: { "Content-Type": "application/pdf", "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("GET /api/pdf error:", error);
    return fail("Could not make the PDF. Please try again.", 500);
  }
}
