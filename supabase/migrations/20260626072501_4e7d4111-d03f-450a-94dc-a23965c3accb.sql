
-- =========================================================
-- ROLES
-- =========================================================
create type public.app_role as enum ('admin', 'customer');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create policy "Users can read own roles" on public.user_roles
  for select to authenticated using (auth.uid() = user_id);
create policy "Admins manage roles" on public.user_roles
  for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- =========================================================
-- PROFILES
-- =========================================================
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create policy "Profiles are viewable by owner" on public.profiles
  for select to authenticated using (auth.uid() = id or public.has_role(auth.uid(),'admin'));
create policy "Users insert own profile" on public.profiles
  for insert to authenticated with check (auth.uid() = id);
create policy "Users update own profile" on public.profiles
  for update to authenticated using (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'), new.raw_user_meta_data->>'avatar_url')
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'customer') on conflict do nothing;
  return new;
end;$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- updated_at helper
create or replace function public.tg_set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;$$;

create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.tg_set_updated_at();

-- =========================================================
-- COLLECTIONS
-- =========================================================
create table public.collections (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  image_url text,
  is_featured boolean not null default false,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.collections to anon, authenticated;
grant insert, update, delete on public.collections to authenticated;
grant all on public.collections to service_role;
alter table public.collections enable row level security;

create policy "Public read active collections" on public.collections
  for select to anon, authenticated using (is_active or public.has_role(auth.uid(),'admin'));
create policy "Admins manage collections" on public.collections
  for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create trigger trg_collections_updated before update on public.collections
  for each row execute function public.tg_set_updated_at();

-- =========================================================
-- PRODUCTS
-- =========================================================
create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  short_description text,
  price_cents int not null check (price_cents >= 0),
  compare_at_cents int check (compare_at_cents is null or compare_at_cents >= 0),
  currency text not null default 'INR',
  collection_id uuid references public.collections(id) on delete set null,
  sku text,
  material text,
  care text,
  is_active boolean not null default true,
  is_featured boolean not null default false,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.products (collection_id);
create index on public.products (is_active);
create index on public.products (is_featured);
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant all on public.products to service_role;
alter table public.products enable row level security;

create policy "Public read active products" on public.products
  for select to anon, authenticated using (is_active or public.has_role(auth.uid(),'admin'));
create policy "Admins manage products" on public.products
  for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create trigger trg_products_updated before update on public.products
  for each row execute function public.tg_set_updated_at();

-- =========================================================
-- PRODUCT IMAGES
-- =========================================================
create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  url text not null,
  alt text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.product_images (product_id);
grant select on public.product_images to anon, authenticated;
grant insert, update, delete on public.product_images to authenticated;
grant all on public.product_images to service_role;
alter table public.product_images enable row level security;

create policy "Public read product images" on public.product_images
  for select to anon, authenticated using (true);
create policy "Admins manage product images" on public.product_images
  for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- =========================================================
-- VARIANTS / INVENTORY
-- =========================================================
create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  size text,
  color text,
  sku text,
  price_cents int,
  stock int not null default 0 check (stock >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.product_variants (product_id);
grant select on public.product_variants to anon, authenticated;
grant insert, update, delete on public.product_variants to authenticated;
grant all on public.product_variants to service_role;
alter table public.product_variants enable row level security;

create policy "Public read variants" on public.product_variants
  for select to anon, authenticated using (is_active or public.has_role(auth.uid(),'admin'));
create policy "Admins manage variants" on public.product_variants
  for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create trigger trg_variants_updated before update on public.product_variants
  for each row execute function public.tg_set_updated_at();

-- =========================================================
-- CART
-- =========================================================
create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete set null,
  quantity int not null default 1 check (quantity > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, product_id, variant_id)
);
create index on public.cart_items (user_id);
grant select, insert, update, delete on public.cart_items to authenticated;
grant all on public.cart_items to service_role;
alter table public.cart_items enable row level security;

create policy "Users manage own cart" on public.cart_items
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create trigger trg_cart_updated before update on public.cart_items
  for each row execute function public.tg_set_updated_at();

-- =========================================================
-- WISHLIST
-- =========================================================
create table public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);
create index on public.wishlist_items (user_id);
grant select, insert, update, delete on public.wishlist_items to authenticated;
grant all on public.wishlist_items to service_role;
alter table public.wishlist_items enable row level security;

create policy "Users manage own wishlist" on public.wishlist_items
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- =========================================================
-- ADDRESSES
-- =========================================================
create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null,
  phone text not null,
  line1 text not null,
  line2 text,
  city text not null,
  state text not null,
  postal_code text not null,
  country text not null default 'IN',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.addresses (user_id);
grant select, insert, update, delete on public.addresses to authenticated;
grant all on public.addresses to service_role;
alter table public.addresses enable row level security;

create policy "Users manage own addresses" on public.addresses
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Admins read addresses" on public.addresses
  for select to authenticated using (public.has_role(auth.uid(),'admin'));

create trigger trg_addresses_updated before update on public.addresses
  for each row execute function public.tg_set_updated_at();

-- =========================================================
-- COUPONS
-- =========================================================
create type public.discount_type as enum ('percent','fixed');

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  discount_type public.discount_type not null,
  discount_value int not null check (discount_value > 0),
  min_subtotal_cents int not null default 0,
  max_uses int,
  used_count int not null default 0,
  starts_at timestamptz,
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select on public.coupons to authenticated;
grant insert, update, delete on public.coupons to authenticated;
grant all on public.coupons to service_role;
alter table public.coupons enable row level security;

create policy "Authenticated read active coupons" on public.coupons
  for select to authenticated using (is_active or public.has_role(auth.uid(),'admin'));
create policy "Admins manage coupons" on public.coupons
  for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- =========================================================
-- ORDERS
-- =========================================================
create type public.order_status as enum ('pending','paid','fulfilled','shipped','delivered','cancelled','refunded');

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('CAV-' || to_char(now(),'YYMMDD') || '-' || substr(replace(gen_random_uuid()::text,'-',''),1,6)),
  user_id uuid not null references auth.users(id) on delete restrict,
  status public.order_status not null default 'pending',
  subtotal_cents int not null,
  discount_cents int not null default 0,
  shipping_cents int not null default 0,
  tax_cents int not null default 0,
  total_cents int not null,
  currency text not null default 'INR',
  coupon_code text,
  shipping_address jsonb not null,
  billing_address jsonb,
  razorpay_order_id text,
  razorpay_payment_id text,
  razorpay_signature text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.orders (user_id);
create index on public.orders (status);
grant select, insert, update on public.orders to authenticated;
grant all on public.orders to service_role;
alter table public.orders enable row level security;

create policy "Users read own orders" on public.orders
  for select to authenticated using (auth.uid() = user_id or public.has_role(auth.uid(),'admin'));
create policy "Users create own orders" on public.orders
  for insert to authenticated with check (auth.uid() = user_id);
create policy "Admins update orders" on public.orders
  for update to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create trigger trg_orders_updated before update on public.orders
  for each row execute function public.tg_set_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  product_name text not null,
  variant_label text,
  unit_price_cents int not null,
  quantity int not null check (quantity > 0),
  image_url text
);
create index on public.order_items (order_id);
grant select, insert on public.order_items to authenticated;
grant all on public.order_items to service_role;
alter table public.order_items enable row level security;

create policy "Read items of own orders" on public.order_items
  for select to authenticated using (
    exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.has_role(auth.uid(),'admin')))
  );
create policy "Insert items for own orders" on public.order_items
  for insert to authenticated with check (
    exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid())
  );

-- =========================================================
-- HOMEPAGE CMS
-- =========================================================
create table public.homepage_blocks (
  id uuid primary key default gen_random_uuid(),
  block_type text not null, -- 'hero','banner','featured_collection','featured_products','editorial'
  title text,
  subtitle text,
  cta_label text,
  cta_href text,
  image_url text,
  data jsonb not null default '{}',
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.homepage_blocks to anon, authenticated;
grant insert, update, delete on public.homepage_blocks to authenticated;
grant all on public.homepage_blocks to service_role;
alter table public.homepage_blocks enable row level security;

create policy "Public read active blocks" on public.homepage_blocks
  for select to anon, authenticated using (is_active or public.has_role(auth.uid(),'admin'));
create policy "Admins manage homepage" on public.homepage_blocks
  for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create trigger trg_homepage_updated before update on public.homepage_blocks
  for each row execute function public.tg_set_updated_at();

-- =========================================================
-- SITE SETTINGS (singleton key/value)
-- =========================================================
create table public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
grant select on public.site_settings to anon, authenticated;
grant insert, update, delete on public.site_settings to authenticated;
grant all on public.site_settings to service_role;
alter table public.site_settings enable row level security;

create policy "Public read settings" on public.site_settings
  for select to anon, authenticated using (true);
create policy "Admins manage settings" on public.site_settings
  for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
