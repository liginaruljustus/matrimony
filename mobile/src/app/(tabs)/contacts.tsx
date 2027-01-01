import { useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { ListScreen, Photo } from "~/components/MemberCard";
import { SafetyActions } from "~/components/SafetyActions";
import { Card, Heading, Hint, LinkText, Notice } from "~/components/ui";
import { formatDate } from "~/lib/format";
import { useSession } from "~/lib/session";
import { t } from "~/lib/strings";
import { colors } from "~/lib/theme";
import { useLoad } from "~/lib/useLoad";

type Contact = {
  favoriteId: string; favoriteUserId: string; secondPaidAt: string; name: string; profileId: string; photo: string | null; fatherName: string | null; motherName: string | null;
  cdCard: { contactPersonName?: string; contactNumber?: string; whatsappNo?: string; email?: string; address?: string } | null;
};

export default function Contacts() {
  const { member } = useSession();
  const from = useLoad<{ contacts: Contact[]; pendingApproval?: number }>("/api/contact-details");
  const { contacts = [], pendingApproval = 0 } = from.data ?? {};
  return (
    <ListScreen title={t.contacts.title} from={from}>
      {pendingApproval ? <Notice tone="warning">{t.contacts.checking(pendingApproval)}</Notice> : null}
      {!contacts.length && <Notice>{member?.profileType === "BRIDE" ? t.contacts.emptyBride : t.contacts.emptyGroom}</Notice>}
      {contacts.map((c) => <ContactCard key={c.favoriteId} contact={c} />)}
    </ListScreen>
  );
}

/** WhatsApp links need the country code; older profiles saved only the 10 digits. */
const whatsappLink = (no: string) => { const d = no.replace(/\D/g, ""); return `https://wa.me/${d.length === 10 ? `91${d}` : d}`; };

function ContactCard({ contact: c }: { contact: Contact }) {
  const cd = c.cdCard;
  return (
    <Card>
      <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
        {c.photo ? <Photo source={c.photo} size={64} /> : null}
        <View style={{ flex: 1, gap: 4 }}>
          <Heading>{c.name}</Heading>
          <Text selectable style={{ fontSize: 14, fontWeight: "700", color: colors.primary }}>{c.profileId}</Text>
          <Hint>{t.contacts.openedOn(formatDate(c.secondPaidAt))}</Hint>
        </View>
      </View>
      {cd ? <View>
        <Row label={t.contacts.father} value={c.fatherName} />
        <Row label={t.contacts.mother} value={c.motherName} />
        <Row label={t.contacts.person} value={cd.contactPersonName} />
        <Row label={t.contacts.phone} value={cd.contactNumber} action={t.contacts.call} link={`tel:${cd.contactNumber?.replace(/[^\d+]/g, "")}`} />
        <Row label={t.contacts.whatsapp} value={cd.whatsappNo} action={t.contacts.message} link={whatsappLink(cd.whatsappNo ?? "")} />
        <Row label={t.contacts.email} value={cd.email} action={t.contacts.mail} link={`mailto:${cd.email}`} />
        <Row label={t.contacts.address} value={cd.address} />
      </View> : <Notice tone="warning">{t.contacts.none}</Notice>}
      <SafetyActions userId={c.favoriteUserId} profileId={c.profileId} onBlocked={() => {}} />
    </Card>
  );
}

function Row({ label, value, action, link }: { label: string; value?: string | null; action?: string; link?: string }) {
  const [copied, setCopied] = useState(false);
  if (!value) return null;
  return (
    <View style={s.row}>
      <Hint>{label}</Hint>
      <Text selectable style={s.value}>{value}</Text>
      {link && action ? (
        <View style={{ flexDirection: "row", gap: 24, paddingTop: 4 }}>
          <LinkText title={action} icon="external-link" onPress={() => void Linking.openURL(link).catch(() => {})} />
          <LinkText title={copied ? t.common.copied : t.common.copy} icon={copied ? "check" : "copy"} onPress={() => void Clipboard.setStringAsync(value).then(() => setCopied(true))} />
        </View>
      ) : null}
    </View>
  );
}
const s = StyleSheet.create({
  row: { gap: 2, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border },
  value: { fontSize: 16, fontWeight: "600", color: colors.text },
});
