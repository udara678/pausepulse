<p align="center">
  <img src="public/logo.png" alt="PausePulse" height="64" />
</p>

<p align="center">
  <strong>Workplace Wellness &amp; Focus Desktop SaaS Platform — Local-First Privacy, Live 3D Energy Orb, Multi-PC Team Sync &amp; Cryptographic Licensing</strong>
</p>

<p align="center">
  <a href="https://github.com/udara678/pausepulse/actions/workflows/ci-cd.yml">
    <img src="https://github.com/udara678/pausepulse/actions/workflows/ci-cd.yml/badge.svg" alt="CI/CD Pipeline" />
  </a>
  <img src="https://img.shields.io/badge/Electron-34.x-47848F?style=flat-square&logo=electron&logoColor=white" alt="Electron 34" />
  <img src="https://img.shields.io/badge/React-19.x-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Express-5.x-000000?style=flat-square&logo=express&logoColor=white" alt="Express 5" />
  <img src="https://img.shields.io/badge/Prisma-ORM-2D3748?style=flat-square&logo=prisma&logoColor=white" alt="Prisma ORM" />
  <img src="https://img.shields.io/badge/Paddle-Billing_v2-F59E0B?style=flat-square" alt="Paddle Billing v2" />
  <img src="https://img.shields.io/badge/Docker-Enabled-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker" />
</p>

---

## Live UI Showcase

<p align="center">
  <img src="landing/assets/screenshots/home-dark.png" alt="PausePulse Focus Timer with 3D Cosmic Orb in Dark Mode" width="100%" />
</p>

<table>
  <tr>
    <td width="50%">
      <img src="landing/assets/screenshots/home-light.png" alt="Daylight Mode with Sapphire 3D Energy Orb" />
      <p align="center"><sub><strong>Daylight Mode</strong> — High-contrast timer ring over vibrant WebGL 3D Orb</sub></p>
    </td>
    <td width="50%">
      <img src="landing/assets/screenshots/breaks-dark.png" alt="13 Guided Break Activities Hub" />
      <p align="center"><sub><strong>13 Guided Break Tools</strong> — Flanking layout with Solar Glass Duotone tiles</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="landing/assets/screenshots/colors-light.png" alt="3D Theme and Background Color Picker" />
      <p align="center"><sub><strong>360° 3D Color Picker</strong> — 8 quick colors + continuous hue, glow &amp; saturation</sub></p>
    </td>
    <td width="50%">
      <img src="landing/assets/screenshots/calendar-dark.png" alt="Calendar, Private Daily Notes and World Time Zones" />
      <p align="center"><sub><strong>Calendar &amp; Private Notes</strong> — Local-first daily notes + World Time Zone switcher</sub></p>
    </td>
  </tr>
</table>

---

## What is PausePulse?

**PausePulse** is a Windows desktop wellness &amp; focus pacing SaaS platform engineered with **Electron 34, React 19, TypeScript, WebGL (Three.js / custom GLSL), Express 5, and Prisma ORM**. It combines an atmospheric, calm desktop experience with production-grade SaaS licensing, per-seat multi-PC team synchronization, and Merchant-of-Record billing via Paddle.

---

## Core Engineering &amp; Product Highlights

### Desktop Application (`src/` + `electron/`)
- **Live WebGL 3D Energy Orb**: Custom configurable GLSL fragment shader (`src/shaders/energy-orb/`) with monotonic accumulated clocks (zero animation jump on state updates), Light/Dark-mode-aware outer aura, 8 quick presets + 360° Rodrigues hue rotation, and battery-saving reduced-motion fallback.
- **Independent Work-Rest Timers**: Separate Focus, Short Break, and Lunch timers with checkpoint notes (`Save Note`), optional Strict Break Mode, 20-20-20 Eye Rest &amp; Hydration reminders, and Silent Mode.
- **13 Guided Break Activities &amp; 9 Mood Check-Ins**: 20-20-20 Eye Rest, Desk Stretch, Quick Energy Boost, Short Walk, 4-4-4 Calm Breathing, Slow Breath Out, 5-4-3-2-1 Grounding, Clear Your Mind, 3 Good Things, Pick Top 1 Task, Thank Someone, Mood Coach, and Bubble Pop Game.
- **Local-First Calendar &amp; Milestones**: Private color-coded daily notes stored on-device, Country &amp; Time Zone switcher, 4 wellness tiers (`Starter`, `Regular`, `Pro Master`, `Champion`), and private self-reward goals (`My Personal Treats`).
- **Unified Solar Glass Icon System**: 103 curated 24×24 Solar Linear + Bold-Duotone icon pairs (`scripts/extract-filled-icons.mjs`) with tinted translucent glass squircles in both Dark and Light themes.
- **Hardened Electron Shell**: Frameless desktop window, Windows System Tray, OS idle monitoring (`powerMonitor`), `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, and production DevTools lockdown.

### SaaS Backend, Security &amp; Billing (`server/`)
- **Ed25519 Signed License Entitlements**: Asymmetric `EdDSA` (Ed25519) license verification (`server/src/lib/licenseCrypto.ts` + `electron/entitlement.ts`) with Electron `safeStorage` (Windows DPAPI) encryption, clock-rollback detection, 72-hour offline grace, and per-device seat enforcement.
- **Paddle Billing API v2 + Webhooks**: Automated checkout creation (`server/src/routes/paddle.ts`) with clean USD base pricing and automatic local currency conversion (EUR, GBP, USD &amp; 25+ currencies), official HMAC-SHA256 webhook signature verification, replay protection, and automated license issuance/revocation emails via Resend.
- **Per-Seat Team Plan (5–500 PCs) &amp; Multi-PC Sync**: Real anonymized daily wellness sync (`server/src/routes/team.ts`), DB-backed HR Team Portal (`server/src/routes/hr.ts`), live Company Rewards catalog, remote PC seat revocation, and CSV reporting.
- **OWASP &amp; High-Scale Hardening**: Strict Zod DTO whitelisting, Helmet security headers, `trust proxy`, NAT-safe device-token-keyed rate limiters (`server/src/middleware/rateLimiter.ts`), and dual Prisma schemas (SQLite for local dev + PostgreSQL for Railway production).

### Landing Site, Legal &amp; User Guide (`landing/`)
- Self-contained static marketing site (`landing/index.html`) with interactive 6-screen Retina showcase, interactive Monthly/Yearly &amp; Team Seat calculator, **Quick-Start User Guide &amp; FAQ** (`landing/guide.html` + offline `UserGuideModal.tsx`), and Paddle-compliant **Terms of Service**, **Privacy Policy**, and **14-Day Refund Policy**.

---

## Project Architecture

```text
pausepulse/
├── src/                                  # React 19 + TypeScript + Tailwind v4 renderer
│   ├── App.tsx                           # Core desktop shell, timers & state orchestration
│   ├── shaders/energy-orb/               # Custom WebGL GLSL 3D Energy Orb shader
│   ├── components/
│   │   ├── FuturisticSidebar.tsx         # Solar Linear -> Bold-Duotone adaptive navigation
│   │   ├── BackgroundColorMixer.tsx      # 360° hue, glow & saturation controls
│   │   ├── CalendarTab.tsx               # Private daily notes + Country/Time Zone clock
│   │   ├── DetailedAnalytics.tsx         # 7-day progress charts, mood history & peak hours
│   │   ├── PersonalMilestonesPanel.tsx   # Daily milestones & private self-rewards
│   │   ├── MoodCoach.tsx                 # 9-mood recommender engine
│   │   ├── BubblePopGame.tsx             # Stress-buster mini-game
│   │   ├── AdminDashboard.tsx            # Team & HR Portal (rewards, seats, CSV export)
│   │   ├── UpgradeModal.tsx              # Pro / Per-Seat Team checkout & key activation
│   │   ├── UserGuideModal.tsx            # Offline Quick-Start User Guide & FAQ
│   │   ├── LegalModal.tsx                # In-app Terms, Privacy, Refund & Health Notice
│   │   ├── activities/                   # 10 modular guided break activity components
│   │   └── ui/                           # Solar Glass Duotone icon renderer & IconBadge
│   └── config/                           # Legal metadata, mood catalog & IANA time zones
├── electron/
│   ├── main.ts                           # Hardened BrowserWindow, System Tray & IPC
│   ├── preload.ts                        # Scoped contextBridge API
│   └── entitlement.ts                    # Ed25519 token verifier & DPAPI safeStorage
├── server/                               # Express 5 + Prisma ORM REST API
│   ├── prisma/
│   │   ├── schema.prisma                 # SQLite local development schema
│   │   └── schema.postgresql.prisma      # PostgreSQL production schema (Railway)
│   ├── scripts/generate-license-keys.mjs # Ed25519 keypair generator
│   └── src/
│       ├── lib/licenseCrypto.ts          # Ed25519 signing & license key generation
│       ├── middleware/                   # Auth, Zod DTO validation, NAT-safe rate limiter
│       └── routes/                       # paddle, billing, license, team, hr, auth, sync
├── landing/                              # Static site + screenshots + Legal + User Guide
├── .github/workflows/ci-cd.yml           # Automated UI, Electron, Prisma, API & Docker CI
├── Dockerfile & docker-compose.yml       # Containerized web + API deployment stack
└── package.json
```

---

## Local Development

### Prerequisites
- Node.js 20+ &amp; npm 10+

### 1. Install Dependencies
```bash
npm install
cd server && npm install && npx prisma generate && cd ..
```

### 2. Run the Desktop App (Vite + Electron)
```bash
npm run electron:dev
```

### 3. Run the Backend API Server
```bash
cd server
cp ../.env.example .env
npx prisma db push
npm run dev
```

### 4. Type-Check &amp; Production Build
```bash
npm run typecheck
npm run build
```

---

## License &amp; Commercial Notice

**Copyright © 2026 PausePulse. All Rights Reserved.**

This repository is made **source-available for technical portfolio review and evaluation only**. You may view the source code to inspect the architecture and engineering quality, but you may not copy, redistribute, sublicense, modify for commercial release, or resell PausePulse or its assets without explicit written permission.
