ALTER TABLE catalog_items ADD COLUMN is_subwoofer boolean NOT NULL DEFAULT false;
ALTER TABLE catalog_items ADD CHECK (NOT is_subwoofer OR kind = 'speaker');
UPDATE catalog_items SET is_subwoofer = true WHERE id IN ('vale-sub8', 'arc-sub10');
