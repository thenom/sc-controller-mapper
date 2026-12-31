# Project Backlog & Optional Enhancements (TODO)

This document tracks optional items, future stage milestones, and deferred configurations for the **Star Citizen Keybinding Management Suite**.

---

## 1. Analytics & Tracking (Deferred / Optional)

- [ ] **Google Analytics 4 (GA4) Cross-Domain Tracking with Ko-fi**:
  - Create free GA4 property named `SC Controller Mapper` in [Google Analytics](https://analytics.google.com/).
  - Copy Measurement ID (`G-XXXXXXXXXX`).
  - Paste into Ko-fi dashboard: **Settings -> Analytics -> Google Analytics ID**.
  - (Optional) Insert GA4 tracking snippet in `apps/web/index.html` with anonymized IP and cookie consent.

---

## 2. Community Support

- [x] **Star Citizen Recruit Referral Code Randomizer**:
  - Implemented interactive Star Citizen Referral Code box with creator code `STAR-7TZ5-ZNDC` as permanent anchor.
  - Community Randomizer pool supporting Ko-fi supporters and GitHub PR code contributors (`apps/web/src/data/referralCodes.ts`).
  - One-click copy with feedback, direct RSI enlist link (+5,000 UEC bonus callout), pilot attribution, and comprehensive "What's this?" help modal.
- [x] **Active Ko-fi Page**:
  - Linked to `https://ko-fi.com/thenom` (Configured in `apps/web/.env.example` and `MonetizationSlot.tsx`).
  - Site intentionally runs 100% ad-free and affiliate-free (Google AdSense and hardware affiliate cards removed).

---

## 3. Testing & Automation Enhancements

- [x] **Node 22 & Node 24 Matrix CI Testing (Completed)**:
  - Configured parallel matrix strategy in `.github/workflows/ci.yml` testing build, typecheck, and Vitest suite across both Node 22 and Node 24.
- [x] **GitHub Dependabot Integration (Completed)**:
  - Added `.github/dependabot.yml` with automated weekly/monthly updates for npm monorepo workspaces, GitHub Actions, OpenTofu providers, and Docker images.
  - Follows repository commit conventions with robot emoji prefixes (`🤖 chore(...)`).
- [x] **Playwright Headless Browser & E2E UX Gate (Completed)**:
  - Installed `@playwright/test` and configured local Vite preview server integration (`playwright.config.ts`) with optional Cloudflare live preview URL support.
  - Implemented end-to-end user journey tests in `e2e/app-workflow.spec.ts` (Cockpit HUD telemetry, starter presets, tab navigation, search filtering, Binding Editor modal with additive addbinds, device rack drag-and-drop re-indexing, XML import, conflict diagnostics & auto-fix, referral codes, Hardware Studio, and lossless XML export downloads).
  - Configured GitHub Actions workflow `.github/workflows/e2e.yml` running automatically on every push and PR to `main`/`master` to strictly gate merges on browser UX validation.
- [ ] **Tailwind CSS v4 Architectural Migration**:
  - Migrate from Tailwind v3 (`tailwind.config.js` + PostCSS) to Tailwind v4 CSS-first architecture (`@tailwindcss/vite` + `@theme` directive in `index.css`).
  - Migrate custom cockpit sci-fi colors (`#00f0ff`, `#ffb700`, `#0b111e`) and fonts into CSS `@theme` tokens.
  - Verify zero visual regressions across all cockpit HUD themes and modals.
- [ ] **Visual Binding Chart — Additional Hardware Templates**:
  - Extend `apps/web/src/data/joystickLayouts.ts` and `apps/web/public/images/hardware/` beyond the current 13 templates (VKB Gladiator NXT EVO R/L/Omni Left & Right, VIRPIL Constellation ALPHA Right & Left, Warthog Stick & Throttle, T.16000M FCS & TWCS Throttle, Logitech/Saitek X56 Rhino Stick & Dual Throttle, Saitek Pedals) to add VIRPIL MongoosT-50CM3 Throttle, VKB STECS Throttle, WinWing Orion2, and Logitech X52 / X52 Pro.
- [ ] **Community Controller Module Registry (Day-2)**:
  - Plug a shared community provider into `ModuleCatalogProvider` (`apps/web/src/utils/moduleCatalogProvider.ts`)—either a Git/PR-backed static community catalog validated by GitHub Actions CI or a Cloudflare D1 + Discord/GitHub OAuth backend—enforcing the exact same `ModuleValidator` Completeness Gate (≥80% role coverage + core essentials, 100% live catalog & DirectInput validity, 0 Fatal conflicts; no incomplete drafts published).

---

## 4. Cloud Infrastructure (Completed)

- [x] **Cloudflare Pages Deployment on `scbind.com` (Completed)**:
  - Deployed static web application to Cloudflare Pages via OpenTofu (`infra/tofu/`) with automated edge DDoS protection, global CDN caching, and SSL/TLS.
  - Hardened Git security with pre-commit gates (`block-sensitive-files.sh`, `detect-private-key`, `gitleaks`).
