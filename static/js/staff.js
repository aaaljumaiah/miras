// Lists: complaints (per role), work queue, representatives' tasks, notifications.
import { state, T, html, put, $, api, run, read, toast, fmtDate, fmtDateTime, dueChip, stBadge, prBadge, ref, rail, fileList } from './core.js';
import { refreshUnread } from './app.js';
import { loadBrief, briefPanel, riskChip } from './ai.js';

const isBeneficiary = () => state.user.role.code === 'BENEFICIARY';
const TITLES = { INTAKE: 'بانتظار الفرز', TEAM_LEAD: 'المطلوب مني', RESEARCHER: 'المطلوب مني', COMMITTEE_MEMBER: 'بانتظار اللجنة', COMMITTEE_CHAIR: 'بانتظار اللجنة', MANAGER: 'يحتاج متابعة' };
const HINTS = {
  INTAKE: 'شكاوى جديدة أو مستكملة تنتظر التحقق والإحالة', TEAM_LEAD: 'شكاوى تنتظر الإسناد إلى باحث ودراسات تنتظر مراجعتك',
  RESEARCHER: 'شكاوى قيد دراستك وقرارات تتابع تنفيذها', COMMITTEE_MEMBER: 'دراسات مرفوعة تنتظر رأيك', COMMITTEE_CHAIR: 'دراسات مرفوعة تنتظر الرأي والقرار',
  MANAGER: 'شكاوى تجاوزت مدتها المستهدفة أو تنتظر الإسناد',
};

function staffTable(items, risk = null) {
  if (!items.length) return html`<div class="empty"><h3>لا توجد شكاوى هنا</h3><p>ستظهر الشكاوى في هذه القائمة عند وصولها إليك.</p></div>`;
  return html`<div class="scroll"><table class="table"><thead><tr><th>الرقم المرجعي</th><th>الشكوى</th><th>المستفيد</th><th>الحالة</th><th>الأولوية</th><th>مهلة المرحلة</th>${risk ? html`<th>خطر التأخر</th>` : ''}<th>الباحث</th></tr></thead>
    <tbody>${items.map((c) => html`<tr class="click" data-href="#/complaints/${c.id}" tabindex="0">
      <td>${ref(c.reference_no)}</td>
      <td><div class="title">${c.title}</div><div class="small muted">${c.provider.name_ar} | ${c.category.name_ar}</div></td>
      <td>${c.complainant_name}</td><td>${stBadge(c)}</td><td>${prBadge(c.priority)}</td>
      <td>${['CLOSED', 'REJECTED', 'WITHDRAWN'].includes(c.status) ? html`<span class="muted small">${fmtDate(c.closed_at)}</span>` : dueChip(c.stage_due_at, c.sla_breached)}</td>${risk ? html`<td>${risk[c.id] ? riskChip(risk[c.id]) : ''}</td>` : ''}
      <td class="small">${c.researcher || html`<span class="muted">${c.team || 'لم تُسند'}</span>`}</td></tr>`)}</tbody></table></div>`;
}
function beneficiaryCards(items) {
  if (!items.length) {
    return html`<div class="card empty"><h3>${T('لا توجد شكاوى بعد', 'No complaints yet')}</h3><p>${T('إذا لم يحل مقدم الخدمة مشكلتك، قدّم شكواك هنا وتابعها خطوة بخطوة.', 'If the provider did not solve your problem, file your complaint here and follow it step by step.')}</p>
      <a class="btn primary" href="#/complaints/new">${T('قدّم شكوى', 'File a complaint')}</a></div>`;
  }
  return html`<div class="stack">${items.map((c) => html`<a class="card" href="#/complaints/${c.id}" style="display:block;text-decoration:none;color:inherit">
    <div class="row between"><div><h2 style="margin:0">${c.title}</h2><div class="small muted">${ref(c.reference_no)} | ${T(c.provider.name_ar, c.provider.name_en)} | ${fmtDate(c.submitted_at)}</div></div>${stBadge(c)}</div>
    ${rail(c.status)}
    ${c.status === 'RETURNED' ? html`<div class="note warn mt">${T('بانتظار استكمالك: افتح الشكوى وأضف المطلوب قبل', 'Waiting for you: open the complaint and complete it before')} ${fmtDate(c.stage_due_at)}</div>` : ''}</a>`)}</div>`;
}
function bindRows(root) {
  root.onclick = (e) => { const row = e.target.closest('[data-href]'); if (row) location.hash = row.dataset.href; };
  root.onkeydown = (e) => { if (e.key === 'Enter') { const row = e.target.closest('[data-href]'); if (row) location.hash = row.dataset.href; } };
}

export async function list(root) {
  const v = { status: '', q: '', priority: '' };
  if (isBeneficiary()) {
    const data = await api('/api/complaints?size=100');
    put(root, html`<div class="page-head"><div><h1>${T('شكاواي', 'My complaints')}</h1></div><a class="btn primary" href="#/complaints/new">${T('شكوى جديدة', 'New complaint')}</a></div>${beneficiaryCards(data.items)}`);
    return;
  }
  async function load() {
    const qs = new URLSearchParams({ size: 100, ...(v.status && { status: v.status }), ...(v.q && { q: v.q }), ...(v.priority && { priority: v.priority }) });
    const data = await api('/api/complaints?' + qs);
    put($('#rows', root), html`<p class="small muted" style="padding:10px 14px 0">${data.total} شكوى</p>${staffTable(data.items)}`);
  }
  put(root, html`<div class="page-head"><div><h1>الشكاوى</h1><p>كل ما يتيحه دورك من شكاوى، بكل حالاتها</p></div></div>
    <form class="row mb" id="filters"><input type="search" name="q" placeholder="بحث بالرقم المرجعي أو العنوان" style="max-width:320px" aria-label="بحث">
      <select name="status" style="max-width:220px" aria-label="الحالة"><option value="">كل الحالات</option>${state.lookups.statuses.map((s) => html`<option value="${s.code}">${s.ar}</option>`)}</select>
      <select name="priority" style="max-width:160px" aria-label="الأولوية"><option value="">كل الأولويات</option>${state.lookups.priorities.map((p) => html`<option value="${p.code}">${p.ar}</option>`)}</select>
      <button class="btn">تطبيق</button></form>
    <div class="card flush" id="rows"></div>`);
  bindRows(root);
  root.onsubmit = (e) => { e.preventDefault(); Object.assign(v, read(e.target)); run(null, load); };
  await load();
}

export async function inbox(root) {
  const role = state.user.role.code;
  if (isBeneficiary()) { location.hash = '#/complaints'; return; }
  const [data, brief] = await Promise.all([api('/api/complaints?scope=todo&size=100'), loadBrief()]);
  const risk = brief ? Object.fromEntries(brief.items.map((i) => [i.id, i.risk])) : null;
  put(root, html`<div class="page-head"><div><h1>${TITLES[role] || 'المطلوب مني'} <span class="badge b-info plain num">${data.total}</span></h1><p>${HINTS[role] || ''}</p></div></div>
    ${briefPanel(brief)}
    <div class="card flush">${staffTable(data.items, risk)}</div>`);
  bindRows(root);
}

// ---------------------------------------------------------------- provider / department representatives
const REQ_ST = { OPEN: ['بانتظار ردكم', 'b-warn'], ANSWERED: ['تم الرد', 'b-ok'], NO_RESPONSE: ['أُقفل دون رد', 'b-bad'], CANCELLED: ['ملغى', 'b-mute'] };
const ACT_ST = { PENDING: ['بانتظار التنفيذ', 'b-warn'], SUBMITTED: ['بانتظار تحقق الهيئة', 'b-info'], VERIFIED: ['تم التحقق', 'b-ok'], REJECTED: ['لم يُقبل الإثبات', 'b-bad'] };
const caseBox = (k) => html`<dl class="kv small"><dt>الشكوى</dt><dd>${ref(k.reference_no)} ${k.title}</dd><dt>العميل</dt><dd>${k.customer_name}</dd>
  ${k.service_number ? html`<dt>رقم الخدمة</dt><dd>${ref(k.service_number)}</dd>` : ''}${k.provider_ticket_no ? html`<dt>رقم الشكوى لديكم</dt><dd>${ref(k.provider_ticket_no)}</dd>` : ''}
  <dt>نوع الخدمة</dt><dd>${k.service_type_label || '—'}</dd><dt>التصنيف</dt><dd>${k.category}</dd></dl>`;

export async function tasks(root) {
  async function draw() {
    const data = await api('/api/tasks');
    const open = data.requests.filter((r) => r.status === 'OPEN').length + data.actions.filter((a) => ['PENDING', 'REJECTED'].includes(a.status)).length;
    put(root, html`<div class="page-head"><div><h1>المطلوب من جهتي <span class="badge b-info plain num">${open}</span></h1>
      <p>طلبات الإفادة الواردة من الهيئة، والإجراءات التي ألزمت بها قراراتها</p></div></div>
      <h2 class="mb">طلبات الإفادة</h2>
      ${data.requests.length ? data.requests.map((r) => html`<article class="thread"><header><b>${ref(r.request_no)}</b><span class="grow">${r.subject}</span>
          <span class="badge ${REQ_ST[r.status][1]}">${REQ_ST[r.status][0]}</span>${r.status === 'OPEN' ? dueChip(r.due_at, r.is_overdue) : ''}</header>
        <div class="msg">${caseBox(r.case)}<p class="small muted mt">وصف الشكوى (بعد حجب البيانات الشخصية)</p><p class="quote small">${r.case.description}</p>
          ${r.shared_attachments.length ? html`<p class="small muted">مرفقات أتاحها الباحث</p>${fileList(r.shared_attachments)}` : ''}</div>
        <div class="msg"><p class="small muted">نص الطلب من ${r.requested_by} بتاريخ ${fmtDate(r.created_at)}</p><p class="quote">${r.body}</p></div>
        ${r.status === 'ANSWERED' ? html`<div class="msg reply"><p class="small muted">إفادتكم بتاريخ ${fmtDateTime(r.responded_at)} (${r.responded_by})</p><p class="quote">${r.response_body}</p>${fileList(r.response_attachments)}</div>` : ''}
        ${r.status === 'OPEN' ? html`<form class="msg reply" data-form="respond" data-id="${r.id}"><label class="f">نص الإفادة<textarea name="body" required minlength="10"></textarea></label>
          <label class="f">مرفقات مؤيدة <span class="opt">(اختياري)</span><input type="file" name="files" multiple accept=".pdf,.png,.jpg,.jpeg,.docx"></label>
          <button class="btn primary">أرسل الإفادة</button></form>` : ''}</article>`) : html`<div class="card empty"><p>لا توجد طلبات إفادة موجهة لجهتكم.</p></div>`}
      <h2 class="mb mt">إجراءات مطلوب تنفيذها</h2>
      ${data.actions.length ? data.actions.map((a) => html`<article class="thread"><header><b>${ref(a.decision.decision_no)}</b><span class="grow">${a.description}</span>
          <span class="badge ${ACT_ST[a.status][1]}">${ACT_ST[a.status][0]}</span>${['PENDING', 'REJECTED'].includes(a.status) ? dueChip(a.due_at, a.is_overdue) : ''}</header>
        <div class="msg">${caseBox(a.case)}<p class="small muted mt">منطوق القرار الصادر بتاريخ ${fmtDate(a.decision.issued_at)}</p><p class="quote small">${a.decision.decision_text}</p></div>
        ${a.evidence_note ? html`<div class="msg reply"><p class="small muted">بيان التنفيذ المرفوع ${fmtDateTime(a.submitted_at)}</p><p class="quote">${a.evidence_note}</p>${fileList(a.evidence)}
          ${a.verify_note ? html`<p class="small ${a.status === 'REJECTED' ? '' : 'muted'}" ${a.status === 'REJECTED' ? 'style="color:var(--bad)"' : ''}>ملاحظة الهيئة: ${a.verify_note}</p>` : ''}</div>` : ''}
        ${['PENDING', 'REJECTED'].includes(a.status) && a.case.status_ar ? html`<form class="msg reply" data-form="evidence" data-id="${a.id}"><label class="f">بيان التنفيذ<textarea name="note" required minlength="10"></textarea></label>
          <label class="f">إثبات التنفيذ <span class="opt">(اختياري)</span><input type="file" name="files" multiple accept=".pdf,.png,.jpg,.jpeg,.docx"></label>
          <button class="btn primary">ارفع إثبات التنفيذ</button></form>` : ''}</article>`) : html`<div class="card empty"><p>لا توجد إجراءات مطلوبة من جهتكم.</p></div>`}`);
  }
  root.onsubmit = (e) => {
    e.preventDefault();
    const form = e.target, kind = form.dataset.form, data = new FormData(form);
    run($('button', form), async () => {
      await api(kind === 'respond' ? `/api/requests/${form.dataset.id}/respond` : `/api/actions/${form.dataset.id}/evidence`, { form: data });
      toast(kind === 'respond' ? 'أُرسلت الإفادة إلى الباحث المختص' : 'رُفع إثبات التنفيذ وهو بانتظار تحقق الهيئة', 'ok');
      await draw();
    });
  };
  await draw();
}

export async function notifications(root) {
  async function draw() {
    const data = await api('/api/notifications');
    put(root, html`<div class="page-head"><div><h1>${T('الإشعارات', 'Notifications')}</h1></div>
        ${data.unread ? html`<button class="btn" data-act="all">${T('تعليم الكل كمقروء', 'Mark all as read')}</button>` : ''}</div>
      <div class="card flush">${data.items.length ? html`<table class="table"><tbody>${data.items.map((n) => html`<tr class="click" data-link="${n.link || ''}" data-id="${n.id}">
        <td style="width:1%">${n.is_read ? '' : html`<span class="badge b-info">${T('جديد', 'New')}</span>`}</td>
        <td><div class="title">${n.title}</div><div class="small muted">${n.body}</div></td><td class="small muted" style="white-space:nowrap">${fmtDateTime(n.created_at)}</td></tr>`)}</tbody></table>`
        : html`<div class="empty"><p>${T('لا توجد إشعارات.', 'No notifications.')}</p></div>`}</div>`);
  }
  root.onclick = (e) => {
    if (e.target.closest('[data-act=all]')) return run(null, async () => { await api('/api/notifications/read', { json: { all: true } }); await draw(); refreshUnread(); });
    const row = e.target.closest('tr[data-id]');
    if (row) run(null, async () => {
      await api('/api/notifications/read', { json: { ids: [+row.dataset.id] } });
      refreshUnread();
      if (row.dataset.link) location.hash = row.dataset.link; else await draw();
    });
  };
  await draw();
}
