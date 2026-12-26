-- An item can run out (0 oil flasks) and stay in the inventory, to be bought again.
alter table public.character_items drop constraint character_items_quantity_check;
alter table public.character_items add constraint character_items_quantity_check check (quantity >= 0);
