/**
 * Alerts on the phone. They need the real app (not Expo Go) and the Expo project
 * ID that "eas init" writes to app.json; until then the app works without them.
 */
import { Platform } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { router } from "expo-router";
import { api } from "~/lib/api";
import { t } from "~/lib/strings";

const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId;
export const pushAvailable = !!projectId && Platform.OS !== "web" && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;
// Loaded only when it can be used: Expo Go shows an error otherwise
const load = () => import("expo-notifications");

export async function pushAllowed() {
  return !pushAvailable || (await (await load()).getPermissionsAsync()).granted;
}

/** Tells the server where to send this phone's alerts. Asks for permission once, or again when the member presses the button. */
export async function registerPush(pressed = false): Promise<boolean> {
  if (!pushAvailable) return false;
  const N = await load();
  if (Platform.OS === "android") await N.setNotificationChannelAsync("default", { name: t.notifications.title, importance: N.AndroidImportance.HIGH });
  let permission = await N.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain && (pressed || permission.status === "undetermined")) permission = await N.requestPermissionsAsync();
  if (!permission.granted) return false;
  const { data } = await N.getExpoPushTokenAsync({ projectId });
  await api("/api/mobile/push-token", { method: "POST", body: { token: data } });
  return true;
}

/** Shows alerts while the app is open, and opens Notifications when one is pressed. */
export function listenForAlerts(): () => void {
  if (!pushAvailable) return () => {};
  let stop = () => {};
  let stopped = false;
  void load().then((N) => {
    if (stopped) return;
    N.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });
    const open = () => { N.clearLastNotificationResponse(); router.navigate("/notifications"); };
    if (N.getLastNotificationResponse()) open();   // the alert that started the app
    const listener = N.addNotificationResponseReceivedListener(open);
    stop = () => listener.remove();
  }).catch(() => {});
  return () => { stopped = true; stop(); };
}
