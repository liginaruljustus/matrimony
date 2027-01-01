"use client";

import { pdf } from "@react-pdf/renderer";
import { PDF_DEFAULTS, ProfileDocument, adCardProfile, type PdfSettings } from "@/components/ProfileDocument";

export async function downloadProfilePDF(profile: any, user: any, pdfSettings?: Partial<PdfSettings>) {
  const cfg = { ...PDF_DEFAULTS, ...pdfSettings };
  const blob = await pdf(<ProfileDocument profile={profile} user={user} pdfSettings={cfg} />).toBlob();
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = cfg.adOnly
    ? `${user?.profileId ?? "profile"}-additional-details.pdf`
    : `${user?.name ?? "profile"}-lura-matrimony.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}

/** Download a groom/bride's Additional Details (AD card) as a PDF, photos included. */
export async function downloadADCardPDF(card: any) {
  await downloadProfilePDF(adCardProfile(card), { profileId: card.profileId }, { adOnly: true });
}
