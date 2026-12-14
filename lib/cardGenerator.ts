/**
 * Card Generator
 *
 * 4 card types per profile:
 *  MD — Marriage Details   : public browsing (name, age, religion, caste, district, education, photo)
 *  AD — Additional Details : unlocked after 1st payment (family, job, income, horoscope details)
 *  CD — Contact Details    : unlocked after 2nd payment (phone, whatsapp, contact person)
 *  FD — Full Details       : complete profile, sent to user email on registration
 */

import { calculateAge } from "@/lib/age";
import { stateOfDistrict } from "@/lib/districts";

export type CardType = "MD" | "AD" | "CD" | "FD";

export interface MDCard {
  cardType: "MD";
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
  profileType: string;
  nakshatra?: string;
  rashi?: string;
  monthlyIncome?: number;
  physicallyChallenge?: boolean;
}

export interface ADCard {
  cardType: "AD";
  profileId: string;
  // All MD fields
  name: string;
  age: number;
  religion: string;
  caste: string;
  district: string;
  state?: string;
  education: string;
  familyClass: string;
  // Personal details marked AD in the profile spec
  gender?: string;
  maritalStatus?: string;
  subCaste?: string;
  motherTongue?: string;
  height?: number;
  weight?: number;
  currentJob?: string;
  complexion?: string;
  physicallyChallenge?: boolean;
  otherDetails?: string;
  // Additional details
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
  manglik?: string;
  nakshatra?: string;
  rashi?: string;
  photos?: string[];
  expectations?: string;
}

export interface CDCard {
  cardType: "CD";
  profileId: string;
  contactPersonName?: string;
  contactNumber?: string;
  whatsappNo?: string;
  email?: string;
  address?: string;
}

export interface FDCard {
  cardType: "FD";
  profileId: string;
  // All fields combined
  [key: string]: any;
}

/** Build MD card from a profile + user document */
export function buildMDCard(user: any, profile: any): MDCard {
  return {
    cardType:     "MD",
    profileId:    user.profileId ?? "",
    name:         user.name ?? "",
    age:          calculateAge(profile.dateOfBirth) ?? profile.age ?? 0,
    religion:     profile.religion ?? "",
    caste:        profile.caste ?? "",
    subCaste:     profile.subCaste,
    district:     profile.nativeDistrict ?? profile.location ?? "",
    state:        profile.state ?? stateOfDistrict(profile.nativeDistrict) ?? "",
    education:    profile.education ?? "",
    currentJob:   profile.currentJob,
    height:       profile.height,
    complexion:   profile.complexion,
    maritalStatus:profile.maritalStatus,
    photo:        profile.photos?.[0],
    familyClass:  user.familyClass ?? profile.familyClass ?? "",
    profileType:  user.profileType ?? profile.profileType ?? "",
    nakshatra:    profile.nakshatra,
    rashi:        profile.rashi,
    monthlyIncome:       profile.monthlyIncome ?? profile.income,
    physicallyChallenge: profile.physicallyChallenge,
  };
}

/** Build AD card */
export function buildADCard(user: any, profile: any): ADCard {
  return {
    cardType:        "AD",
    profileId:       user.profileId ?? "",
    name:            user.name ?? "",
    age:             calculateAge(profile.dateOfBirth) ?? profile.age ?? 0,
    religion:        profile.religion ?? "",
    caste:           profile.caste ?? "",
    district:        profile.nativeDistrict ?? profile.location ?? "",
    state:           profile.state ?? stateOfDistrict(profile.nativeDistrict) ?? "",
    education:       profile.education ?? "",
    familyClass:     user.familyClass ?? profile.familyClass ?? "",
    gender:          profile.gender,
    maritalStatus:   profile.maritalStatus,
    subCaste:        profile.subCaste,
    motherTongue:    profile.motherTongue,
    height:          profile.height,
    weight:          profile.weight,
    currentJob:      profile.currentJob,
    complexion:      profile.complexion,
    physicallyChallenge: profile.physicallyChallenge,
    otherDetails:    profile.otherDetails,
    fatherName:      profile.fatherName,
    fatherOccupation:profile.fatherOccupation,
    motherName:      profile.motherName,
    motherOccupation:profile.motherOccupation,
    totalBrothers:   profile.totalBrothers,
    marriedBrothers: profile.marriedBrothers,
    totalSisters:    profile.totalSisters,
    marriedSisters:  profile.marriedSisters,
    houseDetails:    profile.houseDetails,
    familyStatus:    profile.familyStatus,
    monthlyIncome:   profile.monthlyIncome ?? profile.income,
    placeOfBirth:    profile.placeOfBirth,
    timeOfBirth:     profile.timeOfBirth,
    lagnam:          profile.lagnam,
    manglik:         profile.manglik,
    nakshatra:       profile.nakshatra,
    rashi:           profile.rashi,
    photos:          profile.photos,
    expectations:    profile.expectations,
  };
}

/** Build CD card */
export function buildCDCard(user: any, profile: any): CDCard {
  return {
    cardType:          "CD",
    profileId:         user.profileId ?? "",
    contactPersonName: profile.contactPersonName,
    contactNumber:     profile.contactNumber,
    whatsappNo:        profile.whatsappNo,
    email:             user.email,
    address:           profile.address,
  };
}

/** Build FD card (everything) */
export function buildFDCard(user: any, profile: any): FDCard {
  const md = buildMDCard(user, profile);
  const ad = buildADCard(user, profile);
  const cd = buildCDCard(user, profile);
  return {
    ...md,
    ...ad,
    ...cd,
    cardType:     "FD",
    profileId:    user.profileId ?? "",
    otherDetails: profile.otherDetails,
    address:      profile.address,
    dateOfBirth:  profile.dateOfBirth,
    bio:          profile.bio,
  };
}

/** Check if a favorite's Move-to-Payment lock has expired (3 days) */
export function isPaymentLockExpired(fav: any): boolean {
  if (!fav?.paymentLockExpiresAt) return false;
  return new Date() > new Date(fav.paymentLockExpiresAt);
}

/** Check if the inbox waiting period is still active (the profile itself never expires) */
export function isInboxFrozen(fav: any): boolean {
  if (!fav?.inboxFrozenUntil) return false;
  return new Date() < new Date(fav.inboxFrozenUntil);
}

/** Add 3 days to a date */
export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}
