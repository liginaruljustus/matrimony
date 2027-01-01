import { useState } from "react";
import { router } from "expo-router";
import { Linking, Text, View } from "react-native";
import Constants from "expo-constants";
import * as Clipboard from "expo-clipboard";
import { DetailRow } from "~/components/Details";
import { Button, Card, Confirm, Heading, Hint, LinkText, Screen } from "~/components/ui";
import { SITE_URL } from "~/lib/api";
import { optionLabel } from "~/lib/format";
import { useSession } from "~/lib/session";
import { t } from "~/lib/strings";
import { colors } from "~/lib/theme";

export default function Account() {
  const { member, signOut } = useSession();
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState(false);
  if (!member) return null;
  const page = (path: string) => void Linking.openURL(SITE_URL + path).catch(() => {});

  return (
    <Screen edges={["bottom"]}>
      <Card>
        <Heading>{t.account.title}</Heading>
        <View style={{ gap: 4 }}>
          <Hint>{t.account.profileId}</Hint>
          <Text selectable style={{ fontSize: 18, fontWeight: "700", color: colors.primary }}>{member.profileId}</Text>
          <LinkText title={copied ? t.common.copied : t.common.copy} icon={copied ? "check" : "copy"} onPress={() => void Clipboard.setStringAsync(member.profileId).then(() => setCopied(true))} />
        </View>
        {member.autoPassword ? (
          <View style={{ gap: 4 }}>
            <Hint>{t.account.password}</Hint>
            <Text style={{ fontSize: 18, fontWeight: "700", color: colors.primary }}>{shown ? member.autoPassword : "••••••"}</Text>
            <LinkText title={shown ? t.login.hide : t.login.show} icon={shown ? "eye-off" : "eye"} onPress={() => setShown(!shown)} />
          </View>
        ) : null}
        <Hint>{t.account.passwordHint}</Hint>
      </Card>
      <Card>
        <Heading>{t.account.registered}</Heading>
        <View>
          <DetailRow label={t.register.email} value={member.email} />
          {member.phone ? <DetailRow label={t.register.phone} value={member.phone} /> : null}
          <DetailRow label={t.account.type} value={member.profileType === "GROOM" ? t.home.groom : t.home.bride} />
          {member.familyClass ? <DetailRow label={t.account.familyClass} value={optionLabel("familyStatus", member.familyClass)} /> : null}
        </View>
      </Card>
      <Card style={{ gap: 18 }}>
        <LinkText title={t.account.terms} icon="external-link" onPress={() => page("/terms-of-use")} />
        <LinkText title={t.account.privacy} icon="external-link" onPress={() => page("/privacy-policy")} />
        <LinkText title={t.account.contact} icon="external-link" onPress={() => page("/contact")} />
      </Card>
      <Card style={{ gap: 18 }}>
        <LinkText title={member.isFrozen || member.isAutoFrozen ? t.safety.unfreeze : t.safety.freeze} icon={member.isFrozen || member.isAutoFrozen ? "unlock" : "lock"} onPress={() => router.push("/freeze")} />
        <LinkText title={t.safety.blockedTitle} icon="slash" onPress={() => router.push("/blocked")} />
        <LinkText title={t.safety.deleteAccount} icon="trash-2" onPress={() => router.push("/delete-account")} />
      </Card>
      <Button title={t.account.signOut} icon="log-out" variant="danger" onPress={() => setAsking(true)} />
      <Hint style={{ textAlign: "center" }}>{t.account.version(Constants.expoConfig?.version ?? "")}</Hint>
      <Confirm visible={asking} title={t.account.signOutTitle} text={t.account.signOutText} yes={t.account.signOut} busy={leaving}
        onYes={() => { setLeaving(true); void signOut(); }} onCancel={() => setAsking(false)} />
    </Screen>
  );
}
