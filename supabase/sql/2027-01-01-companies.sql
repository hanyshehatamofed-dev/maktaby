-- MAKTABY — قسم «الشركات» (ملف ضريبي + سجل تجاري + إقرارات + أتعاب + يوزر وباسورد)
-- التشغيل: SQL Editor في لوحة Supabase → الصق الملف كله → Run
-- ملاحظة أمان: الباسوردات بتتخزن مشفرة من المتصفح (AES-GCM) والمفتاح مش موجود في قاعدة البيانات،
-- والقراءة مسموحة للمدير (role = admin) بس.

create extension if not exists pgcrypto;

create table if not exists public.companies (
  id                    uuid primary key default gen_random_uuid(),
  name                  text not null,
  tax_file_no           text,
  commercial_register_no text,
  return_filed_at       date,
  return_prev_amount    numeric(14,2) not null default 0,
  return_current_amount numeric(14,2) not null default 0,
  fees_paid             numeric(14,2) not null default 0,
  system_paid           numeric(14,2) not null default 0,
  profit                numeric(14,2) generated always as (coalesce(fees_paid,0) - coalesce(system_paid,0)) stored,
  notes                 text,
  created_by            uuid default auth.uid(),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create table if not exists public.company_credentials (
  company_id   uuid primary key references public.companies(id) on delete cascade,
  username     text,
  password_enc text,
  updated_at   timestamptz not null default now()
);

create index if not exists companies_name_idx on public.companies (name);
create index if not exists companies_filed_idx on public.companies (return_filed_at);

alter table public.companies enable row level security;
alter table public.company_credentials enable row level security;

create or replace function public.maktaby_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
     where p.id = auth.uid()
       and p.role = 'admin'
       and coalesce(p.active, true)
  );
$$;

create or replace function public.maktaby_is_office_manager() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
     where p.id = auth.uid()
       and p.role in ('admin', 'office_manager')
       and coalesce(p.active, true)
  );
$$;

drop policy if exists companies_read on public.companies;
drop policy if exists companies_write on public.companies;
create policy companies_read on public.companies
  for select to authenticated using (public.maktaby_is_office_manager());
create policy companies_write on public.companies
  for all to authenticated
  using (public.maktaby_is_office_manager())
  with check (public.maktaby_is_office_manager());

drop policy if exists credentials_admin on public.company_credentials;
-- اليوزر/الباسورد المشفر: المدير ومديرة المكتب (الاتنين بيفكوها بعبارة المكتب السرية)،
-- وكل كشف بيتسجل في company_credential_access_log اللي الأدمن بس بيقراه.
create policy credentials_admin on public.company_credentials
  for all to authenticated
  using (public.maktaby_is_office_manager())
  with check (public.maktaby_is_office_manager());


-- سجل كشف الباسوردات: مين كشف باسورد أنهي شركة وامتى (بيظهر للأدمن بس)
create table if not exists public.company_credential_access_log (
  id         bigserial primary key,
  company_id uuid references public.companies(id) on delete cascade,
  user_id    uuid,
  user_name  text,
  action     text not null default 'reveal',
  ok         boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists cc_access_company_idx on public.company_credential_access_log (company_id, created_at desc);
alter table public.company_credential_access_log enable row level security;

drop policy if exists cc_log_insert on public.company_credential_access_log;
drop policy if exists cc_log_read on public.company_credential_access_log;
create policy cc_log_insert on public.company_credential_access_log
  for insert to authenticated with check (public.maktaby_is_office_manager());
create policy cc_log_read on public.company_credential_access_log
  for select to authenticated using (public.maktaby_is_admin());

grant insert on public.company_credential_access_log to authenticated;
grant select on public.company_credential_access_log to authenticated;
grant usage, select on sequence public.company_credential_access_log_id_seq to authenticated;

create or replace function public.maktaby_touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists companies_touch on public.companies;
create trigger companies_touch before update on public.companies
  for each row execute function public.maktaby_touch_updated_at();

drop trigger if exists credentials_touch on public.company_credentials;
create trigger credentials_touch before update on public.company_credentials
  for each row execute function public.maktaby_touch_updated_at();

grant select, insert, update, delete on public.companies to authenticated;
grant select, insert, update, delete on public.company_credentials to authenticated;
revoke all on public.company_credentials from anon;
revoke all on public.companies from anon;
