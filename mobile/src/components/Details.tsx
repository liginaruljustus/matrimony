import { StyleSheet, Text, View } from "react-native";
import { Card, Heading } from "~/components/ui";
import { colors } from "~/lib/theme";
import { t } from "~/lib/strings";
import { FORM_STEPS, displayValue } from "~/lib/profileFields";

/** The whole profile, section by section. Fields left empty are not shown. `plain`: inside another card. */
export function ProfileSections({ values, plain }: { values: Record<string, any>; plain?: boolean }) {
  const Box = plain ? View : Card;
  return FORM_STEPS.map((fields, i) => {
    const rows = fields.map((f) => [t.fields[f.name].replace(/ \(.*\)$/, ""), displayValue(f.name, values[f.name])]).filter(([, v]) => v);
    return rows.length ? (
      <Box key={i} style={plain && { gap: 8 }}>
        <Heading>{t.card.sections[i]}</Heading>
        <View>{rows.map(([label, value]) => <DetailRow key={label} label={label} value={value} />)}</View>
      </Box>
    ) : null;
  });
}

export const DetailRow = ({ label, value }: { label: string; value: string }) => (
  <View style={s.row}><Text style={s.label}>{label}</Text><Text style={s.value}>{value}</Text></View>
);

const s = StyleSheet.create({
  row: { flexDirection: "row", gap: 12, paddingVertical: 9, borderTopWidth: 1, borderTopColor: colors.border },
  label: { flex: 2, fontSize: 14, color: colors.muted },
  value: { flex: 3, fontSize: 15, fontWeight: "500", color: colors.text },
});
