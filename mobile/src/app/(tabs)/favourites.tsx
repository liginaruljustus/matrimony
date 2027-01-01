import { router } from "expo-router";
import { InactiveCard, ListScreen, MemberCard, type MemberInfo } from "~/components/MemberCard";
import { Badge, Button, Heading, Hint, Notice, type Tone } from "~/components/ui";
import { formatDate } from "~/lib/format";
import { t } from "~/lib/strings";
import { useLoad } from "~/lib/useLoad";

type Favourite = {
  id: string; favoriteUserId: string; movedToPayment: boolean; isAccepted: boolean; isBrideFrozen: boolean; brideProfileId: string;
  firstPaidAt: string | null; firstPaymentApproved: boolean; inboxFrozenUntil: string | null;
  secondPaidAt: string | null; secondPaymentApproved: boolean; mdCard: MemberInfo | null;
};
type Stage = keyof typeof t.favourites.stage;

function stageOf(f: Favourite): Stage {
  if (!f.firstPaidAt) return f.isBrideFrozen ? "inactive" : f.movedToPayment ? "inPayment" : "saved";
  if (!f.firstPaymentApproved) return "firstCheck";
  if (f.secondPaidAt) return f.secondPaymentApproved ? "unlocked" : "finalCheck";
  if (!f.isAccepted) return "awaitingBride";
  return f.inboxFrozenUntil && new Date(f.inboxFrozenUntil) > new Date() ? "waitingPeriod" : "ready";
}
const SECTIONS: [keyof typeof t.favourites.sections, Stage[]][] = [
  ["unlocked", ["unlocked"]], ["final", ["finalCheck"]], ["first", ["ready", "waitingPeriod", "awaitingBride", "firstCheck"]],
  ["saved", ["inPayment", "saved"]], ["inactive", ["inactive"]],
];
const TONES: Partial<Record<Stage, Tone>> = { saved: "info", inPayment: "info", unlocked: "success", ready: "success", waitingPeriod: "success" };

export default function Favourites() {
  const from = useLoad<{ favorites: Favourite[] }>("/api/favorites");
  // A bride whose account was closed comes without a card and without an ID
  const all = (from.data?.favorites ?? []).filter((f) => f.mdCard || f.brideProfileId).map((f) => ({ ...f, stage: stageOf(f) }));

  return (
    <ListScreen title={t.favourites.title} from={from}>
      {!all.length && <><Notice>{t.favourites.empty}</Notice><Button title={t.favourites.goBrowse} icon="search" onPress={() => router.navigate("/browse")} /></>}
      {SECTIONS.flatMap(([section, stages]) => {
        const found = stages.flatMap((stage) => all.filter((f) => f.stage === stage));
        return found.length ? [<Heading key={section}>{`${t.favourites.sections[section]} (${found.length})`}</Heading>, ...found.map((f) => <FavouriteCard key={f.id} favourite={f} stage={f.stage} />)] : [];
      })}
    </ListScreen>
  );
}

function FavouriteCard({ favourite: f, stage }: { favourite: Favourite; stage: Stage }) {
  if (!f.mdCard) return <InactiveCard profileId={f.brideProfileId} />;
  return (
    <MemberCard member={f.mdCard}>
      <Badge tone={TONES[stage] ?? "warning"}>{t.favourites.stage[stage]}</Badge>
      {stage === "waitingPeriod" ? <Hint>{t.favourites.detailsOn(formatDate(f.inboxFrozenUntil!))}</Hint> : null}
      {stage === "ready" || stage === "waitingPeriod" ? <Button title={t.favourites.toInbox} icon="inbox" onPress={() => router.navigate("/inbox")} /> : null}
      {stage === "unlocked" ? <Button title={t.favourites.toContacts} icon="phone" onPress={() => router.navigate("/contacts")} /> : null}
      {f.isBrideFrozen ? null : <Button title={t.card.view} variant="outline" onPress={() => router.push(`/bride/${f.favoriteUserId}`)} />}
    </MemberCard>
  );
}
