DROP TRIGGER record_city_achievements;
--> statement-breakpoint

-- json_insert preserves the first date. Merge patch removes unearned (null) entries.
CREATE TRIGGER record_city_achievements
AFTER UPDATE OF population, gold, food, materials, palisade_level ON city
BEGIN
  UPDATE city SET achievements = json_patch('{}', json_insert(achievements,
    '$.settlers', CASE WHEN NEW.population >= 50 THEN NEW.current_date END,
    '$.town', CASE WHEN NEW.population >= 100 THEN NEW.current_date END,
    '$.treasury', CASE WHEN NEW.gold >= 1000 THEN NEW.current_date END,
    '$.supplies', CASE WHEN NEW.food >= 500 THEN NEW.current_date END,
    '$.workshop', CASE WHEN NEW.materials >= 500 THEN NEW.current_date END,
    '$.gates', CASE WHEN NEW.palisade_level >= 2 THEN NEW.current_date END
  )) WHERE id = NEW.id;
END;
--> statement-breakpoint
-- Keep first dates in the same journal as the original six milestones.
-- Read historic completions once; prebuilt starting structures aren't construction events.
UPDATE city SET achievements = json_patch('{}',json_insert(achievements,
  '$.stone', (SELECT min(game_date) FROM town_records WHERE type='upgrade' AND description LIKE '% construction complete — now %'),
  '$.sky', coalesce((SELECT min(game_date) FROM town_records WHERE type='upgrade' AND description LIKE 'Tower of Talivar construction complete — now %'),
    CASE WHEN EXISTS (SELECT 1 FROM buildings WHERE id='tower_of_talivar' AND level!='ruined') THEN city.current_date END),
  '$.masterpiece', coalesce((SELECT min(game_date) FROM town_records WHERE type='upgrade' AND description LIKE '% construction complete — now Level 3.%' AND description NOT LIKE 'Palisade %'),
    CASE WHEN EXISTS (SELECT 1 FROM buildings WHERE level IN ('level_3','level_4') AND id!='palisade_project') THEN city.current_date END)
));
--> statement-breakpoint
CREATE TRIGGER achievement_construction AFTER INSERT ON town_records
WHEN NEW.type='upgrade' AND NEW.description LIKE '% construction complete — now %'
BEGIN
  UPDATE city SET achievements=json_patch('{}',json_insert(achievements,
    '$.stone', NEW.game_date,
    '$.sky', CASE WHEN NEW.description LIKE 'Tower of Talivar construction complete — now %' THEN NEW.game_date END,
    '$.masterpiece', CASE WHEN NEW.description LIKE '% construction complete — now Level 3.%' AND NEW.description NOT LIKE 'Palisade %' THEN NEW.game_date END
  )) WHERE id=1;
END;
--> statement-breakpoint
-- Master starts at 60 days in any single profession. Count each person once.
CREATE VIEW resident_milestones AS
SELECT json_patch('{}',json_insert(city.achievements,
  '$.masters', CASE WHEN (SELECT count(*) FROM citizens WHERE draft=0 AND status!='dead' AND role='citizen'
    AND max(construction_days,woodcutting_days,fishing_days,guard_days,farming_days,crafting_days)>=60) >= 5 THEN city.current_date END,
  '$.hazz', CASE WHEN city.population>=50 AND NOT EXISTS (
    SELECT 1 FROM citizens WHERE building_id IN ('barracks','palisade') AND role='citizen' AND draft=0 AND status!='dead'
  ) THEN city.current_date END,
  '$.debt', CASE WHEN city.gold<=-500 THEN city.current_date END
)) AS journal FROM city WHERE id=1;
--> statement-breakpoint
CREATE TRIGGER resident_goals_update AFTER UPDATE OF building_id,role,status,draft,construction_days,woodcutting_days,fishing_days,guard_days,farming_days,crafting_days ON citizens
WHEN OLD.building_id IS NOT NEW.building_id OR OLD.status!=NEW.status OR OLD.role!=NEW.role OR OLD.draft!=NEW.draft
 OR max(NEW.construction_days,NEW.woodcutting_days,NEW.fishing_days,NEW.guard_days,NEW.farming_days,NEW.crafting_days)>=60
BEGIN
  UPDATE city SET achievements=(SELECT journal FROM resident_milestones) WHERE id=1;
END;
--> statement-breakpoint
CREATE TRIGGER resident_goals_insert AFTER INSERT ON citizens
WHEN max(NEW.construction_days,NEW.woodcutting_days,NEW.fishing_days,NEW.guard_days,NEW.farming_days,NEW.crafting_days)>=60
BEGIN
  UPDATE city SET achievements=(SELECT journal FROM resident_milestones) WHERE id=1;
END;
--> statement-breakpoint
CREATE TRIGGER resident_goals_population AFTER UPDATE OF population,gold ON city
WHEN NEW.population!=OLD.population OR NEW.gold<=-500
BEGIN
  UPDATE city SET achievements=(SELECT journal FROM resident_milestones) WHERE id=1;
END;
--> statement-breakpoint
UPDATE city SET achievements=(SELECT journal FROM resident_milestones) WHERE id=1;
