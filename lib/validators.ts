import { z } from "zod";
import { CODES_BY_LENGTH } from "./countryCodes";
import { RELIGION_VALUES } from "@/lib/religions";
import { MANGLIK_VALUES } from "@/lib/astroData";

function validate10DigitPhone(v: string): boolean {
  if (!v || typeof v !== "string") return false;
  const match = CODES_BY_LENGTH.find((code) => v.startsWith(code));
  const numberPart = match ? v.slice(match.length) : v.replace(/^\+\d{1,4}/, "");
  const digits = numberPart.replace(/\D/g, "");
  return digits.length === 10;
}

export const registerSchema = z.object({
  name: z.string().min(2, "Name must have at least 2 characters"),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Password must have at least 8 characters"),
});

export const registerWithRoleSchema = z.object({
  name: z.string().min(2, "Name must have at least 2 characters"),
  email: z.string().email("Enter a valid email"),
  phone: z.string().length(10, "Phone number must be 10 digits").regex(/^\d{10}$/, "Enter a valid 10-digit phone number"),
  profileType: z.enum(["BRIDE", "GROOM"], { message: "Select Bride or Groom" }),
  familyClass: z.enum(["MC", "UC", "EC"], { message: "Select family class" }),
});

export const profileSchema = z.object({
  age: z.coerce.number().min(21).max(60),
  religion: z.string().min(2),
  caste: z.string().min(2),
  location: z.string().min(2),
  education: z.string().min(2),
  income: z.coerce.number().min(1),
  bio: z.string().max(500).optional(),
});

/** Male 21, Female 18. Returns the message to show, or null when old enough. */
export function underAgeMessage(age: number, gender: "MALE" | "FEMALE"): string | null {
  const minAge = gender === "FEMALE" ? 18 : 21;
  return age < minAge ? `Minimum age for ${gender === "FEMALE" ? "Female" : "Male"} is ${minAge} years` : null;
}

export const matrimonyProfileSchema = z.object({
  // Personal Details
  name: z.string().min(2).max(50),
  address: z.string().min(5).max(200),
  state: z.string().min(2, "State is required"),
  nativeDistrict: z.string().min(2, "District is required"),
  maritalStatus: z.enum(["SINGLE", "MARRIED", "DIVORCED", "SEPARATED", "WIDOWED"]),
  gender: z.enum(["MALE", "FEMALE"]),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  // Minimum age is enforced per-gender in the superRefine below (Male 21, Female 18).
  age: z.coerce.number().min(1, "Date of Birth is required").max(80),
  religion: z.enum(RELIGION_VALUES),
  caste: z.string().min(2, "Caste is required"),
  subCaste: z.string().trim().min(1, "Sub Caste is required — type Nil if none").max(80),   // typed freely
  placeOfBirth: z.string().optional(),
  timeOfBirth: z.string().optional(),
  rashi: z.string().optional(),
  nakshatra: z.string().optional(),
  lagnam: z.string().optional(),
  // Optional (no star), like the rest of the astrology details
  manglik: z.union([z.enum(MANGLIK_VALUES), z.literal("")]).optional(),
  motherTongue: z.string().min(2, "Mother Tongue is required"),
  height: z.coerce.number().positive("Height must be positive"),
  weight: z.coerce.number().positive("Weight must be positive"),
  education: z.string().min(2, "Education is required"),
  currentJob: z.string().min(2, "Current Job is required"),
  monthlyIncome: z.coerce.number().min(0, "Enter monthly income"),
  complexion: z.string().optional(),
  physicallyChallenge: z.preprocess(
    (v) => v === "true" || v === true,
    z.boolean()
  ),
  otherDetails: z.string().max(500).optional(),

  // Family Details
  fatherName: z.string().min(2, "Father's Name is required"),
  fatherOccupation: z.string().min(2, "Father's Occupation is required"),
  motherName: z.string().min(2, "Mother's Name is required"),
  motherOccupation: z.string().min(2, "Mother's Occupation is required"),
  totalBrothers: z.coerce.number().min(0),
  marriedBrothers: z.coerce.number().min(0),
  totalSisters: z.coerce.number().min(0),
  marriedSisters: z.coerce.number().min(0),
  houseDetails: z.string().min(1, "House Details is required"),
  familyStatus: z.enum(["MC", "UC", "EC"]),

  // Contact Details
  contactPersonName: z.string().min(2, "Contact Person Name is required"),
  contactNumber: z.string().min(1, "Contact number is required").refine(
    validate10DigitPhone,
    { message: "Contact number must be exactly 10 digits" },
  ),
  whatsappNo: z.string().min(1, "WhatsApp number is required").refine(
    validate10DigitPhone,
    { message: "WhatsApp number must be exactly 10 digits" },
  ),
  emailId: z.string().email("Email ID must be a valid email address"),

  // Additional
  bio: z.string().max(500).optional(),
  expectations: z.string().max(1000).optional(),
  photos: z.array(z.string()).optional(),
}).superRefine((data, ctx) => {
  const message = underAgeMessage(data.age, data.gender);
  if (message) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["age"], message });
});

export const messageSchema = z.object({
  conversationId: z.string().min(1),
  body: z.string().min(1).max(1000),
});

// OTP flow — registration email verification
export const sendOtpSchema = z.object({
  name:        z.string().min(2, "Name must have at least 2 characters"),
  email:       z.string().email("Enter a valid email"),
  phone:       z.string().length(10, "Phone number must be 10 digits").regex(/^\d{10}$/, "Enter a valid 10-digit phone number"),
  profileType: z.enum(["BRIDE", "GROOM"],                           { message: "Select Bride or Groom" }),
  familyClass: z.enum(["MC", "UC", "EC"],                           { message: "Select family class" }),
  religion:    z.enum(RELIGION_VALUES,    { message: "Select your religion" }),
});

export const verifyOtpSchema = z.object({
  email: z.string().email("Enter a valid email"),
  otp:   z.string().length(6, "OTP must be 6 digits").regex(/^\d{6}$/, "OTP must be 6 digits"),
});
