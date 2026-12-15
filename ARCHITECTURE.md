# Eat To Train — System Architecture

> **Eat To Train — Fuel Your Workout** is a full-stack TypeScript MERN + Socket.io Gym Diet & Nutrition Management System engineered with strict nutritional math invariants, atomic daily telemetry recalculation, role-based trainer/member workflows, and real-time WebSocket synchronization.

---

## 1. High-Level System Architecture

```mermaid
flowchart LR
  subgraph Client["React 18 + Vite (TypeScript)"]
    UI["Pearl Biometric UI (Tailwind + Framer Motion + Recharts)"]
    Zustand["Zustand Store (Auth, Date, Presence, Unread Chat)"]
    RQ["TanStack Query (Optimistic Updates + Rollback)"]
    SockClient["Socket.io Client (polling -> websocket)"]
    UI --> Zustand
    UI --> RQ
    SockClient --> RQ
    SockClient --> Zustand
  end

  subgraph Server["Node.js + Express + Socket.io (TypeScript)"]
    AuthMW["JWT Cookie Auth + Role Guard"]
    ZodMW["Zod Request & Query Validators"]
    Controllers["Domain Controllers (Auth, Users, Foods, Meals, MealLogs, DietPlans, Chat, Reports)"]
    Engine["Nutrition Calculation Engine (Atwater, Mifflin-St Jeor, Atomic Recalc)"]
    SockSrv["Socket.io Manager (user:<id> & trainer:<id> rooms)"]
    AuthMW --> ZodMW --> Controllers
    Controllers --> Engine
    Controllers --> SockSrv
  end

  subgraph DB["MongoDB (Mongoose ODM)"]
    Users[("users")]
    Foods[("foods")]
    Meals[("meals")]
    MealLogs[("mealLogs")]
    NutritionRecords[("nutritionRecords")]
    DietPlans[("dietPlans")]
    ChatMessages[("chatMessages")]
  end

  RQ -- "REST /api/* (HTTP-only Cookies + Auto 401 Refresh)" --> AuthMW
  SockClient -- "Socket.io (Cookie Auth + Refresh Fallback)" --> SockSrv
  Engine --> MealLogs
  Engine --> NutritionRecords
  Controllers --> Users
  Controllers --> Foods
  Controllers --> Meals
  Controllers --> DietPlans
  Controllers --> ChatMessages
```

---

## 2. Monorepo Structure

```text
d:\Gym_Nutrition\
├── package.json                 # Monorepo scripts (dev, build, seed, typecheck, test)
├── ARCHITECTURE.md              # System design, invariants, and data-flow documentation
├── README.md                    # Setup guide and demo credentials
├── .env.example                 # Template environment variables
├── server/
│   ├── src/
│   │   ├── app.ts               # Express app, Helmet, CORS, static SPA fallback, error handler
│   │   ├── index.ts             # HTTP + Socket.io bootstrap
│   │   ├── config/              # Zod-validated env & MongoDB connection (with memory-server test support)
│   │   ├── models/              # 7 Mongoose schemas with indexes & pre-validate hooks
│   │   ├── validators/          # Zod schemas for every request body & query
│   │   ├── middlewares/         # JWT auth, role guard, Zod validation, global error handler
│   │   ├── services/            # Atomic NutritionRecord recalculation & 7D/30D analytics aggregation
│   │   ├── controllers/         # Auth, Users/Trainer, Foods, Meals, MealLogs, DietPlans, Chat, Reports
│   │   ├── routes/              # REST route bindings under /api/*
│   │   ├── socket/              # Authenticated Socket.io rooms, presence & real-time emitters
│   │   ├── utils/               # Atwater, Mifflin-St Jeor, Hamilton macro split, JWT cookies
│   │   ├── scripts/seed.ts      # 44 foods, 4 composite meals, 4 users, 3 plans, 30-day history
│   │   └── tests/api.test.ts    # Integration & nutritional guardrail test suite
└── client/
    ├── public/logo.jpg          # Eat To Train brand logo
    └── src/
        ├── theme/               # Centralized Pearl Biometric theme tokens
        ├── types/               # Strict TypeScript interfaces mirroring backend payloads
        ├── lib/                 # Axios refresh interceptor, Socket.io singleton, client math helpers
        ├── store/               # Zustand global UI, auth, presence & unread state
        ├── hooks/               # TanStack Query optimistic hooks, 300ms debounce, Socket cache sync
        ├── components/          # AppShell, QuickLogModal (Cmd/Ctrl+K), LiveChatPanel, Dashboard widgets
        └── pages/               # Auth, Dashboard, TrainerHub, Foods, DietPlan, Analytics, Profile
```

---

## 3. Data Model & Indexing Strategy

| Collection | Key Fields | Indexes & Invariants |
| :--- | :--- | :--- |
| **`users`** | `name`, `email`, `passwordHash`, `role` (`member \| trainer \| admin`), `assignedTrainerId`, `biometrics`, `dailyTargets` | `email` unique index; `role` & `assignedTrainerId` indexed for trainer roster queries. |
| **`foods`** | `name`, `brand`, `category`, `servingSizeGrams`, `nutritionPerServing`, `healthScore`, `tags`, `createdBy` | Text index on `(name, brand, tags)`; pre-validate hook enforces Atwater alignment within `±2 kcal`. |
| **`meals`** | `name`, `mealType`, `items` (`[{ foodId, grams }]`), `totalNutrition`, `isTemplate`, `createdBy` | Server computes `totalNutrition` from referenced food gram weights and validates Atwater consistency. |
| **`mealLogs`** | `userId`, `date` (`YYYY-MM-DD`), `mealType`, `foodId`, `mealId`, `quantityMultiplier`, `loggedNutrition`, `loggedAt` | Compound index `{ userId: 1, date: 1, mealType: 1 }`; rejects `<= 0` quantities, future `date`, and future `loggedAt`. |
| **`nutritionRecords`** | `userId`, `date`, `totalCalories`, `totalProtein`, `totalCarbs`, `totalFat`, `targetCaloriesSnapshot`, `adherenceScore`, `waterIntakeMl` | Unique compound index `{ userId: 1, date: 1 }` upserted atomically on every log mutation. |
| **`dietPlans`** | `title`, `memberId`, `trainerId`, `goalType`, `targetCalories`, `macroSplit`, `scheduledMeals`, `status`, `notes`, `feedbackMessages` | Compound index `{ memberId: 1, status: 1 }`; pre-validate enforces `proteinPct + carbsPct + fatPct === 100`. |
| **`chatMessages`** | `trainerId`, `memberId`, `senderId`, `senderName`, `senderRole`, `message`, `createdAt` | Compound index `{ trainerId: 1, memberId: 1, createdAt: 1 }` decoupling live chat from plan archival lifecycles. |

---

## 4. Nutritional & Mathematical Consistency Engine

All nutritional calculations live in [nutrition.ts](file:///d:/Gym_Nutrition/server/src/utils/nutrition.ts) and are enforced server-side before database persistence:

1. **Atwater Factor Enforcement:**
   - Every food, composite meal, meal log, and daily target satisfies:
     `Total Calories = (Protein_g * 4) + (Carbs_g * 4) + (Fat_g * 9)` (validated within `±2 kcal` rounding tolerance).
2. **Mifflin-St Jeor & Body-Weight-Anchored Targets:**
   - `BMR = (10 * weightKg) + (6.25 * heightCm) - (5 * age) + offset` (`+5` male, `-161` female, `-78` other).
   - `TDEE = BMR * activityMultiplier` (`1.2` sedentary to `1.9` athlete).
   - Goal calories apply a sustainable deficit/surplus (`cut`: `max(safeFloor, 0.80 * TDEE)`, `bulk`: `1.12 * TDEE`).
   - Protein is anchored to body weight (`2.2 g/kg` cut, `1.8 g/kg` maintain, `2.0 g/kg` bulk, capped at `42%` kcal), fat is floored to endocrine health (`20%–35%` kcal), and carbohydrates fill the remaining training budget.
3. **100%-Summing Macro Ratios (Hamilton Largest-Remainder Method):**
   - `calculateMacroPercentages` computes integer energy shares for Protein, Carbs, and Fat such that `proteinPct + carbsPct + fatPct === 100` whenever intake `> 0`.
4. **Personalized Hydration & Adherence Scoring:**
   - Hydration targets scale with body weight and activity (`35 ml/kg + workoutBonus`).
   - Adherence (`0–100%`) grants full calorie score within a `±5%` precision band and weights calorie accuracy (`55%`) + macro accuracy (`45%`, with `50%` weight on protein).
5. **Atomic Daily Recalculation:**
   - [nutritionEngine.service.ts](file:///d:/Gym_Nutrition/server/src/services/nutritionEngine.service.ts) runs an aggregation over `mealLogs` inside a Mongoose transaction when supported by a replica set, falling back cleanly to an atomic aggregation + `findOneAndUpdate` upsert on standalone MongoDB instances.

---

## 5. Real-Time WebSocket & Live Chat Flow

```mermaid
sequenceDiagram
  participant Member as Member Client
  participant Trainer as Trainer Client
  participant API as Express + Socket.io Server
  participant DB as MongoDB

  Member->>API: POST /api/meal-logs (Optimistic UI update)
  API->>DB: Insert MealLog + Atomic Recalc NutritionRecord
  API-->>Member: 201 Created + DailyTelemetrySummary
  API-->>Member: emit nutrition:updated (room user:<memberId>)
  API-->>Trainer: emit nutrition:updated (room trainer:<trainerId>)

  Trainer->>API: POST /api/diet-plans (100% macroSplit)
  API->>DB: Save DietPlan + Sync Member dailyTargets
  API-->>Member: emit dietPlan:assigned + nutrition:updated

  Member->>API: POST /api/chat/:trainerId
  API->>DB: Insert ChatMessage
  API-->>Member: emit chat:message (cache patched in place)
  API-->>Trainer: emit chat:message (cache patched + unread badge)
```

- **Authentication & Reconnection:** Socket.io middleware reads HTTP-only `accessToken` cookies, falls back to `refreshToken` if the short-lived access token expired, and `useSocketSync` triggers `/api/auth/refresh` on `connect_error` while cleaning up all listeners on unmount.
- **Zero-Refetch Chat Sync:** Incoming `chat:message`, `chat:cleared`, and `chat:deleted` events patch the TanStack Query `['chat', partnerId]` cache directly without triggering extra HTTP fetches.

---

## 6. Security & Resilience Guardrails

- **Authentication:** `bcryptjs` password hashing + JWT access (`15m`) and refresh (`7d`) tokens stored in `httpOnly`, `sameSite: 'lax'` cookies with an Axios response interceptor queuing concurrent 401 refreshes.
- **Input Validation:** Strict Zod schemas on every request body and query parameter (`validateBody`, `validateQuery`), preventing negative/zero quantities and future-dated logs.
- **Error Handling & UX:** Global Express error middleware ([error.middleware.ts](file:///d:/Gym_Nutrition/server/src/middlewares/error.middleware.ts)), React [ErrorBoundary.tsx](file:///d:/Gym_Nutrition/client/src/components/ui/ErrorBoundary.tsx), 300ms debounced search, and optimistic TanStack Query mutations with automatic rollback on failure.
