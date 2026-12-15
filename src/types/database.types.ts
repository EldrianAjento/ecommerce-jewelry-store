/**
 * Supabase Database TypeScript Definitions
 *
 * Placeholder schema structure for Phase 1 foundation setup.
 * Regenerate via `supabase gen types typescript --local > src/types/database.types.ts`
 * immediately after applying Phase 2 database migrations.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: Record<string, never>;
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
