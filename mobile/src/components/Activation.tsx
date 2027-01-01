/**
 * Home panel (rules in ../lib/activation.ts):
 *  - submitted but not live → the 3 steps that make the profile live sooner
 *  - live and a share is due → the Ambassador reminder, which can be skipped
 */
import { useCallback, useEffect, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { Body, Button, Card, Heading, Hint, Input, LinkText, Notice } from "~/components/ui";
import { SharePost } from "~/components/SharePost";
import { api, messageOf } from "~/lib/api";
import { formatDate } from "~/lib/format";
import { loadSharePick, saveSharePick, type SharePick } from "~/lib/storage";
import { t } from "~/lib/strings";
import { colors } from "~/lib/theme";

export type ActivationData = {
  submitted: boolean; live: boolean; liveAt: string | null; pendingActivation: boolean;
  tasks: { ncs: boolean; follow: boolean; share: boolean };
  shareDue: boolean;
  promo: { category: string; title: string; mediaUrl: string; shareText?: string; nextChangeAt: string } | null;
  promoStates: string[]; promoLanguages: string[];
  ncsSiteUrl: string; socialLinks: { name: string; url: string }[];
  days: { activation: number; ncs: number; allDone: number; shareReminder: number };
  profileId: string | null;
  shareProof: { status: "PENDING" | "AUTO_CONFIRMED" | "APPROVED" | "REJECTED"; rejectReason: string | null } | null;
};

const query = (p: SharePick) => `?state=${encodeURIComponent(p.state)}&language=${encodeURIComponent(p.language)}`;
const open = (url: string) => { void Linking.openURL(url).catch(() => {}); };
// Skip hides the reminder until the app is next started, as on the website
const skippedFor = new Set<string>();

/** refreshKey: change it to load again (pull to refresh). onChange: a step was completed. */
export function Activation({ userId, refreshKey, onChange }: { userId: string; refreshKey: number; onChange: () => void }) {
  const [data, setData] = useState<ActivationData | null>(null);
  const [pick, setPick] = useState<SharePick | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [ncsId, setNcsId] = useState("");
  const [ticked, setTicked] = useState<string[]>([]);
  const [skipped, setSkipped] = useState(skippedFor.has(userId));

  useEffect(() => { void loadSharePick().then((saved) => setPick(saved ?? { state: "", language: "" })); }, []);
  const load = useCallback(async (p: SharePick) => {
    try { setData(await api(`/api/activation${query(p)}`)); setError(""); } catch (e) { setError(messageOf(e)); }
  }, []);
  useEffect(() => { if (pick) void load(pick); }, [pick, refreshKey, load]);

  if (!data || !pick) return error ? <Notice tone="error">{error}</Notice> : null;

  const submit = async (task: string, extra: Record<string, unknown> = {}) => {
    setBusy(task);
    setError("");
    try {
      setData(await api(`/api/activation${query(pick)}`, { method: "POST", body: { task, ...extra } }));
      onChange();
    } catch (e) { setError(messageOf(e)); } finally { setBusy(null); }
  };
  const share = <SharePost key={`${pick.state}|${pick.language}`} data={data} pick={pick} onPick={(p) => { setPick(p); void saveSharePick(p); }} onUploaded={() => load(pick)} />;

  if (data.pendingActivation) {
    const { ncs, follow, share: shareDone } = data.tasks;
    const names = data.socialLinks.map((l) => l.name);
    return (
      <Card style={{ borderColor: colors.accent, borderWidth: 2 }}>
        <Heading style={{ color: colors.primary }}>{t.activation.title([ncs, follow, shareDone].filter(Boolean).length)}</Heading>
        <Body>{t.activation.intro(data.liveAt ? formatDate(data.liveAt) : "—", data.days.ncs, data.days.allDone)}</Body>
        {error ? <Notice tone="error">{error}</Notice> : null}

        <Step n={1} title={t.activation.ncsTitle} done={ncs}>
          <Hint>{t.activation.ncsText}</Hint>
          <LinkText title={t.activation.ncsOpen} icon="external-link" onPress={() => open(data.ncsSiteUrl)} />
          <Input accessibilityLabel={t.activation.ncsId} placeholder={t.activation.ncsId} value={ncsId} onChangeText={setNcsId} autoCapitalize="characters" autoCorrect={false} maxLength={40} />
          <Button title={busy === "ncs" ? t.activation.saving : t.activation.submit} busy={busy === "ncs"} disabled={busy !== null || ncsId.trim().length < 3} onPress={() => void submit("ncs", { ncsUserId: ncsId })} />
        </Step>

        <Step n={2} title={t.activation.followTitle} done={follow}>
          {names.length > 0 && <Hint>{t.activation.followText}</Hint>}
          {data.socialLinks.map((l) => {
            const on = ticked.includes(l.name);
            return (
              <View key={l.name} style={s.follow}>
                <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={l.name} style={s.tick}
                  onPress={() => setTicked(on ? ticked.filter((n) => n !== l.name) : [...ticked, l.name])}>
                  <Feather name={on ? "check-square" : "square"} size={22} color={colors.primary} /><Body>{l.name}</Body>
                </Pressable>
                <View><LinkText title={t.common.open} icon="external-link" onPress={() => open(l.url)} /></View>
              </View>
            );
          })}
          <Button title={busy === "follow" ? t.activation.saving : names.length ? t.activation.followDone : t.activation.markDone} busy={busy === "follow"}
            disabled={busy !== null || !names.every((n) => ticked.includes(n))} onPress={() => void submit("follow", { followed: names })} />
        </Step>

        <Step n={3} title={t.activation.shareTitle} done={shareDone}>{share}</Step>
      </Card>
    );
  }

  if (data.live && data.shareDue && !skipped) {
    return (
      <Card style={{ borderColor: colors.accent, borderWidth: 2 }}>
        <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
          <Heading style={{ flex: 1, color: colors.primary }}>{t.activation.shareTitle}</Heading>
          <LinkText title={t.activation.skip} icon="x" onPress={() => {
            skippedFor.add(userId);
            setSkipped(true);
            void api("/api/activation", { method: "POST", body: { task: "skip" } }).catch(() => {});
          }} />
        </View>
        <Body>{t.activation.reminder}</Body>
        <Notice tone="warning">{t.activation.luckyDraw}</Notice>
        {error ? <Notice tone="error">{error}</Notice> : null}
        {share}
      </Card>
    );
  }
  return error ? <Notice tone="error">{error}</Notice> : null;
}

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <View style={[s.step, done && { backgroundColor: colors.successSoft }]}>
      <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
        <View style={[s.number, done && { backgroundColor: colors.success }]}>{done ? <Feather name="check" size={15} color="#fff" /> : <Text style={s.numberText}>{n}</Text>}</View>
        <Heading style={{ flex: 1, fontSize: 15 }}>{title}</Heading>
        {done && <Text style={{ color: colors.success, fontWeight: "700", fontSize: 13 }}>{t.activation.done}</Text>}
      </View>
      {!done && children}
    </View>
  );
}

const s = StyleSheet.create({
  step: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 14, gap: 12 },
  number: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  numberText: { color: colors.primary, fontWeight: "700", fontSize: 13 },
  follow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  tick: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, flex: 1 },
});
