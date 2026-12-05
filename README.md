# Karobar & Hisab Kitab — Universal Multi-Business Operations App (Android & iOS)

A single-codebase cross-platform mobile application (**Expo React Native + TypeScript**) with a **Node.js/Express + Supabase PostgreSQL** backend, **Gemini Vision (`gemini-4-hydrogen`) Parchi Scanner**, **3-Language Engine (Roman Urdu default, Urdu, English)**, **A–Z Super Admin Customization**, and **Automated Daily WhatsApp Reports**.

## Project Structure

- `packages/shared` (`@karobar/shared`): Shared TypeScript types, 3-language `i18n` dictionary (`rom_ur` default, `ur`, `en`), pure accounting/stock/khata impact engine, schedule late-payment evaluator, and WhatsApp report formatters.
- `apps/backend` (`@karobar/backend`): Express REST API supporting both zero-config **Local Pilot Store** (`apps/backend/data/pilot-db.json`) and **Supabase PostgreSQL** (`DATA_STORE_MODE=supabase`). Includes Gemini Vision Parchi Parser (`POST /api/ai/parse-parchi`), Atomic Commit & Reverse (`POST /api/entries/commit`, `POST /api/entries/:id/reverse`), Due/Late Checks (`POST /api/payments/check-due-and-late`), WhatsApp Reminders (`POST /api/payments/send-reminder`), and Daily WhatsApp Reports (`POST /api/reports/daily-whatsapp`).
- `apps/mobile` (`@karobar/mobile`): Universal Android & iOS mobile app with Command Center, Business Workspaces (Chakki, Godam, Merch/Market, Dukaan + any added businesses), Camera Parchi Scanner with Human-in-the-Loop Confirmation, Offline Queue, Weekly Mon–Sun Payment Schedules, Team/Permission Manager, A–Z Customization Studio, and PIN/Biometric Lock.
- `supabase/migrations/`: Complete PostgreSQL schema (`001_schema.sql`), Row-Level Security (`002_rls.sql`), Atomic RPCs (`003_functions.sql`), and starter seed (`004_seed.sql`).
- `supabase/functions/`: Deno Edge Function wrappers (`parse-parchi`, `entries-commit`).
- `cron/daily-schedules.yml`: Free-tier Cron automation (`08:30 PKT` & `21:30 PKT`; copy into `.github/workflows/` to enable in GitHub Actions).

## Quick Start (Free-Tier Pilot Mode)

1. Copy `.env.example` to `.env` and optionally add `GEMINI_API_KEY` (leave blank to test in pilot fallback mode).
2. Install dependencies and run tests:
   ```bash
   npm install
   npm test
   ```
3. Start the backend API server:
   ```bash
   npm run dev:backend
   ```
4. Start the universal Android & iOS app:
   ```bash
   npm run start:mobile
   ```

## Upgrading to Supabase + Meta WhatsApp Cloud API

1. Run `supabase/migrations/001_schema.sql` through `004_seed.sql` in your Supabase SQL Editor.
2. Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `GEMINI_API_KEY` in `.env` (server-side only).
3. Switch `WHATSAPP_PROVIDER="meta_cloud_api"` and add your Meta Cloud API token & phone ID when moving from Sandbox to Paid Tier.

## Free-Tier Deploy on Render (Live Web + API Client Link)

1. Push this repository to GitHub (`git remote add origin <YOUR_GITHUB_REPO_URL>` then `git push -u origin main`).
2. In Render Dashboard, choose **New + -> Blueprint** (or **Web Service**) and connect your GitHub repository — [render.yaml](render.yaml) configures the build, start command, health check (`/health`), and environment variables automatically.
3. Once deployed, share the Render HTTPS URL (`https://karobar-hisab-kitab.onrender.com`) directly with your client.
