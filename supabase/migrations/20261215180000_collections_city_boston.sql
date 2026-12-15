-- HOP-20: allow Boston on collections.city.

alter table public.collections drop constraint if exists collections_city_check;

alter table public.collections
  add constraint collections_city_check
  check (city in ('seattle', 'eastside', 'la', 'sf', 'eastbay', 'peninsula', 'northbay', 'sandiego', 'vancouver', 'portland', 'nyc', 'denver', 'chicago', 'nashville', 'boston', 'pullman', 'moscow'));
