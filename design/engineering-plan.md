# Leilon — Engineering Plan

## Technology Stack

| Layer | Technology | Rationale |
|---|---|---|
| Framework | **Next.js 15** (App Router) | React + API routes + SSR in one repo; trivial Vercel deploy |
| Database | **SQLite** via `better-sqlite3` (local) / **Turso** (production) | Zero-config, file-based, free tier covers this use case, easy backups |
| ORM | **Drizzle ORM** | Type-safe, lightweight, works great with SQLite/Turso |
| Styling | **Tailwind CSS v4** | Fast to iterate, great for both the immersive map and the functional admin panel |
| UI Components | **shadcn/ui** | Admin panel components (forms, tables, dialogs) without custom CSS |
| Real-time | **Server-Sent Events (SSE)** | One-way push from server to player views; simpler than WebSockets for this use case |
| Auth | **Simple secret token** | DM password stored in `.env`, validated server-side, stored in an HttpOnly cookie. No OAuth needed. |
| Deployment | **Vercel** (app) + **Turso** (DB) | Both have generous free tiers; zero-config Next.js deployment |

---

## Architecture

```
Browser (Player view)          Browser (DM Admin)
      │                               │
      │  GET /                        │  GET /admin  (requires DM cookie)
      │  SSE /api/events              │  POST /api/admin/...
      │                               │
      └───────────── Next.js App ─────┘
                          │
                    API Route Handlers
                          │
                    Drizzle ORM
                          │
                    SQLite / Turso
```

**Two surfaces, one app:**
- `/` — Player view (public, read-only)
- `/admin` — DM panel (protected by password cookie)

**Real-time updates:**
- When the DM makes any change, the server emits an SSE event
- All connected player views re-fetch the relevant city state without a full page reload

---

## Database Schema

```sql
-- Core city state (single row, always id = 1)
CREATE TABLE city (
  id           INTEGER PRIMARY KEY,
  current_date TEXT NOT NULL,  -- in-game date, e.g. "1492-04-01"
  gold         INTEGER NOT NULL DEFAULT 0,
  materials    INTEGER NOT NULL DEFAULT 0,
  population   INTEGER NOT NULL DEFAULT 0,
  palisade_level INTEGER NOT NULL DEFAULT 0  -- 0=ruined, 1, 2
);

-- Buildings
CREATE TABLE buildings (
  id           TEXT PRIMARY KEY,  -- e.g. "fishery", "market"
  level        TEXT NOT NULL DEFAULT 'ruined',  -- ruined | level_1 | level_2
  gold_per_day INTEGER NOT NULL DEFAULT 0,
  mats_per_day INTEGER NOT NULL DEFAULT 0,
  safety       INTEGER NOT NULL DEFAULT 0
);

-- NPCs
CREATE TABLE npcs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  building_id TEXT NOT NULL REFERENCES buildings(id),
  name        TEXT NOT NULL,
  role        TEXT NOT NULL,
  description TEXT NOT NULL
);

-- Quests (Fishery special feature)
CREATE TABLE quests (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT NOT NULL,
  description TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'active',  -- active | completed | failed
  date_added  TEXT NOT NULL  -- in-game date
);

-- Town Records (audit log)
CREATE TABLE town_records (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  game_date   TEXT NOT NULL,  -- in-game date at time of action
  real_ts     TEXT NOT NULL,  -- ISO timestamp (real world)
  type        TEXT NOT NULL,  -- upgrade | resource | time_advance | npc | population | quest | stash
  description TEXT NOT NULL
);

-- Temple population tracker
CREATE TABLE population (
  id       INTEGER PRIMARY KEY,  -- always 1
  healthy  INTEGER NOT NULL DEFAULT 0,
  injured  INTEGER NOT NULL DEFAULT 0
);
```

---

## Project Structure

```
leilon/
├── design/
│   ├── PRD.md
│   └── engineering-plan.md
├── public/
│   └── sprites/
│       ├── buildings/
│       │   ├── fishery-ruined.png
│       │   ├── fishery-level1.png
│       │   ├── fishery-level2.png
│       │   └── ... (one per building × level)
│       └── palisade/
│           ├── palisade-level0.png
│           ├── palisade-level1.png
│           └── palisade-level2.png
├── src/
│   ├── app/
│   │   ├── page.tsx                  # Player map view
│   │   ├── admin/
│   │   │   ├── page.tsx              # DM admin panel
│   │   │   └── login/page.tsx        # DM login
│   │   └── api/
│   │       ├── events/route.ts       # SSE endpoint
│   │       ├── city/route.ts         # GET city state
│   │       └── admin/
│   │           ├── buildings/route.ts
│   │           ├── resources/route.ts
│   │           ├── time/route.ts
│   │           ├── npcs/route.ts
│   │           ├── quests/route.ts
│   │           └── population/route.ts
│   ├── components/
│   │   ├── map/
│   │   │   ├── CityMap.tsx           # Root map component
│   │   │   ├── BuildingSpot.tsx      # Clickable building on map
│   │   │   ├── Palisade.tsx          # Palisade overlay
│   │   │   └── BuildingModal.tsx     # Detail panel on click
│   │   ├── hud/
│   │   │   └── ResourceBar.tsx       # Gold / Materials / Population / Safety
│   │   └── admin/
│   │       ├── BuildingManager.tsx
│   │       ├── ResourceManager.tsx
│   │       ├── TimeManager.tsx
│   │       ├── PopulationManager.tsx
│   │       ├── QuestManager.tsx
│   │       └── TownRecords.tsx
│   ├── lib/
│   │   ├── db.ts                     # Drizzle client
│   │   ├── schema.ts                 # Drizzle schema definitions
│   │   ├── resources.ts              # Delta-based resource accrual logic
│   │   ├── safety.ts                 # Safety score calculation
│   │   ├── auth.ts                   # DM auth helpers
│   │   └── sse.ts                    # SSE event emitter (in-process)
│   └── types/
│       └── index.ts                  # Shared TypeScript types
├── drizzle/
│   └── migrations/                   # Auto-generated by Drizzle Kit
├── .env.local                        # DM_PASSWORD, TURSO_URL, TURSO_TOKEN
├── drizzle.config.ts
└── next.config.ts
```

---

## Implementation Phases

### Phase 1 — Foundation
**Goal:** Running app with database, seed data, and city state API.

- [ ] Initialize Next.js 15 project with TypeScript and Tailwind
- [ ] Install and configure Drizzle ORM + `better-sqlite3`
- [ ] Write schema (`schema.ts`) and run initial migration
- [ ] Seed database with all 7 buildings at their starting state
- [ ] `GET /api/city` — returns full city snapshot (buildings, resources, palisade, date)
- [ ] DM login page + cookie-based auth middleware (`/admin` guard)

---

### Phase 2 — Player Map View
**Goal:** Sprite-based city map with clickable buildings.

- [ ] `CityMap` component — positions building spots on a fixed canvas using absolute coordinates
- [ ] `BuildingSpot` — renders correct sprite based on `level` field, opens modal on click
- [ ] `Palisade` — renders palisade overlay based on `palisade_level`
- [ ] `BuildingModal` — shows name, level, production stats, description, NPCs, special features
- [ ] `ResourceBar` — HUD at top showing gold / materials / population / safety
- [ ] Wire everything to `GET /api/city` on load

> **Sprite strategy:** Use a fixed-size container (e.g. 1200×900px) with building spots positioned by `top/left` percentage values. Each building spot is a `<div>` with a background image. This avoids a canvas library dependency.

---

### Phase 3 — Resource Engine
**Goal:** Delta-based resource accrual when DM advances time.

- [ ] `resources.ts` — `calculateAccrual(fromDate, toDate, buildings[])` → `{ gold, materials }`
- [ ] Date parsing using in-game calendar (simple `YYYY-MM-DD` string arithmetic in days)
- [ ] `POST /api/admin/time` — accepts new in-game date, calculates delta, credits resources, writes Town Record
- [ ] Safety score calculation: sum of `safety` values across all buildings + palisade
- [ ] Safety exposed in `GET /api/city` response

---

### Phase 4 — Admin Panel
**Goal:** DM can manage all city state from `/admin`.

- [ ] **Building Manager** — table of all buildings; upgrade/downgrade buttons; shows cost, validates resources
- [ ] **Resource Manager** — add/remove gold, materials, population with reason field → Town Record
- [ ] **Time Manager** — date picker for in-game date; preview of resource accrual before confirming
- [ ] **Population Manager** — move citizens between healthy/injured; linked to Temple
- [ ] All mutations write to `town_records`

---

### Phase 5 — Special Buildings
**Goal:** Fishery (Council HQ) and Temple full feature set.

**Fishery**
- [ ] Quest Board tab in `BuildingModal` — list of quests (active / completed / failed)
- [ ] Stash tab — input to donate gold (deducted from city gold, logged)
- [ ] Town Records tab — paginated audit log, filterable by type

**Admin side (Fishery):**
- [ ] `POST /api/admin/quests` — create quest
- [ ] `PATCH /api/admin/quests/:id` — update status
- [ ] `DELETE /api/admin/quests/:id`

**Temple**
- [ ] Population panel in `BuildingModal` shows healthy vs. injured count
- [ ] Admin Population Manager controls this

---

### Phase 6 — Real-time Sync
**Goal:** Player views update live when DM makes changes.

- [ ] In-process SSE event emitter (`sse.ts`) — a simple `EventEmitter` singleton
- [ ] `GET /api/events` — SSE route; client connects and receives `city-update` events
- [ ] After every admin mutation, emit a `city-update` event with the updated city snapshot
- [ ] Player view subscribes on mount; on event, updates local state without page reload

---

### Phase 7 — NPC Management
**Goal:** DM can add/edit/remove NPCs per building.

- [ ] `GET /api/city` already includes NPCs per building
- [ ] Admin: NPC table per building — add name, role, description
- [ ] `POST/PATCH/DELETE /api/admin/npcs`
- [ ] NPCs shown in `BuildingModal` for players

---

### Phase 8 — Deployment
**Goal:** Live, publicly accessible app.

- [ ] Create Turso database, export `TURSO_URL` and `TURSO_TOKEN`
- [ ] Update Drizzle config to use `@libsql/client` for production
- [ ] Set `DM_PASSWORD` in Vercel environment variables
- [ ] `vercel deploy`
- [ ] Run migrations against production Turso DB
- [ ] Smoke test: player view loads, DM can log in, building upgrade reflects live on player view

---

## Key Technical Decisions

### Map Layout
Building positions are hardcoded as percentage-based coordinates on a fixed-aspect-ratio container. No canvas library. Each building is a `<button>` with an `<img>` sprite. This keeps it simple, accessible, and easy to position by tweaking CSS values against a reference image.

### Safety Score
Derived, never stored. Calculated on every `GET /api/city` request:
```
safety = palisade_safety[palisade_level] + SUM(building.safety for each building)
```

### Time & Date
In-game dates are stored as `YYYY-MM-DD` strings. Day delta is computed with standard `Date` arithmetic. No external date library needed.

### DM Auth
Single shared password in `.env`. On login, server sets an HttpOnly cookie (`dm_session=<signed_token>`). Middleware checks this cookie on every `/admin` and `/api/admin/*` request. No multi-user, no JWT complexity.

### SSE vs WebSockets
SSE is unidirectional (server → client), which is all we need. No client-to-server push on the player view. Simpler to implement, no `ws` package, works natively with `fetch`/`EventSource`.

---

## Sprite Asset Plan

Each building needs sprites for each state. Minimum asset list:

| Asset | States needed |
|---|---|
| Fishery | ruined, level_1, level_2 |
| Market | ruined, level_1, level_2 |
| Tavern | ruined, level_1, level_2 |
| Temple | ruined, level_1, level_2 |
| Tower of Talivar | ruined, level_1, level_2 |
| Smithy | ruined, level_1, level_2 |
| Barracks | ruined, level_1, level_2 |
| Palisade | level_0 (ruined), level_1, level_2 |
| Map background | 1 |

**Total: ~22 images**

If custom sprites aren't available, Phase 2 can use colored placeholder `<div>`s with labels, and sprites can be swapped in later with no code changes.

---

## Out of Scope (v1)

- Player accounts / individual login (players share a single read-only URL)
- Offline mode / PWA
- Mobile-optimized layout (desktop browser assumed for sessions)
- Combat resolution, dice rolling
- Multi-DM support
