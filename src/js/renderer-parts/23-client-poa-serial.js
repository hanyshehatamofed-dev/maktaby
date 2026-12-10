/* maktaby — «مسلسل التوكيل» inside the add-client form (added Dec 10)
 * The office adds a client and the power of attorney should follow it automatically:
 * - the form carries a «مسلسل التوكيل» field, pre-filled with the highest serial + 1
 * - typing/picking a serial that already exists joins that same POA record instead of
 *   creating a competing one (one POA can cover several clients, they share the serial)
 * - after the client is really saved, the POA row is written and linked to the client
 * No database schema change: the POA register is part of the office state. */
(function () {
  'use strict';
  if (window.__mkClientPoaSerial) return;
  window.__mkClientPoaSerial = true;

  var FIELD = 'mkPoaSerialClient';
  var PENDING = null;

  function poas() {
    try { if (typeof db !== 'undefined' && db && Array.isArray(db.powerOfAttorneys)) return db.powerOfAttorneys; } catch (e) {}
    return [];
  }
  function clientList() {
    try { if (typeof db !== 'undefined' && db && Array.isArray(db.clients)) return db.clients; } catch (e) {}
    return [];
  }
  function highest() {
    return poas().reduce(function (m, x) {
      var n = Number(x.serial);
      return Number.isFinite(n) && n > m ? n : m;
    }, 0);
  }
  function withSerial(n) {
    return poas().filter(function (p) { return Number(p.serial) === n; });
  }
  function uid(prefix) {
    var r = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2, 8);
    return prefix + r;
  }
  function isAddClient() {
    try {
      return typeof formType !== 'undefined' && formType === 'client' &&
        (typeof editingClientIndexV54 === 'undefined' || editingClientIndexV54 === null);
    } catch (e) { return false; }
  }

  function serialOptions() {
    var seen = {};
    return poas().slice()
      .sort(function (a, b) { return Number(b.serial) - Number(a.serial); })
      .filter(function (p) {
        var k = String(p.serial);
        if (seen[k]) return false;
        seen[k] = 1;
        return true;
      })
      .slice(0, 400)
      .map(function (p) {
        return '<option value="' + String(p.serial) + '">' + String(p.name || '') + '</option>';
      }).join('');
  }

  function removeField() {
    var w = document.getElementById(FIELD + '_wrap');
    if (w && w.parentNode) w.parentNode.removeChild(w);
  }

  function hint(input) {
    var note = document.getElementById(FIELD + '_note');
    if (!note) return;
    var n = Number(String(input.value || '').trim());
    if (!Number.isSafeInteger(n) || n < 1) {
      note.textContent = 'اكتب رقم مسلسل صحيحًا (١ وأكبر).';
      note.style.color = '#a12622';
      return;
    }
    var same = withSerial(n);
    if (same.length) {
      note.textContent = 'الرقم ده مستخدم في توكيل لـ «' + String(same[0].name || 'موكل مسجل') + '» — الموكل الجديد هيتضاف على نفس التوكيل بمسلسل ' + n + '.';
      note.style.color = '#7a5300';
    } else {
      note.textContent = 'رقم جديد — هيتسجل توكيل جديد بمسلسل ' + n + ' ويتربط بالموكل.';
      note.style.color = '#3b6b3b';
    }
  }

  function decorate() {
    var form = document.getElementById('form');
    var grid = document.getElementById('formFields');
    if (!form || !grid) return;
    if (!isAddClient()) { removeField(); return; }
    if (document.getElementById(FIELD + '_wrap')) return;
    var wrap = document.createElement('div');
    wrap.className = 'field';
    wrap.id = FIELD + '_wrap';
    wrap.innerHTML = '<label>مسلسل التوكيل</label>' +
      '<input name="' + FIELD + '" type="number" step="1" min="1" list="mkPoaSerialListClient" autocomplete="off" value="' + String(highest() + 1) + '">' +
      '<datalist id="mkPoaSerialListClient">' + serialOptions() + '</datalist>' +
      '<small class="muted" id="' + FIELD + '_note"></small>';
    if (grid.firstChild) grid.insertBefore(wrap, grid.firstChild); else grid.appendChild(wrap);
    var input = wrap.querySelector('[name="' + FIELD + '"]');
    input.addEventListener('input', function () { hint(input); });
    input.addEventListener('change', function () { hint(input); });
    hint(input);
  }

  function block(form, message) {
    var box = document.getElementById('mkPoaSerialClientMsg');
    if (!box) {
      box = document.createElement('div');
      box.id = 'mkPoaSerialClientMsg';
      box.style.cssText = 'margin:8px 0 0;padding:8px 10px;border-radius:8px;font-size:13px;line-height:1.6;background:#fdecea;color:#a12622;border:1px solid #f3c2bd';
      var w = document.getElementById(FIELD + '_wrap');
      (w || form).appendChild(box);
    }
    box.textContent = message;
    box.style.display = 'block';
    var input = form.querySelector('[name="' + FIELD + '"]');
    if (input) { input.focus(); if (input.select) input.select(); }
  }
  function clearBlock() {
    var box = document.getElementById('mkPoaSerialClientMsg');
    if (box) { box.style.display = 'none'; box.textContent = ''; }
  }

  function notice(text) {
    var app = document.getElementById('app');
    if (!app) return;
    var old = document.getElementById('mkPoaAutoNote');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var head = app.querySelector('.pagehead');
    var box = document.createElement('div');
    box.id = 'mkPoaAutoNote';
    box.className = 'notice';
    box.setAttribute('role', 'status');
    box.style.cssText = 'margin:0 0 12px;background:#eef7ee;border:1px solid #cfe6cf';
    box.textContent = text;
    var open = document.createElement('button');
    open.type = 'button';
    open.className = 'btn light';
    open.style.marginInlineStart = '8px';
    open.textContent = 'افتح سجل التوكيلات';
    open.onclick = function () {
      window.poaSearch = '';
      window.poaLimit = 200;
      try { document.querySelector('#nav button[data-page="clients"]').click(); } catch (e) {}
    };
    box.appendChild(open);
    if (head) head.insertAdjacentElement('afterend', box); else app.insertBefore(box, app.firstChild);
  }

  function stickNotice(text) {
    var until = Date.now() + 12000;
    (function inject() {
      if (Date.now() > until) return;
      if (!document.getElementById('mkPoaAutoNote')) notice(text);
      setTimeout(inject, 500);
    })();
  }

  function applyPoa(name, serial) {
    var client = clientList().filter(function (c) { return String(c && c.name || '').trim() === name; }).pop();
    if (!client) return null;
    if (!client.clientId) client.clientId = uid('client_');
    var same = withSerial(serial);
    if (same.some(function (p) { return p.clientId && p.clientId === client.clientId; })) return { joined: true, serial: serial, already: true };
    var template = same[0] || null;
    var row = {
      poaId: uid('poa_'),
      serial: serial,
      name: name,
      clientId: client.clientId,
      poaNumber: template ? String(template.poaNumber || '') : '',
      year: template ? String(template.year || '') : '',
      office: template ? String(template.office || '') : '',
      notes: ''
    };
    poas().push(row);
    if (row.poaNumber && !String(client.powerOfAttorneyNo || '').trim()) client.powerOfAttorneyNo = row.poaNumber;
    return { joined: !!template, serial: serial, poaId: row.poaId };
  }

  function persist() {
    try { if (typeof save === 'function') { save(); return; } } catch (e) {}
    try { if (typeof saveCloudState === 'function') saveCloudState(); } catch (e) {}
  }
  function repaint() {
    try { if (typeof render === 'function') render(); } catch (e) {}
  }

  function watchPending() {
    if (!PENDING) return;
    var p = PENDING;
    var found = clientList().some(function (c) { return String(c && c.name || '').trim() === p.name; });
    if (!found) {
      if (Date.now() - p.at > 12000) PENDING = null;
      return;
    }
    PENDING = null;
    var res = applyPoa(p.name, p.serial);
    if (!res) return;
    persist();
    repaint();
    stickNotice('اتسجل توكيل بمسلسل ' + p.serial + ' واتربط بالموكل «' + p.name + '»' + (res.joined ? ' على نفس التوكيل الموجود' : '') + '.');
  }

  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form || form.id !== 'form' || !isAddClient()) return;
    var input = form.querySelector('[name="' + FIELD + '"]');
    if (!input) return;
    var raw = String(input.value || '').trim();
    var n = Number(raw);
    if (!raw || !Number.isSafeInteger(n) || n < 1) {
      e.preventDefault(); e.stopPropagation();
      block(form, 'أدخل رقم مسلسل التوكيل (رقم صحيح من ١ وأكبر).');
      return;
    }
    clearBlock();
    var name = String((new FormData(form).get('name') || '')).trim();
    if (!name) return;
    PENDING = { name: name, serial: n, at: Date.now() };
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      watchPending();
      if (!PENDING || tries > 60) clearInterval(timer);
    }, 250);
  }, true);

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('#modal [onclick*="closeModal"]') || t.closest('#modal .btn.light')) {
      setTimeout(decorate, 60);
    }
  }, true);

  try {
    new MutationObserver(function () {
      var modal = document.getElementById('modal');
      if (modal && modal.classList.contains('show')) decorate();
    }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    // «حفظ وإضافة آخر» re-renders the fields inside the same modal: put the field back.
    new MutationObserver(function () { decorate(); })
      .observe(document.getElementById('formFields') || document.body, { childList: true });
  } catch (e) { /* the submit hook still carries the serial */ }

  var origOpen = window.openForm;
  if (typeof origOpen === 'function') {
    window.openForm = function (t) {
      var r = origOpen.apply(this, arguments);
      if (t === 'client') setTimeout(decorate, 30);
      return r;
    };
  }
  window.mkClientPoaState = function () { return { pending: PENDING, highest: highest() }; };
  decorate();
})();
