CREATE TABLE citizen_siblings (
  first_id integer NOT NULL REFERENCES citizens(id) ON DELETE CASCADE,
  second_id integer NOT NULL REFERENCES citizens(id) ON DELETE CASCADE,
  PRIMARY KEY (first_id, second_id),
  CHECK (first_id < second_id)
);
--> statement-breakpoint
CREATE INDEX citizen_siblings_second_idx ON citizen_siblings (second_id);
