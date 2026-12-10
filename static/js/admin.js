// Indicators, smart-assistant model card, and system administration screens (Arabic only: staff screens).
import { state, html, put, $, $$, api, run, read, toast, modal, fmtDateTime, ref } from './core.js';
import { watchPanel } from './ai.js';

const pct = (v) => (v === null || v === undefined ? '—' : `${v}%`);
const val = (v, unit = '') => (v === null || v === undefined ? '—' : `${v}${unit}`);

/** Horizontal bar list. It is a real table, so the exact values are always readable next to the marks. */
function bars(rows, { label = 'name', value = 'count', caption, second } = {}) {
  const max = Math.max(1, ...rows.map((r) => Math.max(r[value], second ? r[second.key] : 0)));
  return html`<table class="bars"><caption class="sr">${caption}</caption><tbody>${rows.map((r) => html`<tr title="${r[label]}: ${r[value]}">
    <td class="n">${r[label]}</td><td><span class="track"><span class="bar" style="width:${(r[value] / max) * 100}%"></span></span></td><td class="v">${r[value]}</td>
    ${second ? html`<td class="v muted" title="${second.title}">${r[second.key]}</td>` : ''}</tr>`)}</tbody></table>`;
}

export async function analytics(root) {
  const d = await api('/api/analytics');
  const k = d.kpis, maxM = Math.max(1, ...d.monthly.flatMap((m) => [m.received, m.closed]));
  const upheld = d.outcomes.find((o) => o.outcome === 'UPHELD')?.count || 0, dismissed = d.outcomes.find((o) => o.outcome === 'DISMISSED')?.count || 0;
  put(root, html`<div class="page-head"><div><h1>المؤشرات</h1><p>تُحسب مباشرة من بيانات التشغيل. آخر تحديث ${fmtDateTime(d.generated_at)}</p></div>
      <a class="btn" href="/api/analytics/export.csv" download>تصدير CSV</a></div>
    ${d.insights.length ? html`<div class="stack mb">${d.insights.map((i) => html`<div class="note ${i.level === 'warning' ? 'warn' : 'info'}"><b>${i.kind === 'spike' ? 'تنبيه مبكر:' : 'ملاحظة:'}</b> ${i.text}</div>`)}</div>` : ''}
    <div class="kpis">
      <div class="kpi"><div class="v num">${k.total}</div><div class="l">إجمالي الشكاوى</div><div class="s">${k.open} مفتوحة، ${k.closed} منتهية</div></div>
      <div class="kpi ${k.breached_now ? 'alert' : ''}"><div class="v num">${k.breached_now}</div><div class="l">متجاوزة لمدتها الآن</div><div class="s">${k.overdue_requests} طلب إفادة متأخر</div></div>
      <div class="kpi"><div class="v num">${val(k.avg_decision_days)}</div><div class="l">متوسط أيام العمل حتى القرار</div><div class="s">المستهدف ${state.config.overall_days} يوم عمل</div></div>
      <div class="kpi"><div class="v num">${pct(k.within_target_pct)}</div><div class="l">قرارات ضمن المدة المستهدفة</div><div class="s">تأييد ${upheld}، حفظ ${dismissed}</div></div>
      <div class="kpi"><div class="v num">${val(k.satisfaction_avg)}<span class="s"> من 5</span></div><div class="l">رضا المستفيدين</div><div class="s">${k.satisfaction_count} تقييم</div></div>
      <div class="kpi"><div class="v num">${pct(d.ai.acceptance_pct)}</div><div class="l">اعتماد اقتراح المساعد الذكي</div><div class="s">${d.ai.accepted} من ${d.ai.reviewed} شكوى مفروزة</div></div>
    </div>
    <div class="cols2 mb">
      <section class="card"><h2>الشكاوى حسب الحالة</h2>${bars(d.by_status.filter((s) => s.count), { label: 'label', caption: 'عدد الشكاوى في كل حالة' })}</section>
      <section class="card"><h2>الشكاوى حسب التصنيف</h2>${bars(d.by_category, { caption: 'عدد الشكاوى في كل تصنيف' })}</section>
    </div>
    <div class="cols2 mb">
      <section class="card"><h2>الوارد والمنتهي شهرياً</h2>
        <div class="legend"><span><i></i>وارد</span><span><i class="b2"></i>منتهٍ</span></div>
        <div class="cols" role="img" aria-label="الشكاوى الواردة والمنتهية في كل شهر">${d.monthly.map((m) => html`<div class="g"><div class="pair">
          ${m.received ? html`<div class="col" style="height:${(m.received / maxM) * 100}%" title="${m.month}: وارد ${m.received}"></div>` : ''}
          ${m.closed ? html`<div class="col b2" style="height:${(m.closed / maxM) * 100}%" title="${m.month}: منتهٍ ${m.closed}"></div>` : ''}</div></div>`)}</div>
        <div class="xlabels">${d.monthly.map((m) => html`<span class="num ltr">${m.month}</span>`)}</div>
        <details class="small mt"><summary>عرض الأرقام في جدول</summary><table class="table"><thead><tr><th>الشهر</th><th>وارد</th><th>منتهٍ</th></tr></thead>
          <tbody>${d.monthly.map((m) => html`<tr><td class="num ltr">${m.month}</td><td class="num">${m.received}</td><td class="num">${m.closed}</td></tr>`)}</tbody></table></details></section>
      <section class="card"><h2>الشكاوى حسب مقدم الخدمة</h2>
        <p class="small muted">العمود الأخير: شكاوى صدر فيها قرار بالتأييد</p>${bars(d.by_provider, { caption: 'عدد الشكاوى لكل مقدم خدمة', second: { key: 'upheld', title: 'قرارات التأييد' } })}</section>
    </div>
    <div class="cols2">
      <section class="card"><h2>عبء العمل المفتوح لكل باحث</h2>${d.workload.length ? bars(d.workload, { value: 'open_cases', caption: 'الشكاوى المفتوحة لكل باحث' }) : html`<p class="muted small">لا توجد شكاوى مسندة مفتوحة.</p>`}</section>
      <section class="card"><h2>الشكاوى حسب الأولوية</h2>${bars(d.by_priority.map((p) => ({ name: { URGENT: 'عاجلة', HIGH: 'عالية', NORMAL: 'عادية' }[p.priority], count: p.count })), { caption: 'عدد الشكاوى لكل أولوية' })}
        <p class="small muted mt">متوسط درجة ثقة المساعد الذكي في التصنيف: <b class="num">${pct(d.ai.avg_confidence)}</b>. <a href="#/admin/ai">بطاقة النموذج</a></p></section>
    </div>`);
}

export async function modelCard(root) {
  const m = await api('/api/ai/model-card');
  const names = Object.fromEntries(state.lookups.categories.map((c) => [c.code, c.name_ar]));
  put(root, html`<div class="page-head"><div><h1>المساعد الذكي: بطاقة النموذج</h1><p>كيف يعمل، وما دقته المقيسة، وما حدوده</p></div></div>
    <div class="kpis">
      <div class="kpi"><div class="v num">${Math.round(m.accuracy * 100)}%</div><div class="l">دقة التصنيف</div><div class="s">تحقق متقاطع على ${m.training_samples} مثالاً</div></div>
      <div class="kpi"><div class="v num">${Math.round(m.macro_f1 * 100)}%</div><div class="l">متوسط F1 للتصنيفات</div><div class="s">${m.categories} تصنيفات، الصدفة ${(100 / m.categories).toFixed(1)}%</div></div>
      <div class="kpi"><div class="v num">${Math.round(m.low_confidence_threshold * 100)}%</div><div class="l">حد الثقة المنخفضة</div><div class="s">دونه يُطلب تحقق بشري دقيق</div></div>
    </div>
    <div class="cols2">
      <section class="card stack"><h2>طريقة العمل</h2><p>${m.algorithm}</p><p class="small muted">${m.runs}</p><p class="small muted">طريقة التقييم: ${m.method}</p>
        <h2>الحدود المعلنة</h2><ul style="margin:0;padding-inline-start:20px">${m.limits.map((l) => html`<li>${l}</li>`)}</ul></section>
      <section class="card"><h2>الأداء لكل تصنيف</h2><div class="scroll"><table class="table"><thead><tr><th>التصنيف</th><th>الدقة Precision</th><th>الاستدعاء Recall</th><th>F1</th></tr></thead>
        <tbody>${Object.entries(m.per_label).map(([code, x]) => html`<tr><td>${names[code] || code}</td><td class="num">${x.precision.toFixed(2)}</td><td class="num">${x.recall.toFixed(2)}</td><td class="num">${x.f1.toFixed(2)}</td></tr>`)}</tbody></table></div></section>
    </div>`);
}

// ---------------------------------------------------------------- the agent, as a service
export async function agentCard(root) {
  const m = await api('/api/agent/manifest');
  put(root, html`<div class="page-head"><div><h1>${m.name}</h1><p>${m.summary}</p></div></div>
    <div class="kpis">
      <div class="kpi"><div class="v num">${m.goals.length}</div><div class="l">أهداف يعمل عليها</div><div class="s">حسب مرحلة الشكوى ودور من يشغّله</div></div>
      <div class="kpi"><div class="v num">${m.tools.length}</div><div class="l">أدوات</div><div class="s">كلها للقراءة فقط، ولا يكتب أي منها في النظام</div></div>
      <div class="kpi"><div class="v num">${m.guardrails.length}</div><div class="l">ضوابط</div><div class="s">الاعتماد البشري أولها</div></div>
    </div>
    <div class="cols2 mb">
      <section class="card"><h2>متى يعمل وماذا يقترح</h2><div class="scroll"><table class="table"><thead><tr><th>المرحلة</th><th>لمن</th><th>ما يقترحه</th></tr></thead>
        <tbody>${m.goals.map((g) => html`<tr><td>${g.stage}</td><td>${g.for}</td><td>${g.proposes}</td></tr>`)}</tbody></table></div>
        <p class="small muted mt">شغّله من ملف أي شكوى: يظهر في أعلى اللوحة الجانبية. إصدار المخطِّط: <span class="ltr">${m.planner}</span></p></section>
      <section class="card"><h2>الضوابط</h2><ul style="margin:0;padding-inline-start:20px">${m.guardrails.map((g) => html`<li>${g}</li>`)}</ul></section>
    </div>
    <div class="cols2">
      <section class="card"><h2>الأدوات</h2><div class="scroll"><table class="table"><thead><tr><th>الأداة</th><th>ما تعيده</th></tr></thead>
        <tbody>${m.tools.map((t) => html`<tr><td><div class="title">${t.title}</div><div class="small muted ltr">${t.name}</div></td><td class="small">${t.description}</td></tr>`)}</tbody></table></div></section>
      <section class="card"><h2>الوكيل كخدمة: واجهته البرمجية</h2><div class="scroll"><table class="table"><thead><tr><th>الطلب</th><th>ما يفعله</th></tr></thead>
        <tbody>${m.endpoints.map((e) => html`<tr><td class="ltr small"><b>${e.method}</b> ${e.path}</td><td class="small">${e.does}</td></tr>`)}</tbody></table></div>
        <p class="small muted mt">تخضع كل الطلبات للجلسة ورمز CSRF والصلاحيات نفسها، وتُسجَّل في سجل التدقيق.</p></section>
    </div>`);
}

// ---------------------------------------------------------------- users and roles
export async function users(root) {
  const L = state.lookups;
  const roles = (await api('/api/admin/roles')).roles.filter((r) => r.code !== 'BENEFICIARY');
  async function draw(q = '') {
    const items = (await api('/api/admin/users' + (q ? `?q=${encodeURIComponent(q)}` : ''))).items;
    put($('#users', root), html`<div class="scroll"><table class="table"><thead><tr><th>الاسم</th><th>الدور</th><th>الجهة</th><th>آخر دخول</th><th>الحالة</th><th></th></tr></thead>
      <tbody>${items.map((u) => html`<tr><td><div class="title">${u.full_name}</div><div class="small muted ltr">${u.email || u.mobile || ''}</div></td>
        <td>${u.role_ar}</td><td class="small">${u.team || u.department || u.provider || '—'}</td><td class="small muted">${u.last_login_at ? fmtDateTime(u.last_login_at) : 'لم يدخل بعد'}</td>
        <td>${u.locked ? html`<span class="badge b-bad">مقفل مؤقتاً</span>` : u.is_active ? html`<span class="badge b-ok">مفعّل</span>` : html`<span class="badge b-mute">معطّل</span>`}</td>
        <td><div class="row">${u.locked ? html`<button class="btn sm" data-act="unlock" data-id="${u.id}">فك القفل</button>` : ''}
          ${u.id !== state.user.id ? html`<button class="btn sm ${u.is_active ? 'danger' : ''}" data-act="toggle" data-id="${u.id}" data-on="${u.is_active ? 0 : 1}">${u.is_active ? 'تعطيل' : 'تفعيل'}</button>` : ''}</div></td></tr>`)}</tbody></table></div>`);
  }
  put(root, html`<div class="page-head"><div><h1>المستخدمون</h1><p>حسابات منسوبي الهيئة وممثلي مقدمي الخدمة. حسابات المستفيدين تُنشأ بالتسجيل الذاتي.</p></div>
      <button class="btn primary" data-act="new">حساب جديد</button></div>
    <form class="row mb" id="search"><input type="search" name="q" placeholder="بحث بالاسم أو البريد" style="max-width:320px" aria-label="بحث"><button class="btn">بحث</button></form>
    <div class="card flush" id="users"></div>`);
  root.onsubmit = (e) => { e.preventDefault(); if (e.target.id === 'search') run(null, () => draw(read(e.target).q)); };
  root.onclick = (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    if (el.dataset.act === 'toggle') run(el, async () => { await api(`/api/admin/users/${el.dataset.id}`, { method: 'PATCH', json: { is_active: el.dataset.on === '1' } }); toast('حُدّث الحساب', 'ok'); await draw(); });
    if (el.dataset.act === 'unlock') run(el, async () => { await api(`/api/admin/users/${el.dataset.id}`, { method: 'PATCH', json: { unlock: true } }); toast('فُك قفل الحساب', 'ok'); await draw(); });
    if (el.dataset.act === 'new') {
      const dlg = modal('حساب جديد', html`<form class="stack">
        <label class="f">الاسم الكامل<input name="full_name" required minlength="5"></label>
        <label class="f">البريد الإلكتروني<input name="email" type="email" dir="ltr" required></label>
        <label class="f">الدور<select name="role">${roles.map((r) => html`<option value="${r.code}">${r.name_ar}</option>`)}</select></label>
        <label class="f" data-for="TEAM_LEAD RESEARCHER" hidden>الفريق<select name="team_id">${L.teams.map((t) => html`<option value="${t.id}">${t.name_ar}</option>`)}</select></label>
        <label class="f" data-for="DEPT_REP" hidden>الإدارة<select name="department_id">${L.departments.map((t) => html`<option value="${t.id}">${t.name_ar}</option>`)}</select></label>
        <label class="f" data-for="PROVIDER_REP" hidden>مقدم الخدمة<select name="provider_id">${L.providers.map((t) => html`<option value="${t.id}">${t.name_ar}</option>`)}</select></label>
        <label class="f">كلمة مرور أولية<input name="password" type="password" dir="ltr" required autocomplete="new-password"><span class="hint">10 أحرف على الأقل، فيها حرف كبير وصغير ورقم ورمز.</span></label>
        <div class="actions"><button class="btn primary">أنشئ الحساب</button><button type="button" class="btn" data-close>إلغاء</button></div></form>`);
      const form = $('form', dlg.el);
      const sync = () => $$('[data-for]', form).forEach((x) => { x.hidden = !x.dataset.for.split(' ').includes(read(form).role); });
      form.onchange = sync; sync();
      form.onsubmit = (ev) => {
        ev.preventDefault();
        const d = read(form);
        run($('button', form), async () => {
          await api('/api/admin/users', { json: { full_name: d.full_name, email: d.email, password: d.password, role: d.role,
            team_id: ['TEAM_LEAD', 'RESEARCHER'].includes(d.role) ? +d.team_id : null, department_id: d.role === 'DEPT_REP' ? +d.department_id : null,
            provider_id: d.role === 'PROVIDER_REP' ? +d.provider_id : null } });
          dlg.close(); toast('أُنشئ الحساب', 'ok'); await draw();
        });
      };
    }
  };
  await draw();
}

export async function roles(root) {
  const d = await api('/api/admin/roles');
  const modules = [...new Set(d.permissions.map((p) => p.module))];
  put(root, html`<div class="page-head"><div><h1>الأدوار والصلاحيات</h1><p>المصفوفة المعروضة هي نفسها التي يفرضها الخادم على كل طلب. مدير النظام لا يملك صلاحية على ملفات الشكاوى (فصل المهام).</p></div></div>
    <div class="card flush scroll"><table class="table matrix"><thead><tr><th>الصلاحية</th>${d.roles.map((r) => html`<th title="${r.description}">${r.name_ar}<div class="small muted num">${r.users}</div></th>`)}</tr></thead>
      <tbody>${modules.map((mod) => html`<tr><td colspan="${d.roles.length + 1}" class="strong" style="background:#FDFCF9">${mod}</td></tr>${d.permissions.filter((p) => p.module === mod).map((p) =>
        html`<tr><td>${p.name_ar}<div class="small muted ltr">${p.code}</div></td>${d.roles.map((r) => html`<td>${r.permissions.includes(p.code) ? html`<span class="yes" aria-label="نعم">✓</span>` : html`<span class="muted" aria-label="لا">·</span>`}</td>`)}</tr>`)}`)}</tbody></table></div>`);
}

export async function settings(root) {
  async function draw() {
    const items = (await api('/api/admin/settings')).items;
    put(root, html`<div class="page-head"><div><h1>الإعدادات</h1><p>مدد الإنجاز وقواعد العمل. تسري على المراحل التي تبدأ بعد الحفظ، ويُسجَّل كل تعديل في سجل التدقيق.</p></div></div>
      <form class="card" style="max-width:820px"><table class="table"><thead><tr><th>الإعداد</th><th style="width:130px">القيمة</th><th>الافتراضي</th></tr></thead>
        <tbody>${items.map((i) => html`<tr><td>${i.description}<div class="small muted ltr">${i.key}</div></td>
          <td><input type="number" min="1" max="120" name="${i.key}" value="${i.value}" aria-label="${i.description}"></td><td class="num muted">${i.default}</td></tr>`)}</tbody></table>
        <div class="row mt"><button class="btn primary">احفظ الإعدادات</button></div></form>`);
  }
  root.onsubmit = (e) => {
    e.preventDefault();
    const values = Object.fromEntries(Object.entries(read(e.target)).map(([k, v]) => [k, +v]));
    run($('button', e.target), async () => { await api('/api/admin/settings', { method: 'PUT', json: { values } }); toast('حُفظت الإعدادات', 'ok'); await draw(); });
  };
  await draw();
}

export async function auditLog(root) {
  const v = { page: 1, q: '' };
  async function draw() {
    const d = await api(`/api/admin/audit?page=${v.page}&size=30${v.q ? `&q=${encodeURIComponent(v.q)}` : ''}`);
    const pages = Math.max(1, Math.ceil(d.total / d.size));
    put($('#log', root), html`<div class="scroll"><table class="table"><thead><tr><th>#</th><th>الوقت</th><th>المنفذ</th><th>العملية</th><th>الكيان</th><th>التفاصيل</th><th>التجزئة</th></tr></thead>
      <tbody>${d.items.map((e) => html`<tr><td class="num">${e.id}</td><td class="small" style="white-space:nowrap">${fmtDateTime(e.at)}</td><td class="small">${e.actor}</td>
        <td><span class="ltr small">${e.action}</span></td><td class="small"><span class="ltr">${e.entity}${e.entity_id ? ' #' + e.entity_id : ''}</span></td>
        <td class="small muted" style="max-width:300px;word-break:break-word">${Object.entries(e.details || {}).map(([k, x]) => `${k}: ${typeof x === 'object' ? JSON.stringify(x) : x}`).join(' | ')}</td>
        <td><span class="ltr small muted">${e.hash}…</span></td></tr>`)}</tbody></table></div>
      <div class="row between" style="padding:12px 14px"><span class="small muted">${d.total} قيد</span>
        <div class="row"><button class="btn sm" data-act="prev" ${v.page <= 1 ? 'disabled' : ''}>السابق</button><span class="small num">${v.page} / ${pages}</span>
        <button class="btn sm" data-act="next" ${v.page >= pages ? 'disabled' : ''}>التالي</button></div></div>`);
  }
  put(root, html`<div class="page-head"><div><h1>سجل التدقيق</h1><p>كل قيد يحمل تجزئة القيد السابق له، فأي تعديل أو حذف لاحق يكسر السلسلة ويُكتشف.</p></div>
      <button class="btn primary" data-act="verify">تحقق من سلامة السجل</button></div>
    <div id="verdict"></div>
    ${await watchPanel()}
    <form class="row mb" id="search"><input type="search" name="q" placeholder="بحث باسم العملية أو المنفذ أو رقم الكيان" style="max-width:360px" aria-label="بحث"><button class="btn">بحث</button></form>
    <div class="card flush" id="log"></div>`);
  root.onsubmit = (e) => { e.preventDefault(); v.q = read(e.target).q; v.page = 1; run(null, draw); };
  root.onclick = (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'prev') { v.page -= 1; run(null, draw); }
    if (act === 'next') { v.page += 1; run(null, draw); }
    if (act === 'verify') run(e.target.closest('button'), async () => {
      const r = await api('/api/admin/audit/verify');
      put($('#verdict', root), r.ok ? html`<div class="note ok mb"><b>السلسلة سليمة.</b> أُعيد حساب تجزئة ${r.entries} قيداً وطابقت كلها. آخر تجزئة: <span class="ltr small">${r.last_hash.slice(0, 24)}…</span></div>`
        : html`<div class="note bad mb"><b>السلسلة مكسورة عند القيد رقم ${r.broken_at}.</b> هذا يعني أن قيداً عُدّل أو حُذف بعد تسجيله.</div>`);
    });
  };
  await draw();
}

export async function outbox(root) {
  const d = await api('/api/admin/outbox');
  put(root, html`<div class="page-head"><div><h1>الرسائل المحاكاة</h1><p>بوابتا الرسائل النصية والبريد غير مربوطتين خلال مدة التكليف. هنا ما كان سيصل كل طرف فعلاً.</p></div></div>
    <div class="card flush scroll"><table class="table"><thead><tr><th>القناة</th><th>المستلم</th><th>الرسالة</th><th>الوقت</th></tr></thead>
      <tbody>${d.items.map((m) => html`<tr><td><span class="badge plain ${m.channel === 'SMS' ? 'b-info' : 'b-mute'}">${m.channel === 'SMS' ? 'رسالة نصية' : 'بريد'}</span></td>
        <td>${ref(m.recipient)}</td><td>${m.subject ? html`<div class="title">${m.subject}</div>` : ''}<div class="small muted">${m.body}</div></td>
        <td class="small muted" style="white-space:nowrap">${fmtDateTime(m.at)}</td></tr>`)}</tbody></table></div>`);
}

export async function demoTools(root) {
  async function draw(result) {
    const d = await api('/api/admin/demo');
    state.clockOffset = new Date(d.now).getTime() - Date.now();
    put(root, html`<div class="page-head"><div><h1>أدوات العرض</h1><p>لإظهار مدد الإنجاز والتصعيد والإغلاق التلقائي أثناء العرض العملي دون انتظار أيام فعلية.</p></div></div>
      <div class="cols2"><section class="card stack"><h2>ساعة النظام</h2>
        <p>وقت النظام الآن: <b>${fmtDateTime(d.now)}</b><br><span class="small muted">مُقدَّم عن الوقت الفعلي بمقدار ${d.offset_days} يوم</span></p>
        <form class="row" data-form="advance"><label class="f" style="margin:0">قدّم الساعة (أيام)<input type="number" name="days" min="1" max="60" value="3" style="width:120px"></label><button class="btn primary">قدّم الساعة وشغّل المراقبة</button></form>
        <p class="small muted">تقديم الساعة يؤثر على مدد الإنجاز فقط. الجلسات ورموز التحقق تعمل بالوقت الفعلي دائماً.</p></section>
      <section class="card stack"><h2>مراقبة المدد</h2><p class="small muted">تعمل آلياً كل 5 دقائق. يمكن تشغيلها الآن يدوياً.</p>
        <form data-form="sla"><button class="btn">شغّل المراقبة الآن</button></form>
        ${result ? html`<div class="note info">نتيجة آخر تشغيل: ${result.breached} مرحلة تجاوزت مدتها، ${result.auto_closed} شكوى أُغلقت آلياً لعدم الاستكمال،
          ${result.requests_overdue} طلب إفادة متأخر، ${result.actions_overdue} إجراء متأخر التنفيذ.</div>` : ''}</section></div>`);
  }
  root.onsubmit = (e) => {
    e.preventDefault();
    const kind = e.target.dataset.form;
    run($('button', e.target), async () => {
      const r = kind === 'advance' ? await api('/api/admin/demo/advance', { json: { days: +read(e.target).days } }) : await api('/api/admin/demo/sla', { method: 'POST' });
      toast(kind === 'advance' ? 'قُدّمت ساعة النظام' : 'شُغّلت مراقبة المدد', 'ok');
      await draw(r.sla);
    });
  };
  await draw();
}
