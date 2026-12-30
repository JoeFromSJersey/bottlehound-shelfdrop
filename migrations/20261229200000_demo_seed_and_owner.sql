-- Owner id is enforced in the ShelfDrop API (service_role). Drop auth.uid FK for app-managed owners.
alter table public.stores drop constraint if exists stores_owner_id_fkey;

insert into public.stores (
  id,
  owner_id,
  name,
  slug,
  city,
  state,
  address,
  hours,
  accent_color,
  is_demo
) values (
  'a1111111-1111-4111-8111-111111111111',
  'demo-owner',
  'Pine Barrens Spirits Co.',
  'pine-barrens-spirits',
  'Medford',
  'NJ',
  '12 Oak Lane, Medford, NJ 08055',
  'Mon-Sat 10am-8pm · Sun 11am-6pm',
  '#D98A2B',
  true
) on conflict (slug) do update set
  name = excluded.name,
  city = excluded.city,
  state = excluded.state,
  address = excluded.address,
  hours = excluded.hours,
  accent_color = excluded.accent_color,
  is_demo = true,
  updated_at = now();

insert into public.drops (
  id,
  store_id,
  bottle_name,
  distillery,
  style,
  proof,
  age_statement,
  price_cents,
  status
) values
  ('b1111111-1111-4111-8111-111111111101', 'a1111111-1111-4111-8111-111111111111', 'Pine Barrens Single Barrel Bourbon', 'Pine Barrens Distilling', 'Bourbon', '96.4', '6 Year', 6499, 'in_stock'),
  ('b1111111-1111-4111-8111-111111111102', 'a1111111-1111-4111-8111-111111111111', 'South Jersey Rye Reserve 8 Yr', 'Coastal Stillworks', 'Rye', '94', '8 Year', 7299, 'in_stock'),
  ('b1111111-1111-4111-8111-111111111103', 'a1111111-1111-4111-8111-111111111111', 'Copper Still Cask Strength', 'Iron Forge Spirits', 'Bourbon', '118.2', 'NAS', 8999, 'low_stock'),
  ('b1111111-1111-4111-8111-111111111104', 'a1111111-1111-4111-8111-111111111111', 'Delaware Valley Wheated Bourbon', 'Valley Creek Mash Co.', 'Wheated Bourbon', '90', '5 Year', 5499, 'low_stock'),
  ('b1111111-1111-4111-8111-111111111105', 'a1111111-1111-4111-8111-111111111111', 'Cedar Creek Bottled-in-Bond', 'Cedar Creek Distillery', 'Bottled-in-Bond Bourbon', '100', '4 Year', 4299, 'sold_out'),
  ('b1111111-1111-4111-8111-111111111106', 'a1111111-1111-4111-8111-111111111111', 'Pinelands Peated Single Malt', 'Barrens Smokehouse', 'Single Malt', '92', '3 Year', 7999, 'in_stock')
on conflict (id) do nothing;