ALTER TABLE city ADD COLUMN rebuilding_visible INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
DROP TRIGGER resident_goals_population;
--> statement-breakpoint
DROP TRIGGER resident_goals_update;
--> statement-breakpoint
DROP TRIGGER resident_goals_insert;
--> statement-breakpoint
DROP VIEW resident_milestones;
--> statement-breakpoint
CREATE VIEW resident_milestones AS
SELECT json_patch('{}',json_insert(city.achievements,
  '$.masters', CASE WHEN (SELECT count(*) FROM citizens WHERE draft=0 AND status!='dead' AND role='citizen'
    AND max(construction_days,woodcutting_days,fishing_days,guard_days,farming_days,crafting_days)>=60) >= 5 THEN city.current_date END,
  '$.watch', CASE WHEN city.palisade_level>=2 AND (SELECT count(*) FROM citizens
    WHERE building_id='palisade' AND role='citizen' AND draft=0 AND away=0 AND off_duty=0
    AND status IN ('healthy','exhausted'))>=4 THEN city.current_date END,
  '$.walls', CASE WHEN city.palisade_level>=3 THEN city.current_date END,
  '$.reserves', CASE WHEN gold>=250 AND food>=250 AND materials>=100 THEN city.current_date END
)) AS journal FROM city WHERE id=1;
--> statement-breakpoint
CREATE TRIGGER resident_goals_update AFTER UPDATE OF building_id,role,status,draft,away,off_duty,construction_days,woodcutting_days,fishing_days,guard_days,farming_days,crafting_days ON citizens
WHEN NEW.building_id='palisade' OR max(NEW.construction_days,NEW.woodcutting_days,NEW.fishing_days,NEW.guard_days,NEW.farming_days,NEW.crafting_days)>=60
BEGIN
  UPDATE city SET achievements=(SELECT journal FROM resident_milestones) WHERE id=1;
END;
--> statement-breakpoint
CREATE TRIGGER resident_goals_insert AFTER INSERT ON citizens
WHEN NEW.building_id='palisade' OR max(NEW.construction_days,NEW.woodcutting_days,NEW.fishing_days,NEW.guard_days,NEW.farming_days,NEW.crafting_days)>=60
BEGIN
  UPDATE city SET achievements=(SELECT journal FROM resident_milestones) WHERE id=1;
END;
--> statement-breakpoint
CREATE TRIGGER defence_milestones AFTER UPDATE OF palisade_level,gold,food,materials ON city
WHEN NEW.palisade_level!=OLD.palisade_level OR (NEW.gold>=250 AND NEW.food>=250 AND NEW.materials>=100 AND json_extract(NEW.achievements,'$.reserves') IS NULL)
BEGIN
  UPDATE city SET achievements=(SELECT journal FROM resident_milestones) WHERE id=1;
END;
--> statement-breakpoint
UPDATE city SET achievements=(SELECT journal FROM resident_milestones) WHERE id=1;
