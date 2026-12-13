ALTER TABLE citizens ADD COLUMN guard_days integer NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE citizen_parents (
  parent_id integer NOT NULL REFERENCES citizens(id) ON DELETE CASCADE,
  child_id integer NOT NULL REFERENCES citizens(id) ON DELETE CASCADE,
  PRIMARY KEY (parent_id, child_id),
  CHECK (parent_id <> child_id)
);
--> statement-breakpoint
CREATE INDEX citizen_parents_child_idx ON citizen_parents (child_id);
