"use client";

import {
  Document, Page, View, Text, StyleSheet, Font, Image,
  pdf,
} from "@react-pdf/renderer";
import { religionLabel } from "@/lib/religions";
import { manglikLabel } from "@/lib/astroData";

// ── Styles ──────────────────────────────────────────────────────────────────

const MAROON  = "#7a1f2b";
const GOLD    = "#d4af37";
const NEUTRAL = "#374151";
const LIGHT   = "#f9f5f0";
const BORDER  = "#e5e7eb";

const styles = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    backgroundColor: "#ffffff",
    paddingHorizontal: 28,
    paddingTop: 14,
    paddingBottom: 34,
  },

  // ── Header band ────────────────────────────────────────────────────────────
  header: {
    backgroundColor: MAROON,
    marginHorizontal: -28,
    marginTop: -14,
    padding: "14 28 12 28",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerInfo: {
    flex: 1,
  },
  headerName: {
    fontSize: 18,
    color: "#ffffff",
    fontFamily: "Helvetica-Bold",
    marginBottom: 2,
  },
  headerSub: {
    fontSize: 8.5,
    color: GOLD,
    marginBottom: 1,
  },
  headerBadge: {
    marginTop: 4,
    backgroundColor: GOLD,
    borderRadius: 9,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    alignSelf: "flex-start",
  },
  headerBadgeText: {
    fontSize: 7.5,
    color: MAROON,
    fontFamily: "Helvetica-Bold",
  },

  // ── Gold divider under header ───────────────────────────────────────────────
  goldBar: {
    height: 3,
    backgroundColor: GOLD,
    marginHorizontal: -28,
  },

  // ── Body ───────────────────────────────────────────────────────────────────
  body: {
    paddingTop: 10,
  },

  // ── Section ────────────────────────────────────────────────────────────────
  section: {
    marginBottom: 7,
  },
  sectionTitle: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: MAROON,
    textTransform: "uppercase",
    letterSpacing: 0.75,
    borderBottom: `1 solid ${MAROON}`,
    paddingBottom: 2,
    marginBottom: 5,
  },

  // ── Three-column grid inside a section ─────────────────────────────────────
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 0,
  },
  fieldBox: {
    width: "33.33%",
    paddingRight: 6,
    marginBottom: 5,
  },
  fieldLabel: {
    fontSize: 6.5,
    color: "#9ca3af",
    marginBottom: 1,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  fieldValue: {
    fontSize: 8.5,
    color: NEUTRAL,
    fontFamily: "Helvetica",
  },
  fieldValueBold: {
    fontSize: 8.5,
    color: NEUTRAL,
    fontFamily: "Helvetica-Bold",
  },

  // ── Full-width text block ─────────────────────────────────────────────────
  fullWidth: {
    width: "100%",
    marginBottom: 5,
  },
  blockText: {
    fontSize: 8.5,
    color: NEUTRAL,
    lineHeight: 1.35,
  },

  // ── Repeating page header band (matches footer design) ─────────────────────
  photoPage: {
    fontFamily: "Helvetica",
    backgroundColor: "#ffffff",
    paddingHorizontal: 28,
    paddingTop: 58,
    paddingBottom: 50,
  },
  pageHeaderBand: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 34,
    backgroundColor: MAROON,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 28,
  },
  pageHeaderBrand: {
    fontSize: 10,
    color: GOLD,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 1.5,
  },
  pageHeaderTitle: {
    fontSize: 8,
    color: "#ffffff",
  },
  pageHeaderGold: {
    position: "absolute",
    top: 34,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: GOLD,
  },
  mainPhotoFrame: {
    width: "100%",
    height: 480,
    border: `1 solid ${BORDER}`,
    borderRadius: 8,
    backgroundColor: LIGHT,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
    overflow: "hidden",
  },
  mainPhoto: {
    width: "100%",
    height: 478,
    objectFit: "contain",
  },
  photoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  gridPhotoFrame: {
    width: "48.5%",
    height: 220,
    border: `1 solid ${BORDER}`,
    borderRadius: 8,
    backgroundColor: LIGHT,
    marginBottom: 10,
    overflow: "hidden",
  },
  gridPhoto: {
    width: "100%",
    height: 218,
    objectFit: "contain",
  },

  // ── Footer ─────────────────────────────────────────────────────────────────
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 36,
    backgroundColor: LIGHT,
    borderTop: `1 solid ${BORDER}`,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 28,
  },
  footerText: {
    fontSize: 8,
    color: "#9ca3af",
  },
  footerBrand: {
    fontSize: 8,
    color: MAROON,
    fontFamily: "Helvetica-Bold",
  },
});

// ── Helpers ─────────────────────────────────────────────────────────────────

const fmt  = (v: any) => (v !== null && v !== undefined && v !== "" ? String(v) : "—");
const fmtH = (v: any) => (v ? `${v} cm` : "—");
const fmtW = (v: any) => (v ? `${v} kg` : "—");
const fmtI = (v: any) => (v != null && v !== "" ? `Rs. ${Number(v).toLocaleString("en-IN")}/month` : "—");
/** "2 (1 married)" — siblings total with the married count. */
const fmtSib = (total: any, married: any) =>
  total == null || total === "" ? "—" : `${total} (${married ?? 0} married)`;
const fmtFS = (v: any) =>
  v === "MC" ? "Middle Class" : v === "UC" ? "Upper Class" : v === "EC" ? "Elite Class" : fmt(v);
const fmtDOB = (v: any) => {
  if (!v) return "—";
  try {
    return new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  } catch { return fmt(v); }
};

const STATUS_LABEL: Record<string, string> = {
  APPROVED: "Approved",
  PENDING_APPROVAL: "Pending Approval",
  DRAFT: "Draft",
  REJECTED: "Rejected",
  FLAGGED: "Flagged",
};

// ── Field component ──────────────────────────────────────────────────────────

function Field({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={styles.fieldBox}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={bold ? styles.fieldValueBold : styles.fieldValue}>{value}</Text>
    </View>
  );
}

// ── PDF settings type ────────────────────────────────────────────────────────

export type PdfSettings = {
  pdfCompanyName: string;
  pdfFooterText: string;
  pdfShowContactDetails: boolean;
  pdfShowAstrology: boolean;
  /** Additional-Details (AD) export: omit date of birth, address, contact and bio. */
  adOnly?: boolean;
};

const PDF_DEFAULTS: PdfSettings = {
  pdfCompanyName: "Lura Matrimony",
  pdfFooterText: "Confidential — For Family Use Only",
  pdfShowContactDetails: true,
  pdfShowAstrology: true,
};

// ── PDF Document ─────────────────────────────────────────────────────────────

function ProfileDocument({ profile, user, pdfSettings }: { profile: any; user: any; pdfSettings: PdfSettings }) {
  const p = profile ?? {};
  const cfg        = pdfSettings;
  const profileId  = user?.profileId ?? "—";
  // The Additional-Details export is anonymous: it can be forwarded, so it never
  // carries the person's name — the Profile ID is the heading instead.
  const name       = cfg.adOnly ? profileId : (user?.name ?? p.name ?? "Profile");
  const status     = cfg.adOnly ? "Additional Details" : (STATUS_LABEL[p.profileStatus] ?? "Draft");
  const initial    = name.charAt(0).toUpperCase();
  const photos: string[] = Array.isArray(p.photos) ? p.photos : [];
  const mainPhoto  = photos[0];

  return (
    <Document title={`${name} — ${cfg.pdfCompanyName} Profile`} author={cfg.pdfCompanyName}>
      <Page size="A4" style={styles.page}>

        {/* ── Header (Page 1: Personal Details & Biodata) ─────────────── */}
        <View style={styles.header}>
          <View style={styles.headerInfo}>
            <Text style={styles.headerName}>{name}</Text>
            <Text style={styles.headerSub}>
              {cfg.adOnly ? "Additional Details" : `Profile ID: ${profileId}`}
              {p.age ? `  ·  ${p.age} yrs` : ""}
              {p.gender ? `  ·  ${p.gender === "MALE" ? "Groom" : "Bride"}` : ""}
              {p.religion ? `  ·  ${religionLabel(p.religion)}` : ""}
              {p.caste ? `  ·  ${p.caste}` : ""}
            </Text>
          </View>
          <View style={styles.headerBadge}>
            <Text style={styles.headerBadgeText}>{status.toUpperCase()}</Text>
          </View>
        </View>
        <View style={styles.goldBar} />

        {/* ── Body ────────────────────────────────────────────────────── */}
        <View style={styles.body}>

          {/* Personal */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Personal Details</Text>
            <View style={styles.grid}>
              {!cfg.adOnly && <Field label="Date of Birth" value={fmtDOB(p.dateOfBirth)} />}
              <Field label="Age"               value={p.age ? `${p.age} years` : "—"} />
              <Field label="Gender"            value={p.gender === "MALE" ? "Male" : p.gender === "FEMALE" ? "Female" : fmt(p.gender)} />
              <Field label="Marital Status"    value={fmt(p.maritalStatus)} />
              <Field label="Height"            value={fmtH(p.height)} />
              <Field label="Weight"            value={fmtW(p.weight)} />
              <Field label="Complexion"        value={fmt(p.complexion)} />
              <Field label="Physically Challenged" value={p.physicallyChallenge != null ? (p.physicallyChallenge ? "Yes" : "No") : "—"} />
              <Field label="Religion"          value={fmt(religionLabel(p.religion))} />
              <Field label="Caste"             value={fmt(p.caste)} bold />
              <Field label="Sub-Caste"         value={fmt(p.subCaste)} />
              <Field label="Mother Tongue"     value={fmt(p.motherTongue)} />
            </View>
            {p.otherDetails && (
              <View style={styles.fullWidth}>
                <Text style={styles.fieldLabel}>Other Details</Text>
                <Text style={styles.blockText}>{p.otherDetails}</Text>
              </View>
            )}
          </View>

          {/* Location */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Location</Text>
            <View style={styles.grid}>
              <Field label="State"             value={fmt(p.state)} />
              <Field label="Native District"   value={fmt(p.nativeDistrict)} />
              <Field label="Place of Birth"    value={fmt(p.placeOfBirth)} />
              <Field label="Time of Birth"     value={fmt(p.timeOfBirth)} />
            </View>
            {!cfg.adOnly && p.address && (
              <View style={styles.fullWidth}>
                <Text style={styles.fieldLabel}>Address</Text>
                <Text style={styles.blockText}>{p.address}</Text>
              </View>
            )}
          </View>

          {/* Education & Career */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Education & Career</Text>
            <View style={styles.grid}>
              <Field label="Education"         value={fmt(p.education)} bold />
              <Field label="Current Job"       value={fmt(p.currentJob)} />
              <Field label="Monthly Income"    value={fmtI(p.monthlyIncome ?? p.income)} />
            </View>
          </View>

          {/* Astrology — controlled by pdfShowAstrology */}
          {cfg.pdfShowAstrology && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Astrological Details</Text>
              <View style={styles.grid}>
                <Field label="Rashi"             value={fmt(p.rashi)} />
                <Field label="Nakshatra"         value={fmt(p.nakshatra)} />
                <Field label="Lagnam"            value={fmt(p.lagnam)} />
                <Field label="Manglik"           value={fmt(manglikLabel(p.manglik))} />
              </View>
            </View>
          )}

          {/* Family */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Family Details</Text>
            <View style={styles.grid}>
              <Field label="Father's Name"        value={fmt(p.fatherName)} />
              <Field label="Father's Occupation"  value={fmt(p.fatherOccupation)} />
              <Field label="Mother's Name"        value={fmt(p.motherName)} />
              <Field label="Mother's Occupation"  value={fmt(p.motherOccupation)} />
              <Field label="Brothers"             value={fmtSib(p.totalBrothers, p.marriedBrothers)} />
              <Field label="Sisters"              value={fmtSib(p.totalSisters, p.marriedSisters)} />
              <Field label="Family Status"        value={fmtFS(p.familyStatus)} />
              <Field label="House Details"        value={fmt(p.houseDetails)} />
            </View>
          </View>

          {/* Contact — controlled by pdfShowContactDetails */}
          {cfg.pdfShowContactDetails && !cfg.adOnly && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Contact Person</Text>
              <View style={styles.grid}>
                <Field label="Contact Name"      value={fmt(p.contactPersonName)} />
                <Field label="Phone"             value={fmt(p.contactNumber)} />
                <Field label="WhatsApp"          value={fmt(p.whatsappNo)} />
              </View>
            </View>
          )}

          {/* Bio */}
          {((!cfg.adOnly && p.bio) || p.expectations) && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{cfg.adOnly ? "Partner Expectations" : "About & Expectations"}</Text>
              {!cfg.adOnly && p.bio && (
                <View style={{ marginBottom: 6 }}>
                  <Text style={styles.fieldLabel}>About Me</Text>
                  <Text style={styles.blockText}>{p.bio}</Text>
                </View>
              )}
              {p.expectations && (
                <View>
                  <Text style={styles.fieldLabel}>Partner Expectations</Text>
                  <Text style={styles.blockText}>{p.expectations}</Text>
                </View>
              )}
            </View>
          )}

        </View>

        {/* ── Footer ──────────────────────────────────────────────────── */}
        <View style={styles.footer} fixed>
          <Text style={styles.footerText}>
            Generated on {new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
          </Text>
          <Text style={styles.footerBrand}>{cfg.pdfCompanyName}</Text>
          <Text style={styles.footerText}>{cfg.pdfFooterText}</Text>
        </View>

      </Page>

      {/* ── Photos page — full uncropped photos ─────────────────────────── */}
      {photos.length > 0 && (
        <Page size="A4" style={styles.photoPage}>
          {/* Repeating header band — mirrors the footer design */}
          <View style={styles.pageHeaderBand} fixed>
            <Text style={styles.pageHeaderBrand}>{cfg.pdfCompanyName.toUpperCase()}</Text>
            <Text style={styles.pageHeaderTitle}>Photos — {cfg.adOnly ? profileId : `${name} (${profileId})`}</Text>
          </View>
          <View style={styles.pageHeaderGold} fixed />

          {/* Main photo, full size, no cropping */}
          <View style={styles.mainPhotoFrame}>
            {/* eslint-disable-next-line jsx-a11y/alt-text */}
            <Image src={photos[0]} style={styles.mainPhoto} />
          </View>

          {/* Additional photos in a 2-column grid */}
          {photos.length > 1 && (
            <View style={styles.photoGrid}>
              {photos.slice(1).map((photo, i) => (
                <View key={i} style={styles.gridPhotoFrame}>
                  {/* eslint-disable-next-line jsx-a11y/alt-text */}
                  <Image src={photo} style={styles.gridPhoto} />
                </View>
              ))}
            </View>
          )}

          {/* Footer */}
          <View style={styles.footer} fixed>
            <Text style={styles.footerText}>
              Generated on {new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
            </Text>
            <Text style={styles.footerBrand}>{cfg.pdfCompanyName}</Text>
            <Text style={styles.footerText}>{cfg.pdfFooterText}</Text>
          </View>
        </Page>
      )}
    </Document>
  );
}

// ── Download trigger ──────────────────────────────────────────────────────────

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

/**
 * Download a groom/bride's Additional Details (AD card) as a PDF, photos included.
 * Maps the AD card's field names onto the profile shape ProfileDocument expects.
 */
export async function downloadADCardPDF(card: any) {
  // Only what the Additional Details cover: never the name, address, phone or
  // email (those stay inside the Contacts tab), even after the Final Payment,
  // because the PDF can be forwarded to anyone.
  const profile: Record<string, any> = { ...card };
  for (const k of AD_PDF_EXCLUDED) delete profile[k];
  profile.nativeDistrict = card.district;
  profile.photos = card.photos?.length ? card.photos : card.photo ? [card.photo] : [];
  await downloadProfilePDF(profile, { profileId: card.profileId }, { adOnly: true });
}

const AD_PDF_EXCLUDED = [
  "name", "address", "dateOfBirth", "bio",
  "contactPersonName", "contactNumber", "whatsappNo", "email", "emailId",
];
