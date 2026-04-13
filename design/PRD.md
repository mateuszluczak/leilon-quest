# Leilon City Map — Product Requirements Document

## Overview

A web-based interactive city management game built for use during a D&D campaign (Storm Lord's Wrath). The Dungeon Master controls the state of the city while players interact with an immersive map of Leilon. Inspired by Travian-style city builders, adapted for tabletop RPG storytelling.

---

## Users

| Role | Description |
|---|---|
| **Player** | Sees the city map, building states, resources, quests, and NPC info |
| **DM (Admin)** | Full admin panel: upgrades buildings, manages resources, advances time, manages population |

---

## Core Features

### 1. Interactive Map

The primary view for players. A tile/sprite-based map of the walled city of Leilon.

**City Boundary**
- The city is surrounded by a palisade (wooden wall)
- The palisade can be upgraded (Level 0 ruined → Level 1 → Level 2 reinforced)
- Each upgrade level has distinct sprite graphics

**Building Spots**
The map contains fixed building locations. Each building exists in one of several upgrade states, each represented by a distinct sprite:

| Building | Description |
|---|---|
| Fishery | City Council HQ — special functions |
| Market | Trade hub |
| Tavern | Social hub |
| Temple | Healing — houses injured population |
| Tower of Talivar | Arcane landmark |
| Smithy | Crafting and production |
| Barracks | Military training |

**Building States**
- `ruined` — destroyed or not yet built
- `level_1` — basic construction
- `level_2` — upgraded construction
- Each state uses a different sprite graphic

**Building Interaction**
- Clicking a building opens a detail panel showing:
  - Current level and upgrade cost
  - Daily resource production
  - Flavor description / lore
  - Notable NPCs (if any)
  - Special functions (if applicable)

---

### 2. Resources

Four resources tracked city-wide:

| Resource | Description |
|---|---|
| **Gold** | Currency — used for upgrades and transactions |
| **Materials** | Construction resources — used for upgrades |
| **Population** | Citizens — grows with buildings; injured population tracked separately |
| **Safety** | Composite metric — increases with upgrades; used by DM for encounter randomization |

**Resource Production**
- Buildings produce gold and/or materials daily
- Production amounts scale per building level
- Population is not auto-produced; managed manually by DM
- Safety is a derived stat calculated from building levels and city state

**Daily Upkeep**
- Each building has a daily gold/material production value
- Time is controlled entirely by the DM (not real-time)
- Resource accrual is calculated based on the delta between the last DM-set date and the new date

---

### 3. Time System

- The DM sets the current in-game date via the admin panel
- When the DM advances the date, the system computes the number of days elapsed
- Resources are credited for each elapsed day based on active building production
- The Town Records log every time advancement with timestamp and delta

---

### 4. Admin Panel

Accessible only to the DM. Hidden from the player view.

**Building Management**
- Upgrade any building to the next level (costs gold + materials)
- Downgrade or ruin a building (e.g. after an attack)
- Override building state directly

**Resource Management**
- Add or remove gold, materials, population
- Record reason for each transaction (feeds into Town Records)

**Time Management**
- Set the current in-game date
- Confirm resource accrual before committing

**Population Management**
- Track injured population at the Temple
- Move population between healthy/injured states

---

### 5. Special Buildings

#### Fishery (City Council HQ)

| Feature | Description |
|---|---|
| **Quest Board** | DM-managed list of active, completed, and failed quests |
| **Stash** | Players can donate gold to the city treasury |
| **Town Records** | Full audit log of all city operations with in-game dates |

#### Temple

| Feature | Description |
|---|---|
| **Infirmary** | Houses injured population |
| **Population Tracker** | DM moves population between healthy and injured states |
| **Healing Progress** | Optional: track recovery over time |

---

### 6. Notable NPCs

- Some buildings have associated NPCs
- Each NPC has: name, role/title, brief description
- NPCs are visible in the building detail panel
- DM can add/remove NPCs per building via admin panel

---

## Data Model (Conceptual)

```
City
├── palisade_level: 0 | 1 | 2
├── current_date: string (in-game date)
├── resources: { gold, materials, population, safety }
└── buildings[]
    ├── id
    ├── name
    ├── level: "ruined" | "level_1" | "level_2"
    ├── daily_gold_production
    ├── daily_materials_production
    ├── safety_contribution
    ├── npcs[]
    │   ├── name
    │   ├── role
    │   └── description
    └── special_data (quests, stash, etc.)

TownRecord
├── id
├── date (in-game)
├── timestamp (real)
├── type: "upgrade" | "resource" | "time_advance" | "npc" | "population"
├── description
└── performed_by: "DM"

Quest
├── id
├── title
├── description
├── status: "active" | "completed" | "failed"
└── date_added
```

---

## Building Production Table (Initial Values — TBD)

| Building | Level | Gold/day | Materials/day | Safety |
|---|---|---|---|---|
| Fishery | ruined | 0 | 0 | 0 |
| Fishery | level_1 | 5 | 0 | 5 |
| Fishery | level_2 | 10 | 0 | 10 |
| Market | ruined | 0 | 0 | 0 |
| Market | level_1 | 8 | 0 | 3 |
| Market | level_2 | 15 | 0 | 6 |
| Smithy | ruined | 0 | 0 | 0 |
| Smithy | level_1 | 0 | 5 | 3 |
| Smithy | level_2 | 0 | 10 | 6 |
| Barracks | level_1 | 0 | 0 | 10 |
| Barracks | level_2 | 0 | 0 | 20 |
| Tavern | level_1 | 3 | 0 | 2 |
| Temple | level_1 | 0 | 0 | 8 |
| Tower of Talivar | level_1 | 0 | 0 | 5 |
| Palisade | level_1 | 0 | 0 | 15 |
| Palisade | level_2 | 0 | 0 | 30 |

> All values are placeholders. DM should tune these before campaign start.

---

## UX Principles

- **Player view** is immersive and read-only — city map is front and center
- **Admin panel** is functional, not decorative — clarity over aesthetics
- **Sprite-based map** — each building/palisade state has its own image asset
- **No real-time mechanics** — everything is DM-driven; no timers or auto-refresh
- **Audit trail** — every state change is logged for narrative continuity

---

## Out of Scope (v1)

- Multiplayer real-time sync
- Player authentication / accounts
- Mobile-first layout
- Combat or encounter resolution engine
- Procedural map generation

---

## Open Questions

1. What sprite assets are available, and what is the art style?
2. Should players be able to log in, or is the player view a shared read-only screen?
3. What tech stack? (Web app — React? Svelte? Backend needed for persistence?)
4. Should Safety directly gate certain DM encounter rolls, or is it purely informational?
5. Are building upgrade costs fixed or DM-configurable?
6. Should Town Records be visible to players or DM-only?
