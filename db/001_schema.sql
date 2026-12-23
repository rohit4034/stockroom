-- Stockroom on Neon Postgres. Owner scoping is enforced server-side in the
-- Next.js API routes (every query filters by the session user's id), replacing
-- Supabase Auth + RLS. Photos are stored as owner-scoped bytea rows (interim;
-- move to object storage such as Vercel Blob/R2 when provisioned).
create extension if not exists pgcrypto;
create table if not exists public.app_users (
 id uuid primary key default gen_random_uuid(),
 email text not null unique check(email = lower(email) and length(email) between 3 and 254),
 password_hash text not null,
 created_at timestamptz not null default now()
);
create table if not exists public.app_sessions (
 token_hash text primary key,
 user_id uuid not null references public.app_users(id) on delete cascade,
 expires_at timestamptz not null,
 created_at timestamptz not null default now()
);
create index if not exists app_sessions_user on public.app_sessions(user_id);
create table if not exists public.vehicle_photos (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.app_users(id) on delete cascade,
 content_type text not null check(content_type in ('image/jpeg','image/png','image/webp')),
 data bytea not null check(octet_length(data) <= 4194304),
 created_at timestamptz not null default now()
);
create table if not exists public.vehicles (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.app_users(id) on delete cascade,
 stock_number text not null check(length(trim(stock_number)) between 1 and 40), make text not null check(length(trim(make)) between 1 and 80), model text not null check(length(trim(model)) between 1 and 120),
 model_year integer not null check(model_year between 1950 and 2100), mileage_km integer not null default 0 check(mileage_km>=0),
 acquired_on date not null check(acquired_on<=current_date), purchase_price numeric(12,2) not null check(purchase_price>=0), asking_price numeric(12,2) not null check(asking_price>=0),
 notes text check(length(notes)<=2000), image_path text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(owner_id,id), unique(owner_id,stock_number)
);
create table if not exists public.costs (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.app_users(id) on delete cascade,
 vehicle_id uuid not null, category text not null check(category in ('inspection','repairs','detailing','transport','registration','other')),
 amount numeric(12,2) not null check(amount>0), incurred_on date not null check(incurred_on<=current_date), description text not null check(length(trim(description)) between 1 and 240),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(owner_id,vehicle_id) references public.vehicles(owner_id,id) on delete restrict
);
create table if not exists public.sales (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.app_users(id) on delete cascade,
 vehicle_id uuid not null unique, sold_on date not null check(sold_on<=current_date), sale_price numeric(12,2) not null check(sale_price>0), reference text not null check(length(trim(reference)) between 1 and 120),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(owner_id,vehicle_id) references public.vehicles(owner_id,id) on delete restrict
);
create index if not exists costs_vehicle on public.costs(owner_id,vehicle_id);
create index if not exists sales_date on public.sales(owner_id,sold_on);
create index if not exists vehicles_date on public.vehicles(owner_id,acquired_on);
create or replace function public.validate_record() returns trigger language plpgsql set search_path='' as $$
declare acquisition date;
begin
 if tg_op='UPDATE' then
  if new.owner_id is distinct from old.owner_id then raise exception 'Ownership cannot change'; end if;
  new.created_at:=old.created_at; new.updated_at:=clock_timestamp();
 end if;
 if tg_table_name='vehicles' then
  if exists(select 1 from public.costs where vehicle_id=new.id and incurred_on<new.acquired_on) or exists(select 1 from public.sales where vehicle_id=new.id and sold_on<new.acquired_on) then raise exception 'Acquisition must precede recorded costs and sale'; end if;
 else
  select acquired_on into acquisition from public.vehicles where id=new.vehicle_id and owner_id=new.owner_id for update;
  if acquisition is null then raise exception 'Vehicle is unavailable'; end if;
  if tg_table_name='costs' then
   if new.incurred_on<acquisition then raise exception 'Cost date cannot precede acquisition'; end if;
  elsif tg_table_name='sales' then
   if new.sold_on<acquisition then raise exception 'Sale date cannot precede acquisition'; end if;
  end if;
 end if;
 return new;
end; $$;
drop trigger if exists vehicle_valid on public.vehicles;
create trigger vehicle_valid before insert or update on public.vehicles for each row execute function public.validate_record();
drop trigger if exists cost_valid on public.costs;
create trigger cost_valid before insert or update on public.costs for each row execute function public.validate_record();
drop trigger if exists sale_valid on public.sales;
create trigger sale_valid before insert or update on public.sales for each row execute function public.validate_record();
create or replace view public.vehicle_financials as
select v.id,v.owner_id,v.stock_number,v.make,v.model,v.model_year,v.mileage_km,
 v.acquired_on::text as acquired_on, v.purchase_price::float8 as purchase_price, v.asking_price::float8 as asking_price,
 v.notes,v.image_path,v.created_at,v.updated_at,
 coalesce(c.preparation_cost,0)::float8 as preparation_cost,
 (v.purchase_price+coalesce(c.preparation_cost,0))::float8 as total_cost,
 s.id as sale_id,s.sold_on::text as sold_on,s.sale_price::float8 as sale_price,s.reference as sale_reference,
 case when s.id is null then 'in_stock' else 'sold' end as status,
 coalesce(s.sold_on,current_date)-v.acquired_on as days_held,
 case when s.id is not null then (s.sale_price-v.purchase_price-coalesce(c.preparation_cost,0))::float8 end as gross_profit,
 case when s.id is not null then round((s.sale_price-v.purchase_price-coalesce(c.preparation_cost,0))/s.sale_price*100,1)::float8 end as gross_margin
from public.vehicles v left join (select vehicle_id,sum(amount) as preparation_cost from public.costs group by vehicle_id)c on c.vehicle_id=v.id
left join public.sales s on s.vehicle_id=v.id;
create or replace function public.stockroom_analytics(p_owner uuid, since date default current_date-180)
returns jsonb language sql stable set search_path='' as $$
with stock as(select * from public.vehicle_financials where owner_id=p_owner), sold as(select * from stock where sold_on::date>=since), months as(select generate_series(date_trunc('month',since::timestamp),date_trunc('month',current_date::timestamp),interval '1 month') as month)
select jsonb_build_object(
 'summary',(select jsonb_build_object('capital',coalesce(sum(total_cost)filter(where status='in_stock'),0),'unsold',count(*)filter(where status='in_stock'),'aging',count(*)filter(where status='in_stock' and days_held>=60),'preparation',coalesce(sum(preparation_cost)filter(where status='in_stock'),0)) from stock),
 'realized',(select jsonb_build_object('profit',coalesce(sum(gross_profit),0),'revenue',coalesce(sum(sale_price),0),'sold',count(*),'days',round(avg(days_held),1),'margin',round((sum(gross_profit)/nullif(sum(sale_price),0)*100)::numeric,1)) from sold),
 'monthly',(select jsonb_agg(item order by month) from(select m.month,jsonb_build_object('month',to_char(m.month,'YYYY-MM'),'profit',coalesce(sum(s.gross_profit),0),'revenue',coalesce(sum(s.sale_price),0),'count',count(s.id))item from months m left join sold s on date_trunc('month',s.sold_on::timestamp)=m.month group by m.month)q),
 'aging',(select jsonb_agg(item order by ordinal) from(select b.ordinal,jsonb_build_object('band',b.label,'count',count(s.id),'capital',coalesce(sum(s.total_cost),0))item from (values(1,'0–29 days',0,29),(2,'30–59 days',30,59),(3,'60–89 days',60,89),(4,'90+ days',90,100000))as b(ordinal,label,minimum,maximum) left join stock s on s.status='in_stock' and s.days_held between b.minimum and b.maximum group by b.ordinal,b.label)q),
 'makes',coalesce((select jsonb_agg(item order by profit desc) from(select sum(gross_profit)profit,jsonb_build_object('make',make,'count',count(*),'profit',sum(gross_profit),'days',round(avg(days_held),1),'margin',round((sum(gross_profit)/nullif(sum(sale_price),0)*100)::numeric,1))item from sold group by make)q),'[]'::jsonb),
 'attention',coalesce((select jsonb_agg(item order by days desc) from(select to_jsonb(s)item,days_held as days from stock s where status='in_stock' order by days_held desc limit 4)q),'[]'::jsonb)
);
$$;
