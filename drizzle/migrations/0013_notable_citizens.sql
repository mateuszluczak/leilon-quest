ALTER TABLE citizens ADD COLUMN portrait text;
--> statement-breakpoint
ALTER TABLE citizens ADD COLUMN description text;
--> statement-breakpoint
ALTER TABLE citizens ADD COLUMN npc_role text;
--> statement-breakpoint
ALTER TABLE citizens ADD COLUMN deceased_date text;
--> statement-breakpoint
-- Migrate portrait, description and role from linked npcs rows into citizen columns
UPDATE citizens
SET
  portrait    = (SELECT portrait     FROM npcs WHERE npcs.id = citizens.npc_id),
  description = (SELECT description  FROM npcs WHERE npcs.id = citizens.npc_id),
  npc_role    = (SELECT role         FROM npcs WHERE npcs.id = citizens.npc_id)
WHERE citizens.npc_id IS NOT NULL;
--> statement-breakpoint
-- Sync deceased status from npcs into citizens (in case NPC was marked deceased but citizen wasn't)
UPDATE citizens
SET
  status       = 'dead',
  deceased_date = (SELECT deceased_date FROM npcs WHERE npcs.id = citizens.npc_id)
WHERE citizens.npc_id IS NOT NULL
  AND (SELECT deceased FROM npcs WHERE npcs.id = citizens.npc_id) = 1
  AND citizens.status != 'dead';
