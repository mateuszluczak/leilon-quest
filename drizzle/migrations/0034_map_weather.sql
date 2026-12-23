ALTER TABLE city ADD COLUMN weather TEXT NOT NULL DEFAULT 'clear'
  CHECK (weather IN ('clear', 'rain', 'snow', 'storm'));
