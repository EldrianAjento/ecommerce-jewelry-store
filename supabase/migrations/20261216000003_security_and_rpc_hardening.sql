-- ============================================================================
-- KASÉRA — Fine Jewelry: Security, RPC, Review Integrity & VTO Metadata Patch
-- Purely additive / idempotent hardening migration (no destructive DDL).
-- ============================================================================

-- 1. Fix prevent_profile_role_escalation() for PostgREST v10+ (`request.jwt.claims`
--    JSON GUC + `current_user`) so service_role / postgres SQL Editor can promote admins
--    while authenticated customers remain strictly blocked from self-escalation.
CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_jwt_role TEXT;
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF current_user IN ('postgres', 'supabase_admin', 'service_role') THEN
      RETURN NEW;
    END IF;

    BEGIN
      v_jwt_role := COALESCE(
        NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
        NULLIF(current_setting('request.jwt.claim.role', true), '')
      );
    EXCEPTION
      WHEN OTHERS THEN
        v_jwt_role := NULL;
    END;

    IF v_jwt_role IS DISTINCT FROM 'service_role' THEN
      RAISE EXCEPTION 'Insufficient privileges to modify profile role';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- 2. Prevent customers from forging verified purchase badges or bypassing admin
--    moderation on `public.reviews` via direct PostgREST inserts/updates.
CREATE OR REPLACE FUNCTION public.guard_review_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_is_privileged BOOLEAN := false;
  v_has_verified_purchase BOOLEAN := false;
BEGIN
  IF current_user IN ('postgres', 'supabase_admin', 'service_role') OR public.is_admin() THEN
    v_is_privileged := true;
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

DROP TRIGGER IF EXISTS trg_reviews_guard_integrity ON public.reviews;
CREATE TRIGGER trg_reviews_guard_integrity
  BEFORE INSERT OR UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.guard_review_integrity();

-- 3. Harden confirm_order_payment():
--    - Never reactivate refunded orders
--    - Record paymongo_payment_id on amount_mismatch / requires_manual_refund
--    - Restrict late recovery strictly to cancelled/expired/failed orders
--    - Write 'sale' inventory_movements rows in late-recovery fulfillment
--    - Target the single latest payment row instead of all rows for order_id
--    - Guard coupon used_count against usage_limit
CREATE OR REPLACE FUNCTION public.confirm_order_payment(
  p_order_id UUID,
  p_paymongo_payment_id TEXT,
  p_paymongo_payment_intent_id TEXT,
  p_payment_method TEXT,
  p_paid_centavos BIGINT
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order RECORD;
  v_item RECORD;
  v_variant RECORD;
  v_target_payment_id UUID;
  v_can_fulfill BOOLEAN := true;
BEGIN
  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND';
  END IF;

  IF v_order.payment_status = 'paid' THEN
    RETURN 'already_paid';
  END IF;

  IF v_order.status = 'refunded' OR v_order.payment_status = 'refunded' THEN
    RETURN 'already_refunded';
  END IF;

  SELECT id INTO v_target_payment_id
  FROM public.payments
  WHERE order_id = p_order_id
  ORDER BY
    CASE WHEN status = 'pending' THEN 0 ELSE 1 END,
    created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF p_paid_centavos <> v_order.total_centavos THEN
    UPDATE public.orders
    SET payment_status = 'requires_manual_refund'
    WHERE id = p_order_id;

    IF v_target_payment_id IS NOT NULL THEN
      UPDATE public.payments
      SET
        paymongo_payment_id = COALESCE(p_paymongo_payment_id, paymongo_payment_id),
        paymongo_payment_intent_id = COALESCE(p_paymongo_payment_intent_id, paymongo_payment_intent_id),
        payment_method_type = COALESCE(p_payment_method, payment_method_type),
        status = 'requires_manual_refund'
      WHERE id = v_target_payment_id;
    END IF;

    RETURN 'amount_mismatch';
  END IF;

  IF v_order.status = 'pending_payment' THEN
    FOR v_item IN
      SELECT variant_id, quantity
      FROM public.order_items
      WHERE order_id = p_order_id AND variant_id IS NOT NULL
      ORDER BY variant_id ASC
    LOOP
      SELECT * INTO v_variant
      FROM public.product_variants
      WHERE id = v_item.variant_id
      FOR UPDATE;

      UPDATE public.product_variants
      SET
        stock_quantity = stock_quantity - v_item.quantity,
        reserved_quantity = GREATEST(0, reserved_quantity - v_item.quantity)
      WHERE id = v_item.variant_id;

      INSERT INTO public.inventory_movements (
        variant_id, order_id, movement_type, quantity_delta, balance_after, notes
      ) VALUES (
        v_item.variant_id,
        p_order_id,
        'sale',
        -v_item.quantity,
        v_variant.stock_quantity - v_item.quantity,
        'PayMongo payment confirmed (' || COALESCE(p_paymongo_payment_id, 'webhook') || ')'
      );
    END LOOP;
  ELSIF v_order.status = 'cancelled' AND v_order.payment_status IN ('expired', 'failed', 'pending') THEN
    -- Late webhook arrived after expiry/failure: check if available stock still permits fulfillment
    FOR v_item IN
      SELECT variant_id, quantity
      FROM public.order_items
      WHERE order_id = p_order_id AND variant_id IS NOT NULL
      ORDER BY variant_id ASC
    LOOP
      SELECT * INTO v_variant
      FROM public.product_variants
      WHERE id = v_item.variant_id
      FOR UPDATE;

      IF (v_variant.stock_quantity - v_variant.reserved_quantity) < v_item.quantity THEN
        v_can_fulfill := false;
      END IF;
    END LOOP;

    IF NOT v_can_fulfill THEN
      UPDATE public.orders
      SET payment_status = 'requires_manual_refund'
      WHERE id = p_order_id;

      IF v_target_payment_id IS NOT NULL THEN
        UPDATE public.payments
        SET
          paymongo_payment_id = COALESCE(p_paymongo_payment_id, paymongo_payment_id),
          paymongo_payment_intent_id = COALESCE(p_paymongo_payment_intent_id, paymongo_payment_intent_id),
          payment_method_type = COALESCE(p_payment_method, payment_method_type),
          status = 'requires_manual_refund'
        WHERE id = v_target_payment_id;
      END IF;

      RETURN 'requires_manual_refund';
    END IF;

    FOR v_item IN
      SELECT variant_id, quantity
      FROM public.order_items
      WHERE order_id = p_order_id AND variant_id IS NOT NULL
      ORDER BY variant_id ASC
    LOOP
      SELECT * INTO v_variant
      FROM public.product_variants
      WHERE id = v_item.variant_id
      FOR UPDATE;

      UPDATE public.product_variants
      SET stock_quantity = stock_quantity - v_item.quantity
      WHERE id = v_item.variant_id;

      INSERT INTO public.inventory_movements (
        variant_id, order_id, movement_type, quantity_delta, balance_after, notes
      ) VALUES (
        v_item.variant_id,
        p_order_id,
        'sale',
        -v_item.quantity,
        v_variant.stock_quantity - v_item.quantity,
        'PayMongo late webhook confirmed (' || COALESCE(p_paymongo_payment_id, 'webhook') || ')'
      );
    END LOOP;
  ELSE
    UPDATE public.orders
    SET payment_status = 'requires_manual_refund'
    WHERE id = p_order_id;

    IF v_target_payment_id IS NOT NULL THEN
      UPDATE public.payments
      SET
        paymongo_payment_id = COALESCE(p_paymongo_payment_id, paymongo_payment_id),
        paymongo_payment_intent_id = COALESCE(p_paymongo_payment_intent_id, paymongo_payment_intent_id),
        payment_method_type = COALESCE(p_payment_method, payment_method_type),
        status = 'requires_manual_refund'
      WHERE id = v_target_payment_id;
    END IF;

    RETURN 'requires_manual_refund';
  END IF;

  UPDATE public.orders
  SET
    status = 'paid',
    payment_status = 'paid',
    paid_at = now(),
    reservation_expires_at = NULL
  WHERE id = p_order_id;

  IF v_target_payment_id IS NOT NULL THEN
    UPDATE public.payments
    SET
      paymongo_payment_id = COALESCE(p_paymongo_payment_id, paymongo_payment_id),
      paymongo_payment_intent_id = COALESCE(p_paymongo_payment_intent_id, paymongo_payment_intent_id),
      payment_method_type = COALESCE(p_payment_method, payment_method_type),
      status = 'paid',
      paid_at = now()
    WHERE id = v_target_payment_id;
  END IF;

  IF v_order.coupon_code_snapshot IS NOT NULL THEN
    UPDATE public.coupons
    SET used_count = used_count + 1
    WHERE code = v_order.coupon_code_snapshot
      AND (usage_limit IS NULL OR used_count < usage_limit);
  END IF;

  IF v_order.user_id IS NOT NULL THEN
    DELETE FROM public.cart_items
    WHERE user_id = v_order.user_id
      AND variant_id IN (
        SELECT variant_id FROM public.order_items WHERE order_id = p_order_id
      );

    INSERT INTO public.notifications (user_id, type, title, message, link_url)
    VALUES (
      v_order.user_id,
      'order',
      'Order Confirmed — ' || v_order.order_number,
      'Your payment has been verified and KASÉRA is preparing your fine jewelry.',
      '/account/orders/' || p_order_id::TEXT
    );
  END IF;

  RETURN 'confirmed';
END;
$$;

-- 4. Store photorealistic VTO calibration parameters in production Supabase
ALTER TABLE public.vto_configs
  ADD COLUMN IF NOT EXISTS render_metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb;
