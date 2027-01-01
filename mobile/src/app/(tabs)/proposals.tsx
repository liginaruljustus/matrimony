import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { ListScreen, MoreDetails, Photo, Summary, type MemberInfo } from "~/components/MemberCard";
import { Button, Card, Confirm, Heading, Hint, Notice } from "~/components/ui";
import { api, messageOf } from "~/lib/api";
import { formatDate } from "~/lib/format";
import { t } from "~/lib/strings";
import { useLoad } from "~/lib/useLoad";

type Item = { favoriteId: string; firstPaidAt: string; isAccepted: boolean; acceptedAt: string | null; mdCard: MemberInfo | null; cdCard: object | null };

export default function Proposals() {
  const from = useLoad<{ inbox: Item[]; pendingApproval: number; isFrozen: boolean }>("/api/bride/inbox");
  const [asking, setAsking] = useState<Item | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { inbox = [], pendingApproval = 0, isFrozen = false } = from.data ?? {};
  const shown = inbox.filter((i) => i.mdCard);

  const accept = async () => {
    setBusy(true);
    setError("");
    try { await api("/api/bride/respond", { method: "POST", body: { favoriteId: asking!.favoriteId, action: "accept" } }); } catch (e) { setError(messageOf(e)); }
    await from.load();   // also after an error: it may have been accepted on another phone
    setBusy(false);
    setAsking(null);
  };

  return (
    <ListScreen title={t.tabs.proposals} subtitle={t.proposals.subtitle} from={from}>
      {isFrozen ? <Notice tone="warning">{t.proposals.frozen}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
      {pendingApproval ? <Notice tone="warning">{t.proposals.checking(pendingApproval)}</Notice> : null}
      {!shown.length && <Notice>{t.proposals.empty}</Notice>}
      {[false, true].flatMap((accepted) => {
        const group = shown.filter((i) => i.isAccepted === accepted);
        return group.length ? [<Heading key={String(accepted)}>{`${accepted ? t.proposals.accepted : t.proposals.new} (${group.length})`}</Heading>,
          ...group.map((item) => <ProposalCard key={item.favoriteId} item={item} frozen={isFrozen} onAccept={() => { setError(""); setAsking(item); }} />)] : [];
      })}
      <Confirm visible={!!asking} title={t.proposals.confirmTitle(asking?.mdCard?.profileId ?? "")} text={t.proposals.confirm} yes={t.proposals.accept} busy={busy}
        onYes={() => void accept()} onCancel={() => setAsking(null)} />
    </ListScreen>
  );
}

function ProposalCard({ item, frozen, onAccept }: { item: Item; frozen: boolean; onAccept: () => void }) {
  const card = item.mdCard!;
  const photo = card.photos?.[0] ?? card.photo;
  return (
    <Card>
      <View style={{ flexDirection: "row", gap: 14 }}>
        {photo ? <Photo source={photo} /> : null}
        <View style={{ flex: 1 }}><Summary member={card} /></View>
      </View>
      <MoreDetails member={card} />
      <Hint>{t.proposals.interested(formatDate(item.firstPaidAt))}</Hint>
      {item.isAccepted ? <>
        {item.acceptedAt ? <Notice tone="success">{t.proposals.acceptedOn(formatDate(item.acceptedAt))}</Notice> : null}
        {item.cdCard ? <Button title={t.favourites.toContacts} icon="phone" onPress={() => router.navigate("/contacts")} /> : <Hint>{t.proposals.contactsLater}</Hint>}
      </> : <Button title={t.proposals.accept} icon="check" disabled={frozen} onPress={onAccept} />}
    </Card>
  );
}
