INSERT INTO buildings (id, name, level, description, map_x, map_y, sprite_size, sprite_height)
VALUES ('warehouse', 'Warehouse', 'level_1', 'Food and materials are stored separately. Surplus production is lost at the end of each day.', 2125, 1215, 258, 221)
ON CONFLICT(id) DO NOTHING;
