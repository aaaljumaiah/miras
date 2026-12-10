// The complaint file: one page whose content and actions depend on who is looking at it.
// The server decides what the viewer receives and which actions are allowed; this page only renders that.
import { state, T, html, put, $, $$, api, run, read, toast, modal, fmtDate, fmtDateTime, dueChip, stBadge, prBadge, ref, rail, fileList } from './core.js';
import { refreshUnread } from './app.js';

const REQ_ST = { OPEN: ['بانتظار الرد', 'Awaiting reply', 'b-warn'], ANSWERED: ['تم الرد', 'Answered', 'b-ok'], NO_RESPONSE: ['لم يرد خلال المهلة', 'No reply in time', 'b-bad'], CANCELLED: ['ملغى', 'Cancelled', 'b-mute'] };
const ACT_ST = { PENDING: ['بانتظار التنفيذ', 'Awaiting execution', 'b-warn'], SUBMITTED: ['بانتظار التحقق', 'Awaiting verification', 'b-info'], VERIFIED: ['تم التحقق من التنفيذ', 'Verified', 'b-ok'], REJECTED: ['لم يُقبل الإثبات', 'Proof not accepted', 'b-bad'] };
const TARGET = { PROVIDER: ['مقدم الخدمة', 'the service provider'], DEPARTMENT: ['إدارة داخلية', 'an internal department'], COMPLAINANT: ['المستفيد', 'you'] };
const OUT_CLS = { UPHELD: 'b-ok', DISMISSED: 'b-mute', RETURNED: 'b-warn' };
const OUT_EN = { UPHELD: 'Complaint upheld', DISMISSED: 'Complaint dismissed', RETURNED: 'Returned for further study' };
const AGENT_ROLES = ['INTAKE', 'TEAM_LEAD', 'RESEARCHER', 'MANAGER'];
const GOALS = { TRIAGE: 'تجهيز قرار الفرز', ASSIGN: 'اقتراح الباحث المناسب', STUDY: 'الخطوة التالية في الدراسة', NONE: 'لا إجراء مقترح الآن' };
const PROP_ST = { PENDING: ['بانتظار قرارك', 'b-warn'], APPROVED: ['اعتُمد ونُفّذ', 'b-ok'], REJECTED: ['رُفض', 'b-mute'], STALE: ['سقط: تغيرت حالة الشكوى', 'b-mute'], INFO: ['للاطلاع', 'b-info'] };
const badge3 = (map, key) => html`<span class="badge ${map[key][2]}">${T(map[key][0], map[key][1])}</span>`;

export async function detail(root, m) {
  const id = m.params.id, L = state.lookups, role = state.user.role.code, staff = role !== 'BENEFICIARY';
  let c = (await api(`/api/complaints/${id}`)).complaint;
  const v = { tab: m.query.tab || 'details', run: null };
  const agentOn = AGENT_ROLES.includes(role);
  if (agentOn) { try { v.run = (await api(`/api/complaints/${id}/agent/runs`)).items[0] || null; } catch { v.run = null; } }
  const has = (a) => c.allowed.includes(a);
  const set = (data, message) => { c = data.complaint; if (message) toast(message, 'ok'); draw(); refreshUnread(); };
  const open = () => !['CLOSED', 'REJECTED', 'WITHDRAWN'].includes(c.status);

  // ------------------------------------------------------------ header
  const head = () => html`
    <div class="page-head"><div><a class="small" href="${staff ? '#/inbox' : '#/complaints'}">${T('العودة إلى القائمة', 'Back to the list')}</a>
      <h1>${c.title}</h1><p>${ref(c.reference_no)} | ${T(c.provider.name_ar, c.provider.name_en)} | ${T(c.category.name_ar, c.category.name_en)}</p></div>
      <div class="row">${staff ? prBadge(c.priority) : ''}${stBadge(c)}</div></div>
    <div class="card mb">${rail(c.status)}
      <div class="row between small mt">
        <span class="muted">${T('تاريخ التقديم', 'Submitted')}: ${fmtDate(c.submitted_at)}</span>
        ${open() && c.holder && state.lang !== 'en' ? html`<span>الشكوى الآن لدى: <b>${c.holder}</b></span>` : ''}
        ${open() ? html`<span>${T('الموعد المستهدف للبت', 'Target date for a decision')}: <b>${fmtDate(c.overall_due_at)}</b></span>` : html`<span class="muted">${T('تاريخ الانتهاء', 'Finished')}: ${fmtDate(c.closed_at)}</span>`}
        ${staff && open() && c.stage_due_at ? html`<span>مهلة المرحلة: ${dueChip(c.stage_due_at, c.sla_breached)}</span>` : ''}
      </div></div>`;

  // ------------------------------------------------------------ tab: details
  function details() {
    const p = c.complainant;
    return html`<div class="card stack">
      ${c.status === 'RETURNED' ? html`<div class="note warn"><b>${T('المطلوب استكماله:', 'To be completed:')}</b> ${c.return_reason}</div>` : ''}
      ${c.rejection_reason ? html`<div class="note bad"><b>${T('رُفض تصعيد الشكوى. السبب:', 'The escalation was rejected. Reason:')}</b> ${c.rejection_reason}</div>` : ''}
      ${!staff && c.status === 'CLOSED' && c.closure_reason === 'EXECUTED' ? html`<div class="note ok outcome"><b>${T('تمت معالجة شكواك وحل المشكلة.', 'Your complaint was handled and the problem resolved.')}</b> ${has('rate') ? T('نرجو تقييم الخدمة والموظف والموقع.', 'Please rate the service, the officer and the website.') : ''}</div>` : ''}
      ${!staff && open() && !['SUBMITTED', 'RETURNED'].includes(c.status) ? html`<div class="note info outcome"><b>${T('قُبل تصعيد شكواك.', 'Your escalation was accepted.')}</b> ${T('حالتها الآن:', 'Current status:')} ${T(c.status_ar, c.status_en)}</div>` : ''}
      ${c.duplicate_of ? html`<div class="note">الشكوى الأصلية: <a href="#/complaints/${c.duplicate_of.id}">${ref(c.duplicate_of.reference_no)}</a></div>` : ''}
      ${c.closure_note ? html`<div class="note ok">${c.closure_note}</div>` : ''}
      <div><h2>${T('وصف الشكوى', 'Description')}</h2><p class="quote">${c.description}</p></div>
      <dl class="kv">
        <dt>${T('نوع الخدمة', 'Service')}</dt><dd>${T(...(c.service_type_label || ['—', '—']))}</dd>
        ${c.service_number ? html`<dt>${T('رقم الخدمة', 'Service number')}</dt><dd>${ref(c.service_number)}</dd>` : ''}
        ${c.incident_date ? html`<dt>${T('تاريخ الواقعة', 'Incident date')}</dt><dd>${fmtDate(c.incident_date)}</dd>` : ''}
        <dt>${T('سبب التصعيد', 'Escalation reason')}</dt><dd>${T(...(c.escalation_label || ['—', '—']))}</dd>
        ${c.provider_ticket_no ? html`<dt>${T('الشكوى لدى مقدم الخدمة', 'Provider complaint')}</dt><dd>${ref(c.provider_ticket_no)} ${T('بتاريخ', 'on')} ${fmtDate(c.provider_ticket_date)}</dd>` : ''}
        ${c.requested_remedy ? html`<dt>${T('المطلوب', 'Requested')}</dt><dd>${c.requested_remedy}</dd>` : ''}
        ${staff && c.team ? html`<dt>الفريق المختص</dt><dd>${c.team}</dd>` : ''}${staff && c.researcher ? html`<dt>الباحث</dt><dd>${c.researcher}</dd>` : ''}
      </dl>
      ${p ? html`<div><h2>المستفيد</h2><dl class="kv"><dt>الاسم</dt><dd>${p.name}</dd><dt>الفئة</dt><dd>${p.category}</dd>
        ${p.id_masked ? html`<dt>رقم الهوية</dt><dd>${ref(p.id_masked)}</dd>` : ''}${p.mobile ? html`<dt>الجوال</dt><dd>${ref(p.mobile)}</dd>` : ''}
        <dt>قناة الرد التي اختارها</dt><dd><b>${p.reply_channel}</b></dd></dl>
        <p class="small muted shield">البيانات الشخصية محجوبة عن جميع الموظفين: الاسم الأول فقط، وآخر أرقام الهوية والجوال. يرسل النظام الرد على القناة التي اختارها المستفيد دون كشف رقمه أو بريده.</p></div>` : ''}
      <div><h2>${T('المرفقات', 'Attachments')}</h2>${c.attachments.length ? fileList(c.attachments) : html`<p class="muted small">${T('لا توجد مرفقات.', 'No attachments.')}</p>`}
        ${has('attach') ? html`<form data-form="attach" class="row mt"><input type="file" name="files" multiple required accept=".pdf,.png,.jpg,.jpeg,.docx" style="max-width:340px" aria-label="${T('ملفات', 'Files')}">
          <button class="btn">${T('أضف المرفقات', 'Add attachments')}</button></form>` : ''}</div>
      ${c.satisfaction_score ? html`<div class="note">${T('تقييم المستفيد', 'Beneficiary rating')}: ${T('الخدمة', 'service')} <b class="num">${c.satisfaction_score}/5</b>${c.rating_staff ? html` · ${T('الموظف', 'officer')} <b class="num">${c.rating_staff}/5</b>` : ''}${c.rating_site ? html` · ${T('الموقع', 'website')} <b class="num">${c.rating_site}/5</b>` : ''} ${c.satisfaction_comment || ''}</div>` : ''}
    </div>`;
  }

  // ------------------------------------------------------------ tab: correspondence
  function thread(r) {
    if (r.summary_only) {
      return html`<article class="thread"><header><b>${ref(r.request_no)}</b><span class="grow">${T('طُلبت إفادة من', 'A statement was requested from')} ${T(...TARGET[r.target_type])}</span>
        ${badge3(REQ_ST, r.status)}<span class="small muted">${fmtDate(r.created_at)}</span></header></article>`;
    }
    const mine = r.target_type === 'COMPLAINANT' && !staff;
    return html`<article class="thread"><header><b>${ref(r.request_no)}</b><span class="grow">${r.subject}</span>
        ${staff ? html`<span class="badge plain b-mute">إلى: ${r.target}</span>` : ''}${badge3(REQ_ST, r.status)}${r.status === 'OPEN' ? dueChip(r.due_at, r.is_overdue) : ''}</header>
      <div class="msg"><p class="small muted">${mine ? T('من الباحث المختص', 'From the researcher') : r.requested_by} | ${fmtDateTime(r.created_at)}</p><p class="quote">${r.body}</p>
        ${staff && r.pii_masked ? html`<p class="small" style="color:var(--petrol-d)">حُجب آلياً ${r.pii_masked} عنصر بيانات شخصية من نص الطلب قبل إرساله.</p>` : ''}
        ${staff && r.shared_attachments.length ? html`<p class="small muted">مرفقات أُتيحت للجهة</p>${fileList(r.shared_attachments)}` : ''}</div>
      ${r.status === 'ANSWERED' ? html`<div class="msg reply"><p class="small muted">${T('الرد', 'Reply')}: ${r.responded_by} | ${fmtDateTime(r.responded_at)}</p><p class="quote">${r.response_body}</p>${fileList(r.response_attachments)}</div>` : ''}
      ${r.close_note ? html`<div class="msg reply"><p class="small muted">${r.close_note}</p></div>` : ''}
      ${mine && r.status === 'OPEN' ? html`<form class="msg reply" data-form="respond" data-id="${r.id}">
        <label class="f">${T('ردّك', 'Your reply')}<textarea name="body" required minlength="10"></textarea></label>
        <label class="f">${T('مرفقات', 'Attachments')} <span class="opt">${T('(اختياري)', '(optional)')}</span><input type="file" name="files" multiple accept=".pdf,.png,.jpg,.jpeg,.docx"></label>
        <button class="btn primary">${T('أرسل الرد', 'Send reply')}</button></form>` : ''}
      ${has('request') && r.status === 'OPEN' ? html`<div class="msg reply row"><button class="btn sm" data-act="req-close" data-id="${r.id}" data-mode="NO_RESPONSE">توثيق عدم الرد</button>
        <button class="btn sm danger" data-act="req-close" data-id="${r.id}" data-mode="CANCELLED">إلغاء الطلب</button></div>` : ''}
    </article>`;
  }
  const correspondence = () => html`
    ${has('request') ? html`<div class="row mb"><button class="btn primary" data-act="new-request">طلب إفادة جديد</button>
      <span class="small muted">من مقدم الخدمة، أو إدارة داخلية، أو المستفيد</span></div>` : ''}
    ${c.requests.length ? c.requests.map(thread) : html`<div class="card empty"><p>${T('لا توجد مراسلات على هذه الشكوى بعد.', 'No correspondence on this complaint yet.')}</p></div>`}`;

  // ------------------------------------------------------------ tab: study
  function study() {
    const r = c.report;
    const prior = (c.report_versions || []).filter((x) => x.status === 'RETURNED' && x.review_note);
    const notes = prior.length ? html`<div class="note warn mb"><b>ملاحظات على الإصدار السابق:</b> ${prior[prior.length - 1].review_note}</div>` : '';
    if (has('study')) {
      const d = r && r.status === 'DRAFT' ? r : {};
      return html`${notes}<form class="card stack" data-form="study">
        <div class="row between"><h2 style="margin:0">تقرير الدراسة ${r ? html`<span class="badge plain b-mute">الإصدار ${d.version || (r.version + 1)}</span>` : ''}</h2>
          <button type="button" class="btn sm" data-act="draft">مسودة آلية لملخص الوقائع</button></div>
        <label class="f">ملخص الوقائع<textarea name="facts" style="min-height:150px">${d.facts || ''}</textarea></label>
        <label class="f">نتائج الدراسة<textarea name="findings">${d.findings || ''}</textarea></label>
        <label class="f">التوصية<select name="recommendation"><option value="">اختر</option>${L.recommendations.map((x) => html`<option value="${x.code}" ${d.recommendation === x.code ? 'selected' : ''}>${x.ar}</option>`)}</select></label>
        <label class="f">مسوغات التوصية<textarea name="recommendation_text" style="min-height:80px">${d.recommendation_text || ''}</textarea></label>
        <label class="f">الإجراءات المقترحة <span class="opt">(مطلوبة عند التوصية بتأييد الشكوى)</span><textarea name="proposed_actions" style="min-height:80px">${d.proposed_actions || ''}</textarea></label>
        <div class="row"><button class="btn">احفظ المسودة</button><button type="button" class="btn primary" data-act="study-submit">ارفع الدراسة للمراجعة</button></div>
      </form>`;
    }
    if (!r) return html`<div class="card empty"><p>لم يُعدّ تقرير الدراسة بعد.</p></div>`;
    return html`${notes}<div class="card stack"><div class="row between"><h2 style="margin:0">تقرير الدراسة</h2>
        <span class="badge plain b-mute">الإصدار ${r.version} | ${{ DRAFT: 'مسودة', SUBMITTED: 'بانتظار المراجعة', APPROVED: 'معتمد', RETURNED: 'معاد' }[r.status]}</span></div>
      <p class="small muted">أعدّه ${r.prepared_by}${r.reviewed_by ? ` وراجعه ${r.reviewed_by}` : ''}</p>
      <div><h3 class="strong">ملخص الوقائع</h3><p class="quote">${r.facts || '—'}</p></div>
      <div><h3 class="strong">نتائج الدراسة</h3><p class="quote">${r.findings || '—'}</p></div>
      <div><h3 class="strong">التوصية: ${r.recommendation_label || '—'}</h3><p class="quote">${r.recommendation_text || ''}</p></div>
      ${r.proposed_actions ? html`<div><h3 class="strong">الإجراءات المقترحة</h3><p class="quote">${r.proposed_actions}</p></div>` : ''}</div>`;
  }

  // ------------------------------------------------------------ tab: decision and execution
  function actionRow(a) {
    return html`<div class="thread"><header><span class="grow">${a.description}</span>${badge3(ACT_ST, a.status)}${['PENDING', 'REJECTED'].includes(a.status) ? dueChip(a.due_at, a.is_overdue) : ''}</header>
      <div class="msg small"><span class="muted">${T('المسؤول عن التنفيذ', 'Responsible')}:</span> ${a.responsible} | <span class="muted">${T('المهلة', 'Due')}:</span> ${fmtDate(a.due_at)}</div>
      ${a.evidence_note ? html`<div class="msg reply"><p class="small muted">${T('بيان التنفيذ', 'Statement of execution')} | ${fmtDateTime(a.submitted_at)}</p><p class="quote">${a.evidence_note}</p>${fileList(a.evidence)}
        ${a.verify_note ? html`<p class="small muted">${T('ملاحظة التحقق', 'Verification note')}: ${a.verify_note}</p>` : ''}</div>` : ''}
      ${has('verify') && a.status === 'SUBMITTED' ? html`<form class="msg reply" data-form="verify" data-id="${a.id}">
        <label class="f">ملاحظة التحقق <span class="opt">(مطلوبة عند عدم القبول)</span><input name="note"></label>
        <div class="row"><button class="btn primary" name="ok" value="1">اقبل الإثبات</button><button class="btn danger" name="ok" value="0">لا تقبل الإثبات</button></div></form>` : ''}</div>`;
  }
  function committee() {
    if (!c.votes) return '';
    const mine = c.votes.find((x) => x.mine);
    return html`<div class="card stack mb"><div class="row between"><h2 style="margin:0">آراء أعضاء اللجنة</h2>
        <span class="badge plain ${c.votes.length >= c.quorum ? 'b-ok' : 'b-warn'}">${c.votes.length} من ${c.quorum} آراء مطلوبة للنصاب</span></div>
      ${c.votes.length ? html`<table class="table"><tbody>${c.votes.map((x) => html`<tr><td>${x.member}<div class="small muted">${x.role}</div></td>
        <td><span class="badge ${x.vote === 'AGREE' ? 'b-ok' : 'b-bad'}">${x.vote === 'AGREE' ? 'مؤيد لتوصية الدراسة' : 'غير مؤيد'}</span></td><td class="small">${x.note || ''}</td></tr>`)}</tbody></table>` : html`<p class="muted small">لم يُسجَّل أي رأي بعد.</p>`}
      ${has('vote') ? html`<form data-form="vote" class="panel stack"><h3 class="strong">${mine ? 'تعديل رأيي' : 'رأيي في توصية الدراسة'}</h3>
        <div class="seg"><label><input type="radio" name="vote" value="AGREE" ${!mine || mine.vote === 'AGREE' ? 'checked' : ''}>مؤيد للتوصية</label><label><input type="radio" name="vote" value="DISAGREE" ${mine?.vote === 'DISAGREE' ? 'checked' : ''}>غير مؤيد</label></div>
        <label class="f">مرئياتي <span class="opt">(اختياري)</span><input name="note" value="${mine?.note || ''}"></label>
        <label class="check"><input type="checkbox" name="no_conflict"><span>أقر بأنه لا يوجد تعارض مصالح بيني وبين أطراف هذه الشكوى.</span></label>
        <button class="btn primary">سجّل رأيي</button></form>` : ''}
      ${has('decide') ? html`<form data-form="decide" class="panel stack"><h3 class="strong">إصدار القرار</h3>
        <label class="f">نتيجة القرار<select name="outcome">${L.outcomes.map((o) => html`<option value="${o.code}">${o.ar}</option>`)}</select></label>
        <label class="f">منطوق القرار وحيثياته<textarea name="decision_text" required minlength="20"></textarea></label>
        <div id="acts"><h3 class="strong">الإجراءات الملزمة</h3><div id="act-rows"></div><button type="button" class="btn sm" data-act="add-action">أضف إجراء</button></div>
        <button class="btn primary">أصدر القرار وأشعر الأطراف</button></form>` : ''}</div>`;
  }
  function decisionTab() {
    const d = c.decision;
    return html`${committee()}
      ${(c.returned_decisions || []).map((x) => html`<div class="note warn mb"><b>${ref(x.decision_no)}:</b> أعادت اللجنة الشكوى لاستكمال الدراسة بتاريخ ${fmtDate(x.issued_at)}. ${x.decision_text}</div>`)}
      ${d ? html`<div class="card stack"><div class="row between"><h2 style="margin:0">${T('القرار', 'Decision')} ${ref(d.decision_no)}</h2>
          <span class="badge ${OUT_CLS[d.outcome]}">${T(d.outcome_label, OUT_EN[d.outcome])}</span></div>
        <p class="small muted">${T('صدر بتاريخ', 'Issued on')} ${fmtDate(d.issued_at)}${staff ? ` عن ${d.issued_by}` : ''}${d.votes_agree !== undefined ? ` | مؤيدون للتوصية ${d.votes_agree}، غير مؤيدين ${d.votes_disagree}` : ''}</p>
        <p class="quote">${d.decision_text}</p>
        ${d.actions.length ? html`<div><h3 class="strong mb">${T('الإجراءات المترتبة على القرار', 'Actions required by the decision')}</h3>${d.actions.map(actionRow)}</div>` : ''}</div>`
        : c.votes ? '' : html`<div class="card empty"><p>${T('لم يصدر قرار في هذه الشكوى بعد.', 'No decision has been issued on this complaint yet.')}</p></div>`}`;
  }

  // ------------------------------------------------------------ tab: timeline
  const timeline = () => html`<div class="card"><ol class="timeline">${c.timeline.map((e) => html`<li class="${e.public ? '' : 'internal'}">
      <div class="strong">${T(e.label_ar, e.label_en)} ${staff && !e.public ? html`<span class="badge plain b-mute">داخلي</span>` : ''}</div>
      ${e.note ? html`<div class="small">${e.note}</div>` : ''}
      <div class="when">${fmtDateTime(e.created_at)}${e.actor ? ' | ' + e.actor : ''}</div></li>`)}</ol></div>`;

  // ------------------------------------------------------------ side panel
  function aiCard() {
    const a = c.ai;
    if (!a) return '';
    const pct = Math.round((a.confidence || 0) * 100);
    const similar = (title, list, withOutcome) => (list && list.length ? html`<p class="small muted mt">${title}</p>${list.map((x) => html`<div class="panel small" style="margin-bottom:6px">
        <a href="#/complaints/${x.id}">${ref(x.reference_no)}</a> ${x.title} <span class="badge plain b-mute num">تشابه ${Math.round(x.similarity * 100)}%</span>
        ${withOutcome ? html`<div><span class="badge ${OUT_CLS[x.outcome]}">${x.outcome === 'UPHELD' ? 'أُيّدت' : 'حُفظت'}</span> ${x.decision_text}</div>` : ''}</div>`)}` : '');
    return html`<section class="ai"><h3>المساعد الذكي <span class="badge plain b-mute">يقترح، والقرار للموظف</span></h3>
      ${a.category ? html`<p class="small" style="margin:8px 0 0">التصنيف المقترح: <b>${a.category.name_ar}</b> <span class="muted">(${a.category.team})</span></p>
        <div class="conf" role="img" aria-label="درجة الثقة ${pct}%"><i style="width:${pct}%"></i></div>
        <p class="small muted">درجة الثقة <span class="num">${pct}%</span>${a.low_confidence ? ' | منخفضة: يلزم تحقق بشري دقيق' : ''}${a.matches_beneficiary_choice ? ' | يطابق اختيار المستفيد' : ' | يخالف اختيار المستفيد'}</p>` : ''}
      ${a.keywords?.length ? html`<p class="small muted">كلمات رجّحت التصنيف</p><div class="chips">${a.keywords.map((k) => html`<span class="chip">${k.word}</span>`)}</div>` : ''}
      ${a.priority ? html`<p class="small">الأولوية المقترحة: ${prBadge(a.priority)}</p>${a.priority_reasons?.length ? html`<ul class="small" style="margin:4px 0;padding-inline-start:18px">${a.priority_reasons.map((r) => html`<li>${r}</li>`)}</ul>` : ''}` : ''}
      ${a.summary ? html`<p class="small muted mt">ملخص آلي مقتطع من نص الشكوى</p><p class="small">${a.summary}</p>` : ''}
      ${a.pii?.length ? html`<p class="small" style="color:var(--warn)">في نص الشكوى بيانات شخصية: ${a.pii.map((p) => p.label).join('، ')}. تُحجب آلياً عند مخاطبة مقدم الخدمة.</p>` : ''}
      ${similar('شكاوى مشابهة سابقة للمستفيد نفسه (احتمال تكرار)', a.duplicates, false)}
      ${similar('سوابق مشابهة صدر فيها قرار', a.precedents, true)}
    </section>`;
  }
  function agentCard() {
    const r = v.run;
    const preview = (p) => {
      const x = p.payload || {};
      const line = (label, value) => (value ? html`<div class="small"><span class="muted">${label}:</span> ${value}</div>` : '');
      if (p.kind === 'triage_accept') return html`${line('التصنيف', x.category)}${line('الفريق', x.team)}`;
      if (p.kind === 'triage_return' || p.kind === 'triage_reject') return line('النص الذي يصل المستفيد', x.reason);
      if (p.kind === 'info_request') return html`${line('الموضوع', x.subject)}<pre class="agent-text">${x.body}</pre>`;
      if (p.kind === 'report_draft') return html`<pre class="agent-text">${x.facts}</pre>${line('التوصية المبدئية', x.recommendation_text)}`;
      if (p.kind === 'close_no_response') return line('الملاحظة', x.note);
      return '';
    };
    return html`<section class="card agent" data-agent><div class="row between"><h2>وكيل مِراس</h2><span class="badge plain b-mute">يقترح، والقرار لك</span></div>
      <p class="small muted">يقرأ الملف، يخطط خطواته، يستدعي أدواته، ثم يقدّم مقترحاً تعتمده أو ترفضه. لا يغيّر شيئاً بنفسه.</p>
      ${r ? html`<p class="small"><b>${GOALS[r.goal]}</b> <span class="muted">| <span class="ltr">${r.run_no}</span> | ${r.steps.length} خطوات في ${r.duration_ms} ملّي ثانية</span></p>
        <ol class="agent-steps">${r.steps.map((s) => html`<li><b>${s.tool_title}</b><span class="small muted">${s.thought}</span></li>`)}</ol>
        ${r.proposals.length ? r.proposals.map((p) => html`<div class="agent-prop"><div class="row between"><b>${p.title}</b><span class="badge ${PROP_ST[p.status][1]}">${PROP_ST[p.status][0]}</span></div>
          <p class="small">${p.rationale}</p>${preview(p)}
          ${(p.warnings || []).map((w) => html`<p class="small" style="color:var(--warn)">${w}</p>`)}
          ${p.result ? html`<p class="small" style="color:var(--ok)">${p.result}</p>` : ''}${p.note ? html`<p class="small muted">ملاحظة: ${p.note}</p>` : ''}${p.reviewed ? html`<p class="small muted">اعتمده ${p.decided_by} بعد تأكيد المراجعة</p>` : ''}
          ${p.status === 'PENDING' ? html`<label class="choice small review"><input type="checkbox" data-review>راجعتُ خطوات الوكيل وأدلته قبل الاعتماد</label><div class="row"><button class="btn primary sm" data-act="agent-ok" data-n="${p.n}">اعتمد المقترح</button><button class="btn sm" data-act="agent-no" data-n="${p.n}">ارفض</button></div>` : ''}</div>`)
          : html`<p class="small muted">لا مقترح في هذه المرحلة لدورك.</p>`}` : ''}
      <button class="btn ${r ? '' : 'primary'}" data-act="agent-run">${r ? 'أعد تشغيل الوكيل' : 'شغّل الوكيل'}</button></section>`;
  }
  function triageForm() {
    const a = c.ai || {};
    return html`<form class="card stack" data-form="triage"><h2>قرار الفرز</h2>
      <ul class="checks">${(c.triage_checks || []).map((k) => html`<li><span class="mark ${k.ok ? 'y' : 'n'}" aria-hidden="true">${k.ok ? '✓' : '!'}</span><span><b>${k.label}</b><br><span class="muted small">${k.note}</span></span></li>`)}</ul>
      <div>${[['accept', 'قبول وإحالة للفريق المختص'], ['return', 'إعادة للمستفيد لاستكمال النواقص'], ['reject', 'عدم قبول']].map(([k, l], i) =>
        html`<label class="choice"><input type="radio" name="decision" value="${k}" ${i === 0 ? 'checked' : ''}>${l}</label>`)}</div>
      <div data-show="accept" class="stack">
        <label class="f">التصنيف المعتمد<select name="category_id">${L.categories.map((x) => html`<option value="${x.id}" ${x.id === c.category.id ? 'selected' : ''}>${x.name_ar}</option>`)}</select>
          <span class="hint">اختيار المستفيد: ${c.category.name_ar}${a.category ? ` | اقتراح المساعد: ${a.category.name_ar}` : ''}</span></label>
        <label class="f">الأولوية<select name="priority">${L.priorities.map((x) => html`<option value="${x.code}" ${x.code === c.priority ? 'selected' : ''}>${x.ar}</option>`)}</select></label>
        <label class="f">الفريق المختص<select name="team_id"><option value="">حسب التصنيف (آلياً)</option>${L.teams.map((x) => html`<option value="${x.id}">${x.name_ar}</option>`)}</select></label>
      </div>
      <div data-show="reject" class="stack" hidden>
        <label class="f">سبب عدم القبول<select name="reason_code">${L.rejection_reasons.map((x) => html`<option value="${x.code}">${x.ar}</option>`)}</select></label>
        ${a.duplicates?.length ? html`<label class="f">الشكوى الأصلية (عند التكرار)<select name="duplicate_of"><option value="">—</option>${a.duplicates.map((x) => html`<option value="${x.id}">${x.reference_no} ${x.title}</option>`)}</select></label>` : ''}
      </div>
      <label class="f"><span data-label>ملاحظة</span> <span class="opt" data-opt>(اختيارية)</span><textarea name="reason" style="min-height:80px"></textarea></label>
      <button class="btn primary">نفّذ قرار الفرز</button></form>`;
  }
  // Where this complaint goes next, and who gets it if it is late. Built from the complaint's own state; the assistant's line is its routing suggestion.
  function routeCard() {
    const steps = [['SUBMITTED', 'الفرز', 'موظف الفرز يتحقق من الشروط ويحيل'], ['ROUTED', 'الإحالة والإسناد', `رئيس ${c.team || 'الفريق المختص'} يسندها إلى باحث`],
      ['UNDER_STUDY', 'الدراسة', `${c.researcher || 'الباحث المختص'} يدرس ويطلب الإفادات`], ['STUDY_REVIEW', 'مراجعة الدراسة', 'رئيس الفريق يعتمد الدراسة أو يعيدها'],
      ['AT_COMMITTEE', 'اللجنة المختصة', 'الأعضاء يبدون الرأي والرئيس يصدر القرار'], ['IN_EXECUTION', 'التنفيذ', 'مقدم الخدمة ينفذ والباحث يتحقق ثم يغلق']];
    const at = steps.findIndex((x) => x[0] === (c.status === 'RETURNED' ? 'SUBMITTED' : c.status)), next = steps[at + 1];
    const hint = c.ai?.category ? `المساعد الذكي يقترح: «${c.ai.category.name_ar}» ← ${c.ai.category.team}.` : '';
    return html`<section class="card route" data-route><div class="row between"><h2>مسار هذه الشكوى</h2><span class="badge plain b-mute">أين تذهب بعدك</span></div>
      <ol class="route-steps">${steps.map(([code, name, what], i) => html`<li class="${i < at ? 'done' : i === at ? 'now' : ''}"><b>${name}</b><span class="small muted">${what}</span></li>`)}</ol>
      <p class="small">${next ? html`<b>بعد إجرائك تنتقل إلى:</b> ${next[1]} (${next[2]}).` : html`<b>آخر محطة:</b> بعد التحقق من التنفيذ تُغلق الشكوى ويُدعى المستفيد للتقييم.`}</p>
      ${hint ? html`<p class="small ai-line">${hint}</p>` : ''}
      <p class="small muted">إن تجاوزت المرحلة مهلتها يصل تنبيه لصاحبها ثم لرئيس الفريق ثم لمدير الشكاوى. تحتاج رأي إدارة أخرى (المالية، القانونية، التراخيص)؟ استخدم «طلب إفادة» إلى إدارة داخلية.</p></section>`;
  }
  function side() {
    const out = [];
    if (agentOn && open()) out.push(agentCard());
    if (has('triage')) out.push(aiCard(), triageForm());   // the suggestion comes before the decision it informs
    if (staff && open()) out.push(routeCard());
    if (has('assign') || has('reassign')) {
      out.push(html`<form class="card stack" data-form="assign"><h2>${has('assign') ? 'إسناد الشكوى إلى باحث' : 'إعادة إسناد الشكوى'}</h2>
        <div id="researchers" class="small muted">جارٍ تحميل باحثي الفريق…</div><button class="btn primary">${has('assign') ? 'أسند الشكوى' : 'أعد الإسناد'}</button></form>`);
    }
    if (has('reroute')) {
      out.push(html`<form class="card stack" data-form="reroute"><h2>تصحيح الفريق المختص</h2>
        <label class="f">الفريق<select name="team_id">${L.teams.map((x) => html`<option value="${x.id}" ${x.name_ar === c.team ? 'selected' : ''}>${x.name_ar}</option>`)}</select></label><button class="btn">انقل الشكوى</button></form>`);
    }
    if (has('review_study')) {
      out.push(html`<form class="card stack" data-form="review"><h2>مراجعة الدراسة</h2><p class="small muted">راجع التقرير في تبويب «الدراسة» ثم اعتمده أو أعده بملاحظاتك.</p>
        <label class="f">ملاحظات <span class="opt">(مطلوبة عند الإعادة)</span><textarea name="note" style="min-height:80px"></textarea></label>
        <div class="row"><button class="btn primary" name="approve" value="1">اعتمد وارفع للجنة</button><button class="btn" name="approve" value="0">أعد للباحث</button></div></form>`);
    }
    if (has('close')) {
      out.push(html`<form class="card stack" data-form="close"><h2>إغلاق الشكوى</h2><p class="small muted">تم التحقق من تنفيذ كل الإجراءات.</p>
        <label class="f">ملخص الإغلاق<textarea name="note" required minlength="10" style="min-height:80px"></textarea></label><button class="btn primary">أغلق الشكوى وأشعر المستفيد</button></form>`);
    }
    if (has('resubmit')) {
      out.push(html`<form class="card stack" data-form="resubmit"><h2>${T('استكمال الشكوى', 'Complete your complaint')}</h2>
        <label class="f">${T('الإيضاح المطلوب', 'Requested clarification')}<textarea name="addition" style="min-height:90px"></textarea></label>
        <label class="f">${T('مستندات إضافية', 'Additional documents')} <span class="opt">${T('(اختياري)', '(optional)')}</span><input type="file" name="files" multiple accept=".pdf,.png,.jpg,.jpeg,.docx"></label>
        <button class="btn primary">${T('أعد تقديم الشكوى', 'Resubmit the complaint')}</button></form>`);
    }
    if (has('rate')) {
      out.push(html`<form class="card stack" data-form="rate"><h2>${T('قيّم تجربتك', 'Rate your experience')}</h2>
        ${[['score', 'الخدمة', 'The service'], ['staff_score', 'الموظف', 'The officer'], ['site_score', 'الموقع', 'The website']].map(([k, ar, en]) => html`<div class="rate-row" data-rate="${k}"><span>${T(ar, en)}</span>
          <div class="stars" role="radiogroup" aria-label="${T(ar, en)}">${[1, 2, 3, 4, 5].map((n) => html`<button type="button" data-act="star" data-n="${n}" aria-label="${n}">★</button>`)}</div><input type="hidden" name="${k}" value=""></div>`)}
        <label class="f">${T('تعليق', 'Comment')} <span class="opt">${T('(اختياري)', '(optional)')}</span><input name="comment" maxlength="500"></label>
        <button class="btn primary">${T('أرسل التقييم', 'Send rating')}</button></form>`);
    }
    if (!has('triage')) out.push(aiCard());
    if (has('withdraw')) {
      out.push(html`<div class="card"><h2>${T('سحب الشكوى', 'Withdraw the complaint')}</h2><p class="small muted">${T('إذا حُلّت مشكلتك أو لم تعد ترغب في المتابعة. لا يمكن التراجع بعد السحب.', 'If your problem was solved or you no longer wish to continue. This cannot be undone.')}</p>
        <button class="btn danger" data-act="withdraw">${T('اسحب الشكوى', 'Withdraw')}</button></div>`);
    }
    if (!staff && !c.allowed.filter((x) => x !== 'attach' && x !== 'withdraw').length && open()) {
      out.unshift(html`<div class="card"><h2>${T('لا يُطلب منك شيء الآن', 'Nothing is needed from you now')}</h2><p class="small muted">${T('سنشعرك برسالة نصية وإشعار داخل حسابك عند أي تحديث أو إذا احتجنا إيضاحاً منك.', 'We will notify you by SMS and in your account at any update, or if we need a clarification from you.')}</p></div>`);
    }
    return out;
  }

  // ------------------------------------------------------------ assemble
  function draw() {
    const pendingMine = c.requests.filter((r) => !r.summary_only && r.target_type === 'COMPLAINANT' && r.status === 'OPEN').length;
    const tabs = [['details', T('التفاصيل', 'Details')], ['letters', T('المراسلات', 'Correspondence'), c.requests.length],
      ...(staff && (c.report !== undefined || has('study')) ? [['study', 'الدراسة']] : []),
      ['decision', T('القرار والتنفيذ', 'Decision and execution')], ['timeline', T('السجل', 'History'), c.timeline.length]];
    if (!tabs.some((t) => t[0] === v.tab)) v.tab = 'details';
    const body = { details, letters: correspondence, study, decision: decisionTab, timeline }[v.tab]();
    put(root, html`${head()}
      ${!staff && pendingMine ? html`<div class="note warn mb">${T('الباحث المختص يطلب منك إيضاحاً. افتح تبويب «المراسلات» للرد.', 'The researcher is asking you for a clarification. Open the "Correspondence" tab to reply.')}</div>` : ''}
      <div class="grid2"><div><div class="tabs" role="tablist">${tabs.map(([k, label, n]) => html`<button role="tab" aria-selected="${k === v.tab}" data-tab="${k}">${label}${n ? html`<span class="n num">${n}</span>` : ''}</button>`)}</div>${body}</div>
        <aside class="stack">${side()}</aside></div>`);
    syncTriage();
    syncDecide();
    if ($('#researchers', root)) loadResearchers();
  }
  function syncTriage() {
    const form = $('[data-form=triage]', root);
    if (!form) return;
    const decision = read(form).decision;
    $$('[data-show]', form).forEach((el) => { el.hidden = !el.dataset.show.split(' ').includes(decision); });
    $('[data-label]', form).textContent = { accept: 'ملاحظة داخلية', return: 'ما المطلوب استكماله؟ (يُرسل للمستفيد)', reject: 'شرح السبب (يُرسل للمستفيد)' }[decision];
    $('[data-opt]', form).textContent = decision === 'accept' ? '(اختيارية)' : '(مطلوب، 10 أحرف على الأقل)';
  }
  function syncDecide() {
    const form = $('[data-form=decide]', root);
    if (!form) return;
    const upheld = read(form).outcome === 'UPHELD';
    $('#acts', form).hidden = !upheld;
    if (upheld && !$$('.act-row', form).length) addActionRow();
  }
  function addActionRow() {
    const row = document.createElement('div');
    row.className = 'panel stack act-row';
    row.style.marginBottom = '8px';
    put(row, html`<label class="f">الإجراء المطلوب<input data-k="description" required minlength="10"></label>
      <div class="cols2"><label class="f">المسؤول عن التنفيذ<select data-k="who"><option value="PROVIDER">مقدم الخدمة (${c.provider.name_ar})</option>${L.departments.map((d) => html`<option value="${d.id}">${d.name_ar}</option>`)}</select></label>
        <label class="f">المهلة (أيام عمل)<input data-k="due_days" type="number" min="1" max="90" value="10"></label></div>
      <button type="button" class="btn sm danger" data-act="del-action">احذف الإجراء</button>`);
    $('#act-rows', root).append(row);
  }
  async function loadResearchers() {
    try {
      const list = (await api(`/api/complaints/${id}/researchers`)).items;
      put($('#researchers', root), list.length ? html`<p class="small muted">يظهر عبء العمل الحالي لكل باحث، والأخف أولاً.</p>${list.map((r, i) =>
        html`<label class="choice"><input type="radio" name="researcher_id" value="${r.id}" ${i === 0 ? 'checked' : ''}>${r.name} <span class="badge plain b-mute num">${r.open_cases} شكوى مفتوحة</span>${r.name === c.researcher ? html` <span class="badge plain b-info">الحالي</span>` : ''}</label>`)}`
        : 'لا يوجد باحثون مفعّلون في هذا الفريق.');
    } catch (e) { put($('#researchers', root), e.message); }
  }
  function requestModal() {
    const shareable = c.attachments.filter((a) => ['COMPLAINT', 'STUDY'].includes(a.context));
    const dlg = modal('طلب إفادة جديد', html`<form class="stack">
      <div class="f">الجهة<br><div class="seg" style="margin-top:4px"><label><input type="radio" name="target_type" value="PROVIDER" checked>مقدم الخدمة</label>
        <label><input type="radio" name="target_type" value="DEPARTMENT">إدارة داخلية</label><label><input type="radio" name="target_type" value="COMPLAINANT">المستفيد</label></div></div>
      <label class="f" data-dept hidden>الإدارة<select name="department_id">${L.departments.map((d) => html`<option value="${d.id}">${d.name_ar}</option>`)}</select></label>
      <label class="f">الموضوع<input name="subject" required minlength="5" maxlength="160"></label>
      <label class="f">نص الطلب<textarea name="body" required minlength="15"></textarea>
        <span class="hint" data-pii>عند مخاطبة مقدم الخدمة تُحجب آلياً أرقام الهوية والجوال والآيبان والبريد من النص.</span></label>
      ${shareable.length ? html`<div class="f" data-share>مرفقات تُتاح للجهة${shareable.map((a) => html`<label class="check" style="margin:4px 0"><input type="checkbox" value="${a.id}" data-att>${a.name}</label>`)}</div>` : ''}
      <div class="actions"><button class="btn primary">أرسل الطلب</button><button type="button" class="btn" data-close>إلغاء</button></div></form>`);
    const form = $('form', dlg.el);
    form.onchange = () => {
      const t = read(form).target_type;
      $('[data-dept]', form).hidden = t !== 'DEPARTMENT';
      $('[data-pii]', form).hidden = t !== 'PROVIDER';
      if ($('[data-share]', form)) $('[data-share]', form).hidden = t === 'COMPLAINANT';
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      const d = read(form);
      run($('button', form), async () => {
        const data = await api(`/api/complaints/${id}/requests`, { json: { target_type: d.target_type, subject: d.subject, body: d.body,
          department_id: d.target_type === 'DEPARTMENT' ? +d.department_id : null,
          attachment_ids: d.target_type === 'COMPLAINANT' ? [] : $$('[data-att]:checked', form).map((x) => +x.value) } });
        dlg.close();
        v.tab = 'letters';
        const masked = data.complaint.requests[data.complaint.requests.length - 1].pii_masked;
        set(data, masked ? `أُرسل الطلب، وحُجب آلياً ${masked} عنصر بيانات شخصية من نصه` : 'أُرسل الطلب');
      });
    };
  }
  function noteModal(title, label, okLabel, onOk, required = true) {
    const dlg = modal(title, html`<form class="stack"><label class="f">${label}<textarea name="note" ${required ? 'required minlength="5"' : ''} style="min-height:90px"></textarea></label>
      <div class="actions"><button class="btn primary">${okLabel}</button><button type="button" class="btn" data-close>${T('إلغاء', 'Cancel')}</button></div></form>`);
    $('form', dlg.el).onsubmit = (e) => { e.preventDefault(); run($('button', dlg.el), async () => { await onOk(read(e.target).note); dlg.close(); }); };
  }

  // ------------------------------------------------------------ events
  root.onchange = (e) => {
    if (e.target.name === 'decision') syncTriage();
    if (e.target.name === 'outcome') syncDecide();
  };
  root.onclick = (e) => {
    const tab = e.target.closest('[data-tab]');
    if (tab) { v.tab = tab.dataset.tab; return draw(); }
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    if (act === 'new-request') requestModal();
    if (act === 'agent-run') run(el, async () => {
      v.run = await api(`/api/complaints/${id}/agent/runs`, { method: 'POST' });
      toast(v.run.proposals.length ? 'جهّز الوكيل مقترحاً. راجعه قبل الاعتماد.' : 'أنهى الوكيل خطواته دون مقترح لهذه المرحلة.', 'ok');
      draw();
    });
    if (act === 'agent-ok') run(el, async () => {
      v.run = await api(`/api/agent/runs/${v.run.id}/proposals/${el.dataset.n}`, { json: { approve: true, reviewed: !!el.closest('.agent-prop').querySelector('[data-review]')?.checked } });
      set(await api(`/api/complaints/${id}`), 'اعتُمد مقترح الوكيل ونُفّذ باسمك');
    });
    if (act === 'agent-no') {
      noteModal('رفض مقترح الوكيل', 'سبب الرفض', 'ارفض المقترح', async (note) => {
        v.run = await api(`/api/agent/runs/${v.run.id}/proposals/${el.dataset.n}`, { json: { approve: false, note } });
        toast('سُجّل رفضك للمقترح وسببه', 'ok'); draw();
      });
    }
    if (act === 'add-action') addActionRow();
    if (act === 'del-action') el.closest('.act-row').remove();
    if (act === 'star') {
      const n = +el.dataset.n, row = el.closest('.rate-row');
      $('input[type=hidden]', row).value = n;
      $$('[data-act=star]', row).forEach((b) => b.classList.toggle('on', +b.dataset.n <= n));
    }
    if (act === 'draft') run(el, async () => {
      const box = $('[name=facts]', root);
      const draft = (await api(`/api/complaints/${id}/study/suggestion`)).facts;
      box.value = box.value.trim() ? `${box.value.trim()}\n\n${draft}` : draft;   // never overwrite what the researcher wrote
      toast('أُدرجت مسودة آلية من محتوى الملف. راجعها وعدّلها قبل الحفظ.');
    });
    if (act === 'study-submit') run(el, async () => {
      await api(`/api/complaints/${id}/study`, { method: 'PUT', json: read($('[data-form=study]', root)) });
      set(await api(`/api/complaints/${id}/study/submit`, { method: 'POST' }), 'رُفعت الدراسة إلى رئيس الفريق للمراجعة');
    });
    if (act === 'req-close') {
      const mode = el.dataset.mode;
      noteModal(mode === 'NO_RESPONSE' ? 'توثيق عدم الرد' : 'إلغاء الطلب', mode === 'NO_RESPONSE' ? 'ملاحظة (يتاح بعد انتهاء مهلة الطلب)' : 'سبب الإلغاء', 'تأكيد',
        async (note) => set(await api(`/api/requests/${el.dataset.id}/close`, { json: { mode, note } }), 'أُقفل الطلب'));
    }
    if (act === 'withdraw') {
      noteModal(T('سحب الشكوى', 'Withdraw the complaint'), T('سبب السحب (اختياري)', 'Reason (optional)'), T('اسحب الشكوى نهائياً', 'Withdraw permanently'),
        async (note) => set(await api(`/api/complaints/${id}/withdraw`, { json: { note } }), T('سُحبت الشكوى', 'Complaint withdrawn')), false);
    }
  };
  root.onsubmit = (e) => {
    e.preventDefault();
    const form = e.target, kind = form.dataset.form, d = read(form), btn = e.submitter || $('button', form);
    const post = (path, json) => api(`/api/complaints/${id}${path}`, { json });
    const jobs = {
      triage: async () => set(await post('/triage', { decision: d.decision, reason: d.reason || null,
        ...(d.decision === 'accept' && { category_id: +d.category_id, priority: d.priority, team_id: d.team_id ? +d.team_id : null }),
        ...(d.decision === 'reject' && { reason_code: d.reason_code, duplicate_of: d.duplicate_of ? +d.duplicate_of : null }) }), 'نُفذ قرار الفرز'),
      assign: async () => { if (!d.researcher_id) throw new Error('اختر باحثاً'); set(await post('/assign', { researcher_id: +d.researcher_id }), 'أُسندت الشكوى'); },
      reroute: async () => set(await post('/reroute', { team_id: +d.team_id }), 'نُقلت الشكوى إلى الفريق المحدد'),
      review: async () => set(await post('/study/review', { approve: btn.value === '1', note: d.note || null }), btn.value === '1' ? 'اعتُمدت الدراسة ورُفعت إلى اللجنة' : 'أُعيدت الدراسة للباحث'),
      close: async () => set(await post('/close', { note: d.note }), 'أُغلقت الشكوى وأُشعر المستفيد'),
      study: async () => set(await api(`/api/complaints/${id}/study`, { method: 'PUT', json: d }), 'حُفظت المسودة'),
      vote: async () => set(await post('/votes', { vote: d.vote, note: d.note || null, no_conflict: d.no_conflict }), 'سُجّل رأيك'),
      decide: async () => {
        const actions = d.outcome !== 'UPHELD' ? [] : $$('.act-row', form).map((row) => {
          const who = $('[data-k=who]', row).value;
          return { description: $('[data-k=description]', row).value.trim(), due_days: +$('[data-k=due_days]', row).value || null,
            responsible_type: who === 'PROVIDER' ? 'PROVIDER' : 'DEPARTMENT', department_id: who === 'PROVIDER' ? null : +who };
        });
        set(await post('/decision', { outcome: d.outcome, decision_text: d.decision_text, actions }), 'صدر القرار وأُشعرت الأطراف');
      },
      verify: async () => set(await api(`/api/actions/${form.dataset.id}/verify`, { json: { approved: btn.value === '1', note: d.note || null } }), btn.value === '1' ? 'تم التحقق من التنفيذ' : 'أُعيد الإثبات للمسؤول عن التنفيذ'),
      rate: async () => { if (!d.score || !d.staff_score || !d.site_score) throw new Error(T('قيّم الخدمة والموظف والموقع', 'Rate the service, the officer and the website')); set(await post('/rating', { score: +d.score, staff_score: +d.staff_score, site_score: +d.site_score, comment: d.comment || null }), T('شكراً لتقييمك', 'Thank you for your rating')); },
      attach: async () => set(await api(`/api/complaints/${id}/attachments`, { form: new FormData(form) }), T('أُضيفت المرفقات', 'Attachments added')),
      resubmit: async () => set(await api(`/api/complaints/${id}/resubmit`, { form: new FormData(form) }), T('أُعيد تقديم الشكوى', 'Complaint resubmitted')),
      respond: async () => { await api(`/api/requests/${form.dataset.id}/respond`, { form: new FormData(form) }); set(await api(`/api/complaints/${id}`), T('أُرسل ردّك', 'Your reply was sent')); },
    };
    if (jobs[kind]) run(btn, jobs[kind]);
  };
  draw();
}
