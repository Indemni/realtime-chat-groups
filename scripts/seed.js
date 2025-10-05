// scripts/seed.js
const { initializeApp, applicationDefault } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");

// When running against emulators, these env vars make Admin SDK talk to localhost.
// You can also set them in the shell (shown below); this fallback helps.
process.env.FIRESTORE_EMULATOR_HOST ||= "localhost:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "localhost:9099";
process.env.GCLOUD_PROJECT ||= "demo-chat";
process.env.GOOGLE_CLOUD_PROJECT ||= "demo-chat";

initializeApp({ credential: applicationDefault() });

async function main() {
  const auth = getAuth();
  const db = getFirestore();

  // Create or get two users
  async function ensureUser(email) {
    try { return await auth.getUserByEmail(email); }
    catch { return await auth.createUser({ email, password: "password", emailVerified: true }); }
  }
  const owner = await ensureUser("owner@example.com");  // userNumber 1001
  const member = await ensureUser("member@example.com"); // userNumber 2002

  // Custom claims: userNumber (used by rules / code)
  await auth.setCustomUserClaims(owner.uid, { userNumber: 1001 });
  await auth.setCustomUserClaims(member.uid, { userNumber: 2002 });

  // ----- Users/Readonly/0 (lookup by uid, username) -----
  await db.collection("Users").doc("1001").collection("Readonly").doc("0")
    .set({ uid: owner.uid, userNumber: 1001, username: "OwnerUser" });

  await db.collection("Users").doc("2002").collection("Readonly").doc("0")
    .set({ uid: member.uid, userNumber: 2002, username: "MemberUser" });

  // ----- Users/PublicHiddenPrivateWritable/0/Inbox/0 (DM inbox + contacts) -----
  const initInbox = { messages: [], contacts: [], receiveMessages: true, receiveMessagesOnlyFromFriends: false };
  await db.collection("Users").doc("1001").collection("PublicHiddenPrivateWritable").doc("0")
    .collection("Inbox").doc("0").set(initInbox);
  await db.collection("Users").doc("2002").collection("PublicHiddenPrivateWritable").doc("0")
    .collection("Inbox").doc("0").set(initInbox);

  // ----- Users/PublicReadonlyPrivateWritable/0 (profile fields SocialTab reads) -----
  const ownerProfile = {
    hidden: false,
    uid: owner.uid,
    userNumber: 1001,
    username: "OwnerUser",

    // flags that drive SocialPage
    isLFG: true,              // so Posted Group tabs show
    isInOtherGroups: false,   // no joined groups in this demo
    joinedGroupOne: -1,
    joinedGroupTwo: -1,

    // LFG post fields used by SocialLFGPost UI
    looking_gameName: "Any Game",
    looking_gameImagePath: "/LfgGameImagePlaceholder.png",
    looking_platform: "Any",
    looking_needed: "2 Gamers",
    looking_time: "Now",
    looking_message: "Looking for chill teammates. Mic preferred. Drop your tag.",
    postTime: new Date()
  };
  await db.collection("Users").doc("1001").collection("PublicReadonlyPrivateWritable").doc("0").set(ownerProfile);

  // Member’s public profile (minimal)
  await db.collection("Users").doc("2002").collection("PublicReadonlyPrivateWritable").doc("0")
    .set({ hidden: false, uid: member.uid, userNumber: 2002, username: "MemberUser", isLFG: false, isInOtherGroups: false });

  // ----- GroupChats/{ownerNumber} (Posted Group chat + members + messages) -----
  await db.collection("GroupChats").doc("1001").set({
    groupName: "Owner’s Squad",
    groupNumber: 1001,
    createdAt: new Date(),
    gameName: "Any Game",
    gameNumber: -1,
    isLFG: true,
    groupMembers: [
      { userNumber: 1001, username: "OwnerUser", joinedAt: new Date(), joinGroupDiscord: "owner#1234", joinGroupPlatform: "Steam",  joinGroupPlatformUsername: "ownerSteam" },
      { userNumber: 2002, username: "MemberUser", joinedAt: new Date(), joinGroupDiscord: "member#9999", joinGroupPlatform: "Xbox",   joinGroupPlatformUsername: "memberGT" }
    ],
    messages: [
      { from: 1001, fromName: "OwnerUser",  timeSent: new Date(), body: "Welcome to the group!",                     read: true  },
      { from: 2002, fromName: "MemberUser", timeSent: new Date(), body: "Glad to be here %0A ready to play!",        read: false }
    ]
  });

  console.log("Seeding complete.");
}

main().catch(e => { console.error(e); process.exit(1); });
