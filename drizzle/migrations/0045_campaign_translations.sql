ALTER TABLE quests ADD COLUMN description_pl TEXT;
--> statement-breakpoint
CREATE TRIGGER quests_clear_translation AFTER UPDATE OF description ON quests
WHEN NEW.description IS NOT OLD.description AND NEW.description_pl IS OLD.description_pl AND OLD.description_pl IS NOT NULL
BEGIN
  UPDATE quests SET description_pl = NULL WHERE id = NEW.id;
END;
--> statement-breakpoint
ALTER TABLE town_records ADD COLUMN description_pl TEXT;
--> statement-breakpoint
CREATE TRIGGER town_records_clear_translation AFTER UPDATE OF description ON town_records
WHEN NEW.description IS NOT OLD.description AND NEW.description_pl IS OLD.description_pl AND OLD.description_pl IS NOT NULL
BEGIN
  UPDATE town_records SET description_pl = NULL WHERE id = NEW.id;
END;
--> statement-breakpoint
ALTER TABLE citizen_memories ADD COLUMN content_pl TEXT;
--> statement-breakpoint
CREATE TRIGGER citizen_memories_clear_translation AFTER UPDATE OF content ON citizen_memories
WHEN NEW.content IS NOT OLD.content AND NEW.content_pl IS OLD.content_pl AND OLD.content_pl IS NOT NULL
BEGIN
  UPDATE citizen_memories SET content_pl = NULL WHERE id = NEW.id;
END;
