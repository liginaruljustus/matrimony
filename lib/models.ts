import { Schema, model, models, InferSchemaType } from "mongoose";
import { sendPush } from "@/lib/push";
import { RELIGION_VALUES } from "@/lib/religions";

const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, index: true },
    phone: { type: String, index: true },
    passwordHash: { type: String, required: true },
    image: { type: String },
    role: { type: String, enum: ["USER", "ADMIN"], default: "USER" },
    profileId: { type: String, unique: true, sparse: true, index: true },
    // autoPassword intentionally removed — derived on-demand from phone/createdAt/name.
    profileType: { type: String, enum: ["BRIDE", "GROOM"] },
    familyClass: { type: String, enum: ["MC", "UC", "EC"] },
    religion:    { type: String, enum: RELIGION_VALUES },
    termsAcceptedAt: { type: Date },
    // Freeze system (on user level too)
    isFrozen:     { type: Boolean, default: false, index: true },
    frozenAt:     { type: Date },
    isAutoFrozen: { type: Boolean, default: false },
    autoFrozenAt: { type: Date },
    // Admin-related fields
    status: { type: String, enum: ["ACTIVE", "SUSPENDED", "BANNED", "INACTIVE"], default: "ACTIVE", index: true },
    suspendedAt: { type: Date },
    suspendReason: { type: String },
    verificationStatus: { type: String, enum: ["UNVERIFIED", "VERIFIED", "REJECTED"], default: "UNVERIFIED", index: true },
    verificationDocuments: [
      {
        url: String,
        type: String,
        status: String,
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    notes: { type: String },
    lastLogin: { type: Date },
    // Result of the last send of each automatic email (see lib/emailLog.ts) —
    // lets the admin see when a customer's email failed.
    emailLog: {
      credentials: { status: String, at: Date, to: String, error: String },
      profileLive: { status: String, at: Date, to: String, error: String },
    },
    lastActivity: { type: Date },
    // Sharing rule (lib/activation.ts): last time they shared our poster/video, and
    // the date the share clock counts from (a share, going live, or unfreezing).
    lastSharedAt:   { type: Date },
    shareClockFrom: { type: Date },
    // Skips of the share reminder in the current period (reset by a confirmed share)
    shareSkipCount:    { type: Number, default: 0 },
    shareSnoozedUntil: { type: Date },   // no longer set — Skip hides the reminder for one visit only
    lastShareSkipAt:   { type: Date },   // last Skip (skippers aren't in that month's lucky draw)
  },
  { timestamps: true },
);
// Daily auto-freeze: active members by share date
userSchema.index({ status: 1, profileType: 1, shareClockFrom: 1 });

const profileSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    // Basic fields
    age: { type: Number, required: true },
    religion: { type: String, required: true },
    caste: { type: String, required: true },
    location: { type: String },
    education: { type: String, required: true },
    income: { type: Number },
    bio: { type: String },
    photos: [{ type: String }],
    // Matrimony Profile Fields
    // Personal Details
    address: { type: String },
    state: { type: String, index: true },   // State / UT
    nativeDistrict: { type: String },
    maritalStatus: { type: String, enum: ["SINGLE", "MARRIED", "DIVORCED", "SEPARATED", "WIDOWED"] },
    gender: { type: String, enum: ["MALE", "FEMALE"] },
    dateOfBirth: { type: Date },
    subCaste: { type: String },
    placeOfBirth: { type: String },
    timeOfBirth: { type: String },
    rashi: { type: String },
    nakshatra: { type: String },
    lagnam: { type: String },
    manglik: { type: String },   // FULL | PARTIAL | NON, or empty
    motherTongue: { type: String },
    height: { type: Number }, // cm
    weight: { type: Number }, // kg
    complexion: { type: String },
    currentJob: { type: String },
    monthlyIncome: { type: Number },
    physicallyChallenge: { type: Boolean, default: false },
    otherDetails: { type: String },
    // Family Details
    fatherName: { type: String },
    fatherOccupation: { type: String },
    motherName: { type: String },
    motherOccupation: { type: String },
    totalBrothers: { type: Number },
    marriedBrothers: { type: Number },
    totalSisters: { type: Number },
    marriedSisters: { type: Number },
    houseDetails: { type: String },
    familyStatus: { type: String, enum: ["MC", "UC", "EC"] },
    // Contact Details
    contactPersonName: { type: String },
    contactNumber: { type: String },
    whatsappNo: { type: String },
    emailId: { type: String },
    // System
    profileType: { type: String, enum: ["BRIDE", "GROOM"] },
    familyClass: { type: String, enum: ["MC", "UC", "EC"] },
    expectations: { type: String },
    // Edit lock — once the user finalizes their profile, it becomes read-only for
    // them. Only an admin can change it afterwards (via /api/admin/profiles/[id]).
    isLocked: { type: Boolean, default: false, index: true },
    lockedAt: { type: Date },
    // Go-live activation (lib/activation.ts): listed only from liveAt (none = live).
    liveAt: { type: Date, index: true },
    activation: {
      ncsUserId:  { type: String },
      ncsAt:      { type: Date },
      followed:   [{ type: String }],
      followedAt: { type: Date },
      sharedAt:   { type: Date },
    },
    // Admin moderation fields
    profileStatus: { type: String, enum: ["DRAFT", "PENDING_APPROVAL", "APPROVED", "REJECTED", "FLAGGED"], default: "DRAFT", index: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    approvalDate: { type: Date },
    rejectionReason: { type: String },
    flaggedReason: { type: String },
    contentScore: { type: Number, min: 0, max: 100 },
    moderationNotes: { type: String },
    // Card system — 4 card types auto-generated on profile approval
    // MD = Marriage Details (public browsing)
    // AD = Additional Details (after 1st payment)
    // CD = Contact Details (after 2nd payment)
    // FD = Full Details (sent to user email)
    generatedCards: {
      MD: { type: Boolean, default: false },
      AD: { type: Boolean, default: false },
      CD: { type: Boolean, default: false },
      FD: { type: Boolean, default: false },
    },
    cardsGeneratedAt: { type: Date },
    // Freeze system
    isFrozen:      { type: Boolean, default: false, index: true },
    frozenAt:      { type: Date },
    frozenReason:  { type: String },
    frozenBy:      { type: Schema.Types.ObjectId, ref: "User" }, // self or admin
    isAutoFrozen:  { type: Boolean, default: false },
    autoFrozenAt:  { type: Date },
    lastActivity:  { type: Date, default: Date.now, index: true },
  },
  { timestamps: true },
);
// Browse Brides: type + status + religion (+ state / district), newest first.
// Keeps the search fast as the number of profiles grows into the lakhs/crores.
profileSchema.index({ profileType: 1, profileStatus: 1, religion: 1, createdAt: -1 });
profileSchema.index({ profileType: 1, profileStatus: 1, religion: 1, state: 1, nativeDistrict: 1 });

const interestSchema = new Schema(
  {
    senderId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    receiverId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    status: { type: String, enum: ["PENDING", "ACCEPTED", "DECLINED"], default: "PENDING" },
  },
  { timestamps: true },
);
interestSchema.index({ senderId: 1, receiverId: 1 }, { unique: true });

// Chat was removed; these stay so old messages can still be counted and deleted
const conversationSchema = new Schema(
  {
    participantAId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    participantBId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  },
  { timestamps: true },
);
conversationSchema.index({ participantAId: 1, participantBId: 1 }, { unique: true });

const messageSchema = new Schema(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: "Conversation", required: true, index: true },
    senderId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    body: { type: String, required: true },
  },
  { timestamps: true },
);

const favoriteSchema = new Schema(
  {
    userId:         { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    favoriteUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    status: { type: String, enum: ["ACTIVE", "PAYMENT_LOCKED", "PAID"], default: "ACTIVE" },
    // 1st payment lock — 3-day window
    movedToPayment:      { type: Boolean, default: false },
    movedToPaymentAt:    { type: Date },
    paymentLockExpiresAt:{ type: Date }, // movedToPaymentAt + 3 days
    // After 1st payment approved, profile is in Inbox
    firstPaymentId:      { type: Schema.Types.ObjectId, ref: "Payment" },
    firstPaidAt:         { type: Date },
    inboxFrozenUntil:    { type: Date }, // end of the waiting period (approval + inboxFreezeDays); not an expiry
    // 2nd payment (contact details)
    movedToSecondPayment:    { type: Boolean, default: false },
    movedToSecondPaymentAt:  { type: Date },
    secondPaymentLockExpiresAt: { type: Date }, // +3 days
    secondPaymentId:     { type: Schema.Types.ObjectId, ref: "Payment" },
    secondPaidAt:        { type: Date },
    // Bride accepted / declined this groom's interest
    isAccepted:          { type: Boolean, default: false },
    acceptedAt:          { type: Date },
    declinedAt:          { type: Date },
  },
  { timestamps: true },
);
favoriteSchema.index({ userId: 1, favoriteUserId: 1 }, { unique: true });
// Bride's Proposals: favourites pointing at her that have an Initial Payment
favoriteSchema.index({ favoriteUserId: 1, firstPaidAt: 1 });

const paymentSchema = new Schema(
  {
    userId:    { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    // For batch payments — multiple profile IDs paid at once
    receiverIds: [{ type: Schema.Types.ObjectId, ref: "User" }],
    // Keep single receiverId for backward compat
    receiverId:  { type: Schema.Types.ObjectId, ref: "User" },
    amount:      { type: Number, required: true },
    // FIRST_PAYMENT = MD→AD, SECOND_PAYMENT = AD→CD
    tier: {
      type: String,
      enum: ["FIRST_PAYMENT", "SECOND_PAYMENT", "BASIC", "PROFILE_VIEW", "CONTACT_DETAILS"],
      required: true,
    },
    status: {
      type: String,
      enum: ["PENDING", "COMPLETED", "FAILED"],
      default: "PENDING",
    },
    transactionId:  { type: String },
    paymentMethod:  { type: String },   // "gpay" | "upi" | "bank"
    // Phone/UPI number the groom paid from — for admin reconciliation with the UPI app
    payerPhone:     { type: String },
    // Amount the groom says they sent — for admin cross-check; the authoritative
    // `amount` above is always server-calculated from family-class fees, never this.
    reportedAmount: { type: Number },
    paymentDate:    { type: Date },
    approvalStatus: {
      type: String,
      // AWAITING_PAYMENT = an online (Razorpay) order not paid yet
      enum: ["AWAITING_PAYMENT", "PENDING_ADMIN_REVIEW", "APPROVED", "REJECTED"],
      default: "PENDING_ADMIN_REVIEW",
    },
    // Online payment (Razorpay)
    razorpayOrderId:   { type: String, index: true, sparse: true },
    razorpayPaymentId: { type: String },
    razorpayTestMode:  { type: Boolean },   // paid with TEST keys — simulated, no real money
    favoriteIds:       [{ type: Schema.Types.ObjectId, ref: "Favorite" }],
    approvedBy:      { type: Schema.Types.ObjectId, ref: "User" },
    approvedAt:      { type: Date },
    rejectionReason: { type: String },
    reviewedAt:      { type: Date },
    // true if approved automatically by the SLA fallback (no admin ever
    // reviewed it) rather than a manual admin decision — surfaced in the
    // admin payments list so staff can spot unreviewed transactions.
    autoApproved:    { type: Boolean, default: false },
    // After 1st payment approved — freeze profiles for 30 days
    frozenUntil:     { type: Date },
  },
  { timestamps: true },
);
paymentSchema.index({ approvalStatus: 1, createdAt: -1 });
// Note: userId already has index:true on the field — no separate schema.index() needed
paymentSchema.index({ receiverIds: 1 });
// Prevent the same UPI/bank transaction ID from being submitted and approved twice.
// sparse: true so null/missing transactionId records don't conflict.
paymentSchema.index({ transactionId: 1 }, { unique: true, sparse: true });

const termsSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    version: { type: String, default: "1.0" },
    acceptedAt: { type: Date, required: true },
  },
  { timestamps: true },
);

const reportSchema = new Schema(
  {
    reporterId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    reportedUserId: { type: Schema.Types.ObjectId, ref: "User" },
    reportedProfileId: { type: Schema.Types.ObjectId, ref: "Profile" },
    reason: { type: String, required: true },
    description: { type: String },
    status: { type: String, enum: ["OPEN", "INVESTIGATING", "RESOLVED", "DISMISSED"], default: "OPEN", index: true },
    action: { type: String },
    resolvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    resolvedAt: { type: Date },
  },
  { timestamps: true },
);

const settingsSchema = new Schema(
  {
    firstPaymentAmounts: {
      MC: { type: Number, default: 500 },
      UC: { type: Number, default: 2500 },
      EC: { type: Number, default: 5000 },
    },
    secondPaymentAmounts: {
      MC: { type: Number, default: 500 },
      UC: { type: Number, default: 2500 },
      EC: { type: Number, default: 5000 },
    },
    maintenanceMode:          { type: Boolean, default: false },
    maintenanceMessage:       { type: String,  default: "" },
    registrationOpen:         { type: Boolean, default: true },
    verificationRequired:     { type: Boolean, default: false },
    emailNotifications:       { type: Boolean, default: true },
    profileApprovalRequired:  { type: Boolean, default: false },
    contactDetailsGating:     { type: Boolean, default: true },
    paymentRequired:          { type: Boolean, default: true },
    // Payment collection details (shown on payment page)
    upiId:              { type: String, default: "luramatrimony@upi" },
    // Admin's phone/GPay number — defaults the groom's "paid from" field on the
    // payment form (editable — the groom corrects it if they used a different number)
    adminPhone:         { type: String, default: "" },
    // PayTm number shown for the PayTm payment method (falls back to adminPhone when empty)
    paytmNumber:        { type: String, default: "" },
    bankName:           { type: String, default: "State Bank of India" },
    bankAccountNo:      { type: String, default: "" },
    bankIfsc:           { type: String, default: "" },
    bankAccountHolder:  { type: String, default: "Lura Matrimony Services" },
    // Auto-freeze thresholds (days of inactivity)
    groomFreezeDays:    { type: Number, default: 90 },
    // Go-live activation and sharing (lib/activation.ts)
    activationEnabled:     { type: Boolean, default: true },
    activationDays:        { type: Number, default: 15 },
    activationNcsDays:     { type: Number, default: 7 },
    activationAllDoneDays: { type: Number, default: 0 },
    ncsSiteUrl:            { type: String, default: "https://loorancsc.in" },
    socialLinks:           [{ name: String, url: String, _id: false }],
    promoItems:            [{ category: String, title: String, mediaUrl: String, shareText: String, state: String, language: String, _id: false }],
    promoRotateDays:       { type: Number, default: 5 },
    shareReminderDays:     { type: Number, default: 7 },
    shareFreezeEnabled:    { type: Boolean, default: false },   // auto-freeze for not sharing
    shareFreezeDays:       { type: Number, default: 30 },
    shareMaxSkips:         { type: Number, default: 2 },
    brideFreezeDays:    { type: Number, default: 60 },
    lastAutoFreezeRunAt: { type: Date },
    // PDF document settings
    pdfDownloadEnabled:    { type: Boolean, default: true },
    pdfCompanyName:        { type: String,  default: "Lura Matrimony" },
    pdfFooterText:         { type: String,  default: "Confidential — For Family Use Only" },
    pdfShowContactDetails: { type: Boolean, default: true },
    pdfShowAstrology:      { type: Boolean, default: true },
    // Move-to-payment lock: days a groom has to pay before the lock resets
    // (the favorite is never deleted — it just becomes re-payable again)
    paymentLockDays:       { type: Number, default: 3 },
    // Inbox waiting period: days AD details (and the bride's accept/decline
    // response) stay locked after 1st payment approval
    inboxFreezeDays:       { type: Number, default: 30 },
    // Auto-approval safety nets — if admin hasn't manually reviewed a payment
    // within this many days, the system approves it automatically so the
    // process never stalls indefinitely on a slow manual review.
    firstPaymentAutoApproveDays:  { type: Number, default: 7 },
    secondPaymentAutoApproveDays: { type: Number, default: 30 },
    updatedAt:          { type: Date, default: Date.now },
    updatedBy:          { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

const auditLogSchema = new Schema(
  {
    adminId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    action: { type: String, required: true },
    targetType: { type: String, required: true },
    targetId: { type: Schema.Types.ObjectId },
    changes: {
      before: { type: Schema.Types.Mixed },
      after: { type: Schema.Types.Mixed },
    },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false },
);

// ── PasswordOtp — temporary OTP store for forgot-password flow ───────────────
// TTL index auto-deletes the record after 10 minutes.
const passwordOtpSchema = new Schema({
  email:    { type: String, required: true, unique: true, index: true },
  otpHash:  { type: String, required: true },   // bcrypt-hashed 6-digit OTP
  attempts: { type: Number, default: 0 },        // max 5 wrong guesses
  expiresAt:{ type: Date,   required: true, index: { expireAfterSeconds: 0 } },
  createdAt:{ type: Date,   default: Date.now },
});

// ── PendingRegistration — temporary store during email OTP verification ──────
// TTL index on expiresAt auto-deletes unverified records after 5 minutes.
const pendingRegistrationSchema = new Schema({
  email:       { type: String, required: true, unique: true, index: true },
  name:        { type: String, required: true },
  phone:       { type: String, required: true },
  profileType: { type: String, enum: ["BRIDE", "GROOM"], required: true },
  familyClass: { type: String, enum: ["MC", "UC", "EC"], required: true },
  religion:    { type: String, enum: RELIGION_VALUES, required: true },
  otpHash:     { type: String, required: true },  // bcrypt-hashed 6-digit OTP
  attempts:    { type: Number, default: 0 },       // wrong guesses, max 5
  expiresAt:   { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  createdAt:   { type: Date, default: Date.now },
});

export const PasswordOtpModel =
  (models && models["PasswordOtp"]) || model("PasswordOtp", passwordOtpSchema);
export const UserModel = (models && models["User"]) || model("User", userSchema);
export const ProfileModel = (models && models["Profile"]) || model("Profile", profileSchema);
export const PendingRegistrationModel =
  (models && models["PendingRegistration"]) ||
  model("PendingRegistration", pendingRegistrationSchema);
export const InterestModel = (models && models["Interest"]) || model("Interest", interestSchema);
export const ConversationModel = (models && models["Conversation"]) || model("Conversation", conversationSchema);
export const MessageModel = (models && models["Message"]) || model("Message", messageSchema);
export const FavoriteModel = (models && models["Favorite"]) || model("Favorite", favoriteSchema);
export const PaymentModel = (models && models["Payment"]) || model("Payment", paymentSchema);
export const TermsModel = (models && models["Terms"]) || model("Terms", termsSchema);
export const ReportModel = (models && models["Report"]) || model("Report", reportSchema);
export const SettingsModel = (models && models["Settings"]) || model("Settings", settingsSchema);
export const AuditLogModel = (models && models["AuditLog"]) || model("AuditLog", auditLogSchema);

// ── Notification ──────────────────────────────────────────────────────────────
const notificationSchema = new Schema(
  {
    userId:   { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: {
      type: String,
      enum: [
        "PAYMENT_APPROVED", "PAYMENT_REJECTED", "PAYMENT_SUBMITTED",
        "PROFILE_APPROVED", "PROFILE_REJECTED",
        "INTEREST_ACCEPTED", "INTEREST_DECLINED",
        "INTEREST_RECEIVED", "NEW_MESSAGE", "NEW_PROPOSAL",
        "EDIT_REQUEST_RESOLVED", "CONTACT_UNLOCKED", "SHARE_CONFIRMED", "SHARE_REJECTED",
      ],
      required: true,
    },
    message:  { type: String, required: true },
    link:     { type: String },      // optional internal href
    isRead:   { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
// Every new notification also goes to the member's phones
notificationSchema.post("save", async function (doc: any) { await sendPush([doc]); });
notificationSchema.post("insertMany", async function (docs: any) { await sendPush(docs); });

export const NotificationModel =
  (models && models["Notification"]) || model("Notification", notificationSchema);

// ── Profile Edit Request ────────────────────────────────────────────────────
// Submitted by a user whose profile is locked — asks admin to unlock it so
// they can edit it themselves again.
const profileEditRequestSchema = new Schema(
  {
    userId:     { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    message:    { type: String, required: true, maxlength: 500 },
    status:     { type: String, enum: ["PENDING", "RESOLVED"], default: "PENDING", index: true },
    resolvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    resolvedAt: { type: Date },
  },
  { timestamps: true },
);
profileEditRequestSchema.index({ userId: 1, status: 1 });

export const ProfileEditRequestModel =
  (models && models["ProfileEditRequest"]) || model("ProfileEditRequest", profileEditRequestSchema);

// ── Counter — atomic sequence generator (prevents profile ID race conditions) ─
const counterSchema = new Schema({
  _id: { type: String, required: true },  // counter name, e.g. "profileId"
  seq: { type: Number, default: 0 },
});
export const CounterModel =
  (models && models["Counter"]) || model("Counter", counterSchema);

// ── Share proof — a member's share of our poster/video, waiting to be confirmed ─
// Confirmed automatically when someone opens the member's personal link
// (/r/<profileId>), or by an admin from the screenshot (Admin → Shares).
const shareProofSchema = new Schema(
  {
    userId:        { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    profileId:     { type: String, index: true },
    purpose:       { type: String, enum: ["ACTIVATION", "REGULAR"], default: "REGULAR" },
    promo:         { category: String, title: String, mediaUrl: String },
    screenshotUrl: { type: String },
    status:        { type: String, enum: ["PENDING", "AUTO_CONFIRMED", "APPROVED", "REJECTED"], default: "PENDING", index: true },
    clicks:        { type: Number, default: 0 },
    firstClickAt:  { type: Date },
    confirmedAt:   { type: Date },
    reviewedBy:    { type: Schema.Types.ObjectId, ref: "User" },
    rejectReason:  { type: String },
  },
  { timestamps: true },
);
shareProofSchema.index({ userId: 1, createdAt: -1 });

export const ShareProofModel =
  (models && models["ShareProof"]) || model("ShareProof", shareProofSchema);

// ── Blocks — one member blocked another (rules in lib/blocks.ts) ──────────────
const blockSchema = new Schema(
  {
    blockerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    blockedId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  },
  { timestamps: true },
);
blockSchema.index({ blockerId: 1, blockedId: 1 }, { unique: true });
export const BlockModel = (models && models["Block"]) || model("Block", blockSchema);

// ── Mobile app sign-ins ─ one per signed-in phone. Only the token's hash is
// stored; deleting the row signs that phone out. Expired rows are removed by MongoDB.
const mobileSessionSchema = new Schema(
  {
    userId:    { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    device:    { type: String, maxlength: 100 },
    pushToken: { type: String, index: true },   // where this phone gets its alerts (lib/push.ts)
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: true },
);
export const MobileSessionModel =
  (models && models["MobileSession"]) || model("MobileSession", mobileSessionSchema);

// Wrong passwords on the app login, kept for 15 minutes (see /api/mobile/login)
const mobileLoginFailureSchema = new Schema({
  profileId: { type: String, required: true, index: true },
  at:        { type: Date, default: Date.now, expires: 15 * 60 },
});
export const MobileLoginFailureModel =
  (models && models["MobileLoginFailure"]) || model("MobileLoginFailure", mobileLoginFailureSchema);

export type UserDoc = InferSchemaType<typeof userSchema>;
export type ProfileDoc = InferSchemaType<typeof profileSchema>;
export type FavoriteDoc = InferSchemaType<typeof favoriteSchema>;
export type PaymentDoc = InferSchemaType<typeof paymentSchema>;
export type ReportDoc = InferSchemaType<typeof reportSchema>;
export type SettingsDoc = InferSchemaType<typeof settingsSchema>;
export type AuditLogDoc = InferSchemaType<typeof auditLogSchema>;
