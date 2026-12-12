-- رجوع: إلغاء حد الطلبات (الدالة بترجع للعدّاد المؤقت في الذاكرة لو الجدول مش موجود)
drop function if exists public.ai_rate_hit(uuid, text, int, int);
drop table if exists public.ai_rate;
