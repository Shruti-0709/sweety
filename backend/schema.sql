CREATE TABLE IF NOT EXISTS users (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS readings (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reading_date date NOT NULL,
  slot smallint NOT NULL CHECK (slot BETWEEN 1 AND 4),
  value smallint NOT NULL CHECK (value BETWEEN 40 AND 600),
  CONSTRAINT readings_day_slot UNIQUE (user_id, reading_date, slot)
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'patient'
  CHECK (role IN ('patient', 'doctor'));
ALTER TABLE users ADD COLUMN IF NOT EXISTS report_version uuid NOT NULL DEFAULT gen_random_uuid();

CREATE TABLE IF NOT EXISTS doctor_patients (
  doctor_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  patient_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (doctor_id, patient_id),
  CHECK (doctor_id <> patient_id)
);

CREATE TABLE IF NOT EXISTS reminder_log (
  patient_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reminder_date date NOT NULL,
  reading_count smallint NOT NULL CHECK (reading_count BETWEEN 0 AND 3),
  PRIMARY KEY (patient_id, reminder_date)
);

CREATE OR REPLACE FUNCTION change_report_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'DELETE' THEN
    UPDATE users SET report_version = gen_random_uuid() WHERE id = NEW.user_id;
  END IF;
  IF TG_OP = 'DELETE' THEN
    UPDATE users SET report_version = gen_random_uuid() WHERE id = OLD.user_id;
  ELSIF TG_OP = 'UPDATE' AND OLD.user_id <> NEW.user_id THEN
    UPDATE users SET report_version = gen_random_uuid() WHERE id = OLD.user_id;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS readings_report_version ON readings;
CREATE TRIGGER readings_report_version AFTER INSERT OR UPDATE OR DELETE ON readings
  FOR EACH ROW EXECUTE FUNCTION change_report_version();
