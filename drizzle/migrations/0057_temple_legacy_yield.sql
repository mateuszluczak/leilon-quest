-- Earlier towns also used a base yield of one food at tier I.
UPDATE buildings SET food_per_day = 0
WHERE id = 'temple' AND level = 'level_1' AND food_per_day = 1;
