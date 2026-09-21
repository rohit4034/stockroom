alter table public.vehicles add column image_path text;
alter table public.vehicles add constraint vehicle_photo_owner check(image_path is null or (split_part(image_path,'/',1)=owner_id::text and image_path !~ '\.\.' and length(image_path)<250));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('vehicle-photos','vehicle-photos',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create policy vehicle_photo_read on storage.objects for select to authenticated using(bucket_id='vehicle-photos' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy vehicle_photo_insert on storage.objects for insert to authenticated with check(bucket_id='vehicle-photos' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy vehicle_photo_delete on storage.objects for delete to authenticated using(bucket_id='vehicle-photos' and (storage.foldername(name))[1]=(select auth.uid())::text);
create or replace view public.vehicle_financials with(security_invoker=true) as
select v.id,v.owner_id,v.stock_number,v.make,v.model,v.model_year,v.mileage_km,v.acquired_on,v.purchase_price,v.asking_price,v.notes,v.created_at,v.updated_at, coalesce(c.preparation_cost,0) as preparation_cost,
 v.purchase_price+coalesce(c.preparation_cost,0) as total_cost,
 s.id as sale_id,s.sold_on,s.sale_price,s.reference as sale_reference,
 case when s.id is null then 'in_stock' else 'sold' end as status,
 coalesce(s.sold_on,current_date)-v.acquired_on as days_held,
 case when s.id is not null then s.sale_price-v.purchase_price-coalesce(c.preparation_cost,0) end as gross_profit,
 case when s.id is not null then round((s.sale_price-v.purchase_price-coalesce(c.preparation_cost,0))/s.sale_price*100,1) end as gross_margin, v.image_path
from public.vehicles v left join (select vehicle_id,sum(amount) as preparation_cost from public.costs group by vehicle_id)c on c.vehicle_id=v.id
left join public.sales s on s.vehicle_id=v.id;
