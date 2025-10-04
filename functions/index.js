const { onRequest } = require("firebase-functions/v2/https");
const { logger } = require("firebase-functions");
const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

initializeApp();

function hasAuthHeader(req) {
  return req.headers.authorization && req.headers.authorization.startsWith("ID ");
}

async function getCaller(req, res) {
  if (!hasAuthHeader(req)) {
    res.status(403).send("Unauthorized");
    return null;
  }
  const token = req.headers.authorization.split("ID ")[1];
  try {
    const decoded = await getAuth().verifyIdToken(token);
    return decoded;
  } catch (e) {
    logger.error("verifyIdToken failed", e);
    res.status(403).send("Unauthorized");
    return null;
  }
}

exports.sendMessage = onRequest({ cors: true }, async (req, res) => {
  const caller = await getCaller(req, res);
  if (!caller) return;

  try {
    const { to, body } = req.body || {};
    if (typeof to !== "string" || !to.trim()) return res.status(400).send("Missing `to`");
    if (typeof body !== "string" || !body.trim()) return res.status(400).send("Empty message");

    const db = getFirestore();

    const snap = await db.collectionGroup("Readonly").where("username", "==", to).limit(1).get();
    if (snap.empty) return res.status(404).send("Recipient not found");
    const toUser = snap.docs[0].data();
    const toUserNumber = `${toUser.userNumber}`;

    const meSnap = await db.collectionGroup("Readonly").where("uid", "==", caller.uid).limit(1).get();
    if (meSnap.empty) return res.status(403).send("Caller not found");
    const me = meSnap.docs[0].data();

    const message = {
      from: me.userNumber,
      to: toUser.userNumber,
      fromName: me.username,
      toName: toUser.username,
      timeSent: new Date(),
      body,
      read: false
    };

    const myInboxRef = db.collection("Users").doc(`${me.userNumber}`)
      .collection("PublicHiddenPrivateWritable").doc("0")
      .collection("Inbox").doc("0");
    await myInboxRef.set({
      messages: FieldValue.arrayUnion(message),
      contacts: FieldValue.arrayUnion(toUser.username)
    }, { merge: true });

    const theirInboxRef = db.collection("Users").doc(toUserNumber)
      .collection("PublicHiddenPrivateWritable").doc("0")
      .collection("Inbox").doc("0");
    await theirInboxRef.set({
      messages: FieldValue.arrayUnion(message),
      contacts: FieldValue.arrayUnion(me.username)
    }, { merge: true });

    return res.status(201).send("Message sent");
  } catch (e) {
    logger.error(e);
    return res.status(500).send("Internal error");
  }
});