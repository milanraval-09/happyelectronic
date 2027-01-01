-- ============================================================================
-- HAPPY ELECTRONICS — AMAZON-LEVEL SECURITY & FEATURES UPGRADE (IDEMPOTENT)
-- ============================================================================
-- HOW TO RUN:
-- 1. Open Supabase -> Left sidebar -> "SQL Editor"
-- 2. Click "+ New query"
-- 3. Paste this ENTIRE script and click "Run"
--
-- WHAT THIS ADDS (zero data loss — keeps all existing products/orders safe!):
-- 1. Server-side `place_order(...)` RPC: reads REAL prices from DB (blocks price
--    tampering!), validates stock & UTR, atomically decrements product stock.
-- 2. Secure `track_order(order_id, phone)` RPC: requires BOTH Order ID + phone
--    match so nobody can peek at other customers' orders.
-- 3. Verified Customer Accounts: `user_id` on `orders`, `get_my_orders()` RPC,
--    and `public.wishlists` table with owner-only RLS.
-- 4. Order tracking timeline (`tracking_status`, `tracking_history`).
-- 5. Hardened `orders` RLS policies (customers can ONLY read their own orders;
--    Admin has full control).
-- ============================================================================

-- 1. Ensure payment + tracking + customer ownership columns exist on `orders`
alter table public.orders
  add column if not exists payment_method text default 'COD / Pay at Store',
  add column if not exists payment_status text default 'Unpaid',
  add column if not exists utr_number text default '',
  add column if not exists user_id uuid references auth.users(id) on delete set null,
  add column if not exists tracking_status text default 'Order Placed',
  add column if not exists tracking_history jsonb not null default '[]'::jsonb;

-- 2. Ensure payment columns exist on `store_settings`
alter table public.store_settings
  add column if not exists upi_id text default '',
  add column if not exists upi_payee_name text default 'Happy Electronics',
  add column if not exists upi_qr_url text default '',
  add column if not exists payment_instructions text default '',
  add column if not exists enable_upi boolean not null default true,
  add column if not exists enable_cod boolean not null default true;

-- 3. Wishlists table (strictly private per signed-in customer)
create table if not exists public.wishlists (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id text not null references public.products(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (user_id, product_id)
);

alter table public.wishlists enable row level security;

drop policy if exists "Users read own wishlist" on public.wishlists;
create policy "Users read own wishlist" on public.wishlists
  for select using (auth.uid() = user_id);

drop policy if exists "Users add own wishlist" on public.wishlists;
create policy "Users add own wishlist" on public.wishlists
  for insert with check (auth.uid() = user_id);

drop policy if exists "Users delete own wishlist" on public.wishlists;
create policy "Users delete own wishlist" on public.wishlists
  for delete using (auth.uid() = user_id);

-- 4. Update `orders` RLS (signed-in customer can read ONLY their own orders;
--    direct unverified public INSERT is replaced by secure `place_order` RPC!)
drop policy if exists "Public submit order" on public.orders;
drop policy if exists "Customers read own orders" on public.orders;
create policy "Customers read own orders" on public.orders
  for select using (auth.uid() is not null and auth.uid() = user_id);

-- 5. Helper to verify Admin inside RPCs without exposing admin email in public JS
--    Also harden `is_happy_admin()` search_path to prevent schema hijacking.
do $$
begin
  if exists (select 1 from pg_proc where proname = 'is_happy_admin' and pronamespace = 'public'::regnamespace) then
    execute 'alter function public.is_happy_admin() set search_path = public';
  end if;
end $$;

create or replace function public.am_i_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_happy_admin();
$$;

revoke all on function public.am_i_admin() from public;
grant execute on function public.am_i_admin() to anon, authenticated;

-- 5b. Lock Storage bucket to raster images only (max 5 MB)
update storage.buckets
   set file_size_limit = 5242880,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
 where id = 'product-images';

-- 5c. Prevent unsafe QR image URLs in store_settings (enforced on all new writes)
do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'store_settings_upi_qr_url_safe'
       and conrelid = 'public.store_settings'::regclass
  ) then
    alter table public.store_settings
      add constraint store_settings_upi_qr_url_safe
      check (
        upi_qr_url = ''
        or upi_qr_url ~* '^https://'
        or upi_qr_url ~* '^assets/[a-z0-9/_.-]+$'
      ) not valid;
  end if;
end $$;

-- 6. ATOMIC SERVER-SIDE `place_order` RPC (Anti-Tampering + Auto Stock Minus)
create or replace function public.place_order(
  p_items jsonb,
  p_customer jsonb,
  p_preference text default 'Store Pickup',
  p_payment_method text default 'Pay at Store',
  p_utr_number text default '',
  p_note text default '',
  p_message text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_phone text;
  v_phone_digits text;
  v_address text;
  v_pref text;
  v_pay_method text;
  v_pay_status text;
  v_utr text;
  v_note text;
  v_order_id text;
  v_now timestamptz := now();
  v_elem jsonb;
  v_prod record;
  v_qty integer;
  v_verified_items jsonb := '[]'::jsonb;
  v_priced_subtotal numeric := 0;
  v_mrp_total numeric := 0;
  v_savings numeric := 0;
  v_priced_units integer := 0;
  v_request_units integer := 0;
  v_total_units integer := 0;
  v_totals jsonb;
  v_status text;
  v_tracking_status text := 'Order Placed';
  v_history jsonb;
  v_uid uuid := auth.uid();
begin
  -- Validate customer input
  v_name := trim(coalesce(p_customer->>'name', ''));
  v_phone := trim(coalesce(p_customer->>'phone', ''));
  v_phone_digits := regexp_replace(v_phone, '[^0-9]', '', 'g');
  v_address := trim(coalesce(p_customer->>'address', ''));
  v_pref := case when trim(coalesce(p_preference, '')) = 'Home Delivery' then 'Home Delivery' else 'Store Pickup' end;
  v_pay_method := left(trim(coalesce(p_payment_method, 'Pay at Store')), 60);
  v_utr := regexp_replace(coalesce(p_utr_number, ''), '\s+', '', 'g');
  v_note := left(trim(coalesce(p_note, '')), 500);

  if length(v_name) < 1 or length(v_name) > 120 then
    raise exception 'Please enter a valid customer name.';
  end if;
  if length(v_phone_digits) < 10 or length(v_phone_digits) > 15 then
    raise exception 'Please enter a valid phone number (at least 10 digits).';
  end if;
  if v_pref = 'Home Delivery' and length(v_address) < 3 then
    raise exception 'Please enter your delivery address for Home Delivery.';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your cart is empty.';
  end if;
  if jsonb_array_length(p_items) > 50 then
    raise exception 'Too many items in one order (max 50).';
  end if;

  -- Basic anti-spam rate limit: max 5 orders per phone in 10 minutes
  if (
    select count(*)
      from public.orders
     where created_at > (v_now - interval '10 minutes')
       and right(regexp_replace(coalesce(customer->>'phone', ''), '[^0-9]', '', 'g'), 10) = right(v_phone_digits, 10)
  ) >= 5 then
    raise exception 'Too many orders submitted recently from this phone number. Please wait a few minutes.';
  end if;

  -- Global burst guard: max 40 orders per 10 minutes
  if (
    select count(*)
      from public.orders
     where created_at > (v_now - interval '10 minutes')
  ) >= 40 then
    raise exception 'Store is receiving many orders right now. Please try again in a minute.';
  end if;

  -- Lock & validate every item directly against `public.products` (real server prices!)
  for v_elem in select * from jsonb_array_elements(p_items) loop
    v_qty := greatest(0, floor(coalesce((v_elem->>'qty')::numeric, 0))::integer);
    if v_qty <= 0 or v_qty > 99 then
      raise exception 'Invalid quantity in cart.';
    end if;

    select id, name, price, mrp, stock
      into v_prod
      from public.products
     where id = (v_elem->>'id')
     for update;

    if not found then
      raise exception 'One or more products are no longer available.';
    end if;

    if v_prod.stock < v_qty then
      raise exception 'Insufficient stock for "%". Only % left.', v_prod.name, v_prod.stock;
    end if;

    -- Atomically decrement stock
    update public.products
       set stock = stock - v_qty,
           updated_at = v_now
     where id = v_prod.id;

    v_total_units := v_total_units + v_qty;
    if v_prod.price is not null and v_prod.price > 0 then
      v_priced_subtotal := v_priced_subtotal + (v_prod.price * v_qty);
      v_priced_units := v_priced_units + v_qty;
      if v_prod.mrp is not null and v_prod.mrp > v_prod.price then
        v_mrp_total := v_mrp_total + (v_prod.mrp * v_qty);
        v_savings := v_savings + ((v_prod.mrp - v_prod.price) * v_qty);
      else
        v_mrp_total := v_mrp_total + (v_prod.price * v_qty);
      end if;
    else
      v_request_units := v_request_units + v_qty;
    end if;

    v_verified_items := v_verified_items || jsonb_build_array(
      jsonb_build_object(
        'id', v_prod.id,
        'name', v_prod.name,
        'qty', v_qty,
        'price', case when v_prod.price is not null and v_prod.price > 0 then v_prod.price else null end
      )
    );
  end loop;

  -- Server-enforced payment status & optional UTR verification
  if v_pay_method = 'Direct UPI QR' then
    if v_priced_units > 0 and v_request_units = 0 and v_priced_subtotal > 0 then
      if v_utr <> '' and v_utr !~ '^[0-9]{12}$' then
        raise exception 'If entering a UTR number, please enter all 12 digits (or leave it blank).';
      end if;
      v_pay_status := 'Pending Verification';
      v_status := 'Payment Pending Verification';
    else
      v_pay_status := 'Awaiting Final Price';
      v_status := 'New Order';
      v_utr := '';
    end if;
  elsif v_pref = 'Home Delivery' then
    v_pay_method := 'Cash on Delivery (COD)';
    v_pay_status := 'COD Pending';
    v_status := 'New Order';
    v_utr := '';
  else
    v_pay_method := 'Pay at Store';
    v_pay_status := 'Unpaid (Pay at Store)';
    v_status := 'New Order';
    v_utr := '';
  end if;

  v_totals := jsonb_build_object(
    'pricedSubtotal', v_priced_subtotal,
    'mrpTotal', v_mrp_total,
    'savings', v_savings,
    'pricedUnits', v_priced_units,
    'requestUnits', v_request_units,
    'totalUnits', v_total_units
  );

  v_order_id := 'HE-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
  v_history := jsonb_build_array(
    jsonb_build_object('status', 'Order Placed', 'at', v_now)
  );

  insert into public.orders (
    id, status, items, totals, customer, preference, note, message,
    payment_method, payment_status, utr_number, user_id,
    tracking_status, tracking_history, created_at
  ) values (
    v_order_id, v_status, v_verified_items, v_totals,
    jsonb_build_object('name', v_name, 'phone', v_phone, 'address', left(v_address, 400)),
    v_pref, v_note, left(coalesce(p_message, ''), 4000),
    v_pay_method, v_pay_status, v_utr, v_uid,
    v_tracking_status, v_history, v_now
  );

  return jsonb_build_object(
    'id', v_order_id,
    'status', v_status,
    'trackingStatus', v_tracking_status,
    'trackingHistory', v_history,
    'paymentMethod', v_pay_method,
    'paymentStatus', v_pay_status,
    'utrNumber', v_utr,
    'items', v_verified_items,
    'totals', v_totals,
    'preference', v_pref,
    'createdAt', v_now
  );
end;
$$;

revoke all on function public.place_order(jsonb, jsonb, text, text, text, text, text) from public;
grant execute on function public.place_order(jsonb, jsonb, text, text, text, text, text) to anon, authenticated;

-- 7. SECURE `track_order` RPC (Requires BOTH Order ID + Phone Match!)
create or replace function public.track_order(p_order_id text, p_phone text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id text := upper(trim(coalesce(p_order_id, '')));
  v_phone text := right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10);
  v_ord record;
  v_ord_phone text;
begin
  if length(v_id) < 4 or length(v_phone) < 10 then
    return null;
  end if;

  select * into v_ord
    from public.orders
   where upper(id) = v_id
   limit 1;

  if not found then
    return null;
  end if;

  v_ord_phone := right(regexp_replace(coalesce(v_ord.customer->>'phone', ''), '[^0-9]', '', 'g'), 10);
  if v_ord_phone <> v_phone then
    return null;
  end if;

  return jsonb_build_object(
    'id', v_ord.id,
    'status', v_ord.status,
    'trackingStatus', coalesce(v_ord.tracking_status, 'Order Placed'),
    'trackingHistory', coalesce(v_ord.tracking_history, '[]'::jsonb),
    'paymentMethod', coalesce(v_ord.payment_method, 'COD / Pay at Store'),
    'paymentStatus', coalesce(v_ord.payment_status, 'Unpaid'),
    'utrNumber', coalesce(v_ord.utr_number, ''),
    'items', v_ord.items,
    'totals', v_ord.totals,
    'preference', v_ord.preference,
    'customerName', coalesce(v_ord.customer->>'name', 'Customer'),
    'createdAt', v_ord.created_at
  );
end;
$$;

revoke all on function public.track_order(text, text) from public;
grant execute on function public.track_order(text, text) to anon, authenticated;

-- 8. Signed-in Customer's Own Orders RPC
create or replace function public.get_my_orders()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', o.id,
        'status', o.status,
        'trackingStatus', coalesce(o.tracking_status, 'Order Placed'),
        'trackingHistory', coalesce(o.tracking_history, '[]'::jsonb),
        'paymentMethod', coalesce(o.payment_method, 'COD / Pay at Store'),
        'paymentStatus', coalesce(o.payment_status, 'Unpaid'),
        'utrNumber', coalesce(o.utr_number, ''),
        'items', o.items,
        'totals', o.totals,
        'customer', o.customer,
        'preference', o.preference,
        'note', o.note,
        'createdAt', o.created_at
      ) order by o.created_at desc
    ),
    '[]'::jsonb
  )
  from public.orders o
  where auth.uid() is not null and o.user_id = auth.uid();
$$;

revoke all on function public.get_my_orders() from public;
grant execute on function public.get_my_orders() to authenticated;

-- 9. Refresh schema cache
notify pgrst, 'reload schema';
