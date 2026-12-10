-- Cars / Fleet Table
create table if not exists cars (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  brand text not null,
  category text not null, -- e.g. Hypercar, Grand Tourer, Track Coupe, Luxury SUV
  daily_rate numeric(10, 2) not null,
  security_deposit numeric(10, 2) not null default 0,
  horsepower int,
  zero_to_hundred text,
  top_speed text,
  transmission text,
  status text not null default 'available', -- available | reserved | maintenance
  hero_image text,
  gallery jsonb default '[]'::jsonb,
  model_3d_url text,
  featured boolean default false,
  created_at timestamptz default now()
);

-- Bookings Table
create table if not exists bookings (
  id uuid primary key default gen_random_uuid(),
  car_id uuid not null references cars(id) on delete cascade,
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  pickup_location text not null,
  dropoff_location text not null,
  start_date timestamptz not null,
  end_date timestamptz not null,
  total_days int not null check (total_days > 0),
  total_amount numeric(10, 2) not null,
  status text not null default 'pending', -- pending | confirmed | active | completed | cancelled
  notes text,
  created_at timestamptz default now()
);

-- Inquiries / Concierge Table
create table if not exists inquiries (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null,
  phone text,
  car_id uuid references cars(id) on delete set null,
  message text not null,
  created_at timestamptz default now()
);

-- Sample Luxury Fleet Data
insert into cars (
  slug, name, brand, category, daily_rate, security_deposit,
  horsepower, zero_to_hundred, top_speed, transmission, status, featured
) values
(
  'bugatti-chiron-super-sport',
  'Chiron Super Sport',
  'Bugatti',
  'Hypercar',
  4500.00,
  10000.00,
  1578,
  '2.4s',
  '440 km/h',
  '7-Speed Dual-Clutch',
  'available',
  true
),
(
  'bentley-continental-gt-speed',
  'Continental GT Speed',
  'Bentley',
  'Grand Tourer',
  1650.00,
  4000.00,
  650,
  '3.6s',
  '335 km/h',
  '8-Speed Dual-Clutch',
  'available',
  true
),
(
  'porsche-911-gt3-rs',
  '911 GT3 RS Weissach',
  'Porsche',
  'Track Coupe',
  1850.00,
  5000.00,
  518,
  '3.2s',
  '296 km/h',
  '7-Speed PDK',
  'available',
  true
)
on conflict (slug) do nothing;