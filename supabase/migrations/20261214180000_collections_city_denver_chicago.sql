-- HOP-11: allow Denver/Boulder and Chicago on collections.city.
-- Applied to Supabase project ksvseupwapqaczamzgyo on Dec 14, 2026 (migration collections_city_denver_chicago).
-- Apply after 20261103180000_collections_city_new_regions.sql.

alter table public.collections drop constraint if exists collections_city_check;

alter table public.collections
  add constraint collections_city_check
  check (city in ('seattle', 'eastside', 'la', 'sf', 'eastbay', 'peninsula', 'northbay', 'sandiego', 'vancouver', 'portland', 'nyc', 'denver', 'chicago', 'pullman', 'moscow'));
