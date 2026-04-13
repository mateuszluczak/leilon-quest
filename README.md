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
