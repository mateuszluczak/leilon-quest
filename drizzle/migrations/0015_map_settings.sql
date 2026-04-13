ALTER TABLE city ADD COLUMN hidden_buildings TEXT NOT NULL DEFAULT '[]';
ALTER TABLE city ADD COLUMN concealed_buildings TEXT NOT NULL DEFAULT '[]';

INSERT OR IGNORE INTO buildings (id, name, level, gold_per_day, mats_per_day, food_per_day, description, map_x, map_y, sprite_size)
VALUES ('aubreys_shoppe', 'Aubrey''s Particularities Shoppe', 'level_1', 0, 0, 0, 'A peculiar shop selling magical oddities and curious wares.', 2200, 1400, 65);

UPDATE city SET concealed_buildings = '["aubreys_shoppe"]' WHERE id = 1;
