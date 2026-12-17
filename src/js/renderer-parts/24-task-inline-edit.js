/* MAKTABY — inline task editing in the tasks table.
   Edit the due date, priority, task text, status and assignee in place:
   no modal, no 12-field form. Enter or leaving the field saves, Esc cancels.
   Same save rules as the form: task history entry, completion archive, cloud delta.
   Limited staff keep the form because their edits go through approval requests. */
(()=>{'use strict';
  if (window.__mkTaskInlineEdit) return;
  window.__mkTaskInlineEdit = true;

  const STATUSES = ['مطلوب', 'جارٍ التنفيذ', 'تم التنفيذ', 'منتهي'];
  const PRIORITIES = ['عادية', 'متوسطة', 'عاجلة'];
  const TABLE_SEL = '#app .task-table-scroll table';

  function canEditInline() {
    try { return typeof canManageOffice === 'function' && canManageOffice(); } catch (_) { return false; }
  }
  function taskIndexFromRow(tr) {
    const btn = tr.querySelector('[onclick*="editTask("]');
    if (!btn) return -1;
    const m = /editTask\((\d+)\)/.exec(btn.getAttribute('onclick') || '');
    return m ? Number(m[1]) : -1;
  }
  function options(list, current) {
    const all = list.slice();
    if (current && all.indexOf(current) === -1) all.push(current);
    return all;
  }
  function commit(index, field, value) {
    if (!canEditInline()) return;
    const tasks = (typeof db !== 'undefined' && db && Array.isArray(db.tasks)) ? db.tasks : null;
    if (!tasks) return;
    const current = tasks[index];
    if (!current) return;
    const next = String(value == null ? '' : value).trim();
    const before = String(current[field] == null ? '' : current[field]);
    if (before === next) return;
    const updated = Object.assign({}, current);
    updated[field] = next;
    try { if (typeof ensureTaskIdentityV10 === 'function') updated._id = ensureTaskIdentityV10(current); } catch (_) {}
    try {
      if (typeof recordTaskHistoryV106 === 'function' && typeof taskChangeSummaryV106 === 'function') {
        recordTaskHistoryV106(updated, 'تعديل مباشر', taskChangeSummaryV106(current, updated));
      }
    } catch (_) {}
    let archived = false;
    try {
      if (typeof taskStatusIsCompletedV10 === 'function' && taskStatusIsCompletedV10(updated.status)) {
        updated.status = 'تم التنفيذ';
        updated.completionDate = updated.completionDate || (typeof today === 'function' ? today() : new Date().toISOString().slice(0, 10));
        updated.completionNote = String(updated.completionNote || updated.notes || '').trim();
        updated.completedBy = updated.completedBy || updated.assignee || (typeof currentUser !== 'undefined' && currentUser && currentUser.name) || 'غير محدد';
        if (typeof archiveCompletedTaskV109 === 'function') {
          archiveCompletedTaskV109(updated, index, (typeof currentUser !== 'undefined' && currentUser && currentUser.name) || 'الإدارة');
          archived = true;
        }
      }
    } catch (_) {}
    if (!archived) tasks[index] = updated;
    // Moving a task into the archive touches another section, so the single-row
    // path cannot express it: keep the full save for that case.
    if (archived) { if (typeof save === 'function') save(); return; }
    persistTaskRow(index, updated, beforeTask(field, current));
  }

  function beforeTask(field, current) {
    const o = {};
    o[field] = current[field] == null ? '' : current[field];
    return o;
  }

  // One round trip with only the edited task. The DB function is added separately;
  // until it exists (or if it errors) we fall back to the normal delta save.
  async function persistTaskRow(index, updated, before) {
    // history lives inside the row, so it must travel with the patch or the edit
    // history would be lost on the next reload.
    const patch = {};
    Object.keys(updated).forEach(k => {
      if (k === '_id') return;
      patch[k] = updated[k];
    });
    try {
      if (typeof sb === 'undefined' || !sb || !sb.rpc) throw new Error('no client');
      const expected = (typeof cloudStateVersions !== 'undefined' && cloudStateVersions) ? cloudStateVersions.office_shared_state : null;
      const r = await sb.rpc('maktaby_patch_task', {
        p_task_id: String(updated._id || ''),
        p_task_index: index,
        p_before: before,
        p_patch: patch,
        p_expected_updated_at: expected
      });
      if (r && !r.error) {
        if (r.data && r.data.office_shared_state_updated_at && typeof cloudStateVersions !== 'undefined') {
          cloudStateVersions.office_shared_state = r.data.office_shared_state_updated_at;
        }
        try { if (typeof setCloudStatus === 'function') setCloudStatus('تم الحفظ والمزامنة'); } catch (_) {}
        try { if (typeof render === 'function') render(); } catch (_) {}
        return;
      }
      const msg = String((r && r.error && (r.error.message || r.error.code)) || '');
      const code = String((r && r.error && r.error.code) || '');
      // Someone else saved this section first: stop, do not fall back and overwrite.
      if (code === '40001' || /revision conflict|changed on server/i.test(msg)) {
        try { if (typeof alert === 'function') alert('حد تاني حفظ نفس القسم قبل التعديل. التعديل لم يُحفظ — أعد تحميل البيانات وكرر.'); } catch (_) {}
        try { if (typeof loadCloudState === 'function') loadCloudState().catch(function () {}); } catch (_) {}
        return;
      }
      if (!/does not exist|PGRST202|404|schema cache/i.test(msg)) throw new Error(msg || 'patch failed');
    } catch (e) {
      console.warn('[MAKTABY inline task edit] row save unavailable, using full section save:', e && e.message);
    }
    if (typeof save === 'function') save();
  }

  function textEditor(value, onCommit, onCancel) {
    const input = document.createElement('input');
    input.type = 'text';
    input.value = value;
    input.className = 'mk-inline-input';
    input.style.cssText = 'width:100%;font:inherit;padding:5px 7px;border:1px solid #cdd8e4;border-radius:7px;background:#fff';
    let done = false;
    const fire = () => { if (done) return; done = true; onCommit(input.value); };
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); fire(); input.blur(); }
      else if (e.key === 'Escape') { done = true; onCancel(); }
    });
    input.addEventListener('blur', () => { if (!done) fire(); });
    return input;
  }
  function selectEditor(list, value, onCommit) {
    const sel = document.createElement('select');
    sel.className = 'mk-inline-select';
    sel.style.cssText = 'font:inherit;padding:4px 6px;border:1px solid #cdd8e4;border-radius:7px;background:#fff';
    options(list, value).forEach(v => {
      const o = document.createElement('option');
      o.value = v; o.textContent = v;
      if (v === value) o.selected = true;
      sel.appendChild(o);
    });
    sel.addEventListener('change', () => onCommit(sel.value));
    return sel;
  }
  function dateEditor(value, onCommit) {
    const input = document.createElement('input');
    input.type = 'date';
    input.value = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
    input.className = 'mk-inline-date';
    input.style.cssText = 'font:inherit;padding:4px 6px;border:1px solid #cdd8e4;border-radius:7px;background:#fff';
    input.addEventListener('change', () => onCommit(input.value));
    return input;
  }

  function decorate() {
    if (typeof page === 'undefined' || page !== 'tasks') return;
    if (!canEditInline()) return;
    const tables = Array.from(document.querySelectorAll(TABLE_SEL));
    if (!tables.length) return;
    const rows = tables.reduce((all, t) => all.concat(Array.from(t.querySelectorAll('tbody tr'))), []);
    rows.forEach(tr => {
      if (tr.dataset.mkInlineEdit === '1') return;
      const index = taskIndexFromRow(tr);
      if (index < 0) return;
      const tasks = (typeof db !== 'undefined' && db && Array.isArray(db.tasks)) ? db.tasks : null;
      const task = tasks ? tasks[index] : null;
      if (!task) return;
      tr.dataset.mkInlineEdit = '1';
      const cells = Array.from(tr.children);
      const rebuild = () => { try { if (typeof render === 'function') render(); } catch (_) {} };
      const cancel = () => rebuild();
      // 0: due date, 1: priority, 3: task text, 5: status
      if (cells[0]) {
        const old = cells[0].textContent.trim();
        cells[0].textContent = '';
        cells[0].appendChild(dateEditor(String(task.date || old), v => commit(index, 'date', v)));
      }
      if (cells[1]) {
        const old = cells[1].textContent.trim();
        cells[1].textContent = '';
        cells[1].appendChild(selectEditor(PRIORITIES, String(task.priority || old), v => commit(index, 'priority', v)));
      }
      if (cells[3]) {
        const old = cells[3].textContent.trim();
        cells[3].textContent = '';
        cells[3].appendChild(textEditor(String(task.task || old), v => commit(index, 'task', v), cancel));
      }
      if (cells[5]) {
        const old = cells[5].textContent.trim();
        cells[5].textContent = '';
        cells[5].appendChild(selectEditor(STATUSES, String(task.status || old), v => commit(index, 'status', v)));
      }
      // 6: assignee lives with the row actions; add a compact selector before the buttons
      if (cells[6] && !cells[6].querySelector('.mk-inline-assignee')) {
        const names = [];
        try { (db.employees || []).forEach(e => { const n = String((e && e.name) || '').trim(); if (n) names.push(n); }); } catch (_) {}
        const wrap = document.createElement('div');
        wrap.className = 'mk-inline-assignee';
        wrap.style.cssText = 'display:flex;gap:4px;align-items:center;margin-bottom:4px';
        const label = document.createElement('span');
        label.textContent = 'المسؤول:';
        label.style.cssText = 'font-size:11px;color:#5b6b82';
        const sel = selectEditor(names, String(task.assignee || ''), v => commit(index, 'assignee', v));
        wrap.appendChild(label);
        wrap.appendChild(sel);
        cells[6].insertBefore(wrap, cells[6].firstChild);
      }
    });
  }

  // exposed so the behaviour can be exercised in a test harness
  window.__mkTaskInlineCommit = commit;
  window.__mkTaskInlineDecorate = decorate;

  const originalRender = render;
  render = function () {
    const result = originalRender.apply(this, arguments);
    try { decorate(); } catch (e) { console.warn('[MAKTABY inline task edit]', e); }
    return result;
  };
  try { decorate(); } catch (_) {}
})();
