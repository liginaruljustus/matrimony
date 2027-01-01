/** Opens a full-height list to choose from, with search when the list is long. */
import { useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { Heading, Hint, Input } from "~/components/ui";
import { colors } from "~/lib/theme";
import { t } from "~/lib/strings";

export type Option = { value: string; label: string };
export const toOptions = (list: readonly string[]): Option[] => list.map((v) => ({ value: v, label: v }));
export const labelOptions = (labels: Record<string, string>): Option[] => Object.entries(labels).map(([value, label]) => ({ value, label }));

type Props = {
  label: string; value?: string | null; options: Option[]; onChange: (value: string) => void;
  placeholder?: string; disabled?: boolean; invalid?: boolean;
  /** Offer a "clear" row (optional fields) */
  clearable?: boolean;
  /** Let the member use text that isn't in the list */
  allowTyped?: boolean;
  /** Match the start of words' first letters only, as the website does for castes */
  prefix?: boolean;
};

export function Select({ label, value, options, onChange, placeholder, disabled, invalid, clearable, allowTyped, prefix }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchable = allowTyped || options.length > 12;
  const shown = value ? options.find((o) => o.value === value)?.label ?? value : "";

  const q = query.trim().toLowerCase();
  const results = useMemo(
    () => (q ? options.filter((o) => (prefix ? o.label.toLowerCase().startsWith(q) : o.label.toLowerCase().includes(q))) : options),
    [options, q, prefix],
  );
  const typed = allowTyped && q.length >= 2 && !options.some((o) => o.label.toLowerCase() === q) ? query.trim() : "";

  const close = () => { setOpen(false); setQuery(""); };
  const choose = (v: string) => { onChange(v); close(); };

  return (
    <>
      <Pressable
        accessibilityRole="button" accessibilityLabel={`${label}: ${shown || placeholder || t.common.select}`} accessibilityState={{ disabled: !!disabled }}
        disabled={disabled} onPress={() => setOpen(true)}
        style={[s.box, disabled && { backgroundColor: colors.disabled }, invalid && { borderColor: colors.error }]}
      >
        <Text numberOfLines={1} style={[s.value, (!shown || disabled) && { color: colors.muted }]}>{shown || placeholder || t.common.select}</Text>
        {!disabled && <Feather name="chevron-down" size={18} color={colors.muted} />}
      </Pressable>

      <Modal visible={open} animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
        <SafeAreaProvider>
          <SafeAreaView style={s.sheet}>
            <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
              <View style={s.header}>
                <Heading style={{ flex: 1 }}>{label}</Heading>
                <Pressable accessibilityRole="button" accessibilityLabel={t.common.close} onPress={close} hitSlop={12}><Feather name="x" size={24} color={colors.text} /></Pressable>
              </View>
              {searchable && (
                <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
                  <Input value={query} onChangeText={setQuery} placeholder={t.common.search} accessibilityLabel={t.common.search} autoCorrect={false} autoFocus />
                </View>
              )}
              <FlatList
                data={results} keyExtractor={(o, i) => `${o.value}-${i}`} keyboardShouldPersistTaps="handled" initialNumToRender={20}
                ListHeaderComponent={<>
                  {typed ? <Row label={t.common.useTyped(typed)} onPress={() => choose(typed)} /> : null}
                  {clearable && value && !q ? <Row label="—" onPress={() => choose("")} /> : null}
                </>}
                ListEmptyComponent={typed ? undefined : <Hint style={{ padding: 20, textAlign: "center" }}>{t.common.noResults}</Hint>}
                renderItem={({ item }) => <Row label={item.label} selected={item.value === value} onPress={() => choose(item.value)} />}
              />
            </KeyboardAvoidingView>
          </SafeAreaView>
        </SafeAreaProvider>
      </Modal>
    </>
  );
}

const Row = ({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityState={{ selected: !!selected }} onPress={onPress} style={({ pressed }) => [s.row, (selected || pressed) && { backgroundColor: colors.primarySoft }]}>
    <Text style={[s.rowText, selected && { color: colors.primary, fontWeight: "700" }]}>{label}</Text>
    {selected && <Feather name="check" size={18} color={colors.primary} />}
  </Pressable>
);

const s = StyleSheet.create({
  box: { minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.card },
  value: { flex: 1, fontSize: 16, color: colors.text },
  sheet: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: "row", alignItems: "center", padding: 16 },
  row: { minHeight: 50, paddingHorizontal: 16, paddingVertical: 12, flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: colors.border },
  rowText: { flex: 1, fontSize: 16, color: colors.text },
});
