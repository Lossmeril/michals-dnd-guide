-- Every class lists its skills Body first, then Soul, then Charisma
-- (2026-12-22), keeping their order within each pool.

update skills s set sort = o.n
from (
  select id, (row_number() over (
    partition by class_id
    order by case resource when 'body' then 0 when 'soul' then 1 else 2 end, sort, id
  ) - 1)::int as n
  from skills
) o
where o.id = s.id;
