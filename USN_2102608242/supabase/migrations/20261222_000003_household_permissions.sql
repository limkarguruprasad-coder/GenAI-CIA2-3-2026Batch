-- Repair grants/policies for the browser client.
-- This keeps household data isolated while allowing authenticated users to
-- bootstrap and read their own household membership.

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.profiles,
  public.households,
  public.household_members,
  public.inventory_items,
  public.shopping_lists,
  public.shopping_list_items,
  public.purchase_history,
  public.saved_recipes,
  public.notifications,
  public.waste_records
TO authenticated;

GRANT EXECUTE ON FUNCTION public.is_household_member(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_household_admin(UUID) TO authenticated;

DROP POLICY IF EXISTS "Users can view household membership" ON public.household_members;
DROP POLICY IF EXISTS household_members_select ON public.household_members;
DROP POLICY IF EXISTS household_members_insert ON public.household_members;

CREATE POLICY household_members_select
  ON public.household_members FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY household_members_insert
  ON public.household_members FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.households h
      WHERE h.id = household_id AND h.created_by = auth.uid()
    )
  );

NOTIFY pgrst, 'reload schema';
