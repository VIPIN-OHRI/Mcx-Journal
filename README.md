# ⚡ MCX Crude Oil Trading Journal

A full Progressive Web App (PWA) for MCX Crude Oil day trading using CPR + Moving Average strategy.

## Features
- ✏️ **Log trades** — entry, SL, target, CPR position, MA signal, emotion, NYMEX move, USD/INR, notes, remarks
- ☑️ **Pre-market checklist** — 10-point checklist + daily trade plan
- 📋 **Trade history** — filterable table with inline remarks editing
- 📈 **P&L charts** — cumulative curve, day-of-week wins/losses, streak dots
- 📊 **Stats** — win rate, avg R:R, breakdown by CPR/MA/emotion/market type
- 🔢 **CPR calculator** — auto-calculates Pivot, Top/Bottom CPR, R1/R2/S1/S2 + width analysis
- 🤖 **AI mentor** — powered by Claude, MCX-specific trading advice
- 📥 **Monthly Excel export** — Summary + All Trades sheets with remarks column
- 📲 **Install as app** — works on mobile and desktop, offline capable

---

## 🚀 Setup on GitHub Pages (Step by Step)

### Step 1 — Create a GitHub account
Go to https://github.com and sign up for a free account if you don't have one.

### Step 2 — Create a new repository
1. Click the **+** button (top right) → **New repository**
2. Repository name: `mcx-journal`
3. Set to **Public**
4. Click **Create repository**

### Step 3 — Upload the files
1. In your new repository, click **Add file** → **Upload files**
2. Upload ALL files from this folder:
   - `index.html`
   - `style.css`
   - `app.js`
   - `sw.js`
   - `manifest.json`
   - The `icons/` folder (upload both icon files)
3. Click **Commit changes**

### Step 4 — Enable GitHub Pages
1. Go to your repository → **Settings** tab
2. Scroll down to **Pages** (left sidebar)
3. Under **Source**, select **Deploy from a branch**
4. Branch: **main**, Folder: **/ (root)**
5. Click **Save**

### Step 5 — Get your app URL
After 1-2 minutes, your app will be live at:
```
https://YOUR-USERNAME.github.io/mcx-journal
```
Replace `YOUR-USERNAME` with your actual GitHub username.

---

## 📲 Install on Mobile (Android)

1. Open the URL in **Chrome**
2. Tap the **3-dot menu** (top right)
3. Tap **Add to Home Screen**
4. Tap **Install**

The app icon will appear on your home screen — opens like a native app, works offline!

## 💻 Install on Desktop

1. Open the URL in **Chrome**
2. Look for the **install icon** (⊕) in the address bar
3. Click it → **Install**

---

## 📤 Monthly Export

Tap **↓ Export** at the top right → enter the month (e.g. `2025-06`) → downloads an Excel file with:
- **Summary sheet** — win rate, total P&L, daily breakdown
- **All Trades sheet** — every column including your Remarks

---

## 💾 Data Storage

Your trades are saved in your **browser's localStorage** — they stay on your device even when offline. Since this runs in your browser:

- ✅ Works on any device with the same browser
- ⚠️ Clearing browser data will erase trades — **always export monthly!**
- 💡 Use the same Chrome profile on mobile and desktop for best experience

---

## 🔄 Updating the App

To update in the future, re-upload the changed files to GitHub. The app will auto-refresh within a few minutes.
