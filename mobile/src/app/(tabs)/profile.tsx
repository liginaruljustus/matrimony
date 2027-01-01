import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { calculateAge } from "@/lib/age";
import { ProfileSections } from "~/components/Details";
import { EditCard, StatusBadge } from "~/components/ProfileStatus";
import { Body, Card, Heading, Hint, Screen, Title } from "~/components/ui";
import { registeredValues } from "~/lib/profileFields";
import { useSession } from "~/lib/session";
import { t } from "~/lib/strings";
import { colors } from "~/lib/theme";

export default function MyProfile() {
  const { member, profile } = useSession();
  if (!member) return null;
  const photo = profile?.photos?.[0];
  return (
    <Screen>
      <Title>{t.tabs.profile}</Title>
      <Card style={{ flexDirection: "row", alignItems: "center" }}>
        {photo ? <Image source={photo} style={s.photo} contentFit="cover" accessibilityLabel={t.form.photo} /> : null}
        <View style={{ flex: 1, gap: 6 }}><Heading>{member.name}</Heading><Hint>{member.profileId}</Hint><StatusBadge profile={profile} /></View>
      </Card>
      <EditCard />
      {profile?.caste
        ? <ProfileSections values={{ ...profile, age: calculateAge(profile.dateOfBirth) ?? profile.age, name: member.name, gender: registeredValues(member).gender }} />
        : <Card><Body>{t.profile.empty}</Body></Card>}
    </Screen>
  );
}
const s = StyleSheet.create({ photo: { width: 84, height: 100, borderRadius: 12, backgroundColor: colors.disabled } });
