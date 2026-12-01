CREATE TABLE ready_systems (
  id text PRIMARY KEY CHECK (id ~ '^system-[a-z0-9-]+$'),
  session_id uuid REFERENCES demo_sessions(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(name) BETWEEN 3 AND 64),
  description text NOT NULL CHECK (length(description) <= 160),
  scheme text NOT NULL CHECK (scheme IN ('5.1', '7.1')),
  min_area integer NOT NULL CHECK (min_area BETWEEN 400 AND 40000),
  max_area integer NOT NULL CHECK (max_area BETWEEN min_area AND 40000),
  receiver_id text NOT NULL REFERENCES catalog_items(id),
  front_id text NOT NULL REFERENCES catalog_items(id),
  center_id text NOT NULL REFERENCES catalog_items(id),
  surround_id text NOT NULL REFERENCES catalog_items(id),
  rear_id text NOT NULL REFERENCES catalog_items(id),
  sub_id text NOT NULL REFERENCES catalog_items(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ready_systems_session_idx ON ready_systems(session_id);

INSERT INTO ready_systems
  (id, name, description, scheme, min_area, max_area, receiver_id, front_id, center_id, surround_id, rear_id, sub_id)
VALUES
  ('system-vale-studio', 'Vale Studio 5.1', 'Полочные колонки для небольших комнат.', '5.1', 400, 2600,
    'atlas-av5', 'vale-s2', 'vale-c1', 'vale-r1', 'vale-r1', 'vale-sub8'),
  ('system-vale-surround', 'Vale Surround 7.1', 'Комплект с двумя задними колонками.', '7.1', 1300, 3200,
    'atlas-av7', 'vale-s2', 'vale-c1', 'vale-r1', 'vale-r1', 'vale-sub8'),
  ('system-arc-cinema', 'Arc Cinema 5.1', 'Напольные колонки и десятидюймовый сабвуфер.', '5.1', 1600, 4600,
    'atlas-av5', 'arc-f3', 'arc-c2', 'arc-r2', 'arc-r2', 'arc-sub10'),
  ('system-arc-reference', 'Arc Reference 7.1', 'Напольный фронт и четыре колонки окружения.', '7.1', 2100, 5400,
    'atlas-av7', 'arc-f3', 'arc-c2', 'arc-r2', 'arc-r2', 'arc-sub10');
