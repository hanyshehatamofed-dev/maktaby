/* maktaby — POA serial guard v1
   Keeps the power-of-attorney serial number unique from now on:
   - the field opens pre-filled with (highest existing serial + 1)
   - saving is blocked when the number already belongs to another POA
   - old duplicate serials are left exactly as they are; the guard only stops new ones */
(function () {
  'use strict';
  if (window.__mkPoaSerialGuard) return;
  window.__mkPoaSerialGuard = true;

  var FORM_ID = 'maktabyPoaFormV11';
  var EDIT_IDS = new WeakMap();

  function list() {
    try {
      if (typeof db !== 'undefined' && db && Array.isArray(db.powerOfAttorneys)) return db.powerOfAttorneys;
    } catch (err) { /* state not ready yet */ }
    return [];
  }
  function highest() {
    return list().reduce(function (m, x) {
      var n = Number(x.serial);
      return Number.isFinite(n) && n > m ? n : m;
    }, 0);
  }
  function usedBy(n, skip) {
    return list().filter(function (p) {
      if (Number(p.serial) !== n) return false;
      if (skip && p.poaId && skip.has(p.poaId)) return false;
      return true;
    });
  }
  function ownerText(rows) {
    var names = rows.map(function (p) { return String(p.name || 'بدون اسم'); }).slice(0, 3);
    return names.join(' — ') + (rows.length > 3 ? ' وآخرين' : '');
  }
  function serialField(form) {
    return form.querySelector('[name="serial"]');
  }
  function box(form) {
    var el = form.querySelector('#mkPoaSerialMsg');
    if (!el) {
      el = document.createElement('div');
      el.id = 'mkPoaSerialMsg';
      el.style.cssText = 'margin:8px 0 0;padding:8px 10px;border-radius:8px;font-size:13px;line-height:1.6;display:none';
      var field = serialField(form);
      if (field && field.parentNode) field.parentNode.appendChild(el);
    }
    return el;
  }
  function paint(form, kind, text) {
    var el = box(form);
    if (!el) return;
    if (!text) { el.style.display = 'none'; el.textContent = ''; return; }
    el.style.display = 'block';
    el.style.background = kind === 'error' ? '#fdecea' : '#fff6e0';
    el.style.color = kind === 'error' ? '#a12622' : '#7a5300';
    el.style.border = '1px solid ' + (kind === 'error' ? '#f3c2bd' : '#f0dcae');
    el.textContent = text;
    var field = serialField(form);
    if (field) field.style.borderColor = kind === 'error' ? '#c0392b' : '';
  }

  function check(form, arm) {
    var field = serialField(form);
    if (!field) return true;
    var raw = String(field.value || '').trim();
    var n = Number(raw);
    if (!raw || !Number.isSafeInteger(n) || n < 1) {
      paint(form, 'error', 'أدخل رقم مسلسل صحيحًا (رقم صحيح من ١ وأكبر).');
      return false;
    }
    if (form.dataset.mkPoaEdit === '1' && raw === form.dataset.mkPoaOrigSerial) {
      paint(form, 'ok', '');
      return true;
    }
    var hits = usedBy(n, EDIT_IDS.get(form));
    if (hits.length) {
      if (arm && form.dataset.mkPoaConfirmed === raw) {
        delete form.dataset.mkPoaConfirmed;
        paint(form, 'ok', '');
        return true;
      }
      if (arm) form.dataset.mkPoaConfirmed = raw; else delete form.dataset.mkPoaConfirmed;
      paint(form, 'warn', 'رقم المسلسل ' + n + ' مستخدم بالفعل في توكيل: ' + ownerText(hits) + '. لو ده نفس التوكيل ومعه موكل تاني، اضغط «حفظ التوكيل» مرة تانية للتأكيد. لو تقصد رقمًا جديدًا، غيّر الرقم — المقترح ' + (highest() + 1) + '.');
      return false;
    }
    delete form.dataset.mkPoaConfirmed;
    paint(form, 'ok', '');
    return true;
  }

  function decorate(form) {
    if (!form || form.dataset.mkPoaGuard === '1') return;
    form.dataset.mkPoaGuard = '1';
    var field = serialField(form);
    if (!field) return;
    var head = form.closest('.dialog') && form.closest('.dialog').querySelector('.dialoghead h2');
    var isEdit = !!(head && /تعديل/.test(head.textContent || ''));
    var skip = new Set();
    if (isEdit) {
      var n0 = Number(String(field.value || '').trim());
      var name0 = String((form.querySelector('[name="name"]') || {}).value || '').trim();
      var same = list().filter(function (p) { return Number(p.serial) === n0; });
      var exact = same.filter(function (p) { return String(p.name || '').trim() === name0; });
      (exact.length ? exact : same).forEach(function (p) { if (p.poaId) skip.add(p.poaId); });
    } else if (!String(field.value || '').trim()) {
      field.value = String(highest() + 1);
    }
    EDIT_IDS.set(form, skip);
    form.dataset.mkPoaOrigSerial = String(field.value || '').trim();
    form.dataset.mkPoaEdit = isEdit ? '1' : '0';

    var note = field.parentNode && field.parentNode.querySelector('small');
    if (note) note.textContent = isEdit
      ? 'المسلسل الحالي محفوظ كما هو. أي تغيير لازم يكون رقمًا غير مستخدم في توكيل آخر.'
      : 'الرقم مقترح تلقائيًا (أعلى مسلسل + ١). لو الرقم مستخدم هيتعرض تحذير، وتأكيد الحفظ بضغطة تانية.';

    field.addEventListener('input', function () { check(form, false); });
    field.addEventListener('blur', function () { check(form, false); });
  }

  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form || form.id !== FORM_ID) return;
    decorate(form);
    if (!check(form, true)) {
      e.preventDefault();
      e.stopPropagation();
      var field = serialField(form);
      if (field) { field.focus(); if (field.select) field.select(); }
    }
  }, true);

  function scan() {
    var overlay = document.getElementById('maktabyPoaEditorV11');
    if (overlay) {
      var form = overlay.querySelector('form#' + FORM_ID);
      if (form) decorate(form);
    }
  }
  document.addEventListener('DOMContentLoaded', scan);
  try {
    new MutationObserver(function () { scan(); }).observe(document.documentElement, { childList: true, subtree: true });
  } catch (err) { /* no observer: the submit hook still enforces the rule */ }
  scan();
  window.mkPoaSerialCheck = function () {
    var form = document.querySelector('form#' + FORM_ID);
    return form ? check(form, false) : null;
  };
  window.mkPoaNextSerial = function () { return highest() + 1; };
})();
