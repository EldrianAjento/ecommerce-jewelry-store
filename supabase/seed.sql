-- =============================================================================
-- Deterministic Luxury Jewelry Seed Data (Development / Initial Catalog)
-- Philippines / PHP integer centavos
-- =============================================================================

-- Shipping Zones (Philippines)
INSERT INTO public.shipping_zones (code, name, regions_json, flat_rate_centavos, free_shipping_threshold_centavos, estimated_days_min, estimated_days_max)
VALUES
  ('METRO_MANILA', 'Metro Manila (Insured Same/Next-Day)', '["NCR", "Metro Manila"]'::jsonb, 25000, 1500000, 1, 2),
  ('LUZON', 'Greater Luzon (Insured Express)', '["Region I", "Region II", "Region III", "Region IV-A", "Region IV-B", "Region V", "CAR"]'::jsonb, 45000, 2500000, 2, 4),
  ('VISAYAS', 'Visayas (Insured Air Courier)', '["Region VI", "Region VII", "Region VIII"]'::jsonb, 65000, 3500000, 3, 5),
  ('MINDANAO', 'Mindanao (Insured Air Courier)', '["Region IX", "Region X", "Region XI", "Region XII", "Region XIII", "BARMM"]'::jsonb, 75000, 4000000, 4, 6)
ON CONFLICT (code) DO NOTHING;

-- Categories (6 approved luxury categories)
INSERT INTO public.categories (name, slug, description, image_storage_path, display_order)
VALUES
  ('Rings', 'rings', 'Solitaire engagement rings, pavé eternity bands, and sculptural gold signets.', '/images/prod-ring-solitaire.jpg', 1),
  ('Necklaces', 'necklaces', 'South Sea pearl drops, diamond rivières, and heirloom 18K chains.', '/images/prod-necklace-pearl.jpg', 2),
  ('Earrings', 'earrings', 'Sculptural gold hoops, diamond teardrops, and luminous studs.', '/images/prod-earrings-drop.jpg', 3),
  ('Bracelets', 'bracelets', 'Architectural hinged bangles and bezel-set diamond tennis bracelets.', '/images/prod-bracelet-cuff.jpg', 4),
  ('Pendants', 'pendants', 'Hand-engraved celestial medallions and diamond talismans.', '/images/prod-pendant-celeste.jpg', 5),
  ('Watches', 'watches', 'Ultra-thin dress timepieces crafted in brushed champagne gold.', '/images/prod-watch-atelier.jpg', 6)
ON CONFLICT (slug) DO NOTHING;

-- Featured Collections (5 named collections)
INSERT INTO public.collections (name, slug, description, is_featured, display_order)
VALUES
  ('New Arrivals', 'new-arrivals', 'Freshly released atelier creations crafted in solid 18K gold and ethically sourced diamonds.', true, 1),
  ('Everyday Essentials', 'everyday-essentials', 'Effortless, weightless staples designed to layer from morning to evening.', true, 2),
  ('Wedding Collection', 'wedding-collection', 'GIA-certified diamond solitaires and hand-finished eternity bands built for generations.', true, 3),
  ('Luxury Collection', 'luxury-collection', 'High-jewelry statement pieces showcasing rare Philippine Golden South Sea pearls and VVS diamonds.', true, 4),
  ('Gift Collection', 'gift-collection', 'Meaningful keepsakes presented in signature ivory suede travel cases.', true, 5)
ON CONFLICT (slug) DO NOTHING;

-- Sample Welcome Coupon (server-validated at checkout)
INSERT INTO public.coupons (code, description, discount_type, discount_value, min_order_centavos, max_discount_centavos, usage_limit, is_active)
VALUES
  ('ATELIER10', '10% private welcome privilege (up to ₱10,000 off orders ₱15,000+)', 'percent', 10, 1500000, 1000000, 500, true),
  ('MANILA2500', '₱2,500 off fine jewelry orders ₱30,000+', 'fixed_centavos', 250000, 3000000, NULL, 250, true)
ON CONFLICT (code) DO NOTHING;

-- VTO Preset Studio Models
INSERT INTO public.vto_preset_models (name, jewelry_type, image_storage_path, thumbnail_storage_path, skin_tone_label, precomputed_anchors_json, display_order)
VALUES
  ('Clara — Ivory Studio', 'earring', '/images/vto-model-face-1.jpg', '/images/vto-model-face-1.jpg', 'Fair Warm', '{"leftEar":{"x":0.335,"y":0.495},"rightEar":{"x":0.665,"y":0.495},"faceWidth":0.33}'::jsonb, 1),
  ('Isabela — Golden Morena', 'earring', '/images/vto-model-face-2.jpg', '/images/vto-model-face-2.jpg', 'Golden Morena', '{"leftEar":{"x":0.34,"y":0.495},"rightEar":{"x":0.66,"y":0.495},"faceWidth":0.32}'::jsonb, 2),
  ('Clara — Collarbone', 'necklace', '/images/vto-model-face-1.jpg', '/images/vto-model-face-1.jpg', 'Fair Warm', '{"neckCenter":{"x":0.5,"y":0.74},"shoulderWidth":0.48}'::jsonb, 1),
  ('Isabela — Collarbone', 'necklace', '/images/vto-model-face-2.jpg', '/images/vto-model-face-2.jpg', 'Golden Morena', '{"neckCenter":{"x":0.5,"y":0.74},"shoulderWidth":0.48}'::jsonb, 2),
  ('Atelier Hand Portrait', 'ring', '/images/vto-model-hand.jpg', '/images/vto-model-hand.jpg', 'Warm Neutral', '{"ring":{"x":0.405,"y":0.485,"angleDeg":-8,"width":0.068},"middle":{"x":0.49,"y":0.455,"angleDeg":-2,"width":0.072},"index":{"x":0.575,"y":0.48,"angleDeg":7,"width":0.07},"pinky":{"x":0.325,"y":0.555,"angleDeg":-16,"width":0.058}}'::jsonb, 1),
  ('Atelier Wrist Portrait', 'bracelet', '/images/vto-model-wrist.jpg', '/images/vto-model-wrist.jpg', 'Warm Neutral', '{"wrist":{"x":0.48,"y":0.56,"angleDeg":-12,"width":0.23}}'::jsonb, 1)
ON CONFLICT DO NOTHING;

-- Store Public Settings
INSERT INTO public.store_settings (key, value_json, is_public)
VALUES
  ('brand', '{"name":"Aurelia Atelier","tagline":"Timeless Fine Jewelry, Crafted for Manila & Beyond","currency":"PHP","supportEmail":"concierge@aurelia-atelier.ph","phone":"+63 2 8888 0194","address":"Greenbelt 5, Ayala Center, Makati City, Metro Manila"}'::jsonb, true)
ON CONFLICT (key) DO NOTHING;
