-- BarokahOS: PIN-based staff access (no individual Supabase Auth account)
create extension if not exists pgcrypto with schema extensions;

create table if not exists private.staff_branch_access (
  branch_id uuid primary key references public.branches(id) on delete cascade,
  access_code text not null unique,
  pin_hash text not null,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
create table if not exists private.staff_sessions (
  token_hash bytea primary key,
  branch_id uuid not null references public.branches(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
revoke all on private.staff_branch_access from public, anon, authenticated;
revoke all on private.staff_sessions from public, anon, authenticated;

-- Anonymous staff transactions are attributed by the required barber selection.
alter table public.transactions alter column created_by drop not null;
alter table public.audit_log alter column changed_by drop not null;

create or replace function public.staff_set_branch_pin(p_branch_id uuid, p_pin text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_code text;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p
    where p.user_id=auth.uid() and p.role='owner'::public.app_role and p.is_active
  ) then raise exception 'Owner access required'; end if;
  if p_pin !~ '^[0-9]{6,8}$' then raise exception 'PIN must contain 6 to 8 digits'; end if;
  if not exists (select 1 from public.branches b where b.id=p_branch_id and b.is_active) then raise exception 'Branch not found'; end if;
  select a.access_code into v_code from private.staff_branch_access a where a.branch_id=p_branch_id;
  if v_code is null then
    loop
      v_code := upper(encode(extensions.gen_random_bytes(5),'hex'));
      exit when not exists(select 1 from private.staff_branch_access a where a.access_code=v_code);
    end loop;
  end if;
  insert into private.staff_branch_access(branch_id,access_code,pin_hash,failed_attempts,locked_until,updated_at)
  values(p_branch_id,v_code,extensions.crypt(p_pin,extensions.gen_salt('bf')),0,null,now())
  on conflict(branch_id) do update set pin_hash=excluded.pin_hash,failed_attempts=0,locked_until=null,updated_at=now();
  return jsonb_build_object('branch_id',p_branch_id,'access_code',v_code);
end $$;
revoke all on function public.staff_set_branch_pin(uuid,text) from public, anon;
grant execute on function public.staff_set_branch_pin(uuid,text) to authenticated;

create or replace function public.staff_get_branch_code(p_branch_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_code text;
begin
 if auth.uid() is null or not exists(select 1 from public.profiles where user_id=auth.uid() and role='owner'::public.app_role and is_active) then raise exception 'Owner access required'; end if;
 select access_code into v_code from private.staff_branch_access where branch_id=p_branch_id;
 return v_code;
end $$;
revoke all on function public.staff_get_branch_code(uuid) from public, anon;
grant execute on function public.staff_get_branch_code(uuid) to authenticated;

create or replace function public.staff_open_session(p_code text, p_pin text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a private.staff_branch_access%rowtype; v_token text; v_branch jsonb;
begin
  select * into a from private.staff_branch_access where access_code=upper(trim(p_code)) for update;
  if not found then return jsonb_build_object('error','Kode cabang atau PIN tidak sesuai'); end if;
  if a.locked_until is not null and a.locked_until>now() then return jsonb_build_object('error','Terlalu banyak percobaan. Coba lagi 15 menit.'); end if;
  if extensions.crypt(coalesce(p_pin,''),a.pin_hash) <> a.pin_hash then
    update private.staff_branch_access set failed_attempts=failed_attempts+1,
      locked_until=case when failed_attempts+1>=5 then now()+interval '15 minutes' else null end
      where branch_id=a.branch_id;
    return jsonb_build_object('error','Kode cabang atau PIN tidak sesuai');
  end if;
  update private.staff_branch_access set failed_attempts=0,locked_until=null where branch_id=a.branch_id;
  select jsonb_build_object('id',b.id,'name',b.name) into v_branch from public.branches b where b.id=a.branch_id and b.is_active;
  if v_branch is null then return jsonb_build_object('error','Cabang tidak aktif'); end if;
  v_token := encode(extensions.gen_random_bytes(32),'hex');
  insert into private.staff_sessions(token_hash,branch_id,expires_at)
  values(extensions.digest(v_token,'sha256'),a.branch_id,now()+interval '12 hours');
  return jsonb_build_object('token',v_token,'branch',v_branch,'expires_in_hours',12);
end $$;
revoke all on function public.staff_open_session(text,text) from public, authenticated;
grant execute on function public.staff_open_session(text,text) to anon;

create or replace function public.staff_session_catalog(p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_branch uuid; v_result jsonb;
begin
  select branch_id into v_branch from private.staff_sessions
  where token_hash=extensions.digest(coalesce(p_token,''),'sha256') and expires_at>now();
  if v_branch is null then raise exception 'Sesi berakhir. Masukkan kode cabang dan PIN kembali.'; end if;
  select jsonb_build_object(
    'branch',jsonb_build_object('id',b.id,'name',b.name),
    'has_qris',exists(select 1 from storage.objects o where o.bucket_id='branch-qris' and o.name=v_branch::text||'/qris'),
    'barbers',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'display_name',x.display_name) order by x.display_name) from public.barbers x where x.branch_id=v_branch and x.is_active),'[]'::jsonb),
    'services',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'price_idr',s.price_idr) order by s.name) from public.services s where s.branch_id=v_branch and s.is_active),'[]'::jsonb)
  ) into v_result from public.branches b where b.id=v_branch;
  return v_result;
end $$;
revoke all on function public.staff_session_catalog(text) from public, authenticated;
grant execute on function public.staff_session_catalog(text) to anon;

create or replace function public.staff_session_transactions(p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_branch uuid; v_result jsonb;
begin
  select branch_id into v_branch from private.staff_sessions
  where token_hash=extensions.digest(coalesce(p_token,''),'sha256') and expires_at>now();
  if v_branch is null then raise exception 'Sesi berakhir. Masukkan kode cabang dan PIN kembali.'; end if;
  select coalesce(jsonb_agg(to_jsonb(t) order by t.occurred_at desc),'[]'::jsonb) into v_result
  from (select id,occurred_at,record_type,category,amount_idr,payment_method,barber_id,service_id,note,voided_at
        from public.transactions where branch_id=v_branch order by occurred_at desc limit 300) t;
  return v_result;
end $$;
revoke all on function public.staff_session_transactions(text) from public, authenticated;
grant execute on function public.staff_session_transactions(text) to anon;

create or replace function public.staff_create_transaction(
 p_token text,p_record_type text,p_category text,p_amount_idr integer,
 p_payment_method text,p_barber_id uuid,p_service_id uuid default null,p_note text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_branch uuid; v_id uuid;
begin
 select branch_id into v_branch from private.staff_sessions
 where token_hash=extensions.digest(coalesce(p_token,''),'sha256') and expires_at>now();
 if v_branch is null then raise exception 'Sesi berakhir. Masukkan kode cabang dan PIN kembali.'; end if;
 if p_record_type not in ('income','expense') then raise exception 'Jenis transaksi tidak valid'; end if;
 if p_amount_idr is null or p_amount_idr<1 then raise exception 'Nominal harus lebih dari nol'; end if;
 if p_category is null or length(trim(p_category))=0 or length(p_category)>100 then raise exception 'Keterangan wajib diisi'; end if;
 if p_record_type='income' then
   if p_barber_id is null or not exists(select 1 from public.barbers where id=p_barber_id and branch_id=v_branch and is_active) then raise exception 'Pilih barber aktif dari cabang ini'; end if;
   if p_service_id is not null and not exists(select 1 from public.services where id=p_service_id and branch_id=v_branch and is_active) then raise exception 'Layanan tidak valid'; end if;
   if p_payment_method not in ('cash','qris') then raise exception 'Metode pembayaran tidak valid'; end if;
 else
   p_barber_id := null; p_service_id := null; p_payment_method := 'other';
 end if;
 insert into public.transactions(branch_id,record_type,category,amount_idr,payment_method,barber_id,service_id,note,created_by)
 values(v_branch,p_record_type::public.record_type,p_category,p_amount_idr,p_payment_method::public.payment_method,p_barber_id,p_service_id,nullif(trim(p_note),''),null)
 returning id into v_id;
 return v_id;
end $$;
revoke all on function public.staff_create_transaction(text,text,text,integer,text,uuid,uuid,text) from public, authenticated;
grant execute on function public.staff_create_transaction(text,text,text,integer,text,uuid,uuid,text) to anon;
