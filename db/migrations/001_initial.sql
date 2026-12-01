CREATE TABLE catalog_items (
  id text PRIMARY KEY,
  name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('speaker', 'receiver')),
  price integer NOT NULL CHECK (price BETWEEN 0 AND 1000000000),
  channels smallint,
  sub_out boolean,
  sort_order smallint NOT NULL UNIQUE,
  CHECK (
    (kind = 'receiver' AND channels IS NOT NULL AND channels > 0 AND sub_out IS NOT NULL)
    OR (kind = 'speaker' AND channels IS NULL AND sub_out IS NULL)
  )
);

CREATE TABLE speaker_kits (
  id text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL,
  sort_order smallint NOT NULL UNIQUE
);

CREATE TABLE speaker_kit_items (
  kit_id text NOT NULL REFERENCES speaker_kits(id),
  slot text NOT NULL CHECK (slot IN ('front', 'center', 'surround', 'rear', 'sub')),
  item_id text NOT NULL REFERENCES catalog_items(id),
  PRIMARY KEY (kit_id, slot)
);

CREATE TABLE demo_sessions (
  id uuid PRIMARY KEY,
  expires_at timestamptz NOT NULL
);

CREATE INDEX demo_sessions_expires_at ON demo_sessions(expires_at);

CREATE TABLE demo_prices (
  session_id uuid NOT NULL REFERENCES demo_sessions(id) ON DELETE CASCADE,
  item_id text NOT NULL REFERENCES catalog_items(id),
  price integer NOT NULL CHECK (price BETWEEN 0 AND 1000000000),
  PRIMARY KEY (session_id, item_id)
);

CREATE TABLE saved_builds (
  token text PRIMARY KEY,
  snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

CREATE INDEX saved_builds_expires_at ON saved_builds(expires_at);

INSERT INTO catalog_items (id, name, kind, price, channels, sub_out, sort_order) VALUES
  ('atlas-av5', 'Atlas AV5', 'receiver', 5890000, 5, true, 1),
  ('atlas-av7', 'Atlas AV7', 'receiver', 8490000, 7, true, 2),
  ('vale-s2', 'Vale S2', 'speaker', 2190000, NULL, NULL, 3),
  ('vale-c1', 'Vale C1', 'speaker', 1890000, NULL, NULL, 4),
  ('vale-r1', 'Vale R1', 'speaker', 1490000, NULL, NULL, 5),
  ('vale-sub8', 'Vale Sub 8', 'speaker', 3490000, NULL, NULL, 6),
  ('arc-f3', 'Arc F3', 'speaker', 3290000, NULL, NULL, 7),
  ('arc-c2', 'Arc C2', 'speaker', 2790000, NULL, NULL, 8),
  ('arc-r2', 'Arc R2', 'speaker', 2090000, NULL, NULL, 9),
  ('arc-sub10', 'Arc Sub 10', 'speaker', 5190000, NULL, NULL, 10);

INSERT INTO speaker_kits (id, name, description, sort_order) VALUES
  ('studio', 'Vale Studio', 'Компактные полочные колонки', 1),
  ('reference', 'Arc Reference', 'Напольный фронт и сабвуфер на 10 дюймов', 2);

INSERT INTO speaker_kit_items (kit_id, slot, item_id) VALUES
  ('studio', 'front', 'vale-s2'),
  ('studio', 'center', 'vale-c1'),
  ('studio', 'surround', 'vale-r1'),
  ('studio', 'rear', 'vale-r1'),
  ('studio', 'sub', 'vale-sub8'),
  ('reference', 'front', 'arc-f3'),
  ('reference', 'center', 'arc-c2'),
  ('reference', 'surround', 'arc-r2'),
  ('reference', 'rear', 'arc-r2'),
  ('reference', 'sub', 'arc-sub10');
