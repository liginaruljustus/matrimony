import { useEffect, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { router, type Href } from "expo-router";
import { ListScreen } from "~/components/MemberCard";
import { Body, Button, Card, Hint, Notice } from "~/components/ui";
import { api } from "~/lib/api";
import { formatDate } from "~/lib/format";
import { pushAllowed, registerPush } from "~/lib/push";
import { useSession } from "~/lib/session";
import { t } from "~/lib/strings";
import { colors } from "~/lib/theme";
import { useLoad } from "~/lib/useLoad";

type Item = { id: string; message: string; link: string | null; isRead: boolean; createdAt: string };

/** The website page a message points to → the same place in the app */
const PAGES: Record<string, Href> = {
  "/dashboard": "/", "/my-profile": "/my-profile", "/favorites": "/favourites", "/payment/history": "/favourites",
  "/inbox": "/inbox", "/bride-inbox": "/proposals", "/contact-details": "/contacts",
};

export default function Notifications() {
  const { reload } = useSession();
  const from = useLoad<{ notifications: Item[]; unreadCount: number }>("/api/notifications");
  const [allowed, setAllowed] = useState(true);
  useEffect(() => { pushAllowed().then(setAllowed, () => {}); }, []);
  // Seen now: the new ones stay marked on this screen until it is opened again
  const unread = from.data?.unreadCount ?? 0;
  useEffect(() => { if (unread) void api("/api/notifications/read", { method: "POST", body: {} }).catch(() => {}); }, [unread]);

  const items = from.data?.notifications ?? [];
  const open = (page: Href) => { void reload(); router.dismissTo(page); };
  return (
    <ListScreen edges={["bottom"]} from={from}>
      {!allowed && (
        <Card>
          <Body>{t.notifications.allowText}</Body>
          <Button title={t.notifications.allow} icon="bell" onPress={() => void registerPush(true).then((ok) => { setAllowed(ok); if (!ok) void Linking.openSettings(); }).catch(() => {})} />
        </Card>
      )}
      {!items.length && <Notice>{t.notifications.empty}</Notice>}
      {items.map((n) => {
        const page = n.link ? PAGES[n.link] : undefined;
        return (
          <Pressable key={n.id} accessibilityRole={page ? "button" : undefined} disabled={!page} onPress={() => open(page!)}>
            <Card style={!n.isRead && { borderColor: colors.primary }}>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Body style={{ flex: 1, fontWeight: n.isRead ? "400" : "600" }}>{n.message}</Body>
                {n.isRead ? null : <Text style={s.new}>{t.notifications.new}</Text>}
              </View>
              <Hint>{formatDate(n.createdAt)}</Hint>
            </Card>
          </Pressable>
        );
      })}
    </ListScreen>
  );
}
const s = StyleSheet.create({ new: { fontSize: 12, fontWeight: "700", color: colors.primary } });
