/** Gets a PDF from the server, then opens it. */
import { useState } from "react";
import { View } from "react-native";
import { Button, Notice } from "~/components/ui";
import { messageOf } from "~/lib/api";
import { openPdf } from "~/lib/pdf";
import { t } from "~/lib/strings";

export function PdfButton({ path, name, title }: { path: string; name: string; title: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const open = async () => {
    setBusy(true);
    setError("");
    try { await openPdf(path, name); } catch (e) { setError(messageOf(e)); } finally { setBusy(false); }
  };
  return (
    <View style={{ gap: 8 }}>
      <Button title={busy ? t.pdf.preparing : title} icon="file-text" variant="outline" busy={busy} onPress={() => void open()} />
      {error ? <Notice tone="error">{error}</Notice> : null}
    </View>
  );
}
