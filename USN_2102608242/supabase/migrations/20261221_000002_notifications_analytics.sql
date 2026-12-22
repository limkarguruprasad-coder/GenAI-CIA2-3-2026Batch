-- SmartBasket notifications and analytics additions.
-- Apply after 20261221_000001_smartbasket_schema.sql.

CREATE TABLE IF NOT EXISTS public.waste_records (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    household_id          UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
    inventory_item_id     UUID REFERENCES public.inventory_items(id) ON DELETE SET NULL,
    recorded_by           UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    item_name             TEXT NOT NULL CHECK (char_length(trim(item_name)) > 0),
    category              TEXT NOT NULL DEFAULT 'Uncategorized',
    quantity              NUMERIC(10, 2) NOT NULL CHECK (quantity > 0),
    unit                  TEXT NOT NULL DEFAULT 'pcs',
    unit_estimated_price  NUMERIC(10, 2) CHECK (unit_estimated_price >= 0),
    reason                TEXT NOT NULL DEFAULT 'expired',
    notes                 TEXT,
    disposed_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.purchase_history ALTER COLUMN actual_price DROP NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_shopping_list_item_name ON public.shopping_list_items (shopping_list_id, lower(trim(name)));
CREATE INDEX IF NOT EXISTS idx_waste_records_household_date ON public.waste_records(household_id, disposed_at DESC);
ALTER TABLE public.waste_records ENABLE ROW LEVEL SECURITY;

-- Helper functions are used by RLS policies but should not be callable by anonymous clients.
REVOKE EXECUTE ON FUNCTION public.is_household_member(UUID) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_household_admin(UUID) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_household() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_household_member(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_household_admin(UUID) TO authenticated;

DO $$ BEGIN
    CREATE POLICY "Members can view waste records" ON public.waste_records FOR SELECT
        USING (public.is_household_member(household_id));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE POLICY "Members can record waste" ON public.waste_records FOR INSERT
        WITH CHECK (public.is_household_member(household_id));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE POLICY "Admins can delete waste records" ON public.waste_records FOR DELETE
        USING (public.is_household_admin(household_id));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
