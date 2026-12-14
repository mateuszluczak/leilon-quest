# Leilon — DM Campaign Tracker

A city management dashboard for running the Leilon campaign (Tyranny of Dragons / Phandelver and Below). Tracks citizens, buildings, quests, resources, and town history. Built with Next.js, SQLite, and Drizzle ORM.

---

## Local Development

```bash
npm install
npm run dev        # starts at http://localhost:3000
```

The local database file is `leilon.db` in the project root (created automatically on first run). To apply any pending migrations:

```bash
npm run db:migrate
```

To explore the database visually:

```bash
npm run db:studio  # opens Drizzle Studio in the browser
```

---

## Campaign MCP

The optional [Leilon MCP server and campaign guide](docs/campaign-mcp.md) covers citizen lookup, creation, and player-visible memories. The endpoint remains disabled without a dedicated `LEILON_MCP_TOKEN`.

## Production Deployment (Railway)

The app is hosted on [Railway](https://railway.app) with a persistent volume at `/data/leilon.db`.

### First-time setup

1. Install the Railway CLI: `npm install -g @railway/cli`
2. Log in: `railway login`
3. Link to the project: `railway link`
4. Add a persistent volume (one-time):
   ```bash
   railway volume add --mount-path /data
   ```
5. Set required environment variables:
   ```bash
   railway variables set DM_JWT_SECRET="a-long-random-secret"
   railway variables set DM_PASSWORD="your-dm-password"
   ```

### Deploy

```bash
railway up --detach
```

That's it. On every deploy, the container runs `drizzle-kit migrate` before starting the Next.js server, so any new migration files are applied automatically to the production database.

---

## How Migrations Work

All schema changes and data updates go through Drizzle migration files in `drizzle/migrations/`.

### File naming

Files are numbered sequentially: `0000_…`, `0001_…`, `0002_…`. The journal at `drizzle/migrations/meta/_journal.json` tracks which files exist and in what order.

### Rules

- **Every SQL statement must be separated by `--> statement-breakpoint`** — Drizzle's migrator runs one statement at a time and requires these markers.
- **Always use named columns in INSERT statements** — positional `VALUES(...)` is unsafe because the column order in the local database may differ from production (production is built strictly from the migration sequence).

  ```sql
  -- Bad (positional — breaks if column order differs)
  INSERT INTO city VALUES(1, '1491-08-06', 130, 20, 41, 0, 50, 0, NULL);

  -- Good (named columns — always correct)
  INSERT INTO city (id, current_date, gold, materials, population, palisade_level, food, total_deceased, player_password)
  VALUES (1, '1491-08-06', 130, 20, 41, 0, 50, 0, NULL);
  ```

- **Migrations are never edited after deployment** — once a migration has run in production, treat it as immutable. Changes go in a new migration file.

---

## Adding New Schema Columns

1. Edit `lib/schema.ts` — add the new column.
2. Generate a migration:
   ```bash
   npm run db:generate
   ```
   This creates a new `.sql` file in `drizzle/migrations/` and updates the journal.
3. Apply locally to verify:
   ```bash
   npm run db:migrate
   ```
4. Deploy: `railway up --detach` — the migration runs automatically in production.

---

## Updating Game Data in Production (Without Losing Live Data)

The key constraint: **never DELETE rows that may have been changed by live play** (e.g. a citizen's health updated mid-session). Instead, use `INSERT OR IGNORE` for new rows and `UPDATE` for specific corrections.

### Adding a new citizen / NPC / building

Create a new migration file (e.g. `0012_new_npc.sql`):

```sql
INSERT OR IGNORE INTO npcs (id, building_id, name, title, description, portrait, deceased, deceased_date)
VALUES (12, 'tavern', 'Bran Mosscap', 'Travelling Merchant', 'A jovial trader from Waterdeep.', NULL, 0, NULL);
--> statement-breakpoint
INSERT OR IGNORE INTO citizens (id, first_name, last_name, race, gender, age, health, type, building_id, portrait_id, npc_id, deceased_date)
VALUES (49, 'Bran', 'Mosscap', 'human', 'male', 44, 'healthy', 'notable', 'tavern', NULL, 12, NULL);
```

`INSERT OR IGNORE` means the row is skipped if it already exists — safe to deploy multiple times.

### Correcting existing data

Use `UPDATE` targeting the specific row:

```sql
UPDATE buildings
SET description = 'Updated description here.'
WHERE id = 'fishery';
```

### Resetting all data (destructive — use only if you want to overwrite everything)

Only do this if you intentionally want to wipe and reload all game data (e.g. starting a new campaign). Create a migration with explicit `DELETE FROM` statements followed by fresh `INSERT` statements with named columns. See `0011_reset_data.sql` as a reference.

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes (prod) | Path to SQLite file. Set to `/data/leilon.db` on Railway. Defaults to `./leilon.db` locally. |
| `DM_JWT_SECRET` | Yes | Secret used to sign DM and player session JWTs. Use a long random string. |
| `DM_PASSWORD` | Yes | Password to access the `/admin` DM panel. |

Player password (shown on the login screen) is stored in the database and managed from the admin Settings tab — no environment variable needed.

---

## Auth

- **DM access** — `/admin` — requires `DM_PASSWORD` (set via environment variable). 30-day JWT cookie.
- **Player access** — `/` (the map) — requires the player password set in the admin Settings tab. If no player password is set, the map is publicly accessible. DMs are automatically granted player access.
- Passwords are never stored in plain text on the client.

## Citizen trades and profiles

Open **Citizens → … → View profile** to view a citizen's trades, efficiency and progress.
The trades are Construction (Builders' Guild), Fishing (Fishery), Woodcutting (Lumberyard), and Guard duty (Barracks).
Experience is retained independently for each trade when a citizen moves.

| Practised days | Level | Efficiency relative to existing worker output |
|---|---|---|
| 0–4 | Novice | 90% |
| 5–14 | Trained | 100% |
| 15–29 | Skilled | 105% |
| 30–59 | Specialist | 110% |
| 60+ | Master | 115% |

**Production rollout:** migration `0025_citizen_trades` adds fields with zero experience and leaves the feature disabled. It does not infer a citizen's history from assignments or copy local campaign data.

1. In the DM panel, open **Citizens → Trades & experience** for each citizen. Set days directly or select a level to use its minimum required days. This also works for injured, absent or deceased citizens.
2. Review the values. Corrections are recorded in the DM's Town Records under **Experience (DM)**.
3. Enable **Settings → Citizen trades & experience** when the production campaign is ready. Turning it off restores base worker efficiency and pauses automatic experience; existing experience is retained.

Only healthy, present, eligible regular citizens gain experience. Drafts and notable citizens do not train. Construction experience requires an active building project; unavailable or hidden workplaces do not train. Worker wages and notable production are unchanged. Construction experience weights a builder's contribution to the existing cost/time discount; a project's cost and due date are fixed when it starts.

Time advancement and its preview use the same daily simulation, including skill thresholds and construction completion. A high-water date prevents awarding experience again after moving the calendar backwards and replaying the same days.

Run `npm test` for isolated in-memory tests of progression, production, admin editing and date previews. Tests never change the campaign database.

## Family relationships and guard duty

Guard duty follows the same experience thresholds as other trades. Eligible, present guards gain one day of guard experience for each elapsed day assigned to an available Barracks while trades are enabled. Injured, absent, underage, retired, draft and notable citizens do not train. Guard experience does not change wages or introduce a new combat system.

All experience and family editing is available **only in `/admin`**. Player-side profiles remain read-only, including when viewed by a logged-in DM.

Open **Admin → Citizens → Family relationships** to set a spouse and add or remove parents and children. Marriage and parentage update both sides automatically. Siblings can be recorded directly or derived from shared parents. Parentage is independent of marriage; multiple biological or adoptive parents can be recorded without inferring parenthood from a spouse. Existing `spouse_id` marriages are preserved by migration `0026_guards_and_family`.

The editor prevents self-relationships, ancestry cycles and overwriting a spouse's existing marriage. A stale editor must reload before saving conflicting changes. Deceased relatives remain visible; permanently deleting a citizen removes their family links and clears spouse references. Family corrections are recorded privately under **Family (DM)** in Town Records. Draft relatives and concealed identities are hidden from public profiles.

In **Citizens → … → View profile**, players can view family relationships and click a relative to open their profile. No editing controls appear there.

Notable citizens have family profiles but no Trades & experience section or editor. Their production remains independent of regular worker proficiency.

## Practice, decay and profile chart

The read-only citizen profile opens from either the citizen's name or **… → View profile**. Its radar chart sits beside the skill list on desktop, with family relationships below; smaller screens stack the chart and list. The chart uses the actual proficiency scale: centre 90%, outer ring 115%. Notable citizens have no skill chart or Trades & experience section.

While trades are enabled, each living, published, non-notable citizen loses **one experience day in a trade after seven consecutive days without practising that trade**, down to zero. A genuine day of practice resets that trade's inactivity counter and adds experience normally. Injuries, absence, idle assignments and unavailable workplaces count as time without practice; construction practice still requires an active project. Deceased, draft and notable records are preserved. Disabling professions pauses both learning and decay.

Inactivity counters are saved between time advances and share the same calendar high-water protection as learning, so moving the clock backwards cannot apply decay twice. The time preview includes any resulting level and production changes. Editing a trade's experience in `/admin` resets that trade's inactivity counter; other trades remain unchanged. Migration `0027_trade_inactivity` adds counters at zero without changing existing experience.

## Explicit sibling relationships

In **Admin → Citizens → Family relationships → Siblings**, add a brother or sister directly without creating parent records. The link is reciprocal and appears in both read-only profiles. Removing a manual link removes it from both sides; a relationship established independently by shared parents remains visible until those parent links are changed. Duplicate manual/inferred entries are displayed once. Existing marriage, parentage and experience records are preserved by migration `0028_explicit_siblings`.

## Economy and resource history

Open **Economy** to inspect current daily production, wages, available worker positions and the assigned crew's relevant training. Building figures include morale and trade proficiency where enabled; gold is after wages and food is before population consumption. The city balance reconciles these figures with food consumption and rounding. Guild construction discounts and guard service are listed separately from resource production.

The 7/30-day reserve outlook assumes unchanged rates and excludes spending, project completion and changes in proficiency or morale. Resource history works backwards from the current balance using recorded production, trades, donations and construction costs. It shows recorded dates rather than inventing daily snapshots between multi-day time advances. Unrecognised resource records and calendar rewinds stop older reconstruction; clamped adjustments leave ambiguous earlier balances empty. Editing or deleting historical audit entries can affect the reconstructed series.

## Mobile navigation and shared dialogs

On smaller screens, the bottom navigation switches directly between City, Citizens, Economy, Quests and Gazette. The city screen offers building search, production/workplace/construction/ruin filters and net output after wages and morale. Citizens have larger touch controls, wrapped names and mobile sorting. In **Admin → Citizens → Sort citizens**, surname A–Z and Z–A group matching surnames across notable and regular residents.

Player-facing dialogs share `CivicModal`, `CivicHeader` and the `--civic-*` theme in `app/globals.css`, including workplace selection and storm warnings. Profiles only display Trades & experience for residents currently eligible to work; stored experience remains intact for unavailable residents. Experience and family editing remain exclusive to the admin panel.
