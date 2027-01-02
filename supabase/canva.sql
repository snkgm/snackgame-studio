-- Conexión con Canva. Solo la función «canva» (service_role) puede leer esta tabla.
create table if not exists public.canva_auth(id int primary key default 1 check(id=1),access_token text,refresh_token text,expires_at timestamptz,state text,verifier text,state_at timestamptz,lock_until timestamptz not null default now(),cron_key text not null default encode(extensions.gen_random_bytes(32),'hex'),last_sync timestamptz,last_error text);
alter table public.canva_auth enable row level security;
revoke all on public.canva_auth from anon,authenticated,public;
grant all on public.canva_auth to service_role;
insert into public.canva_auth(id) values(1) on conflict do nothing;
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('canva-sync','*/30 * * * *',$$select net.http_post(url:='https://rppsssqdcgrhbjcivsal.supabase.co/functions/v1/canva',headers:=jsonb_build_object('Content-Type','application/json','x-cron-key',(select cron_key from public.canva_auth where id=1)),body:='{"action":"sync"}'::jsonb,timeout_milliseconds:=5000)$$);
-- La función «canva» lee y actualiza las listas y sus publicaciones.
grant select,insert,update on public.campaigns,public.campaign_items,public.posts to service_role;
