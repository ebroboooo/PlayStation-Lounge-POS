<p align="center">
  <img src="screenshots/banner.png" alt="LoungeLink POS Banner" width="100%">
</p>

[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-Frontend-646CFF?style=for-the-badge&logo=vite)](https://vitejs.dev/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-Styling-38B2AC?style=for-the-badge&logo=tailwindcss)](https://tailwindcss.com/)
[![IndexedDB](https://img.shields.io/badge/IndexedDB-Offline%20Storage-orange?style=for-the-badge)](#)

# LoungeLink POS

Modern offline-first PlayStation Lounge Management System for room control, inventory tracking, billing, and analytics.

## Live demo and download

- Live demo (data stays in your browser): https://play-station-lounge-pos.vercel.app
- Windows offline package (runs on the lounge PC, no internet needed): [`offline-package/POS-offline-windows.zip`](offline-package/POS-offline-windows.zip). Unzip and run `START-POS.bat`. Note: the launcher has not been tested on a real Windows machine yet.
- Data is stored in the browser on that PC, so keep regular backups.
- **First run asks you to set the manager and cashier passwords.** Nothing is hardcoded: the passwords are chosen by the owner, hashed (PBKDF2-SHA256 with a random salt) and stored on that PC only. They are never in the source and never inside a backup file. The hosted demo keeps its own known login (`manager` / `manager`) and never touches a lounge's passwords.
- **Backups:** Settings exports the whole lounge to one JSON file, imports it back, and keeps automatic copies every 30 minutes and before any delete or bulk overwrite (last 10 kept, restorable in one click).
- Arabic owner guide (passwords and backups): [`docs/OWNER-GUIDE-AR.md`](docs/OWNER-GUIDE-AR.md)
- **Device lock (قفل أجهزة اللعب), experimental:** a small companion program for each gaming PC. The PC stays locked until the cashier starts a session, shows the time left on the locked screen, and locks again the moment the time is up or the cashier pauses the session. Runs on the lounge's own network only, no internet, no cloud. **It is experimental: it was run end to end on a development machine, but it has not been run on real Windows hardware yet.** Treat it as a preview and not a promised feature, and try it on one gaming PC before relying on it. Install and use: [`device-lock/README-AR.md`](device-lock/README-AR.md).

### Honest limits (read before you rely on it)

- **Roles are client-side only.** The manager/cashier split (revenue hidden, no deletes, no shift close, discount capped at 10%) is enforced in the app's interface. Anyone with the browser devtools can switch the role to manager. That is acceptable for a lounge with a trusted team, but it is not security against someone who knows devtools. Real enforcement needs a server version with server-side login and database permissions.
- **All data lives in that browser.** IndexedDB on the lounge PC. Clearing browser data, changing the address, or reinstalling the OS loses everything, so use the daily JSON backup in Settings.
- **The offline zip** holds the app (`app/`), the launchers (`START-POS.bat`, `serve.ps1`), `README.txt`, and the `device-lock/` folder for the gaming PCs. The launcher has not been tested on a real Windows machine yet.
- **The device lock is untested on real Windows hardware, and it cannot block Windows itself.** No program can stop `Ctrl + Alt + Del` or a power button. The agent puts a full-screen lock window back within seconds if it is closed, and it is meant for a standard (non-admin) Windows account on the gaming PC. The Windows launchers and the kiosk window have not been run on Windows.

Need it set up or customized for your lounge? Fiverr: https://www.fiverr.com/ebram_sherif/build-a-pos-system-for-your-playstation-lounge-or-gaming-cafe

---

## 🚀 Overview

LoungeLink POS is a complete management system for gaming lounges and PlayStation centers.  
It works fully offline using IndexedDB and is designed for future cloud scaling.

---

## ✨ Key Features

### 🎮 Room Management
- Real-time session timers
- Start / pause / resume / end sessions
- Room pricing control
- Maintenance mode
- Live session tracking

### 📦 Inventory System
- Stock tracking
- Categories management
- Low stock alerts
- Quick access items

### 💳 Billing & Checkout
- Automatic session calculation
- Item billing system
- Discounts support
- Receipt generation
- Thermal printer support
- Receipt history

### 📊 Analytics
- Revenue tracking
- Session statistics
- Payment breakdowns
- Business insights

### 🌐 Multi-Language
- English / Arabic
- RTL support

### 💾 Offline First
- IndexedDB storage
- Fully offline operation
- Auto data recovery
- Backup & restore support

---

## 🛠 Tech Stack

- React
- TypeScript
- Vite
- TailwindCSS
- IndexedDB

---

## 📸 Screenshots

### 🏠 Admin Dashboard
![Admin Dashboard](screenshots/dashboardadmin.JPG)

### 👨‍💼 Cashier Dashboard
![Cashier Dashboard](screenshots/Dashboard%20cashier.JPG)

### 📦 Inventory Management
![Inventory](screenshots/inventory.JPG)

### 💳 Checkout System
![Checkout](screenshots/checkout.PNG)

### 🧾 Receipts
![Receipts](screenshots/recipts.JPG)

### ⚙️ Settings
![Settings](screenshots/settings.JPG)

### 📊 Statistics
![Statistics](screenshots/statics.JPG)

### 🗂 Audit Logs
![Audit Logs](screenshots/logs.JPG)

---

## ⚙️ Installation

```bash
npm install
npm run dev
```

### Two kinds of build

| Command | What you get |
| --- | --- |
| `npm run build` | A real install. First run asks the owner to set the passwords, and nothing is ever wiped. This is what the offline package uses. |
| `npm run build:demo` | The public demo: sample data, a ten minute visit, and the known `manager` / `manager` login. Never hand this build to a lounge. |

The demo is a build flag (`VITE_DEMO=true` in `.env.demo`, read only in demo mode), not a guess about the address the app happens to be served from, so a client's own deploy can never start in demo mode. `vite.config.ts` stops the build if the flag arrives outside demo mode.

For local work, `npm run dev` is a normal install and `npm run dev:demo` is the demo.
