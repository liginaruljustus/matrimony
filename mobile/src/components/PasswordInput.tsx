import { useState } from "react";
import { Field, Input, LinkText } from "~/components/ui";
import { t } from "~/lib/strings";

/** The member's password, asked again before a change to the account. */
export function PasswordInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [shown, setShown] = useState(false);
  return <>
    <Field label={t.safety.password}>
      <Input accessibilityLabel={t.safety.password} value={value} onChangeText={onChange} secureTextEntry={!shown} autoCapitalize="none" autoCorrect={false} autoComplete="current-password" />
    </Field>
    <LinkText title={shown ? t.login.hide : t.login.show} icon={shown ? "eye-off" : "eye"} onPress={() => setShown(!shown)} />
  </>;
}
