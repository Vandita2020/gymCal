# ⚡ GymSync — Shared Training Calendar

A real-time shared workout calendar you and your gym trainer can both view and edit — hosted free on GitHub Pages, synced live via Firebase.

---

## 📁 Files

```
gymcal/
├── index.html   ← The app (open this in a browser)
├── style.css    ← All styles
├── app.js       ← All logic + Firebase sync
└── README.md    ← This file
```

---

## 🚀 Step 1 — Host on GitHub Pages (free)

1. Go to [github.com](https://github.com) and sign in (or create a free account).
2. Click **"New repository"** → name it `gymcal` → set it to **Public** → click **Create**.
3. Upload all 4 files (`index.html`, `style.css`, `app.js`, `README.md`) by dragging them into the GitHub file area.
4. Go to **Settings → Pages**.
5. Under "Branch", select `main` and click **Save**.
6. After ~60 seconds, your site is live at:
   ```
   https://YOUR-GITHUB-USERNAME.github.io/gymcal/
   ```
7. **Share this URL with your trainer** — they can open it on any device and see your calendar live.

---

## 🔥 Step 2 — Enable Real-Time Sync with Firebase (free)

Without this step, data saves only in your browser. With Firebase, you and your trainer share the same live data.

### Create a Firebase project

1. Go to [console.firebase.google.com](https://console.firebase.google.com)
2. Click **"Add project"** → name it `gymcal` → click through the setup.
3. In the left sidebar, click **Firestore Database** → **Create database** → choose **"Start in test mode"** → pick your region → **Done**.

### Get your config keys

1. In the Firebase console, click the **gear icon ⚙ → Project settings**.
2. Scroll to **"Your apps"** → click **"</> Web"** → name it `GymSync` → click **Register app**.
3. You'll see a block like this — copy it:

```js
const firebaseConfig = {
  apiKey:            "AIzaSy...",
  authDomain:        "gymcal-xxxx.firebaseapp.com",
  projectId:         "gymcal-xxxx",
  storageBucket:     "gymcal-xxxx.appspot.com",
  messagingSenderId: "1234567890",
  appId:             "1:1234567890:web:abcdef"
};
```

### Paste it into app.js

Open `app.js` and find the `FIREBASE_CONFIG` block near the top (around line 15):

```js
const FIREBASE_CONFIG = {
  apiKey:            "YOUR_API_KEY",     // ← replace these
  authDomain:        "YOUR_PROJECT.firebaseapp.com",
  ...
};
```

Replace all the `"YOUR_..."` values with your real values, save, and re-upload `app.js` to GitHub.

### Set Firestore rules (for sharing read/write)

In the Firebase console → **Firestore → Rules**, paste:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /entries/{entryId} {
      allow read, write: if true;  // Open access — fine for personal trainer use
    }
  }
}
```

Click **Publish**. Now both you and your trainer can read and write entries in real time.

---

## 📅 How to Use

### Adding a workout
- Click any day on the calendar
- Choose the day type: **Workout**, **Rest Day**, or **Cardio**
- Enter the session title (e.g. "Push Day — Chest & Shoulders")
- Add exercises with sets, reps, and weight
- Add any notes for your trainer
- Click **Save & Sync ⚡** — your trainer sees it instantly

### Logging nutrition
- Click a day → switch to the **🥗 Nutrition** tab
- Add meals with names and descriptions
- Tap 📷 to attach a photo of your meal
- Enter your macros (calories, protein, carbs, fats)
- Save — your trainer sees the full nutrition log

### Trainer view
- Your trainer opens the same URL in their browser
- They see all your entries update in real time (no login needed)
- Green dot = nutrition logged, yellow bar = workout day

---

## 🔒 Security Note

The Firestore rules above allow anyone with your URL to read and write. This is fine for personal trainer use. If you want to lock it down further, you can add Firebase Authentication (email/password) and restrict rules to authenticated users only.

---

## ✏️ Updating Your Calendar

Whenever you edit and re-upload `app.js` to GitHub, the site updates automatically within seconds.

---

## 💡 Tips

- Bookmark the GitHub Pages URL on your iPhone's home screen for quick access (Safari → Share → Add to Home Screen)
- Your trainer can do the same on their phone
- Data is stored permanently in Firestore — it won't disappear if you clear your browser

---

Built with ❤️ for athletes and coaches.
