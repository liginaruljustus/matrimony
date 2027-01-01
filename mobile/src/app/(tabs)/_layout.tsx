import { Tabs } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { Loading, type IconName } from "~/components/ui";
import { useSession } from "~/lib/session";
import { t } from "~/lib/strings";
import { colors } from "~/lib/theme";

const icon = (name: IconName) => ({ color, size }: { color: any; size: number }) => <Feather name={name} color={color} size={size} />;

export default function TabsLayout() {
  const { member, error, reload } = useSession();
  if (!member) return <Loading error={error} onRetry={() => void reload()} />;
  const groom = member.profileType === "GROOM";
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.primary, tabBarInactiveTintColor: colors.muted }}>
      <Tabs.Screen name="index" options={{ title: t.tabs.home, tabBarIcon: icon("home") }} />
      <Tabs.Protected guard={groom}>
        <Tabs.Screen name="browse" options={{ title: t.tabs.browse, tabBarIcon: icon("search") }} />
        <Tabs.Screen name="favourites" options={{ title: t.tabs.favourites, tabBarIcon: icon("heart") }} />
        <Tabs.Screen name="inbox" options={{ title: t.tabs.inbox, tabBarIcon: icon("inbox") }} />
      </Tabs.Protected>
      <Tabs.Protected guard={!groom}>
        <Tabs.Screen name="proposals" options={{ title: t.tabs.proposals, tabBarIcon: icon("inbox") }} />
      </Tabs.Protected>
      <Tabs.Screen name="contacts" options={{ title: t.tabs.contacts, tabBarIcon: icon("phone") }} />
    </Tabs>
  );
}
