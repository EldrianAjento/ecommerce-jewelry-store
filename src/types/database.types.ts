/**
 * Supabase PostgreSQL TypeScript Definitions
 * Aligned with `supabase/migrations/20261215000001_initial_schema.sql`
 * and `20261215000002_rls_and_rpcs.sql`.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type GenericTable = {
  Row: Record<string, unknown>;
  Insert: Record<string, unknown>;
  Update: Record<string, unknown>;
  Relationships: [];
};

export interface Database {
  public: {
    Tables: {
      profiles: GenericTable;
      customer_addresses: GenericTable;
      categories: GenericTable;
      collections: GenericTable;
      products: GenericTable;
      product_collections: GenericTable;
      product_variants: GenericTable;
      product_images: GenericTable;
      vto_configs: GenericTable;
      vto_preset_models: GenericTable;
      reviews: GenericTable;
      cart_items: GenericTable;
      wishlists: GenericTable;
      coupons: GenericTable;
      shipping_zones: GenericTable;
      orders: GenericTable;
      order_items: GenericTable;
      payments: GenericTable;
      webhook_events: GenericTable;
      inventory_movements: GenericTable;
      notifications: GenericTable;
      newsletter_subscribers: GenericTable;
      admin_audit_logs: GenericTable;
      store_settings: GenericTable;
    };
    Views: Record<string, never>;
    Functions: {
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      create_order_with_stock_reservation: {
        Args: Record<string, unknown>;
        Returns: Array<{
          order_id: string;
          order_number: string;
          subtotal_centavos: number;
          shipping_fee_centavos: number;
          discount_centavos: number;
          vat_included_centavos: number;
          total_centavos: number;
        }>;
      };
      confirm_order_payment: {
        Args: Record<string, unknown>;
        Returns: string;
      };
      release_order_reservation: {
        Args: Record<string, unknown>;
        Returns: boolean;
      };
      release_expired_reservations: {
        Args: Record<string, never>;
        Returns: number;
      };
      adjust_variant_inventory: {
        Args: Record<string, unknown>;
        Returns: number;
      };
    };
    Enums: {
      user_role: "customer" | "admin";
      jewelry_type: "earring" | "necklace" | "ring" | "bracelet" | "pendant" | "watch" | "other";
      product_status: "draft" | "active" | "archived";
      order_status: "pending_payment" | "paid" | "processing" | "shipped" | "delivered" | "cancelled" | "refunded";
      payment_status: "unpaid" | "pending" | "paid" | "failed" | "expired" | "refunded" | "partially_refunded" | "requires_manual_refund";
      inventory_movement_type: "reserve" | "release" | "sale" | "restock" | "manual_adjustment" | "return";
      webhook_processing_status: "received" | "processed" | "ignored" | "failed";
      coupon_discount_type: "percent" | "fixed_centavos";
    };
    CompositeTypes: Record<string, never>;
  };
}
