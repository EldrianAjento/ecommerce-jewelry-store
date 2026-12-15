# Database Design — Luxury Jewelry E-Commerce (Supabase PostgreSQL)

## 1. Design Standards

- **Primary Keys**: `UUID` generated via `gen_random_uuid()` (except `store_settings.key TEXT`).
- **Money**: All PHP amounts stored as `BIGINT` in **centavos** (`1 PHP = 100 centavos`, e.g., `₱18,500.00` = `1850000`) with non-negative `CHECK` constraints.
- **Timestamps**: All timestamps use `TIMESTAMPTZ` in UTC (`now()`). Presentation and analytics bucketing convert to `Asia/Manila`.
- **Immutable Order History**: `orders` and `order_items` capture price, SKU, title, image, and shipping address snapshots at checkout so future catalog edits never alter historical receipts.
- **Default-Deny Security**: Every table in `public` has `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` with explicit policies.

---

## 2. Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1 extends"
    PROFILES ||--o{ CUSTOMER_ADDRESSES : "owns"
    PROFILES ||--o{ WISHLISTS : "saves"
    PROFILES ||--o{ CART_ITEMS : "holds"
    PROFILES ||--o{ ORDERS : "places"
    PROFILES ||--o{ ADMIN_AUDIT_LOGS : "acts"

    CATEGORIES ||--o{ PRODUCTS : "categorizes"
    PRODUCTS ||--o{ PRODUCT_COLLECTIONS : "tagged in"
    COLLECTIONS ||--o{ PRODUCT_COLLECTIONS : "contains"
    PRODUCTS ||--o{ PRODUCT_VARIANTS : "has variants"
    PRODUCTS ||--o{ PRODUCT_IMAGES : "has gallery"
    PRODUCT_VARIANTS ||--o{ PRODUCT_IMAGES : "optional variant photo"
    PRODUCTS ||--o{ VTO_CONFIGS : "has try-on config"
    PRODUCT_VARIANTS ||--o{ VTO_CONFIGS : "optional variant overlay"

    PRODUCT_VARIANTS ||--o{ CART_ITEMS : "referenced by"
    PRODUCT_VARIANTS ||--o{ WISHLISTS : "optional variant"
    PRODUCT_VARIANTS ||--o{ ORDER_ITEMS : "sold as"
    PRODUCT_VARIANTS ||--o{ INVENTORY_MOVEMENTS : "audited in"

    ORDERS ||--o{ ORDER_ITEMS : "contains"
    ORDERS ||--o{ PAYMENTS : "paid via"
    ORDERS ||--o{ INVENTORY_MOVEMENTS : "triggers"
    WEBHOOK_EVENTS }o--o| PAYMENTS : "correlates"
```

---

## 3. PostgreSQL Enums & Schema Definition

### 3.1 Custom Enum Types

```sql
CREATE TYPE public.user_role AS ENUM ('customer', 'admin');
CREATE TYPE public.jewelry_type AS ENUM ('earring', 'necklace', 'ring', 'bracelet', 'other');
CREATE TYPE public.product_status AS ENUM ('draft', 'active', 'archived');
CREATE TYPE public.order_status AS ENUM (
  'pending_payment', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'
);
CREATE TYPE public.payment_status AS ENUM (
  'unpaid', 'pending', 'paid', 'failed', 'expired', 'refunded', 'partially_refunded', 'requires_manual_refund'
);
CREATE TYPE public.inventory_movement_type AS ENUM (
  'reserve', 'release', 'sale', 'restock', 'manual_adjustment', 'return'
);
CREATE TYPE public.webhook_processing_status AS ENUM ('received', 'processed', 'ignored', 'failed');
```

### 3.2 Identity & Customer Tables

#### `public.profiles`
| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE` |
| `email` | `TEXT` | `NOT NULL UNIQUE` |
| `full_name` | `TEXT` | `NOT NULL DEFAULT ''` |
| `phone` | `TEXT` | Nullable, PH E.164 validated in app (`+63...`) |
| `role` | `public.user_role` | `NOT NULL DEFAULT 'customer'` (protected by trigger from self-escalation) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

#### `public.customer_addresses`
| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID` | `NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE` |
| `label` | `TEXT` | `NOT NULL DEFAULT 'Home'` (Home, Office, Condo) |
| `recipient_name` | `TEXT` | `NOT NULL` |
| `phone` | `TEXT` | `NOT NULL` |
| `street_line1` | `TEXT` | `NOT NULL` |
| `street_line2` | `TEXT` | Nullable (unit / building / subdivision) |
| `barangay` | `TEXT` | `NOT NULL` |
| `city_municipality` | `TEXT` | `NOT NULL` |
| `province` | `TEXT` | `NOT NULL` |
| `region` | `TEXT` | `NOT NULL` (e.g., `NCR`, `Region IV-A`, `Region VII`) |
| `postal_code` | `TEXT` | `NOT NULL CHECK (postal_code ~ '^[0-9]{4}$')` |
| `is_default` | `BOOLEAN` | `NOT NULL DEFAULT false` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

*Index*: Partial unique index `CREATE UNIQUE INDEX idx_customer_default_address ON public.customer_addresses(user_id) WHERE is_default = true;`.

### 3.3 Catalog, Merchandising & VTO Tables

#### `public.categories`
| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `name` | `TEXT` | `NOT NULL UNIQUE` |
| `slug` | `TEXT` | `NOT NULL UNIQUE` |
| `description` | `TEXT` | Nullable |
| `image_storage_path` | `TEXT` | Nullable (in `product-media` bucket) |
| `display_order` | `INTEGER` | `NOT NULL DEFAULT 0` |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT true` |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

#### `public.collections`
| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `name` | `TEXT` | `NOT NULL UNIQUE` |
| `slug` | `TEXT` | `NOT NULL UNIQUE` |
| `description` | `TEXT` | Nullable |
| `banner_storage_path` | `TEXT` | Nullable |
| `is_featured` | `BOOLEAN` | `NOT NULL DEFAULT false` |
| `display_order` | `INTEGER` | `NOT NULL DEFAULT 0` |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT true` |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

#### `public.products`
| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `category_id` | `UUID` | `NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT` |
| `name` | `TEXT` | `NOT NULL` |
| `slug` | `TEXT` | `NOT NULL UNIQUE` |
| `sku_prefix` | `TEXT` | `NOT NULL UNIQUE` |
| `short_description` | `TEXT` | `NOT NULL DEFAULT ''` |
| `description` | `TEXT` | `NOT NULL DEFAULT ''` |
| `jewelry_type` | `public.jewelry_type` | `NOT NULL` |
| `base_price_centavos` | `BIGINT` | `NOT NULL CHECK (base_price_centavos >= 100)` |
| `compare_at_price_centavos` | `BIGINT` | Nullable, `CHECK (compare_at_price_centavos IS NULL OR compare_at_price_centavos >= base_price_centavos)` |
| `material_summary` | `TEXT` | e.g., `"18K Yellow Gold"` |
| `gemstone_summary` | `TEXT` | e.g., `"South Sea Pearl, VVS1 Diamond"` |
| `weight_grams` | `NUMERIC(8,2)` | Nullable, `CHECK (weight_grams > 0)` |
| `care_instructions` | `TEXT` | Nullable |
| `is_bestseller` | `BOOLEAN` | `NOT NULL DEFAULT false` |
| `is_featured` | `BOOLEAN` | `NOT NULL DEFAULT false` |
| `is_vto_enabled` | `BOOLEAN` | `NOT NULL DEFAULT false` |
| `status` | `public.product_status` | `NOT NULL DEFAULT 'draft'` |
| `seo_title` | `TEXT` | Nullable |
| `seo_description` | `TEXT` | Nullable |
| `search_vector` | `TSVECTOR` | Generated stored column combining `name`, `short_description`, `material_summary`, `gemstone_summary` |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

*Indexes*:
- `GIN (search_vector)` for full-text search.
- `GIN (name gin_trgm_ops)` (`pg_trgm` extension) for typo-tolerant luxury catalog search.
- `(status, category_id, base_price_centavos)` and `(status, is_bestseller)`.

#### `public.product_collections`
- `product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE`
- `collection_id UUID NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE`
- `display_order INTEGER NOT NULL DEFAULT 0`
- `PRIMARY KEY (product_id, collection_id)`

#### `public.product_variants`
| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `product_id` | `UUID` | `NOT NULL REFERENCES public.products(id) ON DELETE CASCADE` |
| `sku` | `TEXT` | `NOT NULL UNIQUE` |
| `title` | `TEXT` | `NOT NULL` (e.g., `"18K Champagne Gold / Size 6"`) |
| `metal_type` | `TEXT` | e.g., `"Yellow Gold"`, `"White Gold"`, `"Rose Gold"`, `"Platinum"` |
| `metal_purity` | `TEXT` | e.g., `"18K"`, `"14K"`, `"24K"`, `"950"` |
| `size_label` | `TEXT` | e.g., `"Size 6"`, `"16 in"`, `"17 cm"` |
| `length_cm` | `NUMERIC(6,2)` | Nullable (used by necklace/bracelet VTO scaling hints) |
| `stone_spec` | `TEXT` | Nullable |
| `price_centavos` | `BIGINT` | `NOT NULL CHECK (price_centavos >= 100)` |
| `compare_at_price_centavos` | `BIGINT` | Nullable |
| `stock_quantity` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0)` |
| `reserved_quantity` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0 AND reserved_quantity <= stock_quantity)` |
| `low_stock_threshold` | `INTEGER` | `NOT NULL DEFAULT 3 CHECK (low_stock_threshold >= 0)` |
| `is_default` | `BOOLEAN` | `NOT NULL DEFAULT false` |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT true` |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

*Note*: Available sellable inventory is always computed as `stock_quantity - reserved_quantity`.

#### `public.product_images`
| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `product_id` | `UUID` | `NOT NULL REFERENCES public.products(id) ON DELETE CASCADE` |
| `variant_id` | `UUID` | Nullable `REFERENCES public.product_variants(id) ON DELETE SET NULL` |
| `storage_path` | `TEXT` | `NOT NULL` |
| `alt_text` | `TEXT` | `NOT NULL DEFAULT ''` |
| `display_order` | `INTEGER` | `NOT NULL DEFAULT 0` |
| `is_primary` | `BOOLEAN` | `NOT NULL DEFAULT false` |
| `width` / `height` | `INTEGER` | Nullable |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

#### `public.vto_configs`
| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `product_id` | `UUID` | `NOT NULL REFERENCES public.products(id) ON DELETE CASCADE` |
| `variant_id` | `UUID` | Nullable `REFERENCES public.product_variants(id) ON DELETE CASCADE` |
| `jewelry_type` | `public.jewelry_type` | `NOT NULL CHECK (jewelry_type IN ('earring','necklace','ring','bracelet'))` |
| `asset_storage_path` | `TEXT` | `NOT NULL` (transparent PNG/WebP in `vto-assets` bucket) |
| `secondary_asset_storage_path` | `TEXT` | Nullable (e.g., mirrored right earring or back-band ring layer) |
| `anchor_x` | `NUMERIC(5,4)` | `NOT NULL DEFAULT 0.5000 CHECK (anchor_x BETWEEN 0 AND 1)` |
| `anchor_y` | `NUMERIC(5,4)` | `NOT NULL DEFAULT 0.5000 CHECK (anchor_y BETWEEN 0 AND 1)` |
| `default_scale` | `NUMERIC(6,4)` | `NOT NULL DEFAULT 1.0000 CHECK (default_scale BETWEEN 0.1 AND 5.0)` |
| `physical_width_mm` | `NUMERIC(6,2)` | Nullable (real-world sizing reference) |
| `rotation_offset_deg` | `NUMERIC(6,2)` | `NOT NULL DEFAULT 0` |
| `offset_x_norm` | `NUMERIC(6,4)` | `NOT NULL DEFAULT 0` |
| `offset_y_norm` | `NUMERIC(6,4)` | `NOT NULL DEFAULT 0` |
| `bilateral_mode` | `TEXT` | `'pair_mirrored' \| 'pair_distinct' \| 'single'` (for earrings) |
| `necklace_drop_ratio` | `NUMERIC(5,4)` | Nullable (drape length ratio below clavicle) |
| `default_finger` | `TEXT` | `'ring' \| 'index' \| 'middle' \| 'pinky'` (default `'ring'`) |
| `blend_mode` | `TEXT` | `NOT NULL DEFAULT 'source-over'` |
| `is_verified` | `BOOLEAN` | `NOT NULL DEFAULT false` |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

#### `public.vto_preset_models`
| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `name` | `TEXT` | `NOT NULL` |
| `jewelry_type` | `public.jewelry_type` | `NOT NULL CHECK (jewelry_type IN ('earring','necklace','ring','bracelet'))` |
| `image_storage_path` | `TEXT` | `NOT NULL` |
| `thumbnail_storage_path` | `TEXT` | `NOT NULL` |
| `skin_tone_label` | `TEXT` | `NOT NULL` (inclusive PH tones: Fair, Morena, Warm Tan, Deep) |
| `precomputed_anchors_json` | `JSONB` | `NOT NULL` (verified normalized landmark coordinates for instant zero-latency model mode) |
| `display_order` | `INTEGER` | `NOT NULL DEFAULT 0` |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT true` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

### 3.4 Cart, Wishlist, Shipping, Orders & Payments Tables

#### `public.cart_items`
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE`
- `product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE`
- `variant_id UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE CASCADE`
- `quantity INTEGER NOT NULL CHECK (quantity > 0 AND quantity <= 20)`
- `created_at / updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`
- `UNIQUE (user_id, variant_id)`

#### `public.wishlists`
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE`
- `product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE`
- `variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`
- `UNIQUE (user_id, product_id)`

#### `public.shipping_zones`
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `code TEXT NOT NULL UNIQUE` (`METRO_MANILA`, `LUZON`, `VISAYAS`, `MINDANAO`)
- `name TEXT NOT NULL`
- `regions_json JSONB NOT NULL` (list of matching PH regions/provinces)
- `flat_rate_centavos BIGINT NOT NULL CHECK (flat_rate_centavos >= 0)`
- `free_shipping_threshold_centavos BIGINT CHECK (free_shipping_threshold_centavos IS NULL OR free_shipping_threshold_centavos >= 0)`
- `estimated_days_min INTEGER NOT NULL`
- `estimated_days_max INTEGER NOT NULL`
- `is_active BOOLEAN NOT NULL DEFAULT true`
- `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`

#### `public.orders`
| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `order_number` | `TEXT` | `NOT NULL UNIQUE` (e.g., `AUR-20261215-8F4A2C`) |
| `user_id` | `UUID` | Nullable `REFERENCES public.profiles(id) ON DELETE SET NULL` |
| `guest_email` | `TEXT` | Nullable (required when `user_id IS NULL`) |
| `guest_lookup_token_hash` | `TEXT` | SHA-256 hash of guest order lookup token |
| `idempotency_key` | `TEXT` | Nullable `UNIQUE` (prevents duplicate checkout creation) |
| `status` | `public.order_status` | `NOT NULL DEFAULT 'pending_payment'` |
| `payment_status` | `public.payment_status` | `NOT NULL DEFAULT 'unpaid'` |
| `currency` | `TEXT` | `NOT NULL DEFAULT 'PHP' CHECK (currency = 'PHP')` |
| `subtotal_centavos` | `BIGINT` | `NOT NULL CHECK (subtotal_centavos >= 0)` |
| `shipping_fee_centavos` | `BIGINT` | `NOT NULL CHECK (shipping_fee_centavos >= 0)` |
| `discount_centavos` | `BIGINT` | `NOT NULL DEFAULT 0 CHECK (discount_centavos >= 0)` |
| `vat_included_centavos` | `BIGINT` | `NOT NULL DEFAULT 0 CHECK (vat_included_centavos >= 0)` |
| `total_centavos` | `BIGINT` | `NOT NULL CHECK (total_centavos = subtotal_centavos + shipping_fee_centavos - discount_centavos)` |
| `shipping_address_snapshot` | `JSONB` | `NOT NULL` |
| `customer_notes` | `TEXT` | Nullable |
| `courier_name` | `TEXT` | Nullable |
| `tracking_number` | `TEXT` | Nullable |
| `reservation_expires_at` | `TIMESTAMPTZ` | Nullable |
| `paid_at` / `shipped_at` / `delivered_at` / `cancelled_at` | `TIMESTAMPTZ` | Nullable |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

#### `public.order_items`
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE`
- `product_id UUID REFERENCES public.products(id) ON DELETE SET NULL`
- `variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL`
- `product_name_snapshot TEXT NOT NULL`
- `variant_title_snapshot TEXT NOT NULL`
- `sku_snapshot TEXT NOT NULL`
- `image_url_snapshot TEXT`
- `unit_price_centavos BIGINT NOT NULL CHECK (unit_price_centavos >= 0)`
- `quantity INTEGER NOT NULL CHECK (quantity > 0)`
- `line_total_centavos BIGINT NOT NULL CHECK (line_total_centavos = unit_price_centavos * quantity)`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`

#### `public.payments`
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE`
- `provider TEXT NOT NULL DEFAULT 'paymongo'`
- `paymongo_checkout_session_id TEXT UNIQUE`
- `paymongo_payment_intent_id TEXT`
- `paymongo_payment_id TEXT UNIQUE`
- `payment_method_type TEXT` (e.g., `card`, `gcash`, `paymaya`, `qrph`, `grab_pay`, `dob`, `billease`)
- `amount_centavos BIGINT NOT NULL CHECK (amount_centavos >= 100)`
- `currency TEXT NOT NULL DEFAULT 'PHP'`
- `status public.payment_status NOT NULL DEFAULT 'pending'`
- `checkout_url TEXT`
- `failure_code TEXT` / `failure_message TEXT`
- `raw_metadata JSONB NOT NULL DEFAULT '{}'::jsonb` *(never stores card PAN/CVV/expiry)*
- `paid_at` / `expires_at` / `created_at` / `updated_at` `TIMESTAMPTZ`

#### `public.webhook_events`
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `provider TEXT NOT NULL DEFAULT 'paymongo'`
- `event_id TEXT NOT NULL UNIQUE`
- `event_type TEXT NOT NULL`
- `signature_verified BOOLEAN NOT NULL`
- `processing_status public.webhook_processing_status NOT NULL DEFAULT 'received'`
- `payload_json JSONB NOT NULL`
- `error_message TEXT`
- `received_at TIMESTAMPTZ NOT NULL DEFAULT now()`
- `processed_at TIMESTAMPTZ`

### 3.5 Inventory Ledger, Audit & Settings Tables

#### `public.inventory_movements`
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `variant_id UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT`
- `order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL`
- `actor_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL`
- `movement_type public.inventory_movement_type NOT NULL`
- `quantity_delta INTEGER NOT NULL`
- `balance_after INTEGER NOT NULL CHECK (balance_after >= 0)`
- `notes TEXT`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`

#### `public.admin_audit_logs`
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `actor_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT`
- `action TEXT NOT NULL` (e.g., `product.update_price`, `order.mark_shipped`, `inventory.adjust`)
- `entity_type TEXT NOT NULL`
- `entity_id UUID`
- `before_json JSONB`
- `after_json JSONB`
- `ip_address INET`
- `user_agent TEXT`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`

#### `public.store_settings`
- `key TEXT PRIMARY KEY`
- `value_json JSONB NOT NULL`
- `updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL`
- `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`

---

## 4. Atomic Transactional PostgreSQL RPCs & Triggers

All inventory and payment transitions execute inside explicit PostgreSQL functions invoked via the server-side `service_role` client (never directly callable by `anon` or regular `authenticated` users):

| Function | Concurrency & Atomicity Behavior |
| --- | --- |
| `create_order_with_stock_reservation(...)` | Checks `idempotency_key` first. Sorts requested `variant_id`s ascending (deadlock prevention), runs `SELECT ... FROM product_variants WHERE id = ANY(...) FOR UPDATE`, verifies active status and `stock_quantity - reserved_quantity >= qty`, increments `reserved_quantity`, computes authoritative `subtotal_centavos`, `shipping_fee_centavos`, `vat_included_centavos`, and `total_centavos`, inserts `orders` + `order_items` + `inventory_movements` (`'reserve'`), returns order payload. |
| `confirm_order_payment(p_order_id, p_paymongo_payment_id, p_payment_intent_id, p_method, p_paid_centavos)` | Locks `orders` row `FOR UPDATE`. Returns early if already `paid` (idempotent). Verifies `p_paid_centavos = orders.total_centavos`. If order is `pending_payment`: decrements both `stock_quantity` and `reserved_quantity` atomically, logs `'sale'` movement, marks order `paid`, clears user's purchased `cart_items`. If order previously expired/cancelled: checks live stock; if available, decrements `stock_quantity` and confirms; otherwise marks `payment_status = 'requires_manual_refund'`. |
| `release_order_reservation(p_order_id, p_reason)` | Locks order & variant rows `FOR UPDATE`, decrements `reserved_quantity`, logs `'release'` movement, sets `status = 'cancelled'` and `payment_status = 'expired'` (or `'failed'`). |
| `release_expired_reservations()` | Batch-finds `orders WHERE status = 'pending_payment' AND reservation_expires_at < now()` with `FOR UPDATE SKIP LOCKED` and releases each safely. Invoked every 5 minutes by Vercel Cron. |
| `cancel_or_refund_order_and_restock(p_order_id, p_restock, p_actor_id, p_reason)` | Admin-only RPC updating order status to `cancelled`/`refunded`, optionally incrementing `stock_quantity` with `'return'` inventory movement, and recording an `admin_audit_logs` entry atomically. |
| `adjust_variant_inventory(p_variant_id, p_delta, p_actor_id, p_notes)` | Locks variant `FOR UPDATE`, prevents `stock_quantity + p_delta < reserved_quantity`, updates stock, inserts `inventory_movements` (`'manual_adjustment'` / `'restock'`), and writes `admin_audit_logs`. |

### Critical Triggers
1. **`handle_new_auth_user()`** (`AFTER INSERT ON auth.users`): Automatically inserts a matching `public.profiles` row with `role = 'customer'`.
2. **`prevent_profile_role_escalation()`** (`BEFORE UPDATE ON public.profiles`): Rejects any change to `role` unless `auth.role() = 'service_role'` (prevents even an authenticated user with valid profile update permissions from escalating to `admin`).
3. **`set_updated_at()`**: Updates `updated_at = now()` on mutable tables.

---

## 5. Supabase Storage Bucket Architecture

| Bucket | Public Read? | Upload Auth | Max File Size | Allowed MIME Types | Contents |
| --- | --- | --- | --- | --- | --- |
| `product-media` | Yes (CDN cached) | Admin only | 5 MB | `image/webp`, `image/jpeg`, `image/png` | Product gallery photos, category/collection banners |
| `vto-assets` | Yes (CDN cached, CORS enabled for Canvas) | Admin only | 4 MB | `image/png`, `image/webp` | Transparent-background jewelry overlays for Virtual Try-On |
| `vto-models` | Yes (CDN cached, CORS enabled for Canvas) | Admin only | 5 MB | `image/webp`, `image/jpeg`, `image/png` | Curated studio model portraits for VTO Mode 1 |

- **SVG uploads are explicitly disallowed** across all buckets to prevent stored XSS via malicious SVG scripts.
- **CORS configuration**: `vto-assets` and `vto-models` return `Access-Control-Allow-Origin` matching the storefront domain so HTML5 Canvas can render overlays and export snapshots without tainting the canvas (`crossOrigin="anonymous"`).
- **Customer Try-On Photos**: Never uploaded to Supabase Storage by default; processed exclusively in browser RAM.

---

## 6. Row Level Security (RLS) Strategy

### 6.1 Non-Recursive Admin Helper

```sql
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;
```

Using `SECURITY DEFINER` with an explicit `SET search_path = public` allows RLS policies across all tables (including `profiles`) to check admin status safely without infinite policy recursion.

### 6.2 Table-by-Table RLS Matrix

| Table | `anon` (Public) | `authenticated` (Customer) | `admin` (`is_admin()`) | Notes |
| --- | --- | --- | --- | --- |
| `profiles` | Deny | `SELECT`, `UPDATE` own row (`id = auth.uid()`) | `SELECT` all | `role` column guarded by trigger; `INSERT`/`DELETE` via auth cascade only |
| `customer_addresses` | Deny | Full CRUD where `user_id = auth.uid()` | `SELECT` all | PII isolated per owner |
| `categories` | `SELECT` where `is_active = true` | `SELECT` where `is_active = true` | Full CRUD | Public storefront catalog |
| `collections` | `SELECT` where `is_active = true` | `SELECT` where `is_active = true` | Full CRUD | Public storefront catalog |
| `products` | `SELECT` where `status = 'active'` | `SELECT` where `status = 'active'` | Full CRUD | Draft/archived hidden from non-admins |
| `product_collections` | `SELECT` (linked to active product/collection) | Same as anon | Full CRUD | — |
| `product_variants` | `SELECT` where `is_active = true` and parent active | Same as anon | Full CRUD | Direct stock mutation restricted via RPC/admin |
| `product_images` | `SELECT` (parent active) | Same as anon | Full CRUD | — |
| `vto_configs` | `SELECT` where `is_verified = true` (parent active) | Same as anon | Full CRUD | Uncalibrated VTO configs hidden from storefront |
| `vto_preset_models` | `SELECT` where `is_active = true` | Same as anon | Full CRUD | — |
| `cart_items` | Deny | Full CRUD where `user_id = auth.uid()` | `SELECT` all | Guest carts remain in browser localStorage |
| `wishlists` | Deny | Full CRUD where `user_id = auth.uid()` | `SELECT` all | — |
| `shipping_zones` | `SELECT` where `is_active = true` | `SELECT` where `is_active = true` | Full CRUD | Public checkout rate transparency |
| `orders` | Deny (guest lookup via server action verifying token hash) | `SELECT` where `user_id = auth.uid()` | `SELECT`, `UPDATE` (fulfillment fields) | Created & payment-updated solely by server RPC (`service_role`) |
| `order_items` | Deny | `SELECT` where parent `orders.user_id = auth.uid()` | `SELECT` all | Immutable once created by checkout RPC |
| `payments` | Deny | `SELECT` sanitized status via order ownership | `SELECT` all | Written exclusively by `service_role` |
| `webhook_events` | Deny | Deny | `SELECT` (diagnostics) | Written exclusively by `service_role` |
| `inventory_movements` | Deny | Deny | `SELECT` all | Written exclusively by transactional RPCs |
| `admin_audit_logs` | Deny | Deny | `SELECT` all | Append-only via server actions/RPCs; no `UPDATE`/`DELETE` policies |
| `store_settings` | `SELECT` allowlisted public keys only | Same as anon | Full CRUD | Private operational keys filtered out |

### 6.3 Privilege Hardening

- `REVOKE ALL ON FUNCTION public.create_order_with_stock_reservation(...) FROM PUBLIC, anon, authenticated;` (and similarly for `confirm_order_payment`, `release_order_reservation`, `release_expired_reservations`, `cancel_or_refund_order_and_restock`, `adjust_variant_inventory`), granting `EXECUTE` strictly to `service_role`.
- No `service_role` key is ever bundled into client code; `src/lib/supabase/admin.ts` imports `'server-only'` at line 1 so Next.js fails the build immediately if accidentally referenced from a Client Component.
