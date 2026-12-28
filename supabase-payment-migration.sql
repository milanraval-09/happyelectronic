-- ============================================================================
-- HAPPY ELECTRONICS — DIRECT UPI QR + COD PAYMENT MIGRATION
-- ============================================================================
-- HOW TO RUN (takes 10 seconds, keeps all your existing products & orders safe):
-- 1. Open Supabase -> Left sidebar -> "SQL Editor"
-- 2. Click "+ New query"
-- 3. Paste this ENTIRE script and click "Run"
--
-- SECURITY:
-- - Existing RLS policies already protect `store_settings` (public read,
--   admin-only write) and `orders` (public insert-only, admin-only read/update).
-- ============================================================================

-- 1. Payment settings columns on public.store_settings
alter table public.store_settings
  add column if not exists upi_id text default '',
  add column if not exists upi_payee_name text default 'Happy Electronics',
  add column if not exists upi_qr_url text default '',
  add column if not exists payment_instructions text default '',
  add column if not exists enable_upi boolean not null default true,
  add column if not exists enable_cod boolean not null default true;

-- 2. Payment tracking columns on public.orders
alter table public.orders
  add column if not exists payment_method text default 'COD / Pay at Store',
  add column if not exists payment_status text default 'Unpaid',
  add column if not exists utr_number text default '';

-- 3. Optional safety check: refresh PostgREST schema cache
notify pgrst, 'reload schema';
