-- The publication a car was relisted from. Mercado Libre's "Republicar" closes the old publication
-- and creates a new one for the same car, and reports the old ID as the new item's parent_item_id.
-- Recorded so a later change can send the old page to the current one. It is not page content:
-- recording it never counts as a change. Rows saved before this column existed fill it when the
-- sync reads them again. Plain rerunnable DDL, without embedded semicolons.

ALTER TABLE public.catalog_publications ADD COLUMN IF NOT EXISTS parent_publication_id text;

ALTER TABLE public.catalog_publications DROP CONSTRAINT IF EXISTS catalog_publications_parent_publication_id_check,
  ADD CONSTRAINT catalog_publications_parent_publication_id_check
    CHECK (parent_publication_id IS NULL OR parent_publication_id ~ '^MLA[0-9]+$');
