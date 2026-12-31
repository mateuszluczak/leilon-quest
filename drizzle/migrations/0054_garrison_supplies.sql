CREATE VIEW garrison_milestones AS
SELECT json_patch('{}',json_insert(achievements,
  '$.bunks', CASE WHEN EXISTS (
    SELECT 1 FROM buildings WHERE id='barracks' AND level IN ('level_3','level_4')
  ) THEN current_date_in_game END,
  '$.provisions', CASE WHEN (
    SELECT count(*) FROM buildings WHERE id IN ('fishery','lumberyard') AND level IN ('level_2','level_3','level_4')
  )=2 THEN current_date_in_game END
)) AS journal FROM (SELECT achievements,city.current_date AS current_date_in_game FROM city WHERE id=1);
--> statement-breakpoint
CREATE TRIGGER garrison_upgrade AFTER UPDATE OF level ON buildings
WHEN NEW.id IN ('barracks','fishery','lumberyard') AND OLD.level!=NEW.level
BEGIN
  UPDATE city SET achievements=(SELECT journal FROM garrison_milestones) WHERE id=1;
END;
--> statement-breakpoint
CREATE TRIGGER garrison_insert AFTER INSERT ON buildings
WHEN NEW.id IN ('barracks','fishery','lumberyard')
BEGIN
  UPDATE city SET achievements=(SELECT journal FROM garrison_milestones) WHERE id=1;
END;
--> statement-breakpoint
UPDATE city SET achievements=(SELECT journal FROM garrison_milestones) WHERE id=1;
