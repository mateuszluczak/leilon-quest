-- Retire only the old blueprint income. Preserve custom DM adjustments.
UPDATE buildings SET gold_per_day = 0
WHERE id = 'barge_yard' AND gold_per_day = CASE level
  WHEN 'level_1' THEN 6 WHEN 'level_2' THEN 12 WHEN 'level_3' THEN 20 END;
