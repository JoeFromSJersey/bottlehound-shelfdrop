-- Allow shelf drops without a numeric price (shown as "Price in store" in the app).

alter table public.drops
  alter column price_cents drop default;

alter table public.drops
  alter column price_cents drop not null;

alter table public.drops
  drop constraint if exists drops_price_cents_check;

alter table public.drops
  add constraint drops_price_cents_check
  check (price_cents is null or price_cents > 0);