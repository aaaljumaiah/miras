// Beneficiary: the four-step complaint form.
import { state, T, html, put, $, $$, api, run, read, toast, bytes, fmtDate, ref } from './core.js';

const WEEKEND = [5, 6]; // JS getDay(): Friday = 5, Saturday = 6
function workingDays(fromIso, to = new Date()) {
  const d = new Date(fromIso + 'T00:00:00');
  let n = 0;
  while (d < to) { d.setDate(d.getDate() + 1); if (d <= to && !WEEKEND.includes(d.getDay())) n += 1; }
  return n;
}
const todayIso = () => new Date(Date.now() + state.clockOffset + 3 * 3600e3).toISOString().slice(0, 10);

export function newComplaint(root, m) {
  const L = state.lookups;
  const v = { step: 1, d: { escalation_reason: 'CLOSED_UNRESOLVED' }, files: [], suggestion: null, done: null };
  // a service card can open the form with its reason or category already chosen
  const q = m?.query || {};
  if (L.escalation_reasons.some((r) => r.code === q.reason)) v.d.escalation_reason = q.reason;
  const preset = L.categories.find((c) => c.code === q.category);
  if (preset) v.d.category_id = preset.id;
  const steps = [T('شروط التصعيد', 'Escalation conditions'), T('تفاصيل الشكوى', 'Complaint details'), T('المرفقات', 'Attachments'), T('المراجعة والإقرار', 'Review and declaration')];
  const name = (o) => T(o.name_ar ?? o.ar, o.name_en ?? o.en);
  const opt = (list, value, key = 'id') => list.map((o) => html`<option value="${o[key]}" ${String(o[key]) === String(value ?? '') ? 'selected' : ''}>${name(o)}</option>`);
  const pick = (list, value, key = 'id') => list.find((o) => String(o[key]) === String(value));

  function step1() {
    const d = v.d, refused = d.escalation_reason === 'TICKET_REFUSED';
    return html`
      <div class="note info mb">${T(`تنظر الهيئة في الشكوى بعد تقديمها لمقدم الخدمة أولاً: إذا أغلقها دون حل، أو مضت ${state.config.provider_wait_days} أيام عمل دون معالجة، أو رفض تسجيلها.`,
        `The Authority considers a complaint after it was first raised with the provider: closed without a solution, ${state.config.provider_wait_days} working days passed without resolution, or registration refused.`)}</div>
      <div class="cols2">
        <label class="f">${T('مقدم الخدمة المشكو ضده', 'Service provider')}<select name="provider_id" required><option value="">${T('اختر', 'Choose')}</option>${opt(L.providers, d.provider_id)}</select></label>
        <label class="f">${T('نوع الخدمة', 'Service type')}<select name="service_type" required><option value="">${T('اختر', 'Choose')}</option>${opt(L.service_types, d.service_type, 'code')}</select></label>
      </div>
      <div class="f">${T('ما الذي حدث لشكواك لدى مقدم الخدمة؟', 'What happened to your complaint with the provider?')}
        <div style="margin-top:6px">${L.escalation_reasons.map((r) => html`<label class="choice"><input type="radio" name="escalation_reason" value="${r.code}" ${r.code === d.escalation_reason ? 'checked' : ''}>${name(r)}</label>`)}</div></div>
      ${refused ? html`<p class="hint mb">${T('اشرح في الخطوة التالية كيف ومتى حاولت تسجيل الشكوى لدى مقدم الخدمة.', 'In the next step, explain how and when you tried to register the complaint with the provider.')}</p>` : html`<div class="cols2">
        <label class="f">${T('رقم شكواك لدى مقدم الخدمة', 'Your complaint number with the provider')}<input name="provider_ticket_no" dir="ltr" maxlength="60" required value="${d.provider_ticket_no || ''}"></label>
        <label class="f">${T('تاريخ تقديمها لمقدم الخدمة', 'Date you filed it with the provider')}<input name="provider_ticket_date" type="date" max="${todayIso()}" required value="${d.provider_ticket_date || ''}"></label></div>`}`;
  }
  function step2() {
    const d = v.d, s = v.suggestion;
    return html`
      <label class="f">${T('عنوان الشكوى', 'Complaint title')}<input name="title" maxlength="160" required value="${d.title || ''}"></label>
      <label class="f">${T('اشرح ما حدث', 'Describe what happened')}<textarea name="description" maxlength="5000" required>${d.description || ''}</textarea>
        <span class="hint">${T('اذكر الوقائع والتواريخ والمبالغ. لا حاجة لكتابة رقم هويتك أو بياناتك البنكية في النص.', 'State the facts, dates and amounts. Do not write your ID number or bank details in the text.')}</span></label>
      <div id="suggest">${s ? suggestBox(s) : ''}</div>
      <div class="cols2">
        <label class="f">${T('تصنيف الشكوى', 'Category')}<select name="category_id" required><option value="">${T('اختر', 'Choose')}</option>${opt(L.categories, d.category_id)}</select></label>
        <label class="f">${T('تاريخ الواقعة', 'Date of the incident')} <span class="opt">${T('(اختياري)', '(optional)')}</span><input name="incident_date" type="date" max="${todayIso()}" value="${d.incident_date || ''}"></label>
      </div>
      <label class="f">${T('رقم الخدمة أو الحساب لدى مقدم الخدمة', 'Service or account number with the provider')} <span class="opt">${T('(اختياري)', '(optional)')}</span>
        <input name="service_number" dir="ltr" maxlength="30" value="${d.service_number || ''}"><span class="hint">${T('يساعد مقدم الخدمة على تحديد حسابك عند طلب إفادته.', 'It helps the provider identify your account when asked for a statement.')}</span></label>
      <label class="f">${T('ماذا تطلب؟', 'What are you asking for?')} <span class="opt">${T('(اختياري)', '(optional)')}</span><input name="requested_remedy" maxlength="300" value="${d.requested_remedy || ''}"></label>`;
  }
  const suggestBox = (s) => html`<div class="ai mb"><h3>${T('اقتراح المساعد الذكي', 'Smart assistant suggestion')}</h3>
    ${s.low_confidence ? html`<p class="small muted">${T('لم يتمكن المساعد من تحديد التصنيف بثقة كافية. اختر التصنيف الأقرب لشكواك.', 'The assistant could not determine a category with enough confidence. Choose the closest one.')}</p>`
      : html`<p class="small">${T('التصنيف الأقرب لما كتبته:', 'Closest category to your text:')} <b>${T(s.name_ar, s.name_en)}</b>
        <span class="muted">${T('ثقة', 'confidence')} ${Math.round(s.confidence * 100)}%</span> <button type="button" class="btn sm" data-act="use-suggestion">${T('اعتمد الاقتراح', 'Use it')}</button></p>`}
    ${s.pii?.length ? html`<p class="small" style="color:var(--warn)">${T('تنبيه: يبدو أن النص يتضمن', 'Note: your text seems to contain')} ${s.pii.map((p) => p.label).join('، ')}. ${T('يُفضّل حذفه من الوصف.', 'Consider removing it.')}</p>` : ''}</div>`;
  function step3() {
    return html`<label class="f">${T('أرفق ما يؤيد شكواك', 'Attach supporting documents')} <span class="opt">${T('(اختياري)', '(optional)')}</span>
        <input type="file" id="picker" multiple accept=".pdf,.png,.jpg,.jpeg,.docx">
        <span class="hint">${T(`PDF أو صورة أو Word، حتى ${state.config.max_upload_mb} ميجابايت للملف و5 ملفات كحد أقصى: الفاتورة، العقد، لقطات الشاشة، رد مقدم الخدمة.`,
          `PDF, image or Word, up to ${state.config.max_upload_mb} MB each and 5 files at most: invoice, contract, screenshots, the provider's reply.`)}</span></label>
      ${v.files.length ? html`<ul class="files">${v.files.map((f, i) => html`<li><span class="file">${f.name} <span class="muted">${bytes(f.size)}</span>
        <button type="button" class="btn sm" data-act="unfile" data-i="${i}" aria-label="${T('حذف', 'Remove')}">×</button></span></li>`)}</ul>` : html`<p class="muted small">${T('لم تُرفق ملفات بعد.', 'No files attached yet.')}</p>`}`;
  }
  function step4() {
    const d = v.d, reason = pick(L.escalation_reasons, d.escalation_reason, 'code');
    return html`<dl class="kv mb">
        <dt>${T('مقدم الخدمة', 'Provider')}</dt><dd>${name(pick(L.providers, d.provider_id))}</dd>
        <dt>${T('نوع الخدمة', 'Service')}</dt><dd>${name(pick(L.service_types, d.service_type, 'code'))}</dd>
        <dt>${T('سبب التصعيد', 'Escalation reason')}</dt><dd>${name(reason)}${d.provider_ticket_no ? html` (${ref(d.provider_ticket_no)}، ${fmtDate(d.provider_ticket_date)})` : ''}</dd>
        <dt>${T('التصنيف', 'Category')}</dt><dd>${name(pick(L.categories, d.category_id))}</dd>
        <dt>${T('العنوان', 'Title')}</dt><dd>${d.title}</dd>
        <dt>${T('الوصف', 'Description')}</dt><dd class="quote">${d.description}</dd>
        ${d.requested_remedy ? html`<dt>${T('المطلوب', 'Requested')}</dt><dd>${d.requested_remedy}</dd>` : ''}
        <dt>${T('المرفقات', 'Attachments')}</dt><dd>${v.files.length ? v.files.map((f) => f.name).join('، ') : T('لا يوجد', 'None')}</dd></dl>
      <fieldset class="f reply-ch"><legend>${T('كيف تريد أن يصلك الرد؟', 'How do you want to receive the reply?')}</legend>
        <label class="choice"><input type="radio" name="reply_channel" value="SMS" ${d.reply_channel !== 'EMAIL' ? 'checked' : ''}>${T('رسالة نصية على جوالي', 'Text message to my mobile')}</label>
        <label class="choice"><input type="radio" name="reply_channel" value="EMAIL" ${d.reply_channel === 'EMAIL' ? 'checked' : ''}>${T('بريد إلكتروني', 'E-mail')}</label>
        <p class="small muted">${T('الموظف لا يرى رقمك ولا بريدك. النظام يرسل الرد على القناة التي تختارها، ويبقى الرد ظاهراً في حسابك.', 'The officer does not see your number or e-mail. The system sends the reply on the channel you choose, and it also stays in your account.')}</p></fieldset>
      <label class="check"><input type="checkbox" name="consent" ${d.consent ? 'checked' : ''}><span>${T('أقر بصحة البيانات المدخلة، وأوافق على معالجة بياناتي ومشاركة ما يلزم منها مع مقدم الخدمة للنظر في الشكوى.',
        'I declare that the information is correct, and I consent to my data being processed and the necessary part of it shared with the provider to handle the complaint.')}</span></label>`;
  }
  function draw() {
    if (v.done) {
      return put(root, html`<div class="card empty"><h3>${T('تم استلام شكواك', 'Your complaint was received')}</h3>
        <p>${T('رقمها المرجعي', 'Reference number')}</p><p class="ssonum" style="font-size:2rem">${ref(v.done.reference_no)}</p>
        <p>${T(`سنشعرك عند كل تحديث. الموعد المستهدف للبت فيها ${fmtDate(v.done.overall_due_at)}.`, `We will notify you at every update. Target date for a decision: ${fmtDate(v.done.overall_due_at)}.`)}</p>
        <div class="row" style="justify-content:center"><a class="btn primary" href="#/complaints/${v.done.id}">${T('عرض الشكوى', 'Open the complaint')}</a><a class="btn" href="#/complaints">${T('شكاواي', 'My complaints')}</a></div></div>`);
    }
    put(root, html`<div class="page-head"><div><h1>${T('شكوى جديدة', 'New complaint')}</h1></div></div>
      <form class="card" id="wizard" novalidate style="max-width:860px">
        <div class="stepper">${steps.map((s, i) => html`<span class="${i + 1 === v.step ? 'on' : i + 1 < v.step ? 'past' : ''}">${i + 1}. ${s}</span>`)}</div>
        ${[step1, step2, step3, step4][v.step - 1]()}
        <div class="row mt">${v.step < 4 ? html`<button class="btn primary">${T('التالي', 'Next')}</button>` : html`<button class="btn primary">${T('قدّم الشكوى', 'Submit the complaint')}</button>`}
          ${v.step > 1 ? html`<button type="button" class="btn" data-act="back">${T('السابق', 'Back')}</button>` : ''}</div>
      </form>`);
  }
  const keep = () => Object.assign(v.d, read($('#wizard', root)));
  function validate() {
    const d = v.d, need = (cond, msg) => { if (!cond) throw new Error(msg); };
    if (v.step === 1) {
      need(d.provider_id && d.service_type, T('اختر مقدم الخدمة ونوع الخدمة', 'Choose the provider and the service type'));
      if (d.escalation_reason !== 'TICKET_REFUSED') {
        need(d.provider_ticket_no && d.provider_ticket_date, T('أدخل رقم الشكوى لدى مقدم الخدمة وتاريخها', 'Enter the provider complaint number and date'));
        const wait = state.config.provider_wait_days;
        need(d.escalation_reason !== 'NO_RESPONSE' || workingDays(d.provider_ticket_date, new Date(todayIso() + 'T00:00:00')) >= wait,
          T(`لم تمضِ مهلة مقدم الخدمة بعد (${wait} أيام عمل). انتظر ردّه، أو اختر السبب المناسب إن كان قد أغلق شكواك.`, `The provider's period (${wait} working days) has not passed yet.`));
      } else { d.provider_ticket_no = ''; d.provider_ticket_date = ''; }
    }
    if (v.step === 2) {
      need((d.title || '').length >= 5, T('اكتب عنواناً من 5 أحرف على الأقل', 'Write a title of at least 5 characters'));
      need((d.description || '').length >= 30, T('اشرح الشكوى في 30 حرفاً على الأقل', 'Describe the complaint in at least 30 characters'));
      need(d.category_id, T('اختر تصنيف الشكوى', 'Choose a category'));
    }
    if (v.step === 4) need(d.consent, T('يلزم الإقرار والموافقة لتقديم الشكوى', 'The declaration and consent are required'));
  }
  let timer = null;
  root.oninput = (e) => {
    if (e.target.name !== 'description' && e.target.name !== 'title') return;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const text = $('[name=description]', root)?.value || '';
      if (text.trim().length < 40) return;
      try {
        v.suggestion = await api('/api/ai/suggest', { json: { title: $('[name=title]', root).value, text } });
        const box = $('#suggest', root);
        if (box) put(box, suggestBox(v.suggestion));
      } catch { /* a missing suggestion must never block the form */ }
    }, 700);
  };
  root.onchange = (e) => {
    if (e.target.name === 'escalation_reason') { keep(); draw(); }
    if (e.target.id === 'picker') {
      for (const f of e.target.files) {
        const okType = /\.(pdf|png|jpe?g|docx)$/i.test(f.name), okSize = f.size <= state.config.max_upload_mb * 1048576;
        if (!okType) toast(T(`نوع الملف «${f.name}» غير مسموح`, `File type not allowed: ${f.name}`), 'bad');
        else if (!okSize) toast(T(`الملف «${f.name}» أكبر من الحد المسموح`, `File too large: ${f.name}`), 'bad');
        else if (v.files.length >= 5) toast(T('الحد الأقصى 5 ملفات', 'At most 5 files'), 'bad');
        else v.files.push(f);
      }
      draw();
    }
  };
  root.onclick = (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'back') { keep(); v.step -= 1; draw(); }
    if (act === 'unfile') { v.files.splice(+e.target.closest('[data-i]').dataset.i, 1); draw(); }
    if (act === 'use-suggestion' && v.suggestion?.category_id) { $('[name=category_id]', root).value = v.suggestion.category_id; toast(T('اعتُمد التصنيف المقترح', 'Suggested category applied'), 'ok'); }
  };
  root.onsubmit = (e) => {
    e.preventDefault();
    keep();
    try { validate(); } catch (err) { return toast(err.message, 'bad'); }
    if (v.step < 4) { v.step += 1; return draw(); }
    run($('button.primary', root), async () => {
      const form = new FormData();
      Object.entries(v.d).forEach(([k, val]) => { if (val !== '' && val !== null && val !== undefined) form.append(k, val); });
      v.files.forEach((f) => form.append('files', f));
      v.done = (await api('/api/complaints', { form })).complaint;
      draw();
    });
  };
  draw();
}
