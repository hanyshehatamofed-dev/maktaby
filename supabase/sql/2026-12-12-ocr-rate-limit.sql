-- MAKTABY — حد طلبات لدالة القراءة بالذكاء الاصطناعي (ocr-read)
-- بيشتغل مع Edge Function: ai_rate_hit(p_user, p_kind, p_per_min, p_per_day)
-- بيتنادى من الدالة بمفتاح service_role فقط. الصفحة عمرها ما بتناديه.
-- التشغيل: SQL Editor في لوحة Supabase → الصق الملف كله → Run

create table if not exists public.ai_rate (
  id         bigserial primary key,
  user_id    uuid        not null,
  kind       text        not null default 'ocr',
  created_at timestamptz not null default now()
);

create index if not exists ai_rate_user_time_idx on public.ai_rate (user_id, created_at desc);

alter table public.ai_rate enable row level security;
revoke all on public.ai_rate from anon, authenticated;
revoke all on sequence public.ai_rate_id_seq from anon, authenticated;
grant all on public.ai_rate to service_role;
grant all on sequence public.ai_rate_id_seq to service_role;

create or replace function public.ai_rate_hit(
  p_user     uuid,
  p_kind     text default 'ocr',
  p_per_min  int  default 8,
  p_per_day  int  default 120
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c_min int;
  c_day int;
begin
  if p_user is null then
    return jsonb_build_object('allowed', false, 'scope', 'auth', 'retry_after', 0);
  end if;

  delete from public.ai_rate
   where id in (select id from public.ai_rate where created_at < now() - interval '2 days' limit 200);

  select count(*) into c_min from public.ai_rate
   where user_id = p_user and created_at > now() - interval '1 minute';
  select count(*) into c_day from public.ai_rate
   where user_id = p_user and created_at > now() - interval '1 day';

  if c_min >= p_per_min then
    return jsonb_build_object('allowed', false, 'scope', 'minute', 'retry_after', 60,
                              'min_left', 0, 'day_left', greatest(p_per_day - c_day, 0));
  end if;
  if c_day >= p_per_day then
    return jsonb_build_object('allowed', false, 'scope', 'day', 'retry_after', 3600,
                              'min_left', greatest(p_per_min - c_min, 0), 'day_left', 0);
  end if;

  insert into public.ai_rate (user_id, kind) values (p_user, p_kind);

  return jsonb_build_object('allowed', true,
                            'min_left', p_per_min - c_min - 1,
                            'day_left', p_per_day - c_day - 1);
end $$;

revoke all on function public.ai_rate_hit(uuid, text, int, int) from public, anon, authenticated;
grant execute on function public.ai_rate_hit(uuid, text, int, int) to service_role;
