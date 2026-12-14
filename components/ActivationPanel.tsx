"use client";

/**
 * Dashboard panel for go-live activation and the regular share (lib/activation.ts):
 *  - profile submitted but not live → the 3 steps (join Lura NCS, follow, share)
 *  - live and a share is due        → "Become an Ambassador for Lura" reminder; it can
 *                                     always be skipped (sharers enter the monthly lucky draw)
 *  Before sharing, the member picks their State and Language and gets the matching poster.
 */
import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { SearchDropdown } from "@/components/SearchDropdown";
import { CheckCircle, Clock, ExternalLink, Rocket, Megaphone, X, Download, Upload, Hourglass, AlertCircle, Gift } from "lucide-react";

type Promo = { category: string; title: string; mediaUrl: string; shareText?: string; nextChangeAt: string };
type Activation = {
  submitted: boolean;
  live: boolean;
  liveAt: string | null;
  pendingActivation: boolean;
  tasks: { ncs: boolean; follow: boolean; share: boolean };
  ncsUserId: string | null;
  followed: string[];
  shareDue: boolean;
  promo: Promo | null;
  promoStates: string[];
  promoLanguages: string[];
  ncsSiteUrl: string;
  socialLinks: { name: string; url: string }[];
  days: { activation: number; ncs: number; allDone: number; shareReminder: number };
  profileId: string | null;
  shareProof: ShareProof | null;
};
type ShareProof = { status: "PENDING" | "AUTO_CONFIRMED" | "APPROVED" | "REJECTED"; rejectReason: string | null; createdAt: string; clicks: number };

const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

const isVideo = (url: string) => /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url);

/** The member's personal link — a visit confirms their share (app/r/[code]). */
const personalLink = (profileId: string) =>
  `${typeof window !== "undefined" ? window.location.origin : ""}/r/${encodeURIComponent(profileId)}`;

const loadImage = (src: string, cors = false) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    if (cors) i.crossOrigin = "anonymous";
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = src;
  });

/**
 * The poster with a band underneath: the member's Profile ID and a QR code to
 * their personal link — so a status screenshot can be matched to this member,
 * and anyone scanning it confirms the share. Null when the image can't be
 * redrawn (e.g. the image host doesn't allow it); the plain poster is used then.
 */
async function personalisePoster(mediaUrl: string, profileId: string, link: string): Promise<Blob | null> {
  try {
    const img = await loadImage(mediaUrl, true);
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const band = Math.max(140, Math.round(w * 0.2));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h + band;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    ctx.fillStyle = "#7a1f2b";
    ctx.fillRect(0, h, w, band);
    const qrSize = band - 24;
    const qr = await loadImage(await QRCode.toDataURL(link, { margin: 1, width: qrSize }));
    ctx.drawImage(qr, w - qrSize - 12, h + 12, qrSize, qrSize);
    const pad = Math.round(band * 0.14);
    ctx.fillStyle = "#d4af37";
    ctx.font = `bold ${Math.round(band * 0.2)}px sans-serif`;
    ctx.fillText("Lura Matrimony", pad, h + pad + band * 0.18);
    ctx.fillStyle = "#ffffff";
    ctx.font = `bold ${Math.round(band * 0.17)}px monospace`;
    ctx.fillText(`Ref: ${profileId}`, pad, h + pad + band * 0.45);
    ctx.font = `${Math.round(band * 0.13)}px sans-serif`;
    ctx.fillText("Scan the QR code to join", pad, h + pad + band * 0.68);
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  } catch {
    return null;
  }
}

/** Share status of the member's latest screenshot. */
function ProofStatus({ proof }: { proof: ShareProof | null }) {
  if (!proof) return null;
  if (proof.status === "PENDING") {
    return (
      <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
        <Hourglass size={13} className="mt-0.5 shrink-0" />
        Screenshot received — waiting for confirmation. It is confirmed as soon as someone opens your link,
        or after our team checks it.
      </p>
    );
  }
  if (proof.status === "REJECTED") {
    return (
      <p className="flex items-start gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
        <AlertCircle size={13} className="mt-0.5 shrink-0" />
        Your last share could not be confirmed{proof.rejectReason ? `: ${proof.rejectReason}` : ""}. Please share it again and upload a new screenshot.
      </p>
    );
  }
  return null;
}

type Pick = { state: string; language: string };
const PICK_KEY = "lura-share-pick";
export const SKIP_KEY = "lura-share-skipped";
const query = (p: Pick) => `?${new URLSearchParams({ state: p.state, language: p.language })}`;

/** Monthly lucky draw note (Lura notes 03-12-2025). */
function LuckyDrawNote() {
  return (
    <p className="flex items-start gap-1.5 rounded-lg bg-[#d4af37]/10 px-3 py-2 text-xs text-[#7a5b00] dark:text-[#e5c158]">
      <Gift size={13} className="mt-0.5 shrink-0" />
      <span>
        <strong>Monthly lucky draw:</strong> members who share our content take part in the lucky draw every month.
        If you skip, you are not eligible for that draw.
      </span>
    </p>
  );
}

/** The member's State and Language — asked before sharing, so the matching poster is given. */
function PickStateLanguage({
  pick, states, languages, onChange,
}: {
  pick: Pick; states: string[]; languages: string[]; onChange: (p: Pick) => void;
}) {
  const cls = "w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm focus:border-[#7a1f2b] focus:outline-none";
  return (
    <div className="grid grid-cols-2 gap-2">
      <div className="text-xs font-semibold text-slate-700">
        Your State
        <div className="mt-1 font-normal">
          <SearchDropdown
            strict
            value={pick.state ?? ""}
            onChange={(v) => onChange({ ...pick, state: v })}
            options={states}
            placeholder="Search state…"
            className={cls}
          />
        </div>
      </div>
      <div className="text-xs font-semibold text-slate-700">
        Your Language
        <div className="mt-1 font-normal">
          <SearchDropdown
            strict
            value={pick.language ?? ""}
            onChange={(v) => onChange({ ...pick, language: v })}
            options={languages}
            placeholder="Search language…"
            className={cls}
          />
        </div>
      </div>
    </div>
  );
}

/** The personalised poster / video, the share buttons and the screenshot upload. */
function PromoShare({
  promo, profileId, proof, onUploaded, pick, states, languages, onPick,
}: {
  promo: Promo | null; profileId: string | null; proof: ShareProof | null; onUploaded: () => void;
  pick: Pick; states: string[]; languages: string[]; onPick: (p: Pick) => void;
}) {
  const [opened, setOpened] = useState(false);
  const [poster, setPoster] = useState<{ blob: Blob; url: string } | null>(null);
  const [shot, setShot] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const link = profileId ? personalLink(profileId) : "";
  const video = !!promo?.mediaUrl && isVideo(promo.mediaUrl);

  // Build the personalised poster once (images only)
  useEffect(() => {
    let url = "";
    let cancelled = false;
    if (promo?.mediaUrl && !video && profileId) {
      personalisePoster(promo.mediaUrl, profileId, link).then((blob) => {
        if (blob && !cancelled) { url = URL.createObjectURL(blob); setPoster({ blob, url }); }
      });
    }
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [promo?.mediaUrl, video, profileId, link]);

  const picked = !!pick.state && !!pick.language;
  if (!picked) {
    return (
      <div className="space-y-2">
        <p className="text-xs text-slate-600">First tell us your State and Language — we&apos;ll give you the poster for them.</p>
        <PickStateLanguage pick={pick} states={states} languages={languages} onChange={onPick} />
      </div>
    );
  }
  if (!promo) {
    return (
      <div className="space-y-2">
        <PickStateLanguage pick={pick} states={states} languages={languages} onChange={onPick} />
        <p className="text-xs text-slate-500">The admin hasn&apos;t added a poster or video to share yet.</p>
      </div>
    );
  }
  const text = [promo.shareText || promo.title, link].filter(Boolean).join("\n");
  const fileName = `lura-${(promo.category || "post").toLowerCase()}-${profileId ?? ""}`;

  // The personalised poster (or the video) as a file the phone can share
  const mediaFile = async (): Promise<File | null> => {
    try {
      if (poster) return new File([poster.blob], `${fileName}.jpg`, { type: "image/jpeg" });
      if (promo.mediaUrl) {
        const blob = await fetch(promo.mediaUrl).then((r) => (r.ok ? r.blob() : null));
        if (blob) return new File([blob], `${fileName}.${blob.type.split("/")[1] || "jpg"}`, { type: blob.type });
      }
    } catch { /* not shareable as a file */ }
    return null;
  };
  // Share sheet with the file (pick WhatsApp → My status, or Instagram); false if the phone can't
  const shareFile = async (withText: boolean) => {
    const file = await mediaFile();
    if (!file || typeof navigator === "undefined" || !("canShare" in navigator) || !navigator.canShare({ files: [file] })) return false;
    try {
      await navigator.share(withText ? { files: [file], text } : { files: [file] });
    } catch { /* closed the share sheet */ }
    return true;
  };
  const download = () => {
    const a = document.createElement("a");
    a.href = poster?.url ?? promo.mediaUrl;
    a.download = `${fileName}.jpg`;
    a.target = "_blank";
    a.rel = "noopener";
    a.click();
  };
  const open = (url: string) => window.open(url, "_blank", "noopener");

  const channels: { key: string; label: string; cls: string; go: () => Promise<void> }[] = [
    {
      key: "status", label: "WhatsApp Status", cls: "bg-green-600 hover:bg-green-700",
      go: async () => { if (!(await shareFile(true))) { download(); open(`https://wa.me/?text=${encodeURIComponent(text)}`); } },
    },
    {
      key: "groups", label: "WhatsApp Groups", cls: "bg-emerald-700 hover:bg-emerald-800",
      go: async () => { if (!(await shareFile(true))) open(`https://wa.me/?text=${encodeURIComponent(text)}`); },
    },
    {
      key: "instagram", label: "Instagram", cls: "bg-gradient-to-r from-fuchsia-600 to-orange-500 hover:opacity-90",
      go: async () => { if (!(await shareFile(false))) { download(); open("https://www.instagram.com/"); } },
    },
    {
      key: "facebook", label: "Facebook", cls: "bg-[#1877f2] hover:bg-[#1465d0]",
      go: async () => { open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}&quote=${encodeURIComponent(promo.shareText || promo.title)}`); },
    },
  ];

  const upload = async () => {
    if (!shot) return;
    setUploading(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", shot);
      form.append("state", pick.state);
      form.append("language", pick.language);
      const res = await fetch("/api/share-proof", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Upload failed"); return; }
      setShot(null);
      onUploaded();
    } catch {
      setError("Network error — please try again");
    } finally {
      setUploading(false);
    }
  };

  const pending = proof?.status === "PENDING";

  return (
    <div className="space-y-3">
      <PickStateLanguage pick={pick} states={states} languages={languages} onChange={onPick} />
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
        {video ? (
          <video src={promo.mediaUrl} controls className="max-h-72 w-full bg-black object-contain" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={poster?.url ?? promo.mediaUrl} alt={promo.title} className="max-h-72 w-full object-contain" />
        )}
        <div className="px-3 py-2">
          {promo.category && <span className="text-[10px] font-bold uppercase tracking-widest text-[#7a1f2b]">{promo.category}</span>}
          <p className="text-sm font-semibold text-slate-800">{promo.title}</p>
          <p className="text-[11px] text-slate-400">Changes on {fmtDate(promo.nextChangeAt)}</p>
        </div>
      </div>

      <ProofStatus proof={proof} />

      <ol className="space-y-1 text-xs text-slate-600">
        <li><strong>1.</strong> Share it on <strong>WhatsApp Status</strong>, <strong>WhatsApp Groups</strong>, <strong>Instagram</strong> or <strong>Facebook</strong>.</li>
        <li><strong>2.</strong> Take a <strong>screenshot</strong> showing our post, and upload it below.</li>
      </ol>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {channels.map((c) => (
          <button
            key={c.key}
            onClick={() => { setOpened(true); c.go(); }}
            className={`rounded-lg px-3 py-2 text-xs font-bold text-white ${c.cls}`}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {poster && (
          <a
            href={poster.url}
            download={`${fileName}.jpg`}
            onClick={() => setOpened(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Download size={13} /> Download poster
          </a>
        )}
      </div>

      <div className={`rounded-lg border border-dashed p-3 ${opened || pending ? "border-slate-300" : "border-slate-200 opacity-60"}`}>
        <label className="mb-2 block text-xs font-semibold text-slate-700">
          {pending ? "Upload a different screenshot (optional)" : "Screenshot of your share"}
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="file"
            accept="image/*"
            disabled={!opened && !pending}
            onChange={(e) => setShot(e.target.files?.[0] ?? null)}
            className="min-w-0 flex-1 text-xs file:mr-2 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold"
          />
          <button
            onClick={upload}
            disabled={!shot || uploading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#7a1f2b] px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            <Upload size={13} /> {uploading ? "Uploading…" : "Submit screenshot"}
          </button>
        </div>
        {!opened && !pending && <p className="mt-1 text-[11px] text-slate-400">Share the post first.</p>}
        {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      </div>
    </div>
  );
}

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <div className={`rounded-xl border p-4 ${done ? "border-green-200 bg-green-50/60" : "border-slate-200 bg-white"}`}>
      <div className="mb-2 flex items-center gap-2">
        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${done ? "bg-green-600 text-white" : "bg-[#7a1f2b]/10 text-[#7a1f2b]"}`}>
          {done ? <CheckCircle size={14} /> : n}
        </span>
        <p className="text-sm font-bold text-slate-900">{title}</p>
        {done && <span className="ml-auto text-[11px] font-bold text-green-700">Done</span>}
      </div>
      {!done && children}
    </div>
  );
}

export function ActivationPanel() {
  const [data, setData] = useState<Activation | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [ncsId, setNcsId] = useState("");
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const [pick, setPick] = useState<Pick>({ state: "", language: "" });
  // Skip hides the reminder for this visit only (cleared on the login page)
  const [skipped, setSkipped] = useState(false);
  useEffect(() => {
    try { setSkipped(sessionStorage.getItem(SKIP_KEY) === "1"); } catch { /* private mode */ }
  }, []);
  const skip = () => {
    setSkipped(true);
    try { sessionStorage.setItem(SKIP_KEY, "1"); } catch { /* private mode */ }
    fetch("/api/activation", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ task: "skip" }),
    }).catch(() => { /* counted next time */ });
  };

  const load = useCallback(async (p: Pick) => {
    const res = await fetch(`/api/activation${query(p)}`);
    if (res.ok) setData(await res.json());
  }, []);
  useEffect(() => {
    let saved: Pick = { state: "", language: "" };
    try { saved = { ...saved, ...JSON.parse(localStorage.getItem(PICK_KEY) ?? "{}") }; } catch { /* none saved */ }
    setPick(saved);
    load(saved);
  }, [load]);
  const choose = (p: Pick) => {
    setPick(p);
    try { localStorage.setItem(PICK_KEY, JSON.stringify(p)); } catch { /* private mode */ }
    if (p.state && p.language) load(p);
  };
  const promoProps = {
    pick, onPick: choose, states: data?.promoStates ?? [], languages: data?.promoLanguages ?? [],
    onUploaded: () => load(pick),
  };


  const submit = async (task: string, extra: Record<string, unknown> = {}) => {
    setBusy(task);
    setError("");
    try {
      const res = await fetch(`/api/activation${query(pick)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task, ...extra }),
      });
      const json = await res.json();
      if (!res.ok) { setError(json.error ?? "Something went wrong"); return; }
      setData(json);
    } catch {
      setError("Network error — please try again");
    } finally {
      setBusy(null);
    }
  };

  if (!data || !data.submitted) return null;

  // ── Waiting to go live: the 3 steps ──
  if (data.pendingActivation) {
    const doneCount = [data.tasks.ncs, data.tasks.follow, data.tasks.share].filter(Boolean).length;
    const links = data.socialLinks ?? [];
    return (
      <div className="overflow-hidden rounded-2xl border-2 border-[#d4af37]/60 bg-white">
        <div className="flex flex-wrap items-start gap-3 bg-gradient-to-r from-[#7a1f2b] to-[#5a1820] px-5 py-4 text-white">
          <Rocket size={20} className="mt-0.5 shrink-0 text-[#d4af37]" />
          <div className="min-w-0 flex-1">
            <p className="font-bold">Make your profile live — {doneCount} of 3 steps done</p>
            <p className="text-sm text-white/80">
              Your profile goes live on <strong>{data.liveAt ? fmtDate(data.liveAt) : "—"}</strong>.
              Joining Lura NCS brings it to {data.days.ncs} days; all 3 steps make it live
              {data.days.allDone === 0 ? " straight away" : ` in ${data.days.allDone} days`}.
              Browsing and proposals open once your profile is live.
            </p>
          </div>
        </div>

        <div className="space-y-3 p-5">
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}

          <Step n={1} title="Join Lura NCS" done={data.tasks.ncs}>
            <p className="mb-2 text-xs text-slate-600">
              Become a member on Lura NCS (it also gives you Lura Jobs and Lura Ads), then enter your Lura NCS user ID here.
            </p>
            <a href={data.ncsSiteUrl} target="_blank" rel="noopener noreferrer" className="mb-2 inline-flex items-center gap-1 text-xs font-bold text-[#7a1f2b] underline">
              Open Lura NCS <ExternalLink size={11} />
            </a>
            <div className="flex gap-2">
              <input
                value={ncsId}
                onChange={(e) => setNcsId(e.target.value)}
                placeholder="Your Lura NCS user ID"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-[#7a1f2b] focus:outline-none"
              />
              <button
                onClick={() => submit("ncs", { ncsUserId: ncsId })}
                disabled={busy !== null || ncsId.trim().length < 3}
                className="rounded-lg bg-[#7a1f2b] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                {busy === "ncs" ? "Saving…" : "Submit"}
              </button>
            </div>
          </Step>

          <Step n={2} title="Follow our channels" done={data.tasks.follow}>
            {links.length === 0 ? (
              <button
                onClick={() => submit("follow", { followed: [] })}
                disabled={busy !== null}
                className="rounded-lg bg-[#7a1f2b] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                {busy === "follow" ? "Saving…" : "Mark as done"}
              </button>
            ) : (
              <>
                <p className="mb-2 text-xs text-slate-600">Open each one, follow or subscribe, then tick it.</p>
                <ul className="mb-3 space-y-2">
                  {links.map((l) => (
                    <li key={l.name} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id={`follow-${l.name}`}
                        checked={!!ticked[l.name]}
                        onChange={(e) => setTicked({ ...ticked, [l.name]: e.target.checked })}
                        className="h-4 w-4 accent-[#7a1f2b]"
                      />
                      <label htmlFor={`follow-${l.name}`} className="flex-1 text-sm text-slate-700">{l.name}</label>
                      <a href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-bold text-[#7a1f2b] underline">
                        Open <ExternalLink size={11} />
                      </a>
                    </li>
                  ))}
                </ul>
                <button
                  onClick={() => submit("follow", { followed: links.filter((l) => ticked[l.name]).map((l) => l.name) })}
                  disabled={busy !== null || !links.every((l) => ticked[l.name])}
                  className="rounded-lg bg-[#7a1f2b] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  {busy === "follow" ? "Saving…" : "I followed all of them"}
                </button>
              </>
            )}
          </Step>

          <Step n={3} title="Become an Ambassador for Lura — share our post" done={data.tasks.share}>
            <PromoShare promo={data.promo} profileId={data.profileId} proof={data.shareProof} {...promoProps} />
          </Step>
        </div>
      </div>
    );
  }

  // ── Live: regular share reminder (Skip is always allowed) ──
  if (data.live && data.shareDue && !skipped) {
    return (
      <div className="rounded-2xl border-2 border-green-200 bg-white p-5">
        <div className="mb-3 flex items-start gap-3">
          <Megaphone size={20} className="mt-0.5 shrink-0 text-green-600" />
          <div className="min-w-0 flex-1">
            <p className="font-bold text-slate-900">Become an Ambassador for Lura</p>
            <p className="text-sm text-slate-600">To keep your profile active, you will need to share content.</p>
          </div>
          <button
            onClick={skip}
            disabled={busy !== null}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 disabled:opacity-50"
          >
            <X size={13} /> Skip
          </button>
        </div>
        {error && <p className="mb-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
        <div className="mb-3"><LuckyDrawNote /></div>
        <PromoShare promo={data.promo} profileId={data.profileId} proof={data.shareProof} {...promoProps} />
      </div>
    );
  }

  return null;
}

/** Small status line used by the Dashboard status card. */
export function GoLiveNote({ liveAt }: { liveAt?: string | null }) {
  if (!liveAt || new Date(liveAt) <= new Date()) return null;
  return (
    <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-amber-700">
      <Clock size={12} /> Goes live on {fmtDate(liveAt)}
    </p>
  );
}

