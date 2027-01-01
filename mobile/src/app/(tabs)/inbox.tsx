import { router } from "expo-router";
import { InactiveCard, ListScreen, MemberCard, MoreDetails, type MemberInfo } from "~/components/MemberCard";
import { PdfButton } from "~/components/PdfButton";
import { SafetyActions } from "~/components/SafetyActions";
import { Button, Hint, Notice } from "~/components/ui";
import { formatDate } from "~/lib/format";
import { t } from "~/lib/strings";
import { useLoad } from "~/lib/useLoad";

type Item = {
  favoriteId: string; favoriteUserId: string; brideProfileId: string; brideFamilyClass: string; acceptedAt: string | null; inboxFrozenUntil: string | null;
  adLocked: boolean; detailsHidden: boolean; secondPaidAt: string | null; adCard: MemberInfo | null;
};

export default function Inbox() {
  const from = useLoad<{ inbox: Item[]; pendingApproval?: number; awaitingResponse?: number }>("/api/inbox");
  const { inbox = [], pendingApproval = 0, awaitingResponse = 0 } = from.data ?? {};
  return (
    <ListScreen title={t.inbox.title} subtitle={t.inbox.subtitle} from={from}>
      {pendingApproval ? <Notice tone="warning">{t.inbox.checking(pendingApproval)}</Notice> : null}
      {awaitingResponse ? <Notice>{t.inbox.awaiting(awaitingResponse)}</Notice> : null}
      {!inbox.length && <Notice>{t.inbox.empty}</Notice>}
      {inbox.map((item) => <InboxCard key={item.favoriteId} item={item} onBlocked={() => void from.load()} />)}
    </ListScreen>
  );
}

function InboxCard({ item, onBlocked }: { item: Item; onBlocked: () => void }) {
  const card = item.adCard;
  if (item.detailsHidden) return <InactiveCard profileId={item.brideProfileId} />;
  if (!card && !item.adLocked) return null;   // her account was closed
  return (
    <MemberCard member={card ?? { profileId: item.brideProfileId, familyClass: item.brideFamilyClass }}>
      <Notice tone="success">{t.inbox.accepted(item.acceptedAt ? formatDate(item.acceptedAt) : null)}</Notice>
      {item.adLocked && item.inboxFrozenUntil ? <Notice tone="warning">{t.inbox.waiting(formatDate(item.inboxFrozenUntil))}</Notice> : null}
      {card ? <>
        <MoreDetails member={card} />
        <PdfButton path={`/api/pdf?favorite=${item.favoriteId}`} name={`${card.profileId}-details`} title={t.pdf.details} />
        {/* The name is only sent once the Final Payment is approved */}
        {card.name ? <Button title={t.favourites.toContacts} icon="phone" onPress={() => router.navigate("/contacts")} />
          : item.secondPaidAt ? <Notice tone="warning">{t.inbox.finalChecking}</Notice> : <Hint>{t.inbox.finalNeeded}</Hint>}
      </> : null}
      <SafetyActions userId={item.favoriteUserId} profileId={item.brideProfileId} onBlocked={onBlocked} />
    </MemberCard>
  );
}
