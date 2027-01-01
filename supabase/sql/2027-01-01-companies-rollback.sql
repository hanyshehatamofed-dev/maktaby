-- رجوع: إزالة قسم «الشركات» بالكامل
-- التشغيل: SQL Editor في لوحة Supabase → الصق الملف كله → Run
-- تحذير: ده بيمسح جدول الشركات وكل اليوزرات والباسوردات المشفرة اللي فيه. خد نسخة قبل التشغيل.

drop trigger if exists companies_touch on public.companies;
drop trigger if exists credentials_touch on public.company_credentials;
drop function if exists public.maktaby_touch_updated_at();
drop policy if exists credentials_admin on public.company_credentials;
drop policy if exists companies_write on public.companies;
drop policy if exists companies_read on public.companies;
drop function if exists public.maktaby_is_office_manager();
drop function if exists public.maktaby_is_admin();
drop table if exists public.company_credential_access_log;
drop table if exists public.company_credentials;
drop table if exists public.companies;
