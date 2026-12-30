ALTER TABLE city ADD COLUMN achievements TEXT NOT NULL DEFAULT '{}';
--> statement-breakpoint
-- json_insert preserves the first date. Merge patch removes unearned (null) entries.
CREATE TRIGGER record_city_achievements
AFTER UPDATE OF population, gold, food, materials, palisade_level ON city
BEGIN
  UPDATE city SET achievements = json_patch('{}', json_insert(NEW.achievements,
    '$.settlers', CASE WHEN NEW.population >= 50 THEN NEW.current_date END,
    '$.town', CASE WHEN NEW.population >= 100 THEN NEW.current_date END,
    '$.treasury', CASE WHEN NEW.gold >= 1000 THEN NEW.current_date END,
    '$.supplies', CASE WHEN NEW.food >= 500 THEN NEW.current_date END,
    '$.workshop', CASE WHEN NEW.materials >= 500 THEN NEW.current_date END,
    '$.gates', CASE WHEN NEW.palisade_level >= 2 THEN NEW.current_date END
  )) WHERE id = NEW.id;
END;
--> statement-breakpoint
CREATE TRIGGER initialize_city_achievements AFTER INSERT ON city
BEGIN
  UPDATE city SET population = NEW.population WHERE id = NEW.id;
END;
--> statement-breakpoint
UPDATE city SET population = population;
