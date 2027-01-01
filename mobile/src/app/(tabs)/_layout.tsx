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
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.primary, tabBarInactiveTintColor: colors.muted }}>
      <Tabs.Screen name="index" options={{ title: t.tabs.home, tabBarIcon: icon("home") }} />
      <Tabs.Screen name="profile" options={{ title: t.tabs.profile, tabBarIcon: icon("user") }} />
      <Tabs.Screen name="account" options={{ title: t.tabs.account, tabBarIcon: icon("settings") }} />
    </Tabs>
  );
}
