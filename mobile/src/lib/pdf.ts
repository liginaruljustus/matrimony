import { Platform } from "react-native";
import { Directory, File, Paths } from "expo-file-system";
import * as IntentLauncher from "expo-intent-launcher";
import * as Sharing from "expo-sharing";
import { ApiError, apiFile } from "~/lib/api";
import { t } from "~/lib/strings";

const folder = () => new Directory(Paths.cache, "pdf");

/** PDFs hold personal details, so none stay in the app after the next one or after signing out. */
export function clearPdfs() {
  if (Platform.OS === "web") return;
  try { const dir = folder(); if (dir.exists) dir.delete(); } catch { /* nothing to remove */ }
}

/** Opens the PDF in the phone's viewer, where it can also be saved and sent. iPhones show it from their share menu. */
export async function openPdf(path: string, name: string) {
  if (Platform.OS === "web") throw new ApiError(t.pdf.cantShare, 0);
  const data = await apiFile(path);
  clearPdfs();
  folder().create({ intermediates: true });
  const file = new File(folder(), `${name}.pdf`);
  await file.write(new Uint8Array(data));
  if (Platform.OS === "android") {
    const flags = 1;   // FLAG_GRANT_READ_URI_PERMISSION: the viewer may read this one file
    try { await IntentLauncher.startActivityAsync("android.intent.action.VIEW", { data: file.contentUri, type: "application/pdf", flags }); return; } catch { /* no PDF viewer: share it instead */ }
  }
  if (!(await Sharing.isAvailableAsync())) throw new ApiError(t.pdf.cantShare, 0);
  await Sharing.shareAsync(file.uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: name });
}
