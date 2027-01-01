-- Retire the old temple yields, preserving custom GM overrides.
UPDATE buildings SET food_per_day = 0
WHERE id = 'temple' AND food_per_day = CASE level
  WHEN 'level_1' THEN 2
  WHEN 'level_2' THEN 4
  WHEN 'level_3' THEN 7
END;
