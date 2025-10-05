# Realtime Chat Groups (Demo)

A minimal, emulator-only demo of a gamer “Gamer Lounge” UI: group chat + personal DMs backed by the Firebase Emulator Suite. No production services, no secrets.

## Disclaimer & Context

This repository is a refactored slice of a larger web gaming platform I made a few years ago. It’s intentionally trimmed to demonstrate the Gamer Lounge (group chat + inbox) with the Firebase Emulator Suite only. Also, it utilizes some old logic and packages. As a result:

- Some styling is intentionally rough or duplicated for speed.
- Most buttons/functionality aren't hooked up to associated cloud functions or refs, so they won't "work" (e.g., adding friends, searching players, etc.).
- A few unused variables/params may remain where components were trimmed.
- Security rules are emulator-only permissive for ease of review.
- The Cloud Function is a demo endpoint; real writes are described at the end in, and after, the **'Data Model'** section.
- Should you want more context, to expand this, or need some help, reach out to me @ contact@indemni.io.

## What you get

- Firestore (emulated) data model for group chat (`GroupChats/{groupNumber}`) + inbox messaging
- Auth (emulated) with seeded demo users
- Functions (emulated) minimal `sendMessage` HTTP endpoint (demo-safe)
- React + Vite front-end (Navbar + Social tabs)
- One-click seed to populate demo users, group members, and messages

## Stack

- React 18 + Vite 5
- Firebase Emulator Suite (Firestore, Auth, Functions)
- Node 20 (web), Java 17 (Firestore emulator)
- No analytics, no external services

## Requirements

- Node 20 (recommend `nvm-windows`)
- Java 17 (Temurin JDK)
  - `winget install --id EclipseAdoptium.Temurin.17.JDK -e`
- Firebase CLI
  - `npm i -g firebase-tools`

## Quickstart (Windows PowerShell)

Run these from the repo root (the folder that contains `firebase.json`).

### 1: Start emulators

Uses Firestore 8085, Auth 9099, Functions 5001.  
`firebase emulators:start --only "auth,functions,firestore"`

If you see “No emulators to start”, start them individually:  
`firebase emulators:start --only "firestore"`  
`firebase emulators:start --only "auth"`  
`firebase emulators:start --only "functions"`

### 2: Seed demo data (new terminal, repo root)

`$env:FIRESTORE_EMULATOR_HOST = "localhost:8085"`  
`$env:FIREBASE_AUTH_EMULATOR_HOST = "localhost:9099"`  
`$env:GCLOUD_PROJECT = "demo-chat"`  
`$env:GOOGLE_CLOUD_PROJECT = "demo-chat"`  
`node scripts\seed.js`

You should see “Seeding complete.”

### 3: Run the web app (new terminal)

`cd web`  
`npm i`  
`npm run dev`

Open `http://localhost:5173`

- Go to **Gamer Lounge**
- **Posted Group → My Group’s Chat** shows the seeded messages
- **Friends & Notifications** renders an empty state if no messages (safe defaults)
- This demo is emulator-only; no production writes occur

## Ports & config

- Firestore — `localhost:8085` (set in `firebase.json` and `web/src/firebase.js`)
- Auth — `localhost:9099`
- Functions — `localhost:5001`
- Emulator UI — `http://localhost:4000` (or `4001` if `4000` is taken)

Front-end calls Functions emulator via:  
`// web/src/utils.js`  
`export const CF_BASE = import.meta.env.DEV`  
`  ? "http://localhost:5001/demo-chat/us-central1"`  
`  : "";`

## Repo structure

- `realtime-chat-groups/`
  - `firebase.json`
  - `firestore.rules`
  - `firestore.indexes.json`
  - `.firebaserc`
  - `scripts/`
    - `seed.js`
  - `functions/`
    - `index.js`
    - `package.json`
  - `web/`
    - `index.html`
    - `vite.config.js`
    - `public/` — demo images (favicon, placeholders)
    - `src/`
      - `firebase.js`
      - `main.jsx`
      - `styles.scss`
      - `components/`
        - `Navbar/`
        - `Social/` — Gamer Lounge UI (tabs, chat)
      - `pages/`
        - `SocialPage.jsx`
        - `SocialPageRoute.jsx`
      - `assets/` — fonts/svgs
      - `utils.js`

## Troubleshooting (Windows)

**“java not recognized”**  
Install JDK 17 (Temurin) and verify:  
`java -version`  (should show `17.x`)

**“Could not start Firestore Emulator, port taken”**  
Change Firestore port in `firebase.json` and in `web/src/firebase.js`:  
`// firebase.json`  
`"firestore": { "host": "localhost", "port": 8085 }`  
`// web/src/firebase.js`  
`connectFirestoreEmulator(db, "localhost", 8085);`  
Then re-run the seed (use `localhost:8085`).

**“No emulators to start, run firebase init emulators”**  
You already have config—start individually:  
`firebase emulators:start --only "firestore"`  
`firebase emulators:start --only "auth"`  
`firebase emulators:start --only "functions"`

**“firebase not recognized”**  
Install CLI or run with `npx`:  
`npm i -g firebase-tools`  
_or_  
`npx firebase-tools@latest emulators:start --only "firestore"`

**JSX loader errors**  
Components that use JSX have `.jsx` extensions and Vite is configured; if errors persist, restart `npm run dev`.

**Seed: Cannot find module 'firebase-admin/app'**  
Install admin SDK at repo root:  
`npm init -y`  
`npm i firebase-admin@11.10.1`

**Rules compile error**  
For the emulator, use permissive rules:  
`// Emulator-only, allow all`  
`rules_version = '2';`  
`service cloud.firestore {`  
`  match /databases/{database}/documents {`  
`    match /{document=**} { allow read, write: if true; }`  
`  }`  
`}`  
Restart Firestore emulator.

## Notes

- No production deploy steps; emulator-only
- No secrets. Public assets are demo images only
- You can start emulators in separate terminals; the hub will attach each one

## Data model (what the demo is showing)

- `Users/{userNumber}/Readonly/0`  
  Public, server-controlled metadata (username, uid, etc).

- `Users/{userNumber}/PublicReadonlyPrivateWritable/0`  
  Profile & LFG state a user can edit (e.g., `isLFG`, `postTime`, `looking_*` fields).

- `Users/{userNumber}/PublicHiddenPrivateWritable/0/Inbox/0`  
  Simplified inbox: `messages` array + `contacts` array and privacy flags.

- `GroupChats/{groupNumber}`  
  One doc per creator’s group. Holds `groupMembers[]`, `messages[]`, `gameNumber`, etc.

> **Note:** For a real system, you’d move chat/inbox messages to a subcollection (e.g., `…/messages/{messageId}`) to avoid large arrays & hotspots.

## Cloud Function: `sendMessage`

**Emulator URL (used by `web/src/utils.js`):**  
`http://localhost:5001/demo-chat/us-central1/sendMessage`

**Auth:** client passes Firebase ID token in a custom header  
`Authorization: ID <Firebase ID Token>`

**Payload (POST JSON):**
`//{ "to": "<recipientUsername>", "body": "<messageText>" }`


## This demo version verifies the token and returns **201** without writing (safe for reviewers).

## If you want real writes (outline)

Replace the demo handler with the actual logic:

1. Verify token → get `fromUser` (uid → `userNumber` → `username`).
2. Resolve `toUser` via `username` (Readonly collection group lookup).
3. Build message object (fields):
   - `from`: `<fromUserNumber>`
   - `to`: `<toUserNumber>`
   - `fromName`: `<fromName>`
   - `toName`: `<toName>`
   - `timeSent`: ISO datetime (e.g., `2024-01-01T00:00:00.000Z`)
   - `body`: `<message text>`
   - `read`: `false`
4. Write to both users’ inbox docs (ideally: subcollections, not arrays):
   - `Users/{from}/PublicHiddenPrivateWritable/0/Inbox/0`
   - `Users/{to}/PublicHiddenPrivateWritable/0/Inbox/0`
5. (Optional) Add sender to recipient’s contacts.
6. Return **201**.

**Payload (POST JSON):** `{ "to": "<recipientUsername>", "body": "<messageText>" }`

**For production:** use subcollections, add validation (length limits, spam checks), and add security rules to ensure users can only write their own inbox.

## “Why the emulator rules are wide open?”

Because this is a reviewable demo. In production, lock rules down so users can only read/write docs under their own `userNumber`, and move messages to subcollections with path-based checks on sender/recipient.

## Future polish (non-blocking)

- ✅ Convert inbox/chat arrays → subcollections (`messages/{id}`)
- ✅ Tighten Firestore rules for auth-scoped reads/writes
- ✅ Remove unused variables & commented code blocks
- ✅ Replace inline styles with utility classes / scoped CSS
- ✅ Add a slim CI (type-check & lint) if desired
