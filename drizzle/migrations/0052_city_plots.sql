ALTER TABLE city ADD COLUMN plot_state TEXT NOT NULL DEFAULT '{"base":1,"levels":{}}';
--> statement-breakpoint
UPDATE city SET plot_state = json_object('base', coalesce((
  SELECT CASE WHEN level='ruined' THEN 0 ELSE cast(substr(level,7) AS integer) END
  FROM buildings WHERE id='residential'
),0),'levels',json('{}'));
