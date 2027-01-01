/**
 * npm run test:mobile — checks the mobile app APIs against "npm run dev:test".
 * Creates test members, so it only runs against this computer's test server.
 */
import mongoose from "mongoose";

const BASE = "http://localhost:3001";
const DB = "mongodb://127.0.0.1:27018/matrimony";
let failed = 0;
const check = (name, ok, detail) => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  → " + JSON.stringify(detail)?.slice(0, 300)}`);
};
async function api(method, url, { token, body, headers } = {}) {
  const res = await fetch(BASE + url, {
    method,
    redirect: "manual",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, headers: res.headers, data: await res.json().catch(() => null) };
}
const login = (profileId, password) => api("POST", "/api/mobile/login", { body: { profileId, password, device: "test" } });

async function register(profileType) {
  const r = await api("POST", "/api/register", { body: {
    name: `Test ${profileType}`, email: `${profileType.toLowerCase()}@example.com`, phone: "9123456781",
    profileType, familyClass: "MC", religion: "HINDU", confirmDuplicate: true,
  } });
  check(`register ${profileType}`, r.status === 200 && r.data?.user?.profileId, r);
  return r.data.user;
}
const profileFor = (gender) => ({
  name: "Someone Else", address: "5 Temple Road, Madurai", state: "Tamil Nadu", nativeDistrict: "Madurai",
  maritalStatus: "SINGLE", gender, dateOfBirth: "1998-05-10", age: 28, religion: "HINDU", caste: "Nadar", subCaste: "Nil",
  motherTongue: "Tamil", height: 170, weight: 65, education: "B.E", currentJob: "Engineer", monthlyIncome: 50000,
  physicallyChallenge: false, fatherName: "Test Father", fatherOccupation: "Farmer", motherName: "Test Mother",
  motherOccupation: "Homemaker", totalBrothers: 1, marriedBrothers: 0, totalSisters: 0, marriedSisters: 0,
  houseDetails: "OWN", familyStatus: "MC", contactPersonName: "Test Father",
  contactNumber: "+919123456781", whatsappNo: "+919123456781", emailId: "test@example.com",
});

const groom = await register("GROOM");
const bride = await register("BRIDE");

// Sign-in
let r = await login(groom.profileId, "wrong");
check("wrong password refused", r.status === 401 && r.data.code === "INVALID_CREDENTIALS", r);
r = await login("groom@example.com", groom.autoPassword);
check("email sign-in refused", r.status === 403 && r.data.code === "PLEASE_USE_PROFILE_ID", r);
r = await api("POST", "/api/mobile/login", { body: { profileId: { $ne: null }, password: "x" } });
check("non-text login refused", r.status === 400, r);
r = await login(groom.profileId.toLowerCase(), groom.autoPassword);
check("sign in", r.status === 200 && r.data.token, r);
check("no password data in reply", !JSON.stringify(r.data).includes("passwordHash"), r);
const token = r.data.token;
const token2 = (await login(groom.profileId, groom.autoPassword)).data.token;

// Every member GET the app needs: works with the token, refused without
const GETS = ["/api/user/profile", "/api/activation", "/api/favorites", "/api/inbox",
  "/api/notifications", "/api/payments", "/api/contact-details",
  "/api/settings/payment", "/api/chat", "/api/profile/edit-request", "/api/share-proof"];
await Promise.all(GETS.map(async (url) => {
  const [yes, no] = await Promise.all([api("GET", url, { token }), api("GET", url)]);
  check(`GET ${url} with token`, yes.status === 200, yes);
  check(`GET ${url} without token`, no.status === 401, no);
}));
r = await api("GET", "/api/user/profile", { token: "made-up" });
check("made-up token refused", r.status === 401, r);
r = await api("GET", "/api/profiles/search", { token });
check("browsing closed until live", r.status === 403 && r.data.activationRequired, r);
r = await api("GET", "/api/matches", { token });
check("matches closed until live", r.status === 403 && r.data.activationRequired, r);
check("matches need sign-in", (await api("GET", "/api/matches")).status === 401);
r = await api("GET", "/api/admin/users", { token });
check("admin API refused", [401, 403].includes(r.status), r);

// Saving and submitting the profile
r = await api("PUT", "/api/profile", { body: { profile: profileFor("MALE") } });
check("save without token refused", r.status === 401, r);
r = await api("PUT", "/api/profile", { token, body: { profile: { ...profileFor("MALE"), caste: "" } } });
check("invalid profile refused", r.status === 400 && r.data.error, r);
r = await api("PUT", "/api/profile", { token, body: { profile: { ...profileFor("MALE"), isLocked: true, profileStatus: "APPROVED" } } });
check("save draft", r.status === 200 && r.data.locked === false, r);
r = await api("GET", "/api/user/profile", { token });
check("draft saved, not locked or approved", r.data.profile?.nativeDistrict === "Madurai" && !r.data.profile.isLocked && r.data.profile.profileStatus !== "APPROVED", r);
check("registered name kept", r.data.user.name === "Test GROOM", r);
r = await api("PUT", "/api/profile", { token, body: { profile: profileFor("MALE"), submit: true } });
check("submit without photo refused", r.status === 400, r);
r = await api("POST", "/api/photos", { token, body: { url: "https://res.cloudinary.com/demo/image/upload/sample.jpg" } });
check("add photo", r.status === 200, r);
r = await api("PUT", "/api/profile", { token, body: { profile: profileFor("MALE"), submit: true } });
check("submit", r.status === 200 && r.data.locked === true, r);
r = await api("PUT", "/api/profile", { token, body: { profile: profileFor("MALE") } });
check("edit after submit refused", r.status === 403 && r.data.locked, r);
r = await api("POST", "/api/profile/self-edit", { token });
check("self-edit before 180 days refused", r.status === 403 && r.data.openFrom, r);

// Bride side
const brideToken = (await login(bride.profileId, bride.autoPassword)).data.token;
await api("POST", "/api/photos", { token: brideToken, body: { url: "https://res.cloudinary.com/demo/image/upload/sample.jpg" } });
r = await api("PUT", "/api/profile", { token: brideToken, body: { profile: profileFor("FEMALE"), submit: true } });
check("bride submits", r.status === 200, r);
r = await api("GET", "/api/bride/inbox", { token: brideToken });
check("bride inbox", r.status === 200, r);

// Skip the waiting period in the test database, then browse → favourite → payment
await mongoose.connect(DB);
const ids = [groom.id, bride.id].map((id) => new mongoose.Types.ObjectId(id));
await mongoose.connection.collection("profiles").updateMany({ userId: { $in: ids } }, { $set: { liveAt: new Date(0) } });
await mongoose.disconnect();
r = await api("GET", `/api/profiles/search?profileId=${bride.profileId}`, { token });
check("browse finds the bride", r.status === 200 && r.data.profiles?.length === 1, r);
check("browse: no name or photo", !r.data.profiles[0].name && !r.data.profiles[0].photo, r);
r = await api("GET", `/api/profiles/search?caste=${encodeURIComponent("Nadar (")}`, { token });
check("browse: brackets in a caste are plain text", r.status === 200 && r.data.total === 0, r);
const inMatches = async () => (await api("GET", "/api/matches", { token })).data.matches ?? [];
r = await inMatches();
check("matches: no names or photos", r.length > 0 && r.every((m) => !m.photos.length && /\d{6}/.test(m.user.name)), r);
r = await api("POST", "/api/favorites", { token, body: { favoriteUserId: bride.id } });
check("add favourite", r.status === 200, r);
r = await api("GET", "/api/favorites", { token });
const favoriteId = r.data?.favorites?.[0]?.id;
check("favourite listed", !!favoriteId, r);
r = await api("POST", "/api/favorites/move-to-payment", { token, body: { favoriteIds: [favoriteId] } });
check("move to payment", r.status === 200, r);

// Report
const report = (body) => api("POST", "/api/report", { token, body });
r = await report({ userId: bride.id, reason: "NOPE" });
check("report without a valid reason refused", r.status === 400, r);
r = await report({ userId: groom.id, reason: "FAKE" });
check("reporting yourself refused", r.status === 400, r);
r = await report({ userId: bride.id, reason: "FRAUD", description: "Asked for money" });
check("report a member", r.status === 200, r);
r = await report({ userId: bride.id, reason: "FAKE" });
check("second open report refused", r.status === 409, r);

// Block: the bride blocks the groom, and it works both ways
r = await api("POST", "/api/chat/conversation", { token, body: { otherUserId: bride.id } });
const conversationId = r.data.conversation?._id;
const say = (t) => api("POST", "/api/chat", { token: t, body: { conversationId, body: "Hello" } });
check("message before block", (await say(token)).status === 201);
const outsider = await register("GROOM");
const outsiderToken = (await login(outsider.profileId, outsider.autoPassword)).data.token;
check("outsider can't write in a conversation", (await say(outsiderToken)).status === 404);
const seesBride = async () => (await api("GET", `/api/profiles/search?profileId=${bride.profileId}`, { token })).data.profiles?.length === 1;
const openBride = async () => (await api("GET", `/api/profiles/${bride.id}`, { token })).status;
check("profile page opens before block", (await openBride()) === 200);
r = await api("POST", "/api/block", { token: brideToken, body: { userId: bride.id } });
check("blocking yourself refused", r.status === 400, r);
await api("POST", "/api/block", { token: brideToken, body: { userId: groom.id } });
r = await api("POST", "/api/block", { token: brideToken, body: { userId: groom.id } });
check("block (twice is fine)", r.status === 200, r);
r = await api("GET", "/api/block", { token: brideToken });
check("blocked list", r.data.blocked?.length === 1 && r.data.blocked[0].profileId === groom.profileId, r);
r = await api("GET", "/api/block", { token });
check("blocked member isn't told", r.data.blocked?.length === 0, r);
check("blocked: not in browse", !(await seesBride()));
check("blocked: not in matches", !(await inMatches()).some((m) => m.userId === bride.id));
check("blocked: profile page closed", (await openBride()) === 404);
check("blocked: no messages", (await say(token)).status === 403 && (await say(brideToken)).status === 403);
r = await api("GET", "/api/favorites", { token });
check("blocked: favourite looks inactive, no details", r.data.favorites[0].isBrideFrozen && r.data.favorites[0].mdCard === null, r);
r = await api("POST", "/api/payment/razorpay/order", { token, body: { tier: "FIRST", favoriteIds: [favoriteId] } });
check("blocked: payment refused", r.status === 400 && /no longer available/.test(r.data.error), r);
r = await api("DELETE", "/api/block", { token: brideToken, body: { userId: groom.id } });
check("unblock", r.status === 200 && (await seesBride()) && (await openBride()) === 200, r);

// The website's own cookie sign-in still works
const csrf = await api("GET", "/api/auth/csrf");
const cookies = (h) => h.getSetCookie().map((c) => c.split(";")[0]).join("; ");
const jar = cookies(csrf.headers);
const web = await fetch(`${BASE}/api/auth/callback/credentials`, {
  method: "POST", redirect: "manual",
  headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: jar },
  body: new URLSearchParams({ csrfToken: csrf.data.csrfToken, profileId: groom.profileId, password: groom.autoPassword, json: "true" }),
});
const cookie = `${jar}; ${cookies(web.headers)}`;
r = await api("GET", "/api/user/profile", { headers: { Cookie: cookie } });
check("website cookie sign-in", r.status === 200 && r.data.user.profileId === groom.profileId, r);
r = await api("GET", "/api/user/profile", { token: "made-up", headers: { Cookie: cookie } });
check("bad token doesn't fall back to cookie", r.status === 401, r);

// Sign-out affects only that phone
await api("POST", "/api/mobile/logout", { token });
check("signed-out token refused", (await api("GET", "/api/user/profile", { token })).status === 401);
check("other phone still signed in", (await api("GET", "/api/user/profile", { token: token2 })).status === 200);

// Too many wrong passwords
for (let i = 0; i < 10; i++) await login(bride.profileId, "wrong");
r = await login(bride.profileId, bride.autoPassword);
check("blocked after 10 wrong passwords", r.status === 429, r);

// Delete account
const remove = (password) => api("DELETE", "/api/account", { token: token2, body: { password } });
check("delete without password refused", (await remove(undefined)).status === 400);
check("delete with wrong password refused", (await remove("wrong")).status === 403);
await mongoose.connect(DB);
const col = (name) => mongoose.connection.collection(name);
const gid = new mongoose.Types.ObjectId(groom.id);
const paid = (await col("payments").insertOne({ userId: gid, amount: 1, tier: "FIRST_PAYMENT", approvalStatus: "PENDING_ADMIN_REVIEW", payerPhone: "9123456781", transactionId: `t-${groom.id}` })).insertedId;
check("delete while a payment is being checked refused", (await remove(groom.autoPassword)).status === 409);
await col("payments").updateOne({ _id: paid }, { $set: { approvalStatus: "APPROVED" } });
r = await remove(groom.autoPassword);
check("delete account", r.status === 200, r);
check("signed out after delete", (await api("GET", "/api/user/profile", { token: token2 })).status === 401);
check("can't sign in after delete", (await login(groom.profileId, groom.autoPassword)).status === 403);
const [left, leftProfile, leftMessages, leftPayment, brideUser] = await Promise.all([
  col("users").findOne({ _id: gid }), col("profiles").findOne({ userId: gid }), col("messages").countDocuments({ senderId: gid }),
  col("payments").findOne({ _id: paid }), col("users").findOne({ _id: new mongoose.Types.ObjectId(bride.id) }),
]);
check("personal details erased", left.name === "Deleted member" && !left.phone && !left.email.includes("example.com") && !leftProfile && leftMessages === 0, left);
check("payment kept, phone removed", !!leftPayment && !leftPayment.payerPhone, leftPayment);
check("other member untouched", brideUser.name === "Test BRIDE" && brideUser.status === "ACTIVE", brideUser);
await mongoose.disconnect();

console.log(failed ? `\n${failed} FAILED` : "\nAll passed");
process.exit(failed ? 1 : 0);
