"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Star, MapPin, GraduationCap, CheckCircle, Heart, Users,
  ChevronDown, ChevronUp, Inbox, Phone, MessageCircle, User,
} from "lucide-react";
import { PhotoLightbox } from "@/components/PhotoLightbox";
import { DownloadADPdfButton } from "@/components/ADDetails";
import { FAMILY_CLASS_COLORS as CLASS_COLOR, FAMILY_CLASS_FALLBACK } from "@/lib/familyClass";
import { ProfileIdBadge } from "@/components/ProfileIdBadge";
import { formatArea } from "@/lib/districts";
import { religionLabel } from "@/lib/religions";

type AcceptedItem = {
  favoriteId: string;
  groomUserId: string;
  firstPaidAt: string;
  isAccepted: boolean;
  acceptedAt: string | null;
  mdCard: {
    profileId: string;
    name: string;
    age: number;
    religion: string;
    caste: string;
    subCaste?: string;
    district: string;
    state?: string;
    education: string;
    currentJob?: string;
    height?: number;
    complexion?: string;
    maritalStatus?: string;
    photo?: string;
    familyClass: string;
    nakshatra?: string;
    rashi?: string;
    fatherName?: string;
    fatherOccupation?: string;
    motherName?: string;
    motherOccupation?: string;
    totalBrothers?: number;
    marriedBrothers?: number;
    totalSisters?: number;
    marriedSisters?: number;
    houseDetails?: string;
    familyStatus?: string;
    monthlyIncome?: number;
    placeOfBirth?: string;
    timeOfBirth?: string;
    lagnam?: string;
    photos?: string[];
    expectations?: string;
  } | null;
  secondPaidAt: string | null;
  cdCard: {
    contactPersonName?: string;
    contactNumber?: string;
    whatsappNo?: string;
    email?: string;
    address?: string;
  } | null;
};


export default function AcceptedPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [accepted, setAccepted] = useState<AcceptedItem[]>([]);
  const [loading, setLoading]   = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/bride/inbox");
      if (res.status === 403) { router.push("/dashboard"); return; }
      const data = await res.json();
      setAccepted((data.inbox ?? []).filter((i: AcceptedItem) => i.isAccepted));
    } catch {
      setAccepted([]);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (status === "unauthenticated") { router.push("/login"); return; }
    if (status === "authenticated") {
      if ((session?.user as any)?.profileType !== "BRIDE") {
        router.push("/dashboard");
        return;
      }
      load();
    }
  }, [status, session, load, router]);

  if (status === "loading" || loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#d4af37] border-t-[#7a1f2b]" />
      </div>
    );
  }

  return (
    <div className="bg-[#faf7f2] dark:bg-neutral-100 min-h-screen">
      <div className="mx-auto max-w-4xl px-4 py-8">
        {/* Header */}
        <div className="mb-6">
          <h1 className="flex items-center gap-2 text-2xl font-bold text-green-700">
            <CheckCircle size={22} />
            Accepted Proposals
          </h1>
          <p className="mt-0.5 text-sm text-neutral-500">
            Grooms whose proposals your family has accepted
          </p>
        </div>

        {accepted.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <Heart size={52} className="mb-4 text-neutral-200" strokeWidth={1.5} />
            <h2 className="text-lg font-semibold text-neutral-600">No Accepted Proposals Yet</h2>
            <p className="mt-1 text-sm text-neutral-400">
              When you accept a proposal in your inbox, it will appear here.
            </p>
            <Link
              href="/bride-inbox"
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#7a1f2b] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#6b1823] transition-colors"
            >
              <Inbox size={15} />
              Go to Proposals
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {accepted.map((item) => (
              <AcceptedGroomCard key={item.favoriteId} item={item} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Accepted Groom Card ───────────────────────────────────────────────────────
function AcceptedGroomCard({ item }: { item: AcceptedItem }) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const card = item.mdCard;
  // Name is withheld until the groom's Final Payment is approved
  const displayName = card?.name || card?.profileId || "Profile";
  const allPhotos = card?.photos?.length ? card.photos : card?.photo ? [card.photo] : [];
  if (!card) return null;


  return (
    <div className="overflow-hidden rounded-2xl border border-green-200 bg-white dark:bg-neutral-100 shadow-sm hover:shadow-md transition-all">
      {/* Photo */}
      <div className="relative h-64 bg-gradient-to-br from-[#7a1f2b]/10 to-[#d4af37]/10">
        {card.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={card.photo}
            alt={displayName}
            onClick={() => setLightboxIndex(Math.max(0, allPhotos.indexOf(card.photo!)))}
            className="h-full w-full cursor-zoom-in bg-neutral-100 object-contain"
          />
        ) : null}
        {lightboxIndex !== null && allPhotos.length > 0 && (
          <PhotoLightbox
            photos={allPhotos}
            index={lightboxIndex}
            alt={displayName}
            onClose={() => setLightboxIndex(null)}
            onIndexChange={setLightboxIndex}
          />
        )}
        {!card.photo && (
          <div className="flex h-full items-center justify-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#7a1f2b]/20 text-2xl font-bold text-[#7a1f2b]">
              {displayName.charAt(0)}
            </div>
          </div>
        )}
        <span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${
          CLASS_COLOR[card.familyClass] ?? FAMILY_CLASS_FALLBACK
        }`}>
          {card.familyClass}
        </span>
        <div className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-green-500 px-2 py-0.5 text-[10px] font-bold text-white">
          <CheckCircle size={10} />
          Accepted
        </div>
      </div>

      {/* Info */}
      <div className="p-4">
        <div className="flex items-start justify-between">
          {card.name ? (
            <h3 className="font-bold text-neutral-900 dark:text-neutral-900">{card.name}</h3>
          ) : (
            <h3><ProfileIdBadge id={card.profileId} size="md" /></h3>
          )}
          {card.name && <ProfileIdBadge id={card.profileId} size="xs" />}
        </div>
        <p className="mt-0.5 text-xs text-neutral-500">
          {card.age} yrs · {card.maritalStatus?.replace("_", " ") ?? "Single"}
        </p>

        <div className="mt-2 space-y-1">
          <p className="flex items-center gap-1 text-[11px] text-neutral-500">
            <Star size={10} className="text-[#d4af37]" />
            {religionLabel(card.religion)} · {card.caste}
          </p>
          <p className="flex items-center gap-1 text-[11px] text-neutral-500">
            <MapPin size={10} className="text-[#7a1f2b]" />
            {formatArea(card.district, card.state)}
          </p>
          <p className="flex items-center gap-1 text-[11px] text-neutral-500">
            <GraduationCap size={10} className="text-[#7a1f2b]" />
            {card.education}
          </p>
          {card.currentJob && (
            <p className="text-[11px] text-neutral-400">💼 {card.currentJob}</p>
          )}
          {card.nakshatra && (
            <p className="text-[11px] text-neutral-400">★ {card.nakshatra} · {card.rashi}</p>
          )}
        </div>

        {/* Additional details — download only (PDF with photos) */}
        <DownloadADPdfButton card={card} />

        {/* Contact Details (CD) — unlocked once groom's Final Payment is admin-approved */}
        {item.cdCard ? (
          <div className="mt-3 rounded-lg border border-green-200 bg-green-50 p-3">
            <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-green-700">
              <Phone size={12} />
              Contact Details Unlocked
            </p>
            <div className="space-y-1">
              {item.cdCard.contactPersonName && (
                <p className="flex items-center gap-1.5 text-[11px] text-neutral-700">
                  <User size={11} className="text-green-700" />
                  {item.cdCard.contactPersonName}
                </p>
              )}
              {item.cdCard.contactNumber && (
                <p className="flex items-center gap-1.5 text-[11px] text-neutral-700">
                  <Phone size={11} className="text-green-700" />
                  {item.cdCard.contactNumber}
                </p>
              )}
              {item.cdCard.whatsappNo && (
                <p className="flex items-center gap-1.5 text-[11px] text-neutral-700">
                  <MessageCircle size={11} className="text-green-700" />
                  {item.cdCard.whatsappNo}
                </p>
              )}
              {item.cdCard.address && (
                <p className="flex items-start gap-1.5 text-[11px] text-neutral-700">
                  <MapPin size={11} className="mt-0.5 shrink-0 text-green-700" />
                  {item.cdCard.address}
                </p>
              )}
            </div>
          </div>
        ) : (
          <p className="mt-3 text-[10px] text-neutral-400">
            Contact details will appear here once the groom completes the payment.
          </p>
        )}

        {/* Dates */}
        <div className="mt-3 space-y-0.5">
          {item.acceptedAt && (
            <p className="flex items-center gap-1 text-[10px] font-semibold text-green-700">
              <CheckCircle size={10} />
              Accepted on {new Date(item.acceptedAt).toLocaleDateString("en-IN", {
                day: "numeric", month: "short", year: "numeric",
              })}
            </p>
          )}
          <p className="text-[10px] text-neutral-400">
            Proposal received {new Date(item.firstPaidAt).toLocaleDateString("en-IN", {
              day: "numeric", month: "short", year: "numeric",
            })}
          </p>
        </div>
      </div>
    </div>
  );
}

// ── Detail field (label + value) ─────────────────────────────────────────────
function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[9px] font-bold uppercase tracking-wide text-neutral-400">{label}</p>
      <p className="mt-0.5 text-[11px] font-semibold text-neutral-700">{value}</p>
    </div>
  );
}
