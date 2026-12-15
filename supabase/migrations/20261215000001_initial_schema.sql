-- =============================================================================
-- Migration 0001: Core Luxury Jewelry E-Commerce Schema (Supabase PostgreSQL)
-- Philippines / PHP integer centavos accounting (`BIGINT` `_centavos`)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- -----------------------------------------------------------------------------
-- 1. Custom Enum Types
-- -----------------------------------------------------------------------------
CREATE TYPE public.user_role AS ENUM ('customer', 'admin');
CREATE TYPE public.jewelry_type AS ENUM (
  'earring',
  'necklace',
  'ring',
  'bracelet',
  'pendant',
  'watch',
  'other'
);
CREATE TYPE public.product_status AS ENUM ('draft', 'active', 'archived');
CREATE TYPE public.order_status AS ENUM (
  'pending_payment',
  'paid',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'refunded'
);
CREATE TYPE public.payment_status AS ENUM (
  'unpaid',
  'pending',
  'paid',
  'failed',
  'expired',
  'refunded',
  'partially_refunded',
  'requires_manual_refund'
);
CREATE TYPE public.inventory_movement_type AS ENUM (
  'reserve',
  'release',
  'sale',
  'restock',
  'manual_adjustment',
  'return'
);
CREATE TYPE public.webhook_processing_status AS ENUM (
  'received',
  'processed',
  'ignored',
  'failed'
);
CREATE TYPE public.coupon_discount_type AS ENUM ('percent', 'fixed_centavos');

-- -----------------------------------------------------------------------------
-- 2. Utility Trigger Functions
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 3. Identity & Customer Tables
-- -----------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT,
  role public.user_role NOT NULL DEFAULT 'customer',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    'customer'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role AND current_setting('request.jwt.claim.role', true) IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Insufficient privileges to modify profile role';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_prevent_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_role_escalation();

CREATE TABLE public.customer_addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Home',
  recipient_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  street_line1 TEXT NOT NULL,
  street_line2 TEXT,
  barangay TEXT NOT NULL,
  city_municipality TEXT NOT NULL,
  province TEXT NOT NULL,
  region TEXT NOT NULL,
  postal_code TEXT NOT NULL CHECK (postal_code ~ '^[0-9]{4}$'),
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_customer_addresses_user_id ON public.customer_addresses(user_id);
CREATE UNIQUE INDEX idx_customer_default_address
  ON public.customer_addresses(user_id)
  WHERE is_default = true;

CREATE TRIGGER trg_customer_addresses_updated_at
  BEFORE UPDATE ON public.customer_addresses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. Catalog, Categories, Collections, Variants, Images, VTO & Reviews
-- -----------------------------------------------------------------------------
CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  image_storage_path TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  banner_storage_path TEXT,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_collections_updated_at
  BEFORE UPDATE ON public.collections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  sku_prefix TEXT NOT NULL UNIQUE,
  short_description TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  jewelry_type public.jewelry_type NOT NULL,
  base_price_centavos BIGINT NOT NULL CHECK (base_price_centavos >= 100),
  compare_at_price_centavos BIGINT CHECK (
    compare_at_price_centavos IS NULL OR compare_at_price_centavos >= base_price_centavos
  ),
  material_summary TEXT NOT NULL DEFAULT '',
  gemstone_summary TEXT NOT NULL DEFAULT '',
  weight_grams NUMERIC(8,2) CHECK (weight_grams IS NULL OR weight_grams > 0),
  care_instructions TEXT,
  is_bestseller BOOLEAN NOT NULL DEFAULT false,
  is_new_arrival BOOLEAN NOT NULL DEFAULT false,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  is_vto_enabled BOOLEAN NOT NULL DEFAULT false,
  rating_avg NUMERIC(3,2) NOT NULL DEFAULT 0 CHECK (rating_avg BETWEEN 0 AND 5),
  review_count INTEGER NOT NULL DEFAULT 0 CHECK (review_count >= 0),
  popularity_score INTEGER NOT NULL DEFAULT 0 CHECK (popularity_score >= 0),
  status public.product_status NOT NULL DEFAULT 'draft',
  seo_title TEXT,
  seo_description TEXT,
  search_vector TSVECTOR GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(name, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(material_summary, '') || ' ' || coalesce(gemstone_summary, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(short_description, '')), 'C')
  ) STORED,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_products_category_id ON public.products(category_id);
CREATE INDEX idx_products_status_category_price ON public.products(status, category_id, base_price_centavos);
CREATE INDEX idx_products_status_bestseller ON public.products(status, is_bestseller);
CREATE INDEX idx_products_status_new_arrival ON public.products(status, is_new_arrival);
CREATE INDEX idx_products_search_vector ON public.products USING GIN (search_vector);
CREATE INDEX idx_products_name_trgm ON public.products USING GIN (name gin_trgm_ops);

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.product_collections (
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  collection_id UUID NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
  display_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (product_id, collection_id)
);

CREATE INDEX idx_product_collections_collection_id ON public.product_collections(collection_id);

CREATE TABLE public.product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  sku TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  metal_type TEXT NOT NULL DEFAULT '',
  metal_purity TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '',
  size_label TEXT NOT NULL DEFAULT 'One Size',
  length_cm NUMERIC(6,2) CHECK (length_cm IS NULL OR length_cm > 0),
  stone_spec TEXT,
  price_centavos BIGINT NOT NULL CHECK (price_centavos >= 100),
  compare_at_price_centavos BIGINT CHECK (
    compare_at_price_centavos IS NULL OR compare_at_price_centavos >= price_centavos
  ),
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  reserved_quantity INTEGER NOT NULL DEFAULT 0 CHECK (
    reserved_quantity >= 0 AND reserved_quantity <= stock_quantity
  ),
  low_stock_threshold INTEGER NOT NULL DEFAULT 3 CHECK (low_stock_threshold >= 0),
  is_default BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_product_variants_product_id ON public.product_variants(product_id);
CREATE INDEX idx_product_variants_active_stock ON public.product_variants(product_id, is_active);

CREATE TRIGGER trg_product_variants_updated_at
  BEFORE UPDATE ON public.product_variants
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  storage_path TEXT NOT NULL,
  alt_text TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_primary BOOLEAN NOT NULL DEFAULT false,
  width INTEGER,
  height INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_product_images_product_id ON public.product_images(product_id, display_order);
CREATE INDEX idx_product_images_variant_id ON public.product_images(variant_id);

CREATE TABLE public.vto_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE CASCADE,
  jewelry_type public.jewelry_type NOT NULL CHECK (
    jewelry_type IN ('earring', 'necklace', 'ring', 'bracelet')
  ),
  asset_storage_path TEXT NOT NULL,
  secondary_asset_storage_path TEXT,
  anchor_x NUMERIC(5,4) NOT NULL DEFAULT 0.5000 CHECK (anchor_x BETWEEN 0 AND 1),
  anchor_y NUMERIC(5,4) NOT NULL DEFAULT 0.5000 CHECK (anchor_y BETWEEN 0 AND 1),
  default_scale NUMERIC(6,4) NOT NULL DEFAULT 1.0000 CHECK (default_scale BETWEEN 0.1 AND 5.0),
  physical_width_mm NUMERIC(6,2),
  rotation_offset_deg NUMERIC(6,2) NOT NULL DEFAULT 0,
  offset_x_norm NUMERIC(6,4) NOT NULL DEFAULT 0,
  offset_y_norm NUMERIC(6,4) NOT NULL DEFAULT 0,
  bilateral_mode TEXT DEFAULT 'pair_mirrored' CHECK (
    bilateral_mode IN ('pair_mirrored', 'pair_distinct', 'single')
  ),
  necklace_drop_ratio NUMERIC(5,4),
  default_finger TEXT DEFAULT 'ring' CHECK (
    default_finger IN ('ring', 'index', 'middle', 'pinky')
  ),
  blend_mode TEXT NOT NULL DEFAULT 'source-over',
  is_verified BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_vto_configs_product_id ON public.vto_configs(product_id);
CREATE INDEX idx_vto_configs_variant_id ON public.vto_configs(variant_id);

CREATE TRIGGER trg_vto_configs_updated_at
  BEFORE UPDATE ON public.vto_configs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.vto_preset_models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  jewelry_type public.jewelry_type NOT NULL CHECK (
    jewelry_type IN ('earring', 'necklace', 'ring', 'bracelet')
  ),
  image_storage_path TEXT NOT NULL,
  thumbnail_storage_path TEXT NOT NULL,
  skin_tone_label TEXT NOT NULL,
  precomputed_anchors_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  is_verified_purchase BOOLEAN NOT NULL DEFAULT false,
  is_approved BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (product_id, user_id)
);

CREATE INDEX idx_reviews_product_id ON public.reviews(product_id, is_approved);
CREATE INDEX idx_reviews_user_id ON public.reviews(user_id);

CREATE TRIGGER trg_reviews_updated_at
  BEFORE UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. Cart, Wishlist, Coupons, Shipping, Orders & PayMongo Payments
-- -----------------------------------------------------------------------------
CREATE TABLE public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0 AND quantity <= 20),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, variant_id)
);

CREATE INDEX idx_cart_items_user_id ON public.cart_items(user_id);
CREATE INDEX idx_cart_items_variant_id ON public.cart_items(variant_id);

CREATE TRIGGER trg_cart_items_updated_at
  BEFORE UPDATE ON public.cart_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.wishlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_id)
);

CREATE INDEX idx_wishlists_user_id ON public.wishlists(user_id);
CREATE INDEX idx_wishlists_product_id ON public.wishlists(product_id);

CREATE TABLE public.coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  discount_type public.coupon_discount_type NOT NULL,
  discount_value BIGINT NOT NULL CHECK (discount_value > 0),
  min_order_centavos BIGINT NOT NULL DEFAULT 0 CHECK (min_order_centavos >= 0),
  max_discount_centavos BIGINT CHECK (max_discount_centavos IS NULL OR max_discount_centavos > 0),
  usage_limit INTEGER CHECK (usage_limit IS NULL OR usage_limit > 0),
  used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  starts_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_coupons_updated_at
  BEFORE UPDATE ON public.coupons
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.shipping_zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  regions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  flat_rate_centavos BIGINT NOT NULL CHECK (flat_rate_centavos >= 0),
  free_shipping_threshold_centavos BIGINT CHECK (
    free_shipping_threshold_centavos IS NULL OR free_shipping_threshold_centavos >= 0
  ),
  estimated_days_min INTEGER NOT NULL CHECK (estimated_days_min >= 0),
  estimated_days_max INTEGER NOT NULL CHECK (estimated_days_max >= estimated_days_min),
  is_active BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_shipping_zones_updated_at
  BEFORE UPDATE ON public.shipping_zones
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  guest_email TEXT,
  guest_lookup_token_hash TEXT,
  idempotency_key TEXT UNIQUE,
  status public.order_status NOT NULL DEFAULT 'pending_payment',
  payment_status public.payment_status NOT NULL DEFAULT 'unpaid',
  currency TEXT NOT NULL DEFAULT 'PHP' CHECK (currency = 'PHP'),
  subtotal_centavos BIGINT NOT NULL CHECK (subtotal_centavos >= 0),
  shipping_fee_centavos BIGINT NOT NULL CHECK (shipping_fee_centavos >= 0),
  discount_centavos BIGINT NOT NULL DEFAULT 0 CHECK (discount_centavos >= 0),
  coupon_code_snapshot TEXT,
  vat_included_centavos BIGINT NOT NULL DEFAULT 0 CHECK (vat_included_centavos >= 0),
  total_centavos BIGINT NOT NULL CHECK (
    total_centavos = subtotal_centavos + shipping_fee_centavos - discount_centavos
  ),
  shipping_method TEXT NOT NULL DEFAULT 'Insured Standard Courier',
  shipping_address_snapshot JSONB NOT NULL,
  customer_notes TEXT,
  courier_name TEXT,
  tracking_number TEXT,
  reservation_expires_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  shipped_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (user_id IS NOT NULL OR guest_email IS NOT NULL)
);

CREATE INDEX idx_orders_user_id ON public.orders(user_id, created_at DESC);
CREATE INDEX idx_orders_status ON public.orders(status, created_at DESC);
CREATE INDEX idx_orders_pending_expiry
  ON public.orders(reservation_expires_at)
  WHERE status = 'pending_payment';

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  product_name_snapshot TEXT NOT NULL,
  variant_title_snapshot TEXT NOT NULL,
  sku_snapshot TEXT NOT NULL,
  image_url_snapshot TEXT,
  unit_price_centavos BIGINT NOT NULL CHECK (unit_price_centavos >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  line_total_centavos BIGINT NOT NULL CHECK (line_total_centavos = unit_price_centavos * quantity),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_order_items_order_id ON public.order_items(order_id);
CREATE INDEX idx_order_items_variant_id ON public.order_items(variant_id);

CREATE TABLE public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'paymongo',
  paymongo_checkout_session_id TEXT UNIQUE,
  paymongo_payment_intent_id TEXT,
  paymongo_payment_id TEXT UNIQUE,
  payment_method_type TEXT,
  amount_centavos BIGINT NOT NULL CHECK (amount_centavos >= 100),
  currency TEXT NOT NULL DEFAULT 'PHP' CHECK (currency = 'PHP'),
  status public.payment_status NOT NULL DEFAULT 'pending',
  checkout_url TEXT,
  failure_code TEXT,
  failure_message TEXT,
  raw_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  paid_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_payments_order_id ON public.payments(order_id);

CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL DEFAULT 'paymongo',
  event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  signature_verified BOOLEAN NOT NULL,
  processing_status public.webhook_processing_status NOT NULL DEFAULT 'received',
  payload_json JSONB NOT NULL,
  error_message TEXT,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ
);

CREATE INDEX idx_webhook_events_type_received ON public.webhook_events(event_type, received_at DESC);

-- -----------------------------------------------------------------------------
-- 6. Inventory Ledger, Notifications, Newsletter, Audit Logs & Store Settings
-- -----------------------------------------------------------------------------
CREATE TABLE public.inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  actor_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  movement_type public.inventory_movement_type NOT NULL,
  quantity_delta INTEGER NOT NULL,
  balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_inventory_movements_variant_id ON public.inventory_movements(variant_id, created_at DESC);
CREATE INDEX idx_inventory_movements_order_id ON public.inventory_movements(order_id);

CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'order',
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link_url TEXT,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC);

CREATE TABLE public.newsletter_subscribers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'subscribed' CHECK (status IN ('subscribed', 'unsubscribed')),
  subscribed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  before_json JSONB,
  after_json JSONB,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_admin_audit_logs_actor ON public.admin_audit_logs(actor_user_id, created_at DESC);
CREATE INDEX idx_admin_audit_logs_entity ON public.admin_audit_logs(entity_type, entity_id);

CREATE TABLE public.store_settings (
  key TEXT PRIMARY KEY,
  value_json JSONB NOT NULL,
  is_public BOOLEAN NOT NULL DEFAULT false,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_store_settings_updated_at
  BEFORE UPDATE ON public.store_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
