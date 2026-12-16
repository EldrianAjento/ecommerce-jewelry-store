-- ============================================================================
-- KASÉRA — Fine Jewelry: Public Review Display Name (RA 10173 Safe Attribution)
-- Purely additive / idempotent migration (no destructive DDL).
-- ============================================================================

-- 1. Add masked public display name column on `public.reviews` so storefront
--    visitors see attributed names (e.g., "Camille R.") without exposing
--    `public.profiles` rows or full customer surnames under RLS.
ALTER TABLE public.reviews
  ADD COLUMN IF NOT EXISTS author_display_name TEXT;

-- 2. Deterministic RA 10173 name masker ("Camille Reyes" -> "Camille R.").
CREATE OR REPLACE FUNCTION public.format_review_display_name(p_full_name TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_trimmed TEXT;
  v_parts TEXT[];
BEGIN
  v_trimmed := btrim(COALESCE(p_full_name, ''));
  IF v_trimmed = '' THEN
    RETURN 'Verified Client';
  END IF;

  v_parts := regexp_split_to_array(v_trimmed, '\s+');
  IF array_length(v_parts, 1) >= 2 THEN
    RETURN v_parts[1] || ' ' || left(v_parts[array_length(v_parts, 1)], 1) || '.';
  END IF;

  RETURN v_parts[1];
END;
$$;

-- 3. Backfill existing reviews that do not yet have an `author_display_name`.
UPDATE public.reviews r
SET author_display_name = public.format_review_display_name(p.full_name)
FROM public.profiles p
WHERE r.user_id = p.id
  AND (r.author_display_name IS NULL OR btrim(r.author_display_name) = '');

-- 4. Extend `guard_review_integrity()` to automatically populate masked
--    `author_display_name` from `public.profiles` on INSERT/UPDATE.
CREATE OR REPLACE FUNCTION public.guard_review_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_is_privileged BOOLEAN := false;
  v_has_verified_purchase BOOLEAN := false;
  v_profile_name TEXT;
BEGIN
  IF current_user IN ('postgres', 'supabase_admin', 'service_role') OR public.is_admin() THEN
    v_is_privileged := true;
  END IF;

  IF NOT v_is_privileged OR NEW.author_display_name IS NULL OR btrim(NEW.author_display_name) = '' THEN
    SELECT p.full_name
    INTO v_profile_name
    FROM public.profiles p
    WHERE p.id = NEW.user_id;

    NEW.author_display_name := public.format_review_display_name(v_profile_name);
  END IF;

  IF NOT v_is_privileged THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.orders o
      JOIN public.order_items oi ON oi.order_id = o.id
      WHERE o.user_id = NEW.user_id
        AND o.payment_status = 'paid'
        AND oi.product_id = NEW.product_id
    ) INTO v_has_verified_purchase;

    NEW.is_verified_purchase := v_has_verified_purchase;

    IF TG_OP = 'UPDATE' AND OLD.is_approved = false THEN
      NEW.is_approved := false;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
