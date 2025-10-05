import React from "react";
import SocialPage from "./SocialPage.jsx";
import { auth, db } from "../firebase";
import { getStorage, connectStorageEmulator } from "firebase/storage";

// optional: only to test/use storage
// connectStorageEmulator(storage, "localhost", 9199);
const storage = getStorage();

export default function SocialPageRoute() {
  return <SocialPage fbsAuth={auth} fbsFirestore={db} fbsStorage={storage} />;
}
