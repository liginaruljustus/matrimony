import { useState } from "react";
import { Pressable, View } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { Body, Button, Card, Field, Hint, Input, LinkText, Notice, Screen, Title } from "~/components/ui";
import { messageOf } from "~/lib/api";
import { useSession } from "~/lib/session";
import { t } from "~/lib/strings";
import { colors } from "~/lib/theme";

export default function Login() {
  const { signIn } = useSession();
  const [profileId, setProfileId] = useState("");
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (busy) return;
    if (!profileId.trim() || !password) { setError(t.login.missing); return; }
    setBusy(true);
    setError("");
    try { await signIn(profileId.trim(), password.trim()); } catch (e) { setError(messageOf(e)); setBusy(false); }
  };

  return (
    <Screen edges={["top", "bottom"]}>
      <View style={{ alignItems: "center", gap: 6, paddingTop: 12 }}>
        <Image source={require("../../assets/logo.png")} style={{ width: 220, height: 165 }} contentFit="contain" accessibilityLabel={t.appName} />
        <Title>{t.login.title}</Title>
        <Hint>{t.login.subtitle}</Hint>
      </View>
      <Card style={{ gap: 16 }}>
        <Field label={t.login.profileId}>
          <Input accessibilityLabel={t.login.profileId} value={profileId} onChangeText={(v) => setProfileId(v.toUpperCase())} placeholder={t.login.profileIdHint}
            autoCapitalize="characters" autoCorrect={false} autoComplete="username" returnKeyType="next" />
        </Field>
        <Field label={t.login.password}>
          <View>
            <Input accessibilityLabel={t.login.password} value={password} onChangeText={setPassword} secureTextEntry={!shown} autoCapitalize={shown ? "characters" : "none"} autoCorrect={false}
              autoComplete="current-password" returnKeyType="go" onSubmitEditing={() => void submit()} style={{ paddingRight: 48 }} />
            <Pressable accessibilityRole="button" accessibilityLabel={shown ? t.login.hide : t.login.show} onPress={() => setShown(!shown)}
              style={{ position: "absolute", right: 0, top: 0, width: 48, height: 48, alignItems: "center", justifyContent: "center" }}>
              <Feather name={shown ? "eye-off" : "eye"} size={19} color={colors.muted} />
            </Pressable>
          </View>
        </Field>
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Button title={busy ? t.login.busy : t.login.submit} busy={busy} onPress={() => void submit()} />
      </Card>
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
        <Body>{t.login.noAccount}</Body><LinkText title={t.login.register} onPress={() => router.push("/register")} />
      </View>
      <Hint style={{ textAlign: "center", fontStyle: "italic" }}>{t.tagline}</Hint>
    </Screen>
  );
}
