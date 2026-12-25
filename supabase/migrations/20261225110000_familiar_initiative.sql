-- The familiar acts right after its master, as every familiar does; its
-- bestiary entry said it had its own initiative. The wiki holds the Czech copy.

update public.creatures
set stat_block = replace(replace(stat_block,
  'It acts on its own initiative but always obeys its master.',
  'It acts right after its master, on the master''s initiative, and always obeys.'),
  'Jedná na vlastní iniciativě, ale pána vždy poslechne.',
  'Jedná hned po pánovi, na jeho iniciativu, a vždy ho poslechne.')
where id = 'familiar';

update public.wiki_stat_blocks
set body = replace(body,
  'Jedná na vlastní iniciativě, ale pána vždy poslechne.',
  'Jedná hned po pánovi, na jeho iniciativu, a vždy ho poslechne.')
where entry_id = (select wiki_entry_id from public.creatures where id = 'familiar');
