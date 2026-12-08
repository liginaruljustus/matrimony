import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal/LegalPage";
import { getPublicSiteInfo } from "@/lib/siteInfo";

export const metadata: Metadata = { title: "About — Lura Matrimony" };
export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const { supportPhone } = await getPublicSiteInfo();
  return (
    <LegalPage
      title="About Lura"
      intro="Lura Matrimony is a matrimonial information center for Indians across the globe. We help families find suitable matches by state, district, age and caste, with privacy built in at every step."
      supportPhone={supportPhone}
    >
      <LegalSection title="Family first">
        <p>
          A marriage is a decision between two families. Lura is built around that:
          a proposal goes to the bride&apos;s family, and contact details are shared only when both
          families want to take the next step.
        </p>
      </LegalSection>

      <LegalSection title="Privacy at every step">
        <ul>
          <li>Profiles are browsed by Profile ID. Names, photos and contact details are not shown while browsing.</li>
          <li>A bride&apos;s family sees a groom&apos;s details only after he sends a proposal.</li>
          <li>Names and contact details are shared with both families only at the final step.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Search across India">
        <p>
          Families can search by State, District, Age and Caste — or browse all of India — to find
          suitable matches wherever they live.
        </p>
      </LegalSection>

      <LegalSection title="Free for brides">
        <p>
          Brides register, receive proposals and connect at no cost. Grooms pay a fee for each proposal;
          the amounts are shown on our <Link href="/#fees">home page</Link>.
        </p>
      </LegalSection>

      <LegalSection title="Safe online payments">
        <p>
          Grooms pay securely online through Razorpay — UPI, Google Pay, PhonePe, cards, net banking or
          wallets. The payment is confirmed instantly and the proposal moves forward straight away. We
          never ask for your card number, UPI PIN or OTP.
        </p>
      </LegalSection>

      <LegalSection title="A real team behind it">
        <p>
          Our team reviews new profiles and reports of false profiles, and you can reach us by phone or
          WhatsApp. See our <Link href="/contact">Contact</Link> page.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
