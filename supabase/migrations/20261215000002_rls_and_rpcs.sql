-- =============================================================================
-- Migration 0002: Default-Deny RLS Policies, Atomic RPCs & Storage Policies
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Non-Recursive Admin Helper
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND role = 'admin'
  );
$$;

-- -----------------------------------------------------------------------------
-- 2. Review Rollup Trigger (keeps products.rating_avg & review_count accurate)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sync_product_review_stats()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_product_id UUID;
BEGIN
  v_product_id := COALESCE(NEW.product_id, OLD.product_id);

  UPDATE public.products
  SET
    review_count = COALESCE((
      SELECT COUNT(*)::INTEGER
      FROM public.reviews
      WHERE product_id = v_product_id AND is_approved = true
    ), 0),
    rating_avg = COALESCE((
      SELECT ROUND(AVG(rating)::NUMERIC, 2)
      FROM public.reviews
      WHERE product_id = v_product_id AND is_approved = true
    ), 0)
  WHERE id = v_product_id;

  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_reviews_sync_product_stats
  AFTER INSERT OR UPDATE OR DELETE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.sync_product_review_stats();

-- -----------------------------------------------------------------------------
-- 3. Enable Default-Deny RLS on All Public Tables
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vto_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vto_preset_models ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 4. Row Level Security Policies
-- -----------------------------------------------------------------------------

-- profiles
CREATE POLICY "profiles_select_own_or_admin"
  ON public.profiles FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = id OR public.is_admin());

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

-- customer_addresses
CREATE POLICY "addresses_select_own_or_admin"
  ON public.customer_addresses FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id OR public.is_admin());

CREATE POLICY "addresses_insert_own"
  ON public.customer_addresses FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "addresses_update_own"
  ON public.customer_addresses FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "addresses_delete_own"
  ON public.customer_addresses FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- categories
CREATE POLICY "categories_public_read_active"
  ON public.categories FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin());

CREATE POLICY "categories_admin_write"
  ON public.categories FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- collections
CREATE POLICY "collections_public_read_active"
  ON public.collections FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin());

CREATE POLICY "collections_admin_write"
  ON public.collections FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- products
CREATE POLICY "products_public_read_active"
  ON public.products FOR SELECT
  TO anon, authenticated
  USING (status = 'active' OR public.is_admin());

CREATE POLICY "products_admin_write"
  ON public.products FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- product_collections
CREATE POLICY "product_collections_public_read"
  ON public.product_collections FOR SELECT
  TO anon, authenticated
  USING (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_collections.product_id AND p.status = 'active'
    )
  );

CREATE POLICY "product_collections_admin_write"
  ON public.product_collections FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- product_variants
CREATE POLICY "variants_public_read_active"
  ON public.product_variants FOR SELECT
  TO anon, authenticated
  USING (
    public.is_admin() OR (
      is_active = true AND EXISTS (
        SELECT 1 FROM public.products p
        WHERE p.id = product_variants.product_id AND p.status = 'active'
      )
    )
  );

CREATE POLICY "variants_admin_write"
  ON public.product_variants FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- product_images
CREATE POLICY "product_images_public_read"
  ON public.product_images FOR SELECT
  TO anon, authenticated
  USING (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_images.product_id AND p.status = 'active'
    )
  );

CREATE POLICY "product_images_admin_write"
  ON public.product_images FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- vto_configs
CREATE POLICY "vto_configs_public_read_verified"
  ON public.vto_configs FOR SELECT
  TO anon, authenticated
  USING (
    public.is_admin() OR (
      is_verified = true AND EXISTS (
        SELECT 1 FROM public.products p
        WHERE p.id = vto_configs.product_id AND p.status = 'active'
      )
    )
  );

CREATE POLICY "vto_configs_admin_write"
  ON public.vto_configs FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- vto_preset_models
CREATE POLICY "vto_models_public_read_active"
  ON public.vto_preset_models FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin());

CREATE POLICY "vto_models_admin_write"
  ON public.vto_preset_models FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- reviews
CREATE POLICY "reviews_public_read_approved"
  ON public.reviews FOR SELECT
  TO anon, authenticated
  USING (is_approved = true OR (SELECT auth.uid()) = user_id OR public.is_admin());

CREATE POLICY "reviews_insert_own"
  ON public.reviews FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "reviews_update_own_or_admin"
  ON public.reviews FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id OR public.is_admin())
  WITH CHECK ((SELECT auth.uid()) = user_id OR public.is_admin());

CREATE POLICY "reviews_delete_own_or_admin"
  ON public.reviews FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id OR public.is_admin());

-- cart_items
CREATE POLICY "cart_items_select_own_or_admin"
  ON public.cart_items FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id OR public.is_admin());

CREATE POLICY "cart_items_insert_own"
  ON public.cart_items FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "cart_items_update_own"
  ON public.cart_items FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "cart_items_delete_own"
  ON public.cart_items FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- wishlists
CREATE POLICY "wishlists_select_own_or_admin"
  ON public.wishlists FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id OR public.is_admin());

CREATE POLICY "wishlists_insert_own"
  ON public.wishlists FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "wishlists_delete_own"
  ON public.wishlists FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- coupons (admin manages; customers validate through server actions)
CREATE POLICY "coupons_admin_all"
  ON public.coupons FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- shipping_zones
CREATE POLICY "shipping_zones_public_read_active"
  ON public.shipping_zones FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin());

CREATE POLICY "shipping_zones_admin_write"
  ON public.shipping_zones FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- orders
CREATE POLICY "orders_select_own_or_admin"
  ON public.orders FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id OR public.is_admin());

CREATE POLICY "orders_admin_update"
  ON public.orders FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- order_items
CREATE POLICY "order_items_select_own_or_admin"
  ON public.order_items FOR SELECT
  TO authenticated
  USING (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id AND o.user_id = (SELECT auth.uid())
    )
  );

-- payments
CREATE POLICY "payments_select_own_or_admin"
  ON public.payments FOR SELECT
  TO authenticated
  USING (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = payments.order_id AND o.user_id = (SELECT auth.uid())
    )
  );

-- webhook_events (admin read only; writes exclusively via service_role)
CREATE POLICY "webhook_events_admin_select"
  ON public.webhook_events FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- inventory_movements (admin read only; writes via transactional RPCs)
CREATE POLICY "inventory_movements_admin_select"
  ON public.inventory_movements FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- notifications
CREATE POLICY "notifications_select_own_or_admin"
  ON public.notifications FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id OR public.is_admin());

CREATE POLICY "notifications_update_own"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- newsletter_subscribers (admin read; writes via validated server action/service_role)
CREATE POLICY "newsletter_admin_select"
  ON public.newsletter_subscribers FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- admin_audit_logs (append-only via service_role/server action; admin read only)
CREATE POLICY "admin_audit_logs_admin_select"
  ON public.admin_audit_logs FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- store_settings
CREATE POLICY "store_settings_public_read"
  ON public.store_settings FOR SELECT
  TO anon, authenticated
  USING (is_public = true OR public.is_admin());

CREATE POLICY "store_settings_admin_write"
  ON public.store_settings FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- -----------------------------------------------------------------------------
-- 5. Atomic Transactional RPC Functions (service_role ONLY)
-- -----------------------------------------------------------------------------

-- 5.1 Atomic checkout order creation + stock reservation (SELECT ... FOR UPDATE in UUID order)
CREATE OR REPLACE FUNCTION public.create_order_with_stock_reservation(
  p_order_number TEXT,
  p_user_id UUID,
  p_guest_email TEXT,
  p_guest_lookup_token_hash TEXT,
  p_idempotency_key TEXT,
  p_items JSONB,
  p_shipping_fee_centavos BIGINT,
  p_discount_centavos BIGINT,
  p_coupon_code TEXT,
  p_shipping_method TEXT,
  p_shipping_address JSONB,
  p_customer_notes TEXT,
  p_reservation_minutes INTEGER DEFAULT 20
)
RETURNS TABLE (
  order_id UUID,
  order_number TEXT,
  subtotal_centavos BIGINT,
  shipping_fee_centavos BIGINT,
  discount_centavos BIGINT,
  vat_included_centavos BIGINT,
  total_centavos BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_existing RECORD;
  v_order_id UUID;
  v_subtotal BIGINT := 0;
  v_total BIGINT := 0;
  v_vat BIGINT := 0;
  v_item RECORD;
  v_variant RECORD;
BEGIN
  IF p_idempotency_key IS NOT NULL THEN
    SELECT o.id, o.order_number, o.subtotal_centavos, o.shipping_fee_centavos,
           o.discount_centavos, o.vat_included_centavos, o.total_centavos
    INTO v_existing
    FROM public.orders o
    WHERE o.idempotency_key = p_idempotency_key;

    IF FOUND THEN
      RETURN QUERY SELECT
        v_existing.id,
        v_existing.order_number,
        v_existing.subtotal_centavos,
        v_existing.shipping_fee_centavos,
        v_existing.discount_centavos,
        v_existing.vat_included_centavos,
        v_existing.total_centavos;
      RETURN;
    END IF;
  END IF;

  IF jsonb_array_length(COALESCE(p_items, '[]'::jsonb)) = 0 THEN
    RAISE EXCEPTION 'EMPTY_CART: At least one item is required';
  END IF;

  -- Lock variants in deterministic ascending UUID order to eliminate deadlocks
  FOR v_item IN
    SELECT
      (elem ->> 'variant_id')::UUID AS variant_id,
      (elem ->> 'quantity')::INTEGER AS quantity
    FROM jsonb_array_elements(p_items) AS elem
    ORDER BY (elem ->> 'variant_id')::UUID ASC
  LOOP
    IF v_item.quantity IS NULL OR v_item.quantity <= 0 OR v_item.quantity > 20 THEN
      RAISE EXCEPTION 'INVALID_QUANTITY: Quantity must be between 1 and 20';
    END IF;

    SELECT
      pv.id,
      pv.product_id,
      pv.sku,
      pv.title,
      pv.price_centavos,
      pv.stock_quantity,
      pv.reserved_quantity,
      pv.is_active,
      p.name AS product_name,
      p.status AS product_status
    INTO v_variant
    FROM public.product_variants pv
    JOIN public.products p ON p.id = pv.product_id
    WHERE pv.id = v_item.variant_id
    FOR UPDATE OF pv;

    IF NOT FOUND OR NOT v_variant.is_active OR v_variant.product_status <> 'active' THEN
      RAISE EXCEPTION 'VARIANT_UNAVAILABLE: Variant % is unavailable', v_item.variant_id;
    END IF;

    IF (v_variant.stock_quantity - v_variant.reserved_quantity) < v_item.quantity THEN
      RAISE EXCEPTION 'INSUFFICIENT_STOCK: Insufficient stock for % (available: %)',
        v_variant.sku,
        (v_variant.stock_quantity - v_variant.reserved_quantity);
    END IF;

    v_subtotal := v_subtotal + (v_variant.price_centavos * v_item.quantity);
  END LOOP;

  IF p_discount_centavos > v_subtotal THEN
    RAISE EXCEPTION 'INVALID_DISCOUNT: Discount exceeds subtotal';
  END IF;

  v_total := v_subtotal + p_shipping_fee_centavos - p_discount_centavos;
  v_vat := ROUND((v_total::NUMERIC * 12) / 112)::BIGINT;

  INSERT INTO public.orders (
    order_number,
    user_id,
    guest_email,
    guest_lookup_token_hash,
    idempotency_key,
    status,
    payment_status,
    currency,
    subtotal_centavos,
    shipping_fee_centavos,
    discount_centavos,
    coupon_code_snapshot,
    vat_included_centavos,
    total_centavos,
    shipping_method,
    shipping_address_snapshot,
    customer_notes,
    reservation_expires_at
  )
  VALUES (
    p_order_number,
    p_user_id,
    p_guest_email,
    p_guest_lookup_token_hash,
    p_idempotency_key,
    'pending_payment',
    'pending',
    'PHP',
    v_subtotal,
    p_shipping_fee_centavos,
    p_discount_centavos,
    p_coupon_code,
    v_vat,
    v_total,
    COALESCE(p_shipping_method, 'Insured Standard Courier'),
    p_shipping_address,
    p_customer_notes,
    now() + make_interval(mins => GREATEST(p_reservation_minutes, 5))
  )
  RETURNING id INTO v_order_id;

  FOR v_item IN
    SELECT
      (elem ->> 'variant_id')::UUID AS variant_id,
      (elem ->> 'quantity')::INTEGER AS quantity
    FROM jsonb_array_elements(p_items) AS elem
    ORDER BY (elem ->> 'variant_id')::UUID ASC
  LOOP
    SELECT
      pv.id,
      pv.product_id,
      pv.sku,
      pv.title,
      pv.price_centavos,
      pv.stock_quantity,
      p.name AS product_name,
      (
        SELECT pi.storage_path
        FROM public.product_images pi
        WHERE pi.product_id = p.id
        ORDER BY pi.is_primary DESC, pi.display_order ASC
        LIMIT 1
      ) AS image_path
    INTO v_variant
    FROM public.product_variants pv
    JOIN public.products p ON p.id = pv.product_id
    WHERE pv.id = v_item.variant_id;

    UPDATE public.product_variants
    SET reserved_quantity = reserved_quantity + v_item.quantity
    WHERE id = v_variant.id;

    INSERT INTO public.order_items (
      order_id,
      product_id,
      variant_id,
      product_name_snapshot,
      variant_title_snapshot,
      sku_snapshot,
      image_url_snapshot,
      unit_price_centavos,
      quantity,
      line_total_centavos
    )
    VALUES (
      v_order_id,
      v_variant.product_id,
      v_variant.id,
      v_variant.product_name,
      v_variant.title,
      v_variant.sku,
      v_variant.image_path,
      v_variant.price_centavos,
      v_item.quantity,
      v_variant.price_centavos * v_item.quantity
    );

    INSERT INTO public.inventory_movements (
      variant_id,
      order_id,
      actor_user_id,
      movement_type,
      quantity_delta,
      balance_after,
      notes
    )
    VALUES (
      v_variant.id,
      v_order_id,
      p_user_id,
      'reserve',
      -v_item.quantity,
      v_variant.stock_quantity,
      'Checkout stock reservation for ' || p_order_number
    );
  END LOOP;

  RETURN QUERY SELECT
    v_order_id,
    p_order_number,
    v_subtotal,
    p_shipping_fee_centavos,
    p_discount_centavos,
    v_vat,
    v_total;
END;
$$;

-- 5.2 Atomic payment confirmation via verified PayMongo webhook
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

  IF p_paid_centavos <> v_order.total_centavos THEN
    UPDATE public.orders
    SET payment_status = 'requires_manual_refund'
    WHERE id = p_order_id;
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
  ELSE
    -- Late webhook arrived after expiry/cancellation: check if stock still permits fulfillment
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
      RETURN 'requires_manual_refund';
    END IF;

    FOR v_item IN
      SELECT variant_id, quantity
      FROM public.order_items
      WHERE order_id = p_order_id AND variant_id IS NOT NULL
      ORDER BY variant_id ASC
    LOOP
      UPDATE public.product_variants
      SET stock_quantity = stock_quantity - v_item.quantity
      WHERE id = v_item.variant_id;
    END LOOP;
  END IF;

  UPDATE public.orders
  SET
    status = 'paid',
    payment_status = 'paid',
    paid_at = now(),
    reservation_expires_at = NULL
  WHERE id = p_order_id;

  UPDATE public.payments
  SET
    paymongo_payment_id = COALESCE(p_paymongo_payment_id, paymongo_payment_id),
    paymongo_payment_intent_id = COALESCE(p_paymongo_payment_intent_id, paymongo_payment_intent_id),
    payment_method_type = COALESCE(p_payment_method, payment_method_type),
    status = 'paid',
    paid_at = now()
  WHERE order_id = p_order_id;

  IF v_order.coupon_code_snapshot IS NOT NULL THEN
    UPDATE public.coupons
    SET used_count = used_count + 1
    WHERE code = v_order.coupon_code_snapshot;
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
      'Your payment has been verified and our atelier is preparing your jewelry.',
      '/account/orders/' || p_order_id::TEXT
    );
  END IF;

  RETURN 'confirmed';
END;
$$;

-- 5.3 Release a single pending order reservation
CREATE OR REPLACE FUNCTION public.release_order_reservation(
  p_order_id UUID,
  p_reason TEXT DEFAULT 'expired'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order RECORD;
  v_item RECORD;
  v_variant RECORD;
BEGIN
  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND OR v_order.status <> 'pending_payment' THEN
    RETURN false;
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
    SET reserved_quantity = GREATEST(0, reserved_quantity - v_item.quantity)
    WHERE id = v_item.variant_id;

    INSERT INTO public.inventory_movements (
      variant_id, order_id, movement_type, quantity_delta, balance_after, notes
    ) VALUES (
      v_item.variant_id,
      p_order_id,
      'release',
      v_item.quantity,
      v_variant.stock_quantity,
      'Reservation released: ' || COALESCE(p_reason, 'expired')
    );
  END LOOP;

  UPDATE public.orders
  SET
    status = 'cancelled',
    payment_status = CASE WHEN p_reason = 'failed' THEN 'failed'::public.payment_status ELSE 'expired'::public.payment_status END,
    cancelled_at = now(),
    reservation_expires_at = NULL
  WHERE id = p_order_id;

  UPDATE public.payments
  SET status = CASE WHEN p_reason = 'failed' THEN 'failed'::public.payment_status ELSE 'expired'::public.payment_status END
  WHERE order_id = p_order_id AND status = 'pending';

  RETURN true;
END;
$$;

-- 5.4 Batch release expired reservations (invoked by Vercel Cron)
CREATE OR REPLACE FUNCTION public.release_expired_reservations()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_rec RECORD;
  v_count INTEGER := 0;
BEGIN
  FOR v_rec IN
    SELECT id
    FROM public.orders
    WHERE status = 'pending_payment'
      AND reservation_expires_at IS NOT NULL
      AND reservation_expires_at < now()
    FOR UPDATE SKIP LOCKED
  LOOP
    IF public.release_order_reservation(v_rec.id, 'expired') THEN
      v_count := v_count + 1;
    END IF;
  END LOOP;

  RETURN v_count;
END;
$$;

-- 5.5 Atomic admin inventory adjustment with audit trail
CREATE OR REPLACE FUNCTION public.adjust_variant_inventory(
  p_variant_id UUID,
  p_delta INTEGER,
  p_actor_id UUID,
  p_notes TEXT DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_variant RECORD;
  v_new_stock INTEGER;
BEGIN
  SELECT * INTO v_variant
  FROM public.product_variants
  WHERE id = p_variant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'VARIANT_NOT_FOUND';
  END IF;

  v_new_stock := v_variant.stock_quantity + p_delta;
  IF v_new_stock < v_variant.reserved_quantity THEN
    RAISE EXCEPTION 'STOCK_BELOW_RESERVED: Cannot reduce stock below reserved quantity (%)', v_variant.reserved_quantity;
  END IF;

  UPDATE public.product_variants
  SET stock_quantity = v_new_stock
  WHERE id = p_variant_id;

  INSERT INTO public.inventory_movements (
    variant_id, actor_user_id, movement_type, quantity_delta, balance_after, notes
  ) VALUES (
    p_variant_id,
    p_actor_id,
    CASE WHEN p_delta >= 0 THEN 'restock'::public.inventory_movement_type ELSE 'manual_adjustment'::public.inventory_movement_type END,
    p_delta,
    v_new_stock,
    COALESCE(p_notes, 'Admin inventory adjustment')
  );

  INSERT INTO public.admin_audit_logs (
    actor_user_id, action, entity_type, entity_id, before_json, after_json
  ) VALUES (
    p_actor_id,
    'inventory.adjust',
    'product_variants',
    p_variant_id,
    jsonb_build_object('stock_quantity', v_variant.stock_quantity),
    jsonb_build_object('stock_quantity', v_new_stock, 'delta', p_delta, 'notes', p_notes)
  );

  RETURN v_new_stock;
END;
$$;

-- Restrict privileged transactional RPC execution strictly to service_role
REVOKE ALL ON FUNCTION public.create_order_with_stock_reservation(TEXT, UUID, TEXT, TEXT, TEXT, JSONB, BIGINT, BIGINT, TEXT, TEXT, JSONB, TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.confirm_order_payment(UUID, TEXT, TEXT, TEXT, BIGINT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_order_reservation(UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_expired_reservations() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.adjust_variant_inventory(UUID, INTEGER, UUID, TEXT) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_order_with_stock_reservation(TEXT, UUID, TEXT, TEXT, TEXT, JSONB, BIGINT, BIGINT, TEXT, TEXT, JSONB, TEXT, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.confirm_order_payment(UUID, TEXT, TEXT, TEXT, BIGINT) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_order_reservation(UUID, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_expired_reservations() TO service_role;
GRANT EXECUTE ON FUNCTION public.adjust_variant_inventory(UUID, INTEGER, UUID, TEXT) TO service_role;

-- -----------------------------------------------------------------------------
-- 6. Supabase Storage Buckets & Strict Policies (No SVG Allowed)
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('product-media', 'product-media', true, 5242880, ARRAY['image/webp', 'image/jpeg', 'image/png']),
  ('vto-assets', 'vto-assets', true, 4194304, ARRAY['image/png', 'image/webp']),
  ('vto-models', 'vto-models', true, 5242880, ARRAY['image/webp', 'image/jpeg', 'image/png'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "storage_public_read_jewelry_buckets"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id IN ('product-media', 'vto-assets', 'vto-models'));

CREATE POLICY "storage_admin_insert_jewelry_buckets"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id IN ('product-media', 'vto-assets', 'vto-models') AND public.is_admin());

CREATE POLICY "storage_admin_update_jewelry_buckets"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id IN ('product-media', 'vto-assets', 'vto-models') AND public.is_admin())
  WITH CHECK (bucket_id IN ('product-media', 'vto-assets', 'vto-models') AND public.is_admin());

CREATE POLICY "storage_admin_delete_jewelry_buckets"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id IN ('product-media', 'vto-assets', 'vto-models') AND public.is_admin());
