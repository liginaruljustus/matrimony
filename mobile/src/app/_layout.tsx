import { useEffect } from "react";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { SessionProvider, useSession } from "~/lib/session";
import { listenForAlerts, registerPush } from "~/lib/push";
import { t } from "~/lib/strings";
import { colors } from "~/lib/theme";

void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  return <SessionProvider><StatusBar style="dark" /><Screens /></SessionProvider>;
}

function Screens() {
  const { ready, userId } = useSession();
  useEffect(() => { if (ready) void SplashScreen.hideAsync().catch(() => {}); }, [ready]);
  useEffect(() => {
    if (!userId) return;
    void registerPush().catch(() => {});   // tried again the next time the app opens
    return listenForAlerts();
  }, [userId]);
  if (!ready) return null;
  return (
    <Stack screenOptions={{ headerShown: false, headerTintColor: colors.primary, headerStyle: { backgroundColor: colors.card }, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Protected guard={!!userId}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="edit-profile" options={{ headerShown: true, title: t.form.title }} />
        <Stack.Screen name="my-profile" options={{ headerShown: true, title: t.home.myProfile }} />
        <Stack.Screen name="account" options={{ headerShown: true, title: t.home.account }} />
        <Stack.Screen name="notifications" options={{ headerShown: true, title: t.notifications.title }} />
        <Stack.Screen name="freeze" options={{ headerShown: true, title: t.safety.freezeTitle }} />
        <Stack.Screen name="blocked" options={{ headerShown: true, title: t.safety.blockedTitle }} />
        <Stack.Screen name="delete-account" options={{ headerShown: true, title: t.safety.deleteAccount }} />
        <Stack.Screen name="bride/[id]" options={{ headerShown: true, title: t.card.profile }} />
      </Stack.Protected>
      <Stack.Protected guard={!userId}>
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
      </Stack.Protected>
    </Stack>
  );
}
