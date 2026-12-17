// MAKTABY — قراءة صورة البطاقة/التوكيل بالذكاء الاصطناعي (Gemini) من السيرفر.
// ملف واحد، من غير أي import، ومن غير أي سر مكتوب جواه: المفتاح بيتقرأ من أسرار المشروع.
//
// الحمايات:
//   1) لازم جلسة مستخدم مسجل في التطبيق (توكن المستخدم، مش مفتاح الموقع) + ملف موظف مفعّل.
//   2) حد أقصى لحجم الصورة، وأنواع مسموحة بس (jpeg/png/webp).
//   3) حد طلبات لكل مستخدم: بالدقيقة وباليوم.
//   4) CORS على نطاقات التطبيق فقط.
//   5) مفيش تخزين للصورة، ومفيش لوج لمحتواها.

const KEY_NAMES = ['GEMINI_API_KEY', 'GOOGLE_API_KEY', 'GEMINI_KEY', 'GOOGLE_GENAI_API_KEY', 'GEMINI_API'];
const MODELS = [Deno.env.get('GEMINI_MODEL') || '', 'gemini-2.5-flash', 'gemini-2.0-flash']
  .filter(Boolean).filter((m, i, a) => a.indexOf(m) === i);

const PER_MIN = Number(Deno.env.get('OCR_PER_MIN') || 8);
const PER_DAY = Number(Deno.env.get('OCR_PER_DAY') || 120);
const MAX_B64 = 2_600_000;   // ~1.9 ميجا بعد فك base64
const MIME_OK = ['image/jpeg', 'image/png', 'image/webp'];
const PROVIDER_TIMEOUT_MS = 25_000;

const ORIGIN_OK = /^https:\/\/([a-z0-9-]+\.)*maktaby\.pages\.dev$|^http:\/\/localhost(:\d+)?$/i;

function cors(req: Request) {
  const o = req.headers.get('origin') || '';
  const allow = ORIGIN_OK.test(o) ? o : 'https://maktaby.pages.dev';
  return {
    'Access-Control-Allow-Origin': allow,
    'Vary': 'Origin',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '600'
  };
}
function json(req: Request, status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(req), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });
}
function findKey() {
  for (const name of KEY_NAMES) {
    const v = Deno.env.get(name);
    if (v && v.trim().length > 10) return { name, value: v.trim() };
  }
  return null;
}

/* ---------- حد الطلبات ---------- */
const mem = new Map<string, number[]>();
function memHit(userId: string) {
  const now = Date.now();
  const arr = (mem.get(userId) || []).filter(t => now - t < 24 * 3600_000);
  const lastMin = arr.filter(t => now - t < 60_000).length;
  if (lastMin >= PER_MIN) return { store: 'memory', allowed: false, scope: 'minute', retry_after: 60, min_left: 0, day_left: Math.max(PER_DAY - arr.length, 0) };
  if (arr.length >= PER_DAY) return { store: 'memory', allowed: false, scope: 'day', retry_after: 3600, min_left: Math.max(PER_MIN - lastMin, 0), day_left: 0 };
  arr.push(now);
  mem.set(userId, arr);
  if (mem.size > 500) { for (const k of mem.keys()) { mem.delete(k); if (mem.size <= 400) break; } }
  return { store: 'memory', allowed: true, min_left: PER_MIN - lastMin - 1, day_left: PER_DAY - arr.length };
}
async function rateHit(base: string, service: string, userId: string) {
  try {
    const r = await fetch(base + '/rest/v1/rpc/ai_rate_hit', {
      method: 'POST',
      headers: { apikey: service, Authorization: 'Bearer ' + service, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_user: userId, p_kind: 'ocr', p_per_min: PER_MIN, p_per_day: PER_DAY }),
      signal: AbortSignal.timeout(8000)
    });
    if (r.ok) {
      const d = await r.json();
      if (d && typeof d === 'object' && 'allowed' in d) return { store: 'db', ...d };
    }
  } catch { /* الجدول لسه ما اتعملش: بنكمل بالعدّاد المؤقت */ }
  return memHit(userId);
}

/* ---------- Gemini ---------- */
function promptFor(kind: string) {
  const base = 'أنت تقرأ صورة وثيقة مصرية (بطاقة رقم قومي أو توكيل رسمي). '
    + 'رجّع JSON فقط بدون أي شرح، بالمفاتيح المطلوبة بالحرف. '
    + 'قيمة كل مفتاح نص كما هو مكتوب في الصورة. الأرقام اكتبها أرقام لاتينية (0-9) مش عربية. '
    + 'لو الحقل مش موجود أو مش واضح سيب قيمته "". ممنوع تخترع أي قيمة. ';
  if (kind === 'poa') {
    return base + 'المطلوب: {"principal":"اسم الموكِّل","agent":"اسم الوكيل",'
      + '"poaNumber":"رقم التوكيل","year":"سنة التوكيل","serial":"رقم المسلسل",'
      + '"office":"مكتب التوثيق"}';
  }
  return base + 'المطلوب: {"name":"الاسم رباعي","national_id":"الرقم القومي 14 رقم",'
    + '"address":"العنوان","birth_date":"تاريخ الميلاد YYYY-MM-DD","serial":"رقم المسلسل"}';
}
function extractJson(text: string) {
  const s = String(text || '');
  const a = s.indexOf('{');
  const b = s.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('bad_json');
  return JSON.parse(s.slice(a, b + 1));
}
const AR_DIGITS: Record<string, string> = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };
function clean(v: unknown) {
  return String(v == null ? '' : v).replace(/[٠-٩]/g, d => AR_DIGITS[d]).replace(/\s+/g, ' ').trim();
}
function tidy(fields: any) {
  const out: Record<string, string> = {};
  Object.keys(fields || {}).forEach(k => { out[k] = clean(fields[k]); });
  if (out.national_id) {
    const d = out.national_id.replace(/\D/g, '');
    if (d.length >= 14) out.national_id = d.slice(0, 14);
  }
  if (out.birth_date) {
    const m = out.birth_date.match(/(\d{4})\D(\d{1,2})\D(\d{1,2})/);
    if (m) out.birth_date = m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
  }
  return out;
}

Deno.serve(async (req) => {
  const t0 = Date.now();
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
  if (req.method !== 'POST') return json(req, 405, { error: 'method' });

  const base = Deno.env.get('SUPABASE_URL') || '';
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('SERVICE_ROLE_KEY') || '';
  if (!base || !service) return json(req, 500, { error: 'no_server' });

  /* 1) الجلسة: توكن مستخدم حقيقي، مش مفتاح الموقع */
  const auth = req.headers.get('Authorization') || '';
  const token = auth.replace(/^Bearer\s+/i, '').trim();
  if (!token) return json(req, 401, { error: 'unauthorized' });
  let user: any = null;
  try {
    const r = await fetch(base + '/auth/v1/user', {
      headers: { apikey: service, Authorization: 'Bearer ' + token },
      signal: AbortSignal.timeout(8000)
    });
    if (r.ok) user = await r.json();
  } catch { return json(req, 504, { error: 'no_server' }); }
  if (!user || !user.id) return json(req, 401, { error: 'unauthorized' });

  /* 2) لازم يكون موظف مفعّل في البرنامج */
  try {
    const r = await fetch(base + '/rest/v1/profiles?select=id,active&id=eq.' + encodeURIComponent(user.id), {
      headers: { apikey: service, Authorization: 'Bearer ' + service },
      signal: AbortSignal.timeout(8000)
    });
    if (!r.ok) return json(req, 500, { error: 'no_server' });
    const rows = await r.json();
    if (!Array.isArray(rows) || !rows.length || rows[0].active === false) return json(req, 403, { error: 'forbidden' });
  } catch { return json(req, 500, { error: 'no_server' }); }

  let body: any = null;
  try { body = await req.json(); } catch { body = null; }

  const key = findKey();

  /* فحص الحالة: مفيش صورة، مفيش نداء للخدمة، مفيش استهلاك */
  if (body && body.action === 'status') {
    const rl = await rateHit(base, service, user.id);
    return json(req, 200, {
      ok: true,
      key: key ? key.name : null,
      models: MODELS,
      limits: { per_min: PER_MIN, per_day: PER_DAY },
      remaining: { min_left: rl.min_left ?? null, day_left: rl.day_left ?? null, store: rl.store }
    });
  }

  if (!key) return json(req, 500, { error: 'no_key', tried: KEY_NAMES });

  /* 3) الحجم والنوع */
  const kind = body && body.kind === 'poa' ? 'poa' : 'id';
  const mime = String((body && body.mime) || 'image/jpeg').toLowerCase();
  const image = body && body.image;
  if (!image || typeof image !== 'string') return json(req, 400, { error: 'no_image' });
  if (!MIME_OK.includes(mime)) return json(req, 415, { error: 'bad_type' });
  if (image.startsWith('data:')) return json(req, 400, { error: 'bad_image' });
  if (!/^[A-Za-z0-9+/=\r\n]+$/.test(image)) return json(req, 400, { error: 'bad_image' });
  if (image.length > MAX_B64) return json(req, 413, { error: 'too_big', max_bytes: Math.round(MAX_B64 * 0.75) });

  /* 4) حد الطلبات */
  const rl = await rateHit(base, service, user.id);
  if (!rl.allowed) {
    return json(req, 429, {
      error: rl.scope === 'day' ? 'rate_day' : 'rate_minute',
      retry_after: rl.retry_after || 60,
      day_left: rl.day_left ?? null
    });
  }

  /* 5) النداء */
  const payload = {
    contents: [{ parts: [{ text: promptFor(kind) }, { inline_data: { mime_type: mime, data: image } }] }],
    generationConfig: { temperature: 0, responseMimeType: 'application/json', maxOutputTokens: 800 }
  };

  let lastStatus = 0;
  for (const model of MODELS) {
    let res: Response;
    try {
      res = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(key.value),
        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS) }
      );
    } catch {
      return json(req, 504, { error: 'provider_timeout', model });
    }
    lastStatus = res.status;
    if (res.status === 429) return json(req, 429, { error: 'provider_busy', model });
    if (res.status === 400 || res.status === 404) { await res.text(); continue; }
    if (!res.ok) { await res.text(); return json(req, 502, { error: 'provider', status: res.status, model }); }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('') || '';
    try {
      const fields = tidy(extractJson(text));
      return json(req, 200, { fields, model, ms: Date.now() - t0, day_left: rl.day_left ?? null });
    } catch {
      return json(req, 502, { error: 'bad_json', model });
    }
  }
  return json(req, 502, { error: 'provider', status: lastStatus, model: MODELS[MODELS.length - 1] });
});
