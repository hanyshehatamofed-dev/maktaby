/* MAKTABY — مصدر واحد لفلوس الموكل + ربط «وارد» الأتعاب بالاتفاق والتحصيل.
   اتفاق واحد نشط -> الدفعة عليه. مفيش اتفاق -> اتفاق جديد (الإجمالي يتحدد بعدين). أكتر من واحد -> يختار.
   «إيراد آخر» مش بيتحسب أتعاب. mkMoneyRefresh بيحدّث الكروت بعد الحفظ. mkMoneyReconcile قراءة فقط. */
(() => {
  'use strict';
  if (window.__mkMoneySingle) return;
  window.__mkMoneySingle = true;
  const N = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  const nrm = v => N(v).replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLocaleLowerCase('ar');
  const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  const fmt = v => (Number(v) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' ج';
  const uid = p => p + (globalThis.crypto?.randomUUID?.() || (Date.now() + '-' + Math.random().toString(36).slice(2)));
  const who = () => (typeof currentUser !== 'undefined' && currentUser && currentUser.name) || '';
  const nowIso = () => new Date().toISOString();
  const agree = () => { if (!Array.isArray(db.clientFeeAgreements)) db.clientFeeAgreements = []; return db.clientFeeAgreements; };
  const pays = () => { if (!Array.isArray(db.clientFeePayments)) db.clientFeePayments = []; return db.clientFeePayments; };
  const activeAgreements = () => agree().filter(a => a && !a.deletedAt && !a.voidedAt);
  const clientKey = c => String((c && (c.clientId || (c.id != null && c.id !== '' ? c.id : ''))) || (c && c.name) || '');
  const findClient = name => (db.clients || []).find(c => nrm(c.name) === nrm(name)) || null;
  function ownsAgreement(a, c) {
    if (!a || !c) return false;
    if (a.ownerType || a.ownerId) {
      const owner = String(a.ownerId == null ? '' : a.ownerId);
      return a.ownerType === 'client' && (owner === clientKey(c) || nrm(owner) === nrm(c.name));
    }
    return nrm(a.client) === nrm(c.name);
  }
  function clientMoney(c) {
    const rows = c ? activeAgreements().filter(a => ownsAgreement(a, c)) : [];
    let agreed = 0, collected = 0, pendingTotal = false;
    const detail = rows.map(a => {
      const total = Math.max(0, num(a.total));
      const paid = pays().filter(p => !p.voidedAt && String(p.agreementId) === String(a.id)).reduce((n, p) => n + Math.max(0, num(p.amount)), 0);
      const pending = !!a.pendingTotal && total === 0;
      if (pending) pendingTotal = true;
      agreed += total; collected += paid;
      return { agreement: a, total, paid, pendingTotal: pending, remaining: total ? Math.max(0, total - paid) : 0 };
    });
    return { rows: detail, agreed, collected, remaining: detail.reduce((n, d) => n + (d.total ? d.remaining : 0), 0), pendingTotal };
  }
  window.mkMoneyClientMoney = clientMoney;
  function chooseAgreement(list, clientName) {
    const lines = list.map((a, i) => (i + 1) + '- ' + N(a.description || 'اتفاق') + ' — المتفق: ' + fmt(a.total) + (a.createdAt ? ' — ' + String(a.createdAt).slice(0, 10) : ''));
    const ans = prompt('العميل ' + clientName + ' عنده ' + list.length + ' اتفاقات نشطة. اكتب رقم الاتفاق اللي الدفعة تتحسب عليه:\n' + lines.join('\n'), '');
    if (ans === null) return { cancelled: true };
    const i = Number(String(ans).trim()) - 1;
    if (!Number.isInteger(i) || i < 0 || i >= list.length) { alert('اختيار غير صحيح. لم يتم تسجيل الوارد.'); return { cancelled: true }; }
    return { agreement: list[i] };
  }
  function newAgreement(client, title) {
    const rec = { id: uid('fee10-'), client: N(client.name), ownerType: 'client', ownerId: clientKey(client) || N(client.name), total: 0, pendingTotal: true, description: 'اتفاق من وارد — ' + N(title || 'أتعاب'), createdBy: who(), createdAt: nowIso() };
    agree().push(rec);
    return rec;
  }
  window.mkMoneyLinkIncome = function (obj, prev) {
    if (!obj || N(obj.category) !== 'أتعاب' || !N(obj.client)) return null;
    const client = findClient(obj.client);
    if (!client) return null;
    const amount = Math.max(0, num(obj.amount));
    const linkedId = N(prev && prev.feePaymentId);
    if (linkedId) {
      const pay = pays().find(p => String(p.id) === linkedId);
      if (pay) { pay.amount = amount; pay.date = N(obj.date) || pay.date; pay.notes = N(obj.title) || pay.notes || ''; return { agreementId: pay.agreementId, paymentId: pay.id }; }
    }
    const list = activeAgreements().filter(a => ownsAgreement(a, client));
    const choice = obj && obj.__mkAgreementChoice ? obj.__mkAgreementChoice : null;
    let agreement = null;
    if (choice && choice.mode === 'existing' && choice.agreementId) agreement = list.find(a => String(a.id) === String(choice.agreementId)) || null;
    else if (choice && choice.mode === 'new') agreement = newAgreement(client, obj.title);
    if (!agreement) {
      if (list.length === 1) agreement = list[0];
      else if (list.length === 0) agreement = newAgreement(client, obj.title);
      else { const pick = chooseAgreement(list, client.name); if (pick.cancelled) return { cancelled: true }; agreement = pick.agreement; }
    }
    const pay = { id: uid('pay10-'), agreementId: agreement.id, client: client.name, amount, date: N(obj.date) || (typeof today === 'function' ? today() : nowIso().slice(0, 10)), method: 'وارد — ' + N(obj.category || 'أتعاب'), notes: N(obj.title) || '', receivedBy: who(), createdAt: nowIso(), transactionId: N(obj.id) || '' };
    pays().push(pay);
    return { agreementId: agreement.id, paymentId: pay.id };
  };
  function paintStrip() {
    const strip = document.getElementById('mkClientStrip');
    if (!strip || typeof page === 'undefined' || page !== 'clientProfile') return;
    const c = (db.clients || []).find(x => x.name === selectedClientNameV54);
    if (!c) return;
    const m = clientMoney(c);
    [...strip.querySelectorAll('.mk2-card')].forEach(card => {
      const label = N(card.querySelector('span')?.textContent), b = card.querySelector('b');
      if (!b) return;
      if (label === 'المتفق عليه') b.textContent = (m.pendingTotal && !m.agreed) ? 'غير محدد' : fmt(m.agreed);
      else if (label === 'المدفوع') b.textContent = fmt(m.collected);
      else if (label === 'المتبقي') {
        b.textContent = (m.pendingTotal && !m.agreed) ? '—' : fmt(m.remaining);
        card.classList.toggle('red', !(m.pendingTotal && !m.agreed) && m.remaining > 0);
        card.classList.toggle('green', (m.pendingTotal && !m.agreed) || m.remaining <= 0);
      }
    });
  }
  function refresh() {
    try { paintStrip(); } catch (e) { console.warn('[MAKTABY money refresh strip]', e); }
    try {
      const box = document.getElementById('feeAccountsV10');
      if (box && typeof window.mountFeeAccountsV10 === 'function' && typeof page !== 'undefined' && page === 'clientProfile') {
        const c = (db.clients || []).find(x => x.name === selectedClientNameV54);
        if (c) window.mountFeeAccountsV10({ type: 'client', id: clientKey(c), name: c.name, container: box });
      }
    } catch (e) { console.warn('[MAKTABY money refresh fee card]', e); }
    try { decorateFeeCard(); } catch (e) { console.warn(e); }
  }
  window.mkMoneySetAgreementTotal = async function (id) {
    const a = activeAgreements().find(x => String(x.id) === String(id));
    if (!a) return;
    const v = prompt('المبلغ الإجمالي المتفق عليه لهذا الاتفاق (جنيه):', String(Number(a.total) || ''));
    if (v === null) return;
    const n = Math.round(Number(v) * 100) / 100;
    if (!Number.isFinite(n) || n < 0) { alert('أدخل مبلغًا صحيحًا.'); return; }
    a.total = n; a.pendingTotal = n <= 0; a.totalSetAt = nowIso(); a.totalSetBy = who();
    try { if (typeof save === 'function') await save(); } catch (e) { alert('تعذر الحفظ: ' + (e && e.message || e)); return; }
    refresh();
  };
  function decorateFeeCard() {
    try {
      const box = document.getElementById('feeAccountsV10');
      if (!box) return;
      activeAgreements().forEach(a => {
        if (!(a.pendingTotal && !(Number(a.total) > 0))) return;
        const anchorBtn = box.querySelector('[data-fee-payment="' + a.id + '"]');
        const cell = anchorBtn && anchorBtn.parentElement;
        if (!cell || cell.querySelector('[data-mk-set-total]')) return;
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'btn light'; b.setAttribute('data-mk-set-total', ''); b.textContent = 'تحديد الإجمالي';
        b.addEventListener('click', () => window.mkMoneySetAgreementTotal(a.id));
        cell.prepend(b);
      });
    } catch (e) { console.warn('[MAKTABY money fee card decorate]', e); }
  }
  window.mkMoneyRefresh = refresh;
  /* ---------- lifecycle: snapshot / apply / void / repair ---------- */
  function snapshot() {
    return { agree: JSON.parse(JSON.stringify(agree())), pays: JSON.parse(JSON.stringify(pays())), tx: JSON.parse(JSON.stringify(db.transactions || [])) };
  }
  function restore(s) {
    if (!s) return;
    db.clientFeeAgreements = s.agree; db.clientFeePayments = s.pays; db.transactions = s.tx;
  }
  window.mkMoneySnapshot = snapshot;
  window.mkMoneyRestore = restore;
  window.mkMoneyApplyIncome = function (obj, prev) {
    if (!obj) return { ok: true, patch: null };
    const isFee = N(obj.category) === 'أتعاب';
    const linkedPrev = !!(prev && (prev.feePaymentId || prev.agreementId));
    if (linkedPrev) {
      const sameClient = nrm(obj.client) === nrm(prev.client);
      if (!isFee || !sameClient) {
        return { blocked: true, message: 'الصف ده مربوط بدفعة أتعاب. مش مسموح تغيّر نوعه لـ«إيراد آخر» ولا اسم العميل عليه. الغِ الحركة وأنشئ واحدة جديدة، والدفعة هتتشال مع الإلغاء.' };
      }
    }
    if (!isFee || !N(obj.client)) return { ok: true, patch: null };
    const dup = (db.transactions || []).find(t => t && t !== prev && t.kind === 'وارد' && !t.voidedAt &&
      nrm(t.client) === nrm(obj.client) && num(t.amount) === num(obj.amount) && N(t.date) === N(obj.date) &&
      (!N(obj.title) || N(t.title) === N(obj.title)));
    if (dup) {
      return { blocked: true, message: 'فيه حركة وارد مسجلة بالفعل بنفس العميل والمبلغ والتاريخ' + (N(obj.title) ? ' والبيان' : '') + '. مش هتتسجل تاني عشان الفلوس ما تتعدش مرتين. لو دي دفعة تانية فعلًا، غيّر البيان أو التاريخ.' };
    }
    const link = window.mkMoneyLinkIncome(obj, prev);
    if (link && link.cancelled) return { cancelled: true };
    if (!link || !link.agreementId) return { ok: true, patch: null };
    return { ok: true, patch: { agreementId: link.agreementId, paymentId: link.paymentId } };
  };
  window.mkMoneyVoidIncome = function (indexOrId, reason) {
    const idx = typeof indexOrId === 'number' ? indexOrId : (db.transactions || []).findIndex(t => String(t.id) === String(indexOrId));
    const tx = idx >= 0 ? (db.transactions || [])[idx] : null;
    if (!tx) return { voided: false, paymentId: null };
    const pid = N(tx.feePaymentId);
    const pay = pid ? pays().find(p => String(p.id) === pid) : null;
    if (!pay || pay.voidedAt) return { voided: false, paymentId: null };
    pay.voidedAt = nowIso();
    pay.voidedBy = who();
    pay.voidReason = N(reason) || 'إلغاء حركة الوارد';
    pay.voidedWithIncome = N(tx.id);
    return { voided: true, paymentId: pay.id };
  };
  function repair() {
    let changed = false;
    const txById = new Map((db.transactions || []).map(t => [String(t.id), t]));
    const seen = new Set();
    pays().forEach(p => {
      const tid = N(p.transactionId);
      if (!tid || p.voidedAt) return;
      const tx = txById.get(tid);
      if (!tx) { p.voidedAt = nowIso(); p.voidedBy = 'mkMoneyRepair'; p.voidReason = 'حركة الوارد مش موجودة'; changed = true; return; }
      if (tx.voidedAt) { p.voidedAt = nowIso(); p.voidedBy = 'mkMoneyRepair'; p.voidReason = 'حركة الوارد ملغية'; changed = true; return; }
      if (seen.has(tid)) { p.voidedAt = nowIso(); p.voidedBy = 'mkMoneyRepair'; p.voidReason = 'دفعة مكررة على نفس الحركة'; changed = true; return; }
      seen.add(tid);
    });
    (db.transactions || []).forEach(t => {
      const pid = N(t.feePaymentId);
      if (!pid) return;
      const pay = pays().find(p => String(p.id) === pid);
      if (!pay || pay.voidedAt) { delete t.feePaymentId; delete t.agreementId; changed = true; }
    });
    return changed;
  }
  window.mkMoneyRepair = repair;
  function reconcileRows() {
    return (db.transactions || []).filter(t => t && t.kind === 'وارد' && !t.voidedAt).map(t => {
      const client = findClient(t.client);
      const list = client ? activeAgreements().filter(a => ownsAgreement(a, client)) : [];
      return { id: t.id, date: N(t.date), client: N(t.client), amount: num(t.amount), title: N(t.title), category: N(t.category), hasClientFile: !!client, agreements: list.length, agreementLabel: list.length === 1 ? N(list[0].description || 'اتفاق') : '', linked: !!(N(t.feePaymentId) || N(t.agreementId)) };
    }).filter(r => r.hasClientFile && r.agreements > 0 && !r.linked);
  }
  window.mkMoneyReconcileRows = reconcileRows;
  window.mkMoneyReconcile = function () {
    const rows = reconcileRows(), total = rows.reduce((n, r) => n + r.amount, 0);
    let m = document.getElementById('mkMoneyReconcileModal');
    if (m) m.remove();
    m = document.createElement('div');
    m.id = 'mkMoneyReconcileModal';
    m.setAttribute('dir', 'rtl');
    m.style.cssText = 'position:fixed;inset:0;z-index:2147482100;background:#0007;display:flex;align-items:center;justify-content:center;padding:12px';
    const box = document.createElement('div');
    box.style.cssText = 'background:#fff;color:#172536;border-radius:14px;max-width:900px;width:100%;max-height:88vh;overflow:auto;padding:16px';
    const body = rows.length
      ? '<div style="overflow:auto"><table><thead><tr><th>التاريخ</th><th>العميل</th><th>المبلغ</th><th>البيان</th><th>الاتفاق المقترح</th></tr></thead><tbody>' + rows.map(r => '<tr><td>' + r.date + '</td><td>' + r.client + '</td><td>' + fmt(r.amount) + '</td><td>' + (r.title || r.category) + '</td><td>' + (r.agreements === 1 ? r.agreementLabel : r.agreements + ' اتفاقات — يحتاج اختيار') + '</td></tr>').join('') + '</tbody></table></div>'
      : '<p>مفيش صفوف مطابقة.</p>';
    box.innerHTML = '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><b style="flex:1;font-size:16px">🔗 مطابقة الوارد مع الأتعاب (قراءة فقط)</b><button type="button" class="btn light" data-x>إغلاق</button></div>'
      + '<div style="font-size:12.5px;color:#556;margin-bottom:8px">صفوف «وارد» لموكلين عندهم اتفاقات ومش مربوطة بدفعة: ' + rows.length + ' صف بإجمالي ' + fmt(total) + '. التقرير بيقرأ بس ومش بيربط ولا بيعدّل أي حاجة.</div>' + body;
    m.appendChild(box);
    document.body.appendChild(m);
    m.addEventListener('mousedown', e => { if (e.target === m) m.remove(); });
    box.querySelector('[data-x]').onclick = () => m.remove();
  };
  function injectReconcileButton() {
    try {
      if (typeof page === 'undefined' || page !== 'accounts') return;
      if (typeof isAdmin === 'function' && !isAdmin()) return;
      if (document.getElementById('mkMoneyReconcileBtn')) return;
      const app = document.getElementById('app');
      if (!app) return;
      const btn = document.createElement('button');
      btn.type = 'button'; btn.id = 'mkMoneyReconcileBtn'; btn.className = 'btn light'; btn.textContent = '🔗 مطابقة الوارد مع الأتعاب';
      btn.style.cssText = 'margin:6px 0';
      btn.addEventListener('click', () => window.mkMoneyReconcile());
      const head = app.querySelector('.pagehead');
      if (head) head.appendChild(btn); else app.prepend(btn);
    } catch (e) { console.warn('[MAKTABY money reconcile button]', e); }
  }
  const origRender = render;
  render = function () { try { repair(); } catch (e) { console.warn('[MAKTABY money repair]', e); } const r = origRender.apply(this, arguments); try { injectReconcileButton(); } catch (e) { console.warn(e); } try { decorateFeeCard(); } catch (e) { console.warn(e); } return r; };
  try { repair(); } catch (e) { console.warn('[MAKTABY money repair]', e); }
  try { injectReconcileButton(); } catch (e) { console.warn(e); }
})();
