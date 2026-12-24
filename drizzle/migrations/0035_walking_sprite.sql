ALTER TABLE citizens ADD COLUMN walking_sprite TEXT;
--> statement-breakpoint
UPDATE citizens SET walking_sprite = lower(trim(first_name))
WHERE id IN (
  SELECT min(id) FROM citizens
  WHERE role = 'notable' AND draft = 0 AND status <> 'dead'
    AND lower(trim(first_name)) IN ('galio','grizzelda','gustaf','valdi','pinchwit','merrygold')
  GROUP BY lower(trim(first_name)) HAVING count(*) = 1
);
--> statement-breakpoint
CREATE UNIQUE INDEX citizens_walking_sprite_unique ON citizens (walking_sprite);
