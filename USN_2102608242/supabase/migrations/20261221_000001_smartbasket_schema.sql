-- ============================================================================
-- SMARTBASKET AI - SUPABASE / POSTGRESQL SCHEMA MIGRATION
-- ============================================================================

-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. Custom Enums (idempotent)
DO $$ BEGIN
    CREATE TYPE public.household_role AS ENUM ('owner', 'admin', 'member');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE public.storage_location AS ENUM ('pantry', 'fridge', 'freezer', 'counter', 'other');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE public.shopping_list_status AS ENUM ('active', 'completed', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE public.notification_type AS ENUM ('expiry_soon', 'expired', 'low_stock', 'budget_alert', 'ai_tip', 'household_invite');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3. Utility Trigger Function for updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- ============================================================================
-- 4. TABLES
-- ============================================================================

-- 4.1 Profiles (extends Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id              UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name       TEXT NOT NULL,
    email           TEXT UNIQUE NOT NULL,
    avatar_url      TEXT,
    currency_code   TEXT NOT NULL DEFAULT 'INR' CHECK (char_length(currency_code) = 3),
    dietary_prefs   TEXT[] NOT NULL DEFAULT '{}',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4.2 Households
CREATE TABLE IF NOT EXISTS public.households (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
    monthly_budget  NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (monthly_budget >= 0),
    invite_code     TEXT UNIQUE DEFAULT encode(gen_random_bytes(4), 'hex'),
    created_by      UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4.3 Household Members (Junction Table)
CREATE TABLE IF NOT EXISTS public.household_members (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    household_id    UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
    user_id         UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role            public.household_role NOT NULL DEFAULT 'member',
    joined_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_household_user UNIQUE (household_id, user_id)
);

-- 4.4 Inventory Items
CREATE TABLE IF NOT EXISTS public.inventory_items (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    household_id        UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
    added_by            UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    name                TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
    category            TEXT NOT NULL DEFAULT 'Uncategorized',
    quantity            NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    unit                TEXT NOT NULL DEFAULT 'pcs',
    minimum_stock_level NUMERIC(10, 2) NOT NULL DEFAULT 1 CHECK (minimum_stock_level >= 0),
    storage_location    public.storage_location NOT NULL DEFAULT 'pantry',
    purchase_date       DATE,
    expiry_date         DATE,
    estimated_price     NUMERIC(10, 2) CHECK (estimated_price >= 0),
    actual_price        NUMERIC(10, 2) CHECK (actual_price >= 0),
    notes               TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_expiry_after_purchase CHECK (
        expiry_date IS NULL OR purchase_date IS NULL OR expiry_date >= purchase_date
    )
);

-- 4.5 Shopping Lists
CREATE TABLE IF NOT EXISTS public.shopping_lists (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    household_id    UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
    created_by      UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    name            TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
    status          public.shopping_list_status NOT NULL DEFAULT 'active',
    estimated_total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (estimated_total >= 0),
    actual_total    NUMERIC(12, 2) CHECK (actual_total >= 0),
    scheduled_for   DATE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4.6 Shopping List Items
CREATE TABLE IF NOT EXISTS public.shopping_list_items (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shopping_list_id    UUID NOT NULL REFERENCES public.shopping_lists(id) ON DELETE CASCADE,
    household_id        UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
    inventory_item_id   UUID REFERENCES public.inventory_items(id) ON DELETE SET NULL,
    added_by            UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    name                TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
    category            TEXT NOT NULL DEFAULT 'Uncategorized',
    quantity            NUMERIC(10, 2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
    unit                TEXT NOT NULL DEFAULT 'pcs',
    estimated_price     NUMERIC(10, 2) CHECK (estimated_price >= 0),
    actual_price        NUMERIC(10, 2) CHECK (actual_price >= 0),
    is_purchased        BOOLEAN NOT NULL DEFAULT FALSE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4.7 Purchase History
CREATE TABLE IF NOT EXISTS public.purchase_history (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    household_id        UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
    purchased_by        UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    shopping_list_id    UUID REFERENCES public.shopping_lists(id) ON DELETE SET NULL,
    item_name           TEXT NOT NULL CHECK (char_length(trim(item_name)) > 0),
    category            TEXT NOT NULL DEFAULT 'Uncategorized',
    quantity            NUMERIC(10, 2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
    unit                TEXT NOT NULL DEFAULT 'pcs',
    estimated_price     NUMERIC(10, 2) CHECK (estimated_price >= 0),
    actual_price        NUMERIC(10, 2) CHECK (actual_price >= 0),
    store_name          TEXT,
    purchased_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.purchase_history ALTER COLUMN actual_price DROP NOT NULL;

-- 4.8 Saved Recipes
CREATE TABLE IF NOT EXISTS public.saved_recipes (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    household_id    UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
    created_by      UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    title           TEXT NOT NULL CHECK (char_length(trim(title)) > 0),
    description     TEXT,
    ingredients     JSONB NOT NULL DEFAULT '[]'::jsonb,
    instructions    TEXT NOT NULL,
    prep_time_mins  INTEGER CHECK (prep_time_mins >= 0),
    servings        INTEGER CHECK (servings > 0),
    estimated_cost  NUMERIC(10, 2) CHECK (estimated_cost >= 0),
    is_ai_generated BOOLEAN NOT NULL DEFAULT FALSE,
    tags            TEXT[] NOT NULL DEFAULT '{}',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4.9 Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    household_id    UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
    user_id         UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    type            public.notification_type NOT NULL,
    title           TEXT NOT NULL,
    message         TEXT NOT NULL,
    related_item_id UUID REFERENCES public.inventory_items(id) ON DELETE SET NULL,
    is_read         BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 5. TRIGGERS (Auto-update updated_at & auto-create profile on signup)
-- ============================================================================

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_households_updated_at ON public.households;
CREATE TRIGGER trg_households_updated_at BEFORE UPDATE ON public.households
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_inventory_items_updated_at ON public.inventory_items;
CREATE TRIGGER trg_inventory_items_updated_at BEFORE UPDATE ON public.inventory_items
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_shopping_lists_updated_at ON public.shopping_lists;
CREATE TRIGGER trg_shopping_lists_updated_at BEFORE UPDATE ON public.shopping_lists
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_shopping_list_items_updated_at ON public.shopping_list_items;
CREATE TRIGGER trg_shopping_list_items_updated_at BEFORE UPDATE ON public.shopping_list_items
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_saved_recipes_updated_at ON public.saved_recipes;
CREATE TRIGGER trg_saved_recipes_updated_at BEFORE UPDATE ON public.saved_recipes
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Auto-create profile when a new user signs up via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, email)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
        NEW.email
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Auto-add creator as household 'owner' in household_members
CREATE OR REPLACE FUNCTION public.handle_new_household()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    INSERT INTO public.household_members (household_id, user_id, role)
    VALUES (NEW.id, NEW.created_by, 'owner')
    ON CONFLICT (household_id, user_id) DO NOTHING;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_household_created ON public.households;
CREATE TRIGGER on_household_created
    AFTER INSERT ON public.households
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_household();

-- ============================================================================
-- 6. INDEXES (Performance & RLS optimization)
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_household_members_user_id ON public.household_members(user_id);
CREATE INDEX IF NOT EXISTS idx_household_members_household_id ON public.household_members(household_id);

CREATE INDEX IF NOT EXISTS idx_inventory_household_id ON public.inventory_items(household_id);
CREATE INDEX IF NOT EXISTS idx_inventory_expiry_date ON public.inventory_items(household_id, expiry_date) WHERE expiry_date IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_inventory_category ON public.inventory_items(household_id, category);
CREATE INDEX IF NOT EXISTS idx_inventory_low_stock ON public.inventory_items(household_id) WHERE quantity <= minimum_stock_level;

CREATE INDEX IF NOT EXISTS idx_shopping_lists_household_status ON public.shopping_lists(household_id, status);
CREATE INDEX IF NOT EXISTS idx_shopping_list_items_list_id ON public.shopping_list_items(shopping_list_id);
CREATE INDEX IF NOT EXISTS idx_shopping_list_items_household_id ON public.shopping_list_items(household_id);

CREATE INDEX IF NOT EXISTS idx_purchase_history_household_date ON public.purchase_history(household_id, purchased_at DESC);
CREATE INDEX IF NOT EXISTS idx_purchase_history_category ON public.purchase_history(household_id, category);
CREATE INDEX IF NOT EXISTS idx_saved_recipes_household_id ON public.saved_recipes(household_id);
CREATE INDEX IF NOT EXISTS idx_saved_recipes_tags ON public.saved_recipes USING GIN(tags);

CREATE UNIQUE INDEX IF NOT EXISTS uq_shopping_list_item_name ON public.shopping_list_items (shopping_list_id, lower(trim(name)));

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC);

-- ============================================================================
-- 7. SECURITY DEFINER HELPER FUNCTIONS (Prevents recursive RLS)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_household_member(target_household_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.household_members hm
        WHERE hm.household_id = target_household_id
          AND hm.user_id = auth.uid()
    );
$$;

CREATE OR REPLACE FUNCTION public.is_household_admin(target_household_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.household_members hm
        WHERE hm.household_id = target_household_id
          AND hm.user_id = auth.uid()
          AND hm.role IN ('owner', 'admin')
    );
$$;

-- ============================================================================
-- 8. ROW LEVEL SECURITY (RLS) & CRUD POLICIES
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopping_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopping_list_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- 8.1 Profiles Policies
CREATE POLICY "Users can view own profile and co-household members"
    ON public.profiles FOR SELECT
    USING (
        id = auth.uid()
        OR EXISTS (
            SELECT 1
            FROM public.household_members hm1
            JOIN public.household_members hm2 ON hm1.household_id = hm2.household_id
            WHERE hm1.user_id = auth.uid() AND hm2.user_id = public.profiles.id
        )
    );

CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    USING (id = auth.uid())
    WITH CHECK (id = auth.uid());

-- 8.2 Households Policies
CREATE POLICY "Members can view their households"
    ON public.households FOR SELECT
    USING (public.is_household_member(id));

CREATE POLICY "Authenticated users can create households"
    ON public.households FOR INSERT
    WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Owners and admins can update household"
    ON public.households FOR UPDATE
    USING (public.is_household_admin(id))
    WITH CHECK (public.is_household_admin(id));

CREATE POLICY "Only owners can delete household"
    ON public.households FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM public.household_members hm
            WHERE hm.household_id = id AND hm.user_id = auth.uid() AND hm.role = 'owner'
        )
    );

-- 8.3 Household Members Policies
CREATE POLICY "Members can view roster of their households"
    ON public.household_members FOR SELECT
    USING (public.is_household_member(household_id));

CREATE POLICY "Admins can add members to household"
    ON public.household_members FOR INSERT
    WITH CHECK (public.is_household_admin(household_id));

CREATE POLICY "Admins can update member roles"
    ON public.household_members FOR UPDATE
    USING (public.is_household_admin(household_id))
    WITH CHECK (public.is_household_admin(household_id));

CREATE POLICY "Admins can remove members or users can leave"
    ON public.household_members FOR DELETE
    USING (public.is_household_admin(household_id) OR user_id = auth.uid());

-- 8.4 Inventory Items Policies
CREATE POLICY "Members can view inventory"
    ON public.inventory_items FOR SELECT
    USING (public.is_household_member(household_id));

CREATE POLICY "Members can add inventory"
    ON public.inventory_items FOR INSERT
    WITH CHECK (public.is_household_member(household_id));

CREATE POLICY "Members can update inventory"
    ON public.inventory_items FOR UPDATE
    USING (public.is_household_member(household_id))
    WITH CHECK (public.is_household_member(household_id));

CREATE POLICY "Members can delete inventory"
    ON public.inventory_items FOR DELETE
    USING (public.is_household_member(household_id));

-- 8.5 Shopping Lists Policies
CREATE POLICY "Members can view shopping lists"
    ON public.shopping_lists FOR SELECT
    USING (public.is_household_member(household_id));

CREATE POLICY "Members can create shopping lists"
    ON public.shopping_lists FOR INSERT
    WITH CHECK (public.is_household_member(household_id));

CREATE POLICY "Members can update shopping lists"
    ON public.shopping_lists FOR UPDATE
    USING (public.is_household_member(household_id))
    WITH CHECK (public.is_household_member(household_id));

CREATE POLICY "Members can delete shopping lists"
    ON public.shopping_lists FOR DELETE
    USING (public.is_household_member(household_id));

-- 8.6 Shopping List Items Policies
CREATE POLICY "Members can view shopping list items"
    ON public.shopping_list_items FOR SELECT
    USING (public.is_household_member(household_id));

CREATE POLICY "Members can add shopping list items"
    ON public.shopping_list_items FOR INSERT
    WITH CHECK (public.is_household_member(household_id));

CREATE POLICY "Members can update shopping list items"
    ON public.shopping_list_items FOR UPDATE
    USING (public.is_household_member(household_id))
    WITH CHECK (public.is_household_member(household_id));

CREATE POLICY "Members can delete shopping list items"
    ON public.shopping_list_items FOR DELETE
    USING (public.is_household_member(household_id));

-- 8.7 Purchase History Policies
CREATE POLICY "Members can view purchase history"
    ON public.purchase_history FOR SELECT
    USING (public.is_household_member(household_id));

CREATE POLICY "Members can record purchases"
    ON public.purchase_history FOR INSERT
    WITH CHECK (public.is_household_member(household_id));

CREATE POLICY "Admins can delete purchase history"
    ON public.purchase_history FOR DELETE
    USING (public.is_household_admin(household_id));

-- 8.8 Saved Recipes Policies
CREATE POLICY "Members can view saved recipes"
    ON public.saved_recipes FOR SELECT
    USING (public.is_household_member(household_id));

CREATE POLICY "Members can create saved recipes"
    ON public.saved_recipes FOR INSERT
    WITH CHECK (public.is_household_member(household_id));

CREATE POLICY "Members can update saved recipes"
    ON public.saved_recipes FOR UPDATE
    USING (public.is_household_member(household_id))
    WITH CHECK (public.is_household_member(household_id));

CREATE POLICY "Members can delete saved recipes"
    ON public.saved_recipes FOR DELETE
    USING (public.is_household_member(household_id));

-- 8.9 Notifications Policies
CREATE POLICY "Users can view own notifications"
    ON public.notifications FOR SELECT
    USING (user_id = auth.uid() AND public.is_household_member(household_id));

CREATE POLICY "Members can create notifications in their household"
    ON public.notifications FOR INSERT
    WITH CHECK (public.is_household_member(household_id));

CREATE POLICY "Users can mark own notifications as read"
    ON public.notifications FOR UPDATE
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete own notifications"
    ON public.notifications FOR DELETE
    USING (user_id = auth.uid());

