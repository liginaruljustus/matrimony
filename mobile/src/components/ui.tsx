import { useState, type ReactNode } from "react";
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { colors } from "~/lib/theme";
import { t } from "~/lib/strings";

export type IconName = keyof typeof Feather.glyphMap;

/** A scrolling page that stays clear of the keyboard and the phone's edges. */
export function Screen({ children, edges = ["top"], refreshControl }: {
  children: ReactNode; edges?: Edge[]; refreshControl?: React.ComponentProps<typeof ScrollView>["refreshControl"];
}) {
  return (
    <SafeAreaView style={s.screen} edges={edges}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" refreshControl={refreshControl}>{children}</ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.card, style]}>{children}</View>;
export const Title = ({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) => <Text accessibilityRole="header" style={[s.title, style]}>{children}</Text>;
export const Heading = ({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) => <Text accessibilityRole="header" style={[s.heading, style]}>{children}</Text>;
export const Body = ({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) => <Text style={[s.body, style]}>{children}</Text>;
export const Hint = ({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) => <Text style={[s.hint, style]}>{children}</Text>;

export function Button({ title, onPress, busy, disabled, variant = "primary", icon, style }: {
  title: string; onPress: () => void; busy?: boolean; disabled?: boolean; variant?: "primary" | "outline" | "danger"; icon?: IconName; style?: StyleProp<ViewStyle>;
}) {
  const off = disabled || busy;
  const fg = variant === "primary" ? "#fff" : variant === "danger" ? colors.error : colors.primary;
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled: !!off, busy: !!busy }} disabled={off} onPress={onPress}
      style={({ pressed }) => [s.button, variant === "primary" ? s.buttonPrimary : [s.buttonOutline, { borderColor: fg }], pressed && { opacity: 0.8 }, off && { opacity: 0.5 }, style]}
    >
      {busy ? <ActivityIndicator size="small" color={fg} /> : icon ? <Feather name={icon} size={17} color={fg} /> : null}
      <Text style={[s.buttonText, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export function LinkText({ title, onPress, icon }: { title: string; onPress: () => void; icon?: IconName }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={10} style={s.link}>
      <Text style={s.linkText}>{title}</Text>
      {icon && <Feather name={icon} size={14} color={colors.primary} />}
    </Pressable>
  );
}

const tones = {
  error: [colors.errorSoft, colors.error, "alert-circle"], success: [colors.successSoft, colors.success, "check-circle"],
  warning: [colors.warningSoft, colors.warning, "clock"], info: [colors.infoSoft, colors.info, "info"],
} as const;
export type Tone = keyof typeof tones;
export function Notice({ tone = "info", children }: { tone?: Tone; children: ReactNode }) {
  const [bg, fg, icon] = tones[tone];
  return (
    <View accessibilityRole={tone === "error" ? "alert" : undefined} style={[s.notice, { backgroundColor: bg }]}>
      <Feather name={icon} size={16} color={fg} style={{ marginTop: 2 }} />
      <Text style={[s.noticeText, { color: fg }]}>{children}</Text>
    </View>
  );
}
export function Badge({ tone = "info", children }: { tone?: Tone; children: ReactNode }) {
  return <View style={[s.badge, { backgroundColor: tones[tone][0] }]}><Text style={[s.badgeText, { color: tones[tone][1] }]}>{children}</Text></View>;
}

/** Label above, error or hint below, around any input. */
export function Field({ label, required, error, hint, children }: { label: string; required?: boolean; error?: string; hint?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}{required ? <Text style={{ color: colors.error }}> *</Text> : null}</Text>
      {children}
      {error ? <Text accessibilityRole="alert" style={s.fieldError}>{error}</Text> : hint ? <Hint>{hint}</Hint> : null}
    </View>
  );
}

export function Input({ invalid, locked, style, ...props }: TextInputProps & { invalid?: boolean; locked?: boolean }) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      placeholderTextColor={colors.muted} editable={!locked} {...props}
      onFocus={(e) => { setFocused(true); props.onFocus?.(e); }} onBlur={(e) => { setFocused(false); props.onBlur?.(e); }}
      style={[s.input, props.multiline && { minHeight: 96, textAlignVertical: "top" }, locked && s.locked, focused && { borderColor: colors.primary }, invalid && { borderColor: colors.error }, style]}
    />
  );
}

export function Dialog({ visible, title, children, onClose }: { visible: boolean; title: string; children: ReactNode; onClose?: () => void }) {
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={s.backdrop}><View accessibilityViewIsModal style={s.dialog}><Heading>{title}</Heading>{children}</View></View>
    </Modal>
  );
}
export function Confirm({ visible, title, text, yes, busy, onYes, onCancel }: {
  visible: boolean; title: string; text: string; yes: string; busy?: boolean; onYes: () => void; onCancel: () => void;
}) {
  return (
    <Dialog visible={visible} title={title} onClose={busy ? undefined : onCancel}>
      <Body>{text}</Body>
      <Button title={yes} onPress={onYes} busy={busy} />
      <Button title={t.common.cancel} onPress={onCancel} variant="outline" disabled={busy} />
    </Dialog>
  );
}

/** Spinner while loading, or the error with a way to try again. */
export function Loading({ error, onRetry }: { error?: string; onRetry?: () => void }) {
  return (
    <View style={s.center}>
      {error ? <><Notice tone="error">{error}</Notice>{onRetry && <Button title={t.common.retry} onPress={onRetry} />}</> : <ActivityIndicator size="large" color={colors.primary} />}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: 16, gap: 16, paddingBottom: 40, width: "100%", maxWidth: 560, alignSelf: "center" },
  card: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 12 },
  title: { fontSize: 26, fontWeight: "700", color: colors.primary },
  heading: { fontSize: 17, fontWeight: "700", color: colors.text },
  body: { fontSize: 15, lineHeight: 22, color: colors.text },
  hint: { fontSize: 13, lineHeight: 18, color: colors.muted },
  button: { minHeight: 48, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center" },
  buttonPrimary: { backgroundColor: colors.primary },
  buttonOutline: { borderWidth: 1, backgroundColor: colors.card },
  buttonText: { fontSize: 15, fontWeight: "700", textAlign: "center", flexShrink: 1 },
  link: { flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start" },
  linkText: { fontSize: 14, fontWeight: "700", color: colors.primary, textDecorationLine: "underline" },
  notice: { flexDirection: "row", gap: 8, borderRadius: 12, padding: 12 },
  noticeText: { flex: 1, fontSize: 14, lineHeight: 20 },
  badge: { borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4, alignSelf: "flex-start" },
  badgeText: { fontSize: 12, fontWeight: "700" },
  label: { fontSize: 14, fontWeight: "600", color: colors.text },
  fieldError: { fontSize: 13, color: colors.error },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: colors.text, backgroundColor: colors.card },
  locked: { backgroundColor: colors.disabled, color: colors.muted },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", padding: 20 },
  dialog: { backgroundColor: colors.card, borderRadius: 18, padding: 20, gap: 14, width: "100%", maxWidth: 420, alignSelf: "center" },
  center: { flex: 1, backgroundColor: colors.bg, justifyContent: "center", padding: 24, gap: 16 },
});
