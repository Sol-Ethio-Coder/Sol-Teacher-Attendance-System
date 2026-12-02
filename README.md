# Sol Teacher Attendance System

Offline-first attendance for classroom lessons and ICT Lab sessions.
React + Vite + Tailwind · Node + Express · MongoDB · JWT · SheetJS · Recharts · installable PWA.

Developer: Sol Ethio Coder via https://sol-ethio-coder.netlify.app

## 1. Install and run (development)

Requirements: Node.js 18+ and MongoDB (local, or a free MongoDB Atlas cluster).

```bash
npm run install:all                 # installs root, server and client packages
cp server/.env.example server/.env  # then edit JWT_SECRET, MONGODB_URI, ADMIN_EMAIL, ADMIN_PASSWORD
npm run seed                        # optional: demo students, timetable and 2 weeks of attendance
npm run dev                         # API on :5000, website on http://localhost:5173
```

On first start the server creates the admin account from `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
Sign in, open **/admin**, change the password, and add teacher accounts.

## 2. Production (one server for API + website + app)

```bash
npm run build      # builds client/dist
npm start          # Express serves the API and the built website on PORT
```

Deploy on any Node host (Render, Railway, a VPS) with MongoDB Atlas. HTTPS is required for installing the app.
Set `NODE_ENV=production`, `JWT_SECRET`, `MONGODB_URI`, and add your site URL to `CLIENT_ORIGIN`.

## 3. Excel import

Students > **Import Excel**. Required columns: `Student ID, Name, Grade, Section` (header names are matched flexibly).
A template is at `samples/sample-students-template.xlsx` (also downloadable in the app).
The preview marks every row as New, Already saved, Duplicate in file, or Invalid. Nothing is saved until you confirm,
and you choose whether students that already exist are skipped or updated. The server validates again before saving.

## 4. Offline mode and sync (data in local storage)

| What | Behaviour |
|---|---|
| Students, schedule, dashboard, today's registers | Copied to the device's local storage whenever you are online (on sign-in, on reconnect) |
| Taking / editing attendance offline | Saved on the device immediately and put in a sync queue. The header shows "N to sync" |
| Reconnecting | The queue uploads automatically (also every 30 s and via the header button) |
| Conflicts | Each save carries the device time; the newest save for a student/session/date wins. Saves are idempotent, so retries never create duplicates |
| App shell | Cached by a service worker, so the app opens with no signal |

Needs internet: first sign-in, adding/editing/deleting students and sessions, importing Excel, reports for ranges never opened before.
Tip: open the app once online each day so today's registers are pre-loaded.

## 5. Mobile app

**Fastest (recommended): install the PWA.** Open the deployed HTTPS site on the phone.
Android/Chrome: tap **Install app** (or menu > Install). iPhone/iPad: Safari > Share > **Add to Home Screen**.
It opens full-screen with its own icon and works offline.

**Optional: Android APK with Capacitor** (needs Android Studio):

```bash
cd client
echo "VITE_API_URL=https://YOUR-DEPLOYED-SERVER" > .env.production
npm i @capacitor/core @capacitor/android && npm i -D @capacitor/cli
npx cap init "Sol Attendance" com.solethiocoder.attendance --web-dir=dist
npm run build && npx cap add android && npx cap sync
npx cap open android        # Android Studio: Build > Build APK(s)
```

The `.env.example` already allows the `capacitor://localhost`, `http://localhost` and `https://localhost` origins.

## 6. Roles and security

- `/admin` is limited to administrators (checked in the UI **and** on every admin API route). Teachers use the main app.
- Passwords are hashed with bcrypt; JWT auth; login rate limiting; Helmet headers; NoSQL-injection sanitising; server-side validation.
- The token is stored in local storage so the app works offline. On shared devices, sign out when done.
- Attendance rate = (present + late) / (present + late + absent). Excused marks are not counted against a student.

## 7. Project structure

```
server/src   index.js, models.js, middleware.js, seed.js, seed-demo.js, routes/{auth,students,sessions,attendance,reports}.js
client/src   App.jsx, context.jsx, lib/{api,export,hooks,utils}.js, components/*, pages/{Login,Dashboard,Students,Attendance,Schedule,Reports,Admin}.jsx
client/public  logo.svg, favicon.svg, PWA icons, sample-students-template.xlsx
samples/     sample-students-template.xlsx
```

## 8. Known limits

- Clearing a mark in the register does not delete a record already saved; change it to another status or delete it in Admin > Attendance.
- Reports and exports load up to a few tens of thousands of records comfortably (school scale).
