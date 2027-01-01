import { Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { DetailRow } from "~/components/Details";
import { FavouriteButton, Summary } from "~/components/MemberCard";
import { SafetyActions } from "~/components/SafetyActions";
import { Body, Card, Heading, Loading, Screen } from "~/components/ui";
import { displayValue, type FieldName } from "~/lib/profileFields";
import { t } from "~/lib/strings";
import { useLoad } from "~/lib/useLoad";

/** The same 11 details as on the website */
const SHOWN: FieldName[] = ["state", "nativeDistrict", "maritalStatus", "gender", "age", "religion", "caste", "education", "monthlyIncome", "physicallyChallenge", "familyStatus"];

export default function BrideProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, load } = useLoad<{ profile: Record<string, any> }>(`/api/profiles/${id}`);
  const favourites = useLoad<{ favorites: { favoriteUserId: string }[] }>("/api/favorites");
  if (!data || error) return <Loading error={error} onRetry={() => void load()} />;
  const profile: Record<string, any> = { ...data.profile, nativeDistrict: data.profile.nativeDistrict ?? data.profile.location };

  return (
    <Screen edges={["bottom"]}>
      <Card>
        <Summary member={{ ...profile, profileId: profile.profileId ?? "", district: profile.nativeDistrict }} />
        <View style={{ flexDirection: "row" }}>
          <FavouriteButton userId={id} added={!!favourites.data?.favorites.some((f) => f.favoriteUserId === id)} onAdded={() => void favourites.load()} />
        </View>
        <SafetyActions userId={id} profileId={profile.profileId ?? ""} onBlocked={() => router.back()} />
      </Card>
      <Card>
        <Heading>{t.card.details}</Heading>
        <View>{SHOWN.map((f) => <DetailRow key={f} label={t.fields[f].replace(/ \(.*\)$/, "")} value={displayValue(f, profile[f]) || "—"} />)}</View>
      </Card>
      <Card>
        <Heading>{t.browse.unlock}</Heading>
        {t.browse.steps.map(([step, text]) => <Body key={step}><Text style={{ fontWeight: "700" }}>{step}: </Text>{text}</Body>)}
      </Card>
    </Screen>
  );
}
