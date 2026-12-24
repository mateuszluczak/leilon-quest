ALTER TABLE city ADD COLUMN show_walkers INTEGER NOT NULL DEFAULT 1 CHECK (show_walkers IN (0, 1));
