import { memo, useCallback, useEffect, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { CASTE_LIST } from "@/lib/casteData";
import { ALL_DISTRICTS, STATES, districtsOf } from "@/lib/districts";
import { FavouriteButton, MemberCard, type MemberInfo } from "~/components/MemberCard";
import { Select, toOptions } from "~/components/Select";
import { Body, Button, Card, Field, Heading, Hint, Input, Loading, Notice, Title } from "~/components/ui";
import { ApiError, api, messageOf } from "~/lib/api";
import { formatDate } from "~/lib/format";
import { t } from "~/lib/strings";
import { colors } from "~/lib/theme";
import { useLoad } from "~/lib/useLoad";

type Result = MemberInfo & { _id: string; userId: string };
const NO_FILTERS = { profileId: "", caste: "", state: "", district: "", minAge: "", maxAge: "" };
type Filters = typeof NO_FILTERS;
const CLASSES = ["", ...Object.keys(t.options.familyStatus)];
const CASTES = toOptions(CASTE_LIST);
const STATES_AZ = toOptions([...STATES].sort((a, b) => a.localeCompare(b)));
const PAGE = 20;   // the server's page size

export default function Browse() {
  const [familyClass, setFamilyClass] = useState("");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [list, setList] = useState<{ items: Result[]; total: number; page: number } | null>(null);
  const [error, setError] = useState("");
  const [notLive, setNotLive] = useState<{ liveAt: string | null } | null>(null);
  const [busy, setBusy] = useState<"" | "refresh" | "more">("");
  const latest = useRef(0);
  const favourites = useLoad<{ favorites: { favoriteUserId: string }[] }>("/api/favorites");
  const [justAdded, setJustAdded] = useState<string[]>([]);
  const markAdded = useCallback((id: string) => setJustAdded((a) => [...a, id]), []);
  const isAdded = (id: string) => justAdded.includes(id) || !!favourites.data?.favorites.some((f) => f.favoriteUserId === id);

  const load = useCallback(async (page: number) => {
    const mine = ++latest.current;
    const query = Object.entries({ ...filters, familyClass, page: String(page) })
      .filter(([, v]) => v.trim()).map(([k, v]) => `${k}=${encodeURIComponent(v.trim())}`).join("&");
    try {
      const r = await api<{ profiles: Result[]; total: number }>(`/api/profiles/search?${query}`);
      if (mine !== latest.current) return;
      setError("");
      setNotLive(null);
      // A profile that went live meanwhile moves the pages along, so the same one can come twice
      setList((old) => {
        const before = page > 1 && old ? old.items : [];
        const seen = new Set(before.map((p) => p._id));
        return { items: [...before, ...r.profiles.filter((p) => !seen.has(p._id))], total: r.total, page };
      });
    } catch (e) {
      if (mine !== latest.current) return;
      if (e instanceof ApiError && e.data.activationRequired) setNotLive({ liveAt: e.data.liveAt ?? null });
      else setError(messageOf(e));
    } finally {
      if (mine === latest.current) setBusy("");
    }
  }, [filters, familyClass]);
  useEffect(() => { setList(null); setError(""); void load(1); }, [load]);

  const refresh = () => { setBusy("refresh"); void load(1); void favourites.load(); };
  const more = () => {
    if (!list || busy || error || list.page * PAGE >= list.total) return;
    setBusy("more");
    void load(list.page + 1);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={["top"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <FlatList
          data={notLive ? [] : list?.items ?? []} keyExtractor={(p) => p._id} contentContainerStyle={s.list} keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={busy === "refresh"} onRefresh={refresh} tintColor={colors.primary} colors={[colors.primary]} />}
          onEndReached={more} onEndReachedThreshold={0.6}
          ListHeaderComponent={
            <View style={{ gap: 16 }}>
              <View style={{ gap: 2 }}><Title>{t.browse.title}</Title>{list && !notLive ? <Hint>{t.browse.found(list.total)}</Hint> : null}</View>
              {notLive ? (
                <Card>
                  <Heading>{t.browse.notLive}</Heading>
                  <Body>{t.browse.notLiveText(notLive.liveAt ? formatDate(notLive.liveAt) : null)}</Body>
                  <Button title={t.browse.goHome} onPress={() => router.navigate("/")} />
                </Card>
              ) : <>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {CLASSES.map((c) => (
                    <Pressable key={c} accessibilityRole="button" accessibilityState={{ selected: c === familyClass }} onPress={() => setFamilyClass(c)} style={[s.chip, c === familyClass && s.chipOn]}>
                      <Text style={[s.chipText, c === familyClass && { color: "#fff" }]}>{c ? t.options.familyStatus[c] : t.browse.all}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
                <FilterPanel applied={filters} onApply={setFilters} />
              </>}
              {error ? <Notice tone="error">{error}</Notice> : null}
              {error ? <Button title={t.common.retry} variant="outline" onPress={() => void load(list ? list.page + (list.page * PAGE < list.total ? 1 : 0) : 1)} /> : null}
            </View>
          }
          ListEmptyComponent={notLive || error ? undefined : list ? <Notice>{t.browse.none}</Notice> : <Loading />}
          ListFooterComponent={busy === "more" ? <Loading /> : undefined}
          renderItem={({ item }) => <ResultCard item={item} added={isAdded(item.userId)} onAdded={markAdded} />}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Kept as it is until it changes, so a long list scrolls smoothly. */
const ResultCard = memo(function ResultCard({ item, added, onAdded }: { item: Result; added: boolean; onAdded: (userId: string) => void }) {
  return (
    <MemberCard member={item}>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button title={t.card.view} style={{ flex: 1, alignSelf: "flex-start" }} onPress={() => router.push(`/bride/${item.userId}`)} />
        <FavouriteButton userId={item.userId} added={added} onAdded={() => onAdded(item.userId)} />
      </View>
    </MemberCard>
  );
});

function FilterPanel({ applied, onApply }: { applied: Filters; onApply: (f: Filters) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(applied);
  const set = (change: Partial<Filters>) => setDraft((d) => ({ ...d, ...change }));
  const count = Object.values(applied).filter(Boolean).length;
  const age = (key: "minAge" | "maxAge", placeholder: string) => (
    <View style={{ flex: 1 }}>
      <Field label={t.browse[key]}><Input value={draft[key]} onChangeText={(v) => set({ [key]: v.replace(/\D/g, "") })} placeholder={placeholder} keyboardType="number-pad" maxLength={2} accessibilityLabel={t.browse[key]} /></Field>
    </View>
  );
  const toggle = <Button title={count ? `${t.browse.filters} (${count})` : t.browse.filters} icon={open ? "chevron-up" : "sliders"} variant="outline" onPress={() => { setDraft(applied); setOpen(!open); }} />;
  if (!open) return toggle;
  return <>
    {toggle}
    <Card>
      <Field label={t.login.profileId}><Input value={draft.profileId} onChangeText={(v) => set({ profileId: v.toUpperCase() })} placeholder="F0127H000042MC" autoCapitalize="characters" autoCorrect={false} accessibilityLabel={t.login.profileId} /></Field>
      <Field label={t.fields.caste}><Select label={t.fields.caste} value={draft.caste} options={CASTES} onChange={(caste) => set({ caste })} placeholder={t.browse.any} prefix allowTyped clearable /></Field>
      <Field label={t.fields.state}>
        {/* Keep the district only if it belongs to the new state */}
        <Select label={t.fields.state} value={draft.state} options={STATES_AZ} placeholder={t.browse.anyState} clearable
          onChange={(state) => set({ state, district: !state || districtsOf(state).includes(draft.district) ? draft.district : "" })} />
      </Field>
      <Field label={t.fields.nativeDistrict}><Select label={t.fields.nativeDistrict} value={draft.district} options={toOptions(draft.state ? districtsOf(draft.state) : ALL_DISTRICTS)} onChange={(district) => set({ district })} placeholder={t.browse.any} clearable /></Field>
      <View style={{ flexDirection: "row", gap: 12 }}>{age("minAge", "18")}{age("maxAge", "40")}</View>
      <Button title={t.browse.apply} icon="search" onPress={() => { onApply(draft); setOpen(false); }} />
      <Button title={t.browse.reset} variant="outline" onPress={() => { onApply(NO_FILTERS); setOpen(false); }} />
    </Card>
  </>;
}

const s = StyleSheet.create({
  list: { padding: 16, gap: 16, paddingBottom: 40, width: "100%", maxWidth: 560, alignSelf: "center" },
  chip: { borderRadius: 99, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, paddingHorizontal: 16, minHeight: 40, justifyContent: "center" },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 14, fontWeight: "600", color: colors.text },
});
