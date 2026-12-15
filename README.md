# Eat To Train — Fuel Your Workout

Full-stack TypeScript MERN + Socket.io Gym Diet & Nutrition Management System with body-weight-anchored sports nutrition math, atomic MongoDB daily recalculation, a Certified Trainer Command Dashboard, and real-time coach–athlete chat.

> See [ARCHITECTURE.md](./ARCHITECTURE.md) for system diagrams, database schemas, nutritional formulas, and WebSocket architecture.

## Quick Start

1. Copy `.env.example` to `server/.env` and configure `MONGODB_URI` (or set `USE_MEMORY_DB=true` for zero-config local testing).
2. Install dependencies:
   ```bash
   npm install
   npm --prefix server install
   npm --prefix client install
   ```
3. Seed 44 Atwater-validated gym foods, 4 composite meals, 4 demo accounts, 3 diet plans, and 30 days of telemetry logs:
   ```bash
   npm run seed
   ```
4. Launch both backend (`http://localhost:5000`) and frontend (`http://localhost:5173`):
   ```bash
   npm run dev
   ```

## Demo Accounts (Password: `Aether123!`)
- **Trainer:** `trainer@aetherfuel.io` (*Marcus Vance, CSCS*)
- **Member (Cut):** `alex@aetherfuel.io` (*Alex Mercer — 30-day history*)
- **Member (Bulk):** `elena@aetherfuel.io` (*Elena Rostova — 14-day history*)
- **Member (Maintain):** `samira@aetherfuel.io` (*Samira Patel — 14-day history*)

## Scripts
- `npm run dev` — Run Express + Socket.io server and Vite React client concurrently
- `npm run seed` — Populate MongoDB with foods, meals, users, diet plans, and 30-day history
- `npm run typecheck` — Run strict TypeScript checks across `server` and `client`
- `npm run build` — Compile production bundles for both `server` and `client`
- `npm run test` — Run backend integration & nutritional guardrail tests
