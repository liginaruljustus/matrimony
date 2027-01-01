import { useState } from "react";
import { router } from "expo-router";
import { RefreshControl, StyleSheet, Text, View } from "react-native";
import { Activation } from "~/components/Activation";
import { EditCard, StatusBadge, isWaiting, statusKey } from "~/components/ProfileStatus";
import { Body, Button, Card, Heading, Notice, Screen } from "~/components/ui";
import { formatDate } from "~/lib/format";
import { useSession } from "~/lib/session";
import { t } from "~/lib/strings";
import { colors } from "~/lib/theme";

export default function Home() {
  const { userId, member, profile, error, reload } = useSession();
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  if (!member || !userId) return null;

  const groom = member.profileType === "GROOM";
  const refresh = async () => { setRefreshing(true); setRefreshKey((k) => k + 1); await reload(); setRefreshing(false); };

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.primary} colors={[colors.primary]} />}>
      <View style={s.hero}>
        <Text accessibilityRole="header" style={s.welcome}>{t.home.welcome(member.name)}</Text>
        <Text style={s.sub}>{[groom ? t.home.groom : t.home.bride, member.familyClass, member.profileId].filter(Boolean).join("  ·  ")}</Text>
      </View>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Button title={t.home.myProfile} icon="user" variant="outline" style={{ flex: 1 }} onPress={() => router.push("/my-profile")} />
        <Button title={t.home.account} icon="settings" variant="outline" style={{ flex: 1 }} onPress={() => router.push("/account")} />
      </View>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {member.isFrozen || member.isAutoFrozen ? <Notice tone="info">{member.isAutoFrozen ? t.home.autoFrozen : t.home.frozen}</Notice> : null}

      {/* A new submission or unlock changes the steps, so it reloads with the profile */}
      <Activation key={`${userId}-${!!profile?.isLocked}`} userId={userId} refreshKey={refreshKey} onChange={() => void reload()} />

      <Card>
        <Heading>{t.home.statusTitle}</Heading>
        <StatusBadge profile={profile} />
        <Body>{(t.status[statusKey(profile)] ?? t.status.DRAFT).desc}</Body>
        {isWaiting(profile) && <Notice tone="warning">{t.home.goesLive(formatDate(profile!.liveAt))}</Notice>}
        {profile?.profileStatus === "REJECTED" && profile.rejectionReason ? <Notice tone="error">{`${t.home.rejected}: ${profile.rejectionReason}`}</Notice> : null}
      </Card>
      <EditCard />
      <Card>
        <Heading>{t.home.howTitle}</Heading>
        {(groom ? t.home.groomSteps : t.home.brideSteps).map((step, i) => <Body key={step}>{`${i + 1}. ${step}`}</Body>)}
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  hero: { backgroundColor: colors.primary, borderRadius: 18, padding: 20, gap: 6 },
  welcome: { color: "#fff", fontSize: 22, fontWeight: "700" },
  sub: { color: "#f3dfe2", fontSize: 14 },
});
