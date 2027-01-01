/** Another member's card, and the pieces shown on it. */
import { useState, type ReactNode } from "react";
import { Modal, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView, type Edge } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { Feather } from "@expo/vector-icons";
import { formatArea } from "@/lib/districts";
import { religionLabel } from "@/lib/religions";
import { ProfileSections } from "~/components/Details";
import { Button, Card, Heading, Hint, LinkText, Loading, Notice, Screen, Title, type IconName } from "~/components/ui";
import { api, messageOf } from "~/lib/api";
import { optionLabel } from "~/lib/format";
import { t } from "~/lib/strings";
import { classColors, colors } from "~/lib/theme";

/** What the server sends about another member. It leaves out what isn't open yet. */
export type MemberInfo = {
  profileId: string; name?: string; age?: number; religion?: string; caste?: string; district?: string; state?: string;
  education?: string; maritalStatus?: string; familyClass?: string; photo?: string; photos?: string[];
} & Record<string, any>;

export function MemberCard({ member, children }: { member: MemberInfo; children?: ReactNode }) {
  return <Card><Summary member={member} />{children}</Card>;
}

export function Summary({ member }: { member: MemberInfo }) {
  const line = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(" · ");
  const rows: [IconName, string][] = [
    ["star", line(religionLabel(member.religion), member.caste)], ["map-pin", formatArea(member.district, member.state)], ["book", member.education ?? ""],
  ];
  const [bg, fg] = classColors[member.familyClass ?? ""] ?? [colors.disabled, colors.muted];
  return (
    <View style={{ gap: 6 }}>
      {member.name ? <Heading>{member.name}</Heading> : null}
      <View style={s.head}>
        <Text selectable style={s.id}>{member.profileId}</Text>
        {member.familyClass ? <View style={[s.class, { backgroundColor: bg }]}><Text style={{ fontSize: 12, fontWeight: "700", color: fg }}>{optionLabel("familyStatus", member.familyClass)}</Text></View> : null}
      </View>
      <Hint>{line(member.age ? t.profile.yrs(member.age) : "", optionLabel("maritalStatus", member.maritalStatus))}</Hint>
      {rows.map(([icon, text]) => text ? <View key={icon} style={s.row}><Feather name={icon} size={14} color={colors.primary} style={{ marginTop: 3 }} /><Text style={s.rowText}>{text}</Text></View> : null)}
    </View>
  );
}

/** Everything the server has opened about this member, hidden until asked for. */
export function MoreDetails({ member }: { member: MemberInfo }) {
  const [open, setOpen] = useState(false);
  return <>
    <LinkText title={open ? t.card.less : t.card.more} icon={open ? "chevron-up" : "chevron-down"} onPress={() => setOpen(!open)} />
    {open ? <ProfileSections plain values={{ ...member, nativeDistrict: member.district }} /> : null}
  </>;
}

/** Only the Profile ID, for a member whose profile is frozen or blocked. */
export const InactiveCard = ({ profileId }: { profileId: string }) => (
  <Card><Text selectable style={s.id}>{profileId}</Text><Notice tone="warning">{t.card.inactive}</Notice></Card>
);

/** Favourites can't be removed once added, as on the website. */
export function FavouriteButton({ userId, added, onAdded }: { userId: string; added: boolean; onAdded: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const add = async () => {
    setBusy(true);
    setError("");
    try { await api("/api/favorites", { method: "POST", body: { favoriteUserId: userId } }); onAdded(); } catch (e) { setError(messageOf(e)); } finally { setBusy(false); }
  };
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <Button title={added ? t.card.added : t.card.add} icon={added ? "check" : "heart"} variant="outline" busy={busy} disabled={added} onPress={() => void add()} />
      {error ? <Notice tone="error">{error}</Notice> : null}
    </View>
  );
}

/** A photo that opens full screen. */
export function Photo({ source, size = 84 }: { source: string; size?: number }) {
  const [open, setOpen] = useState(false);
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={t.card.viewPhoto} onPress={() => setOpen(true)}>
      <Image source={source} style={{ width: size, height: size * 1.2, borderRadius: 12, backgroundColor: colors.disabled }} contentFit="cover" />
    </Pressable>
    <Modal visible={open} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setOpen(false)}>
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor: "#000" }}>
          <Pressable accessibilityRole="button" accessibilityLabel={t.common.close} onPress={() => setOpen(false)} hitSlop={12} style={{ alignSelf: "flex-end", padding: 16 }}><Feather name="x" size={28} color="#fff" /></Pressable>
          <Image source={source} style={{ flex: 1 }} contentFit="contain" />
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  </>;
}

type Loaded = { data: unknown; error: string; refreshing: boolean; load: () => Promise<void>; refresh: () => Promise<void> };
/** A page that shows a list from the server: title, pull to refresh, loading and errors. */
export function ListScreen({ title, subtitle, edges, from, children }: { title?: string; subtitle?: string; edges?: Edge[]; from: Loaded; children: ReactNode }) {
  if (!from.data) return <Loading error={from.error} onRetry={() => void from.load()} />;
  return (
    <Screen edges={edges} refreshControl={<RefreshControl refreshing={from.refreshing} onRefresh={() => void from.refresh()} tintColor={colors.primary} colors={[colors.primary]} />}>
      {title || subtitle ? <View style={{ gap: 2 }}>{title ? <Title>{title}</Title> : null}{subtitle ? <Hint>{subtitle}</Hint> : null}</View> : null}
      {from.error ? <Notice tone="error">{from.error}</Notice> : null}
      {children}
    </Screen>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  id: { fontSize: 17, fontWeight: "700", color: colors.primary },
  class: { borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 },
  row: { flexDirection: "row", gap: 8 },
  rowText: { flex: 1, fontSize: 14, lineHeight: 20, color: colors.text },
});
