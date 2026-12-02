-- The Shaman's spirit world gets its own school (a new enum value needs its own transaction)
alter type public.magic_school add value if not exists 'scrying' after 'divination';
