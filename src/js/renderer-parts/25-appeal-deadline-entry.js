/* MAKTABY — مدخل ميعاد الطعن داخل تفاصيل القضية المفتوحة.
   يعرض أقرب ميعاد لم يُقدَّم، ويسمح بتسجيل تقديمه بتاريخه الفعلي،
   فيختفي التنبيه من كل العروض لأنها كلها مشتقة من نفس البيانات. */
(()=>{'use strict';
  if (window.__mkAppealEntryV2) return;
  window.__mkAppealEntryV2 = true;
  const WINDOW_DAYS = 10;
  const parseDay = v => { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v || ''))) return null; const d = new Date(String(v) + 'T12:00:00'); return isNaN(d) ? null : d; };
  const daysLeft = v => { const d = parseDay(v); if (!d) return null; const t = new Date(); t.setHours(12, 0, 0, 0); return Math.round((d - t) / 86400000); };
  const isFiled = x => !!(x && (x.filed === true || x.filedDate));
  function openEntries(c) {
    const id = String(c.caseId || c.id || ''), num = String(c.number || '').trim(), seen = {}, out = [];
    const push = x => { if (!x || isFiled(x) || !x.dueDate) return; const k = String(x.id || 'd' + out.length); if (seen[k]) return; seen[k] = 1; out.push(x); };
    (db.appealCalculations || []).forEach(x => { if ((id && String(x.caseId || '') === id) || (num && String(x.caseNumber || '').trim() === num)) push(x); });
    (Array.isArray(c.appealDeadlines) ? c.appealDeadlines : []).forEach(push);
    return out.map(x => ({ x, d: daysLeft(x.dueDate) })).filter(o => o.d !== null).sort((a, b) => a.d - b.d);
  }
  window.mkAppealNearestForCase = function (c) { const l = openEntries(c || {}); return l.length ? Object.assign({ _days: l[0].d }, l[0].x) : null; };
  function localMark(id) {
    const rec = (db.appealCalculations || []).find(x => String(x.id) === String(id));
    if (!rec) return;
    const def = (typeof today === 'function') ? today() : new Date().toISOString().slice(0, 10);
    const v = prompt('تاريخ تقديم الطعن الفعلي (سنة-شهر-يوم):', def);
    if (v === null) return;
    if (!parseDay(v)) { alert('اكتب التاريخ بصيغة 2026-01-31.'); return; }
    rec.filed = true; rec.filedDate = String(v).trim(); rec.filedAt = new Date().toISOString();
    rec.filedBy = (typeof currentUser !== 'undefined' && currentUser && currentUser.name) || '';
    rec.status = 'تم التقديم — ' + rec.filedDate;
    (db.cases || []).forEach(c => (Array.isArray(c.appealDeadlines) ? c.appealDeadlines : []).forEach(a => {
      if (String(a.id || '') === String(rec.id || '')) { a.filed = true; a.filedDate = rec.filedDate; a.filedAt = rec.filedAt; a.status = rec.status; }
    }));
    try { if (typeof save === 'function') save(); } catch (e) { console.warn('[MAKTABY appeal filed]', e); }
  }
  const mark = id => { if (typeof window.mkAppealMarkFiled === 'function') return window.mkAppealMarkFiled(id); return localMark(id); };
  function card(entry) {
    const d = daysLeft(entry.dueDate), late = d < 0, near = d >= 0 && d <= WINDOW_DAYS;
    const color = late ? '#a12622' : (near ? '#8a5a00' : '#24547c'), bg = late ? '#fdecea' : (near ? '#fff6e5' : '#eef4fb');
    const left = late ? 'متأخر ' + Math.abs(d) + ' يوم' : (d === 0 ? 'آخر يوم' : 'باقي ' + d + ' يوم');
    const w = document.createElement('div');
    w.id = 'mkAppealEntry'; w.dir = 'rtl';
    w.style.cssText = 'margin:10px 0;padding:11px 13px;border-radius:12px;border:1px solid ' + color + '33;background:' + bg + ';color:' + color + ';font-size:13.5px;line-height:1.7';
    w.innerHTML = '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between"><div>'
      + '<b>⏳ ميعاد الطعن: ' + (entry.appealType || 'طعن') + '</b> <span style="opacity:.85">آخر يوم تقديري</span> <b>' + String(entry.dueDate) + '</b> <b>— ' + left + '</b>'
      + '<div style="font-size:12px;opacity:.8">تقديري حسب القاعدة المسجلة، راجعه قبل التقديم.' + (entry.rule && entry.rule.source ? ' السند: ' + entry.rule.source : '') + '</div></div>'
      + '<div style="display:flex;gap:6px"><button type="button" class="btn goldbtn" id="mkAppealFiledBtn">✔ تسجيل تقديم الطعن</button>'
      + '<button type="button" class="btn light" id="mkAppealCalcBtn">⚖️ الحاسبة</button></div></div>';
    w.querySelector('#mkAppealFiledBtn').addEventListener('click', () => { try { mark(entry.id); } catch (e) { console.warn(e); } });
    w.querySelector('#mkAppealCalcBtn').addEventListener('click', () => { try { window.openAppealPanelForCaseV10(window.__mkAppealIdx); } catch (e) { console.warn(e); } });
    return w;
  }
  function decorate() {
    if (typeof page === 'undefined' || page !== 'cases') return;
    const old = document.getElementById('mkAppealEntry');
    const detail = document.querySelector('#app .v109-detail');
    if (!detail) { if (old) old.remove(); return; }
    const btn = detail.querySelector('[onclick^="openAppealPanelForCaseV10("]');
    const m = btn && /openAppealPanelForCaseV10\((\d+)\)/.exec(btn.getAttribute('onclick') || '');
    const idx = m ? Number(m[1]) : -1;
    const c = idx >= 0 ? (db.cases || [])[idx] : null;
    const entry = c ? window.mkAppealNearestForCase(c) : null;
    if (!entry) { if (old) old.remove(); return; }
    window.__mkAppealIdx = idx;
    const fresh = card(entry);
    if (old) { old.replaceWith(fresh); return; }
    const head = detail.querySelector('.v109-detail-head');
    if (head && head.nextSibling) detail.insertBefore(fresh, head.nextSibling);
    else detail.insertBefore(fresh, detail.firstChild);
  }
  const origRender = render;
  render = function () { const r = origRender.apply(this, arguments); try { decorate(); } catch (e) { console.warn('[MAKTABY appeal entry]', e); } return r; };
  try { decorate(); } catch (e) { console.warn('[MAKTABY appeal entry]', e); }
})();
