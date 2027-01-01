/** The member's own poster (with their QR code) or video, sharing it, and the screenshot upload. */
import { useRef, useState } from "react";
import { Linking, Platform, Share, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import * as Clipboard from "expo-clipboard";
import * as ImagePicker from "expo-image-picker";
import * as Sharing from "expo-sharing";
import { File, Paths } from "expo-file-system";
import QRCode from "react-native-qrcode-svg";
import { captureRef } from "react-native-view-shot";
import { Body, Button, Field, Hint, LinkText, Notice } from "~/components/ui";
import { Select, toOptions } from "~/components/Select";
import { SITE_URL, api, imageForm, messageOf } from "~/lib/api";
import { formatDate } from "~/lib/format";
import type { SharePick } from "~/lib/storage";
import { t } from "~/lib/strings";
import { colors } from "~/lib/theme";
import type { ActivationData } from "~/components/Activation";

const isVideo = (url: string) => /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url);

export function SharePost({ data, pick, onPick, onUploaded }: {
  data: ActivationData; pick: SharePick; onPick: (pick: SharePick) => void; onUploaded: () => Promise<void>;
}) {
  const poster = useRef<React.ComponentRef<typeof View>>(null);
  const [ratio, setRatio] = useState(0);   // 0 until the picture has loaded
  const [shared, setShared] = useState(false);
  const [busy, setBusy] = useState<"share" | "upload" | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const { promo, profileId, shareProof: proof } = data;
  const picked = !!pick.state && !!pick.language;
  const pickers = (
    <View style={{ gap: 12 }}>
      <Field label={t.share.state}><Select label={t.share.state} value={pick.state} options={toOptions(data.promoStates)} onChange={(state) => onPick({ ...pick, state })} /></Field>
      <Field label={t.share.language}><Select label={t.share.language} value={pick.language} options={toOptions(data.promoLanguages)} onChange={(language) => onPick({ ...pick, language })} /></Field>
    </View>
  );
  if (!picked) return <View style={{ gap: 12 }}><Body>{t.share.pickFirst}</Body>{pickers}</View>;
  if (!promo) return <View style={{ gap: 12 }}>{pickers}<Hint>{t.share.none}</Hint></View>;

  const link = profileId ? `${SITE_URL}/r/${encodeURIComponent(profileId)}` : SITE_URL;
  const caption = [promo.shareText || promo.title, link].join("\n");
  const video = isVideo(promo.mediaUrl ?? "");
  const pending = proof?.status === "PENDING";

  const shareFile = async () => {
    setBusy("share");
    setError("");
    try {
      if (Platform.OS === "web" || !(await Sharing.isAvailableAsync())) { setError(t.share.cantShare); return; }
      let uri: string;
      let mimeType = "image/jpeg";
      if (video) {
        const ext = promo.mediaUrl.match(/\.(\w+)(\?|$)/)?.[1]?.toLowerCase() ?? "mp4";
        uri = (await File.downloadFileAsync(promo.mediaUrl, new File(Paths.cache, `lura-post.${ext}`), { idempotent: true })).uri;
        mimeType = ext === "webm" ? "video/webm" : ext === "mov" ? "video/quicktime" : "video/mp4";
      } else uri = await captureRef(poster, { format: "jpg", quality: 0.95 });
      // The share sheet takes the file only, so the caption waits on the clipboard
      await Clipboard.setStringAsync(caption).then(() => setCopied(true), () => {});
      await Sharing.shareAsync(uri, { mimeType, dialogTitle: promo.title });
      setShared(true);
    } catch { setError(t.share.failed); } finally { setBusy(null); }
  };
  const shareLink = async () => {
    setError("");
    try { await Share.share({ message: caption }); setShared(true); } catch { /* closed */ }
  };
  const upload = async () => {
    setError("");
    let result: ImagePicker.ImagePickerResult;
    try { result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 }); } catch { setError(t.errors.server); return; }
    const asset = result.assets?.[0];
    if (result.canceled || !asset) return;
    setBusy("upload");
    try {
      await api("/api/share-proof", { method: "POST", form: imageForm(asset, pick) });
      await onUploaded();
    } catch (e) { setError(messageOf(e)); } finally { setBusy(null); }
  };

  return (
    <View style={{ gap: 14 }}>
      {pickers}
      {!promo.mediaUrl ? <Body>{promo.title}</Body> : video ? (
        <View style={s.video}><Body>{promo.title}</Body><LinkText title={t.share.watch} icon="external-link" onPress={() => void Linking.openURL(promo.mediaUrl)} /></View>
      ) : (
        // Captured as one picture: the poster, with the member's ID and QR code under it
        <View ref={poster} collapsable={false} style={s.poster}>
          <Image source={promo.mediaUrl} style={{ width: "100%", aspectRatio: ratio || 1 }} contentFit="contain" accessibilityLabel={promo.title}
            onLoad={(e) => setRatio(e.source.width / e.source.height || 1)} />
          <View style={s.band}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={s.brand}>{t.appName}</Text>
              <Text style={s.ref}>{t.share.posterRef(profileId ?? "")}</Text>
              <Text style={s.scan}>{t.share.posterScan}</Text>
            </View>
            <View style={s.qr}><QRCode value={link} size={64} /></View>
          </View>
        </View>
      )}
      <Hint>{t.share.changes(formatDate(promo.nextChangeAt))}</Hint>

      {pending && <Notice tone="warning">{t.share.pending}</Notice>}
      {proof?.status === "REJECTED" && <Notice tone="error">{t.share.rejected(proof.rejectReason)}</Notice>}

      <Hint>{t.share.steps}</Hint>
      {promo.mediaUrl ? <Button icon="share-2" title={busy === "share" ? t.share.preparing : video ? t.share.shareVideo : t.share.sharePoster} busy={busy === "share"} disabled={busy !== null || (!video && !ratio)} onPress={shareFile} /> : null}
      <Button icon="link" variant="outline" title={t.share.shareLink} disabled={busy !== null} onPress={shareLink} />
      {copied && <Notice tone="success">{t.share.captionCopied}</Notice>}
      <Button icon="upload" variant="outline" title={busy === "upload" ? t.share.uploading : pending ? t.share.uploadAgain : t.share.upload} busy={busy === "upload"} disabled={busy !== null || !(shared || pending)} onPress={upload} />
      {!shared && !pending && <Hint>{t.share.shareFirst}</Hint>}
      {error ? <Notice tone="error">{error}</Notice> : null}
    </View>
  );
}

const s = StyleSheet.create({
  poster: { backgroundColor: "#fff", overflow: "hidden" },
  band: { backgroundColor: colors.primary, flexDirection: "row", alignItems: "center", padding: 12, gap: 12 },
  brand: { color: colors.accent, fontWeight: "700", fontSize: 17 },
  ref: { color: "#fff", fontWeight: "700", fontSize: 13 },
  scan: { color: "#fff", fontSize: 12 },
  qr: { backgroundColor: "#fff", padding: 6 },
  video: { gap: 8, padding: 14, borderRadius: 12, backgroundColor: colors.disabled },
});
