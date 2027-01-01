/**
 * Alerts on members' phones, sent through Expo's push service. They show on a
 * locked screen and pass through Expo and Google, so the text is general: no
 * names or Profile IDs. The full message is in the app's Notifications.
 */
import { MobileSessionModel } from "@/lib/models";

const PUSH_URL = process.env.EXPO_PUSH_URL || "https://exp.host/--/api/v2/push/send";

const TEXT: Record<string, string> = {
  PAYMENT_APPROVED:      "Your payment has been approved.",
  PAYMENT_REJECTED:      "Your payment could not be approved. Open the app to see why.",
  PROFILE_APPROVED:      "Your profile is approved.",
  PROFILE_REJECTED:      "Your profile needs a correction. Open the app to see why.",
  INTEREST_ACCEPTED:     "Your proposal was accepted.",
  NEW_PROPOSAL:          "You have a new proposal.",
  CONTACT_UNLOCKED:      "New contact details are open for you.",
  EDIT_REQUEST_RESOLVED: "There is an answer to your edit request.",
  SHARE_CONFIRMED:       "Your share has been confirmed. Thank you!",
  SHARE_REJECTED:        "Your share could not be confirmed. Please share again.",
};

/** Never throws: a failed alert must not stop the payment or reply behind it. */
export async function sendPush(notifications: { userId: unknown; type: string; link?: string | null }[]) {
  try {
    const wanted = notifications.filter((n) => TEXT[n.type]);
    if (!wanted.length) return;
    const phones = await MobileSessionModel.find({
      userId: { $in: wanted.map((n) => n.userId) }, pushToken: { $type: "string" }, expiresAt: { $gt: new Date() },
    }).select("userId pushToken").lean() as any[];

    const messages = wanted.flatMap((n) => phones
      .filter((p) => String(p.userId) === String(n.userId))
      .map((p) => ({ to: p.pushToken, title: "Lura Matrimony", body: TEXT[n.type], data: { link: n.link ?? null }, channelId: "default", priority: "high", sound: "default" })));

    for (let i = 0; i < messages.length; i += 100) {   // Expo takes 100 at a time
      const batch = messages.slice(i, i + 100);
      const res = await fetch(PUSH_URL, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(batch), signal: AbortSignal.timeout(5000), cache: "no-store",
      });
      if (!res.ok) throw new Error(`Expo push replied ${res.status}`);
      const tickets: any[] = (await res.json())?.data ?? [];
      // The app was removed from that phone
      const gone = batch.filter((_, j) => tickets[j]?.details?.error === "DeviceNotRegistered").map((m) => m.to);
      if (gone.length) await MobileSessionModel.updateMany({ pushToken: { $in: gone } }, { $unset: { pushToken: "" } });
    }
  } catch (error) {
    console.error("[push] alert not sent:", error);
  }
}
