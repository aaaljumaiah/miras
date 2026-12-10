// Digital transformation page for the complaints manager: the Authority's framework applied to this system.
// Four tabs: recurring problems (and compliance referrals), the four-level scorecard, AI governance, and the framework.
import { html, put, $, api, run, read, toast, modal, fmtDate, fmtDateTime, ref } from './core.js';

const TREND = { RISING: ['في ازدياد', 'b-bad'], STABLE: ['مستقر', 'b-mute'], FALLING: ['في انخفاض', 'b-ok'] };
const LEVEL = { HIGH: ['أولوية عالية', 'b-bad'], WATCH: ['تحت المتابعة', 'b-warn'] };
const DRIFT = { OK: ['لا تغير', 'ok'], DRIFT: ['تغير يحتاج مراجعة', 'bad'], INSUFFICIENT: ['عينة غير كافية', 'info'] };
const show = (v, unit = '') => (v === null || v === undefined ? '—' : `${v}${unit === '%' ? '%' : ''}`);

export async function page(root) {
  const v = { tab: 'recurring', days: 90 };
  const load = {
    recurring: async () => ({ rec: await api(`/api/transformation/recurring?days=${v.days}`), refs: (await api('/api/transformation/referrals')).items }),
    scorecard: () => api('/api/transformation/scorecard'),
    ai: () => api('/api/transformation/ai-governance'),
    framework: () => api('/api/transformation/scorecard'),
  };
  const tabs = [['recurring', 'المشكلات المتكررة'], ['scorecard', 'مؤشرات القياس'], ['ai', 'حوكمة الذكاء الاصطناعي'], ['framework', 'الإطار على مِراس']];

  async function draw() {
    const d = await load[v.tab]();
    const body = { recurring, scorecard, ai: governance, framework }[v.tab](d);
    put(root, html`<div class="page-head"><div><h1>التحول الرقمي</h1>
      <p>إطار جلسات الهيئة في التحول الرقمي والذكاء الاصطناعي مطبقاً على مِراس: المشكلات المتكررة، ومستويات القياس الأربعة، وضوابط الذكاء الاصطناعي</p></div></div>
      <div class="tabs" role="tablist">${tabs.map(([k, l]) => html`<button role="tab" aria-selected="${k === v.tab}" data-tab="${k}">${l}</button>`)}</div>${body}`);
  }

  // ------------------------------------------------------------ recurring problems
  function recurring({ rec, refs }) {
    return html`<div class="note info mb"><b>المستوى الأعلى في هرم التحول:</b> نربط الشكاوى ببعضها، ونكشف المشكلات المتكررة، ونحيل أسبابها لفريق الامتثال قبل أن تتوسع.
        <span class="small">${rec.rule}.</span></div>
      <div class="row mb"><label class="f" style="max-width:220px">نافذة الرصد<select data-days>${[30, 60, 90, 180, 365].map((n) => html`<option value="${n}" ${n === v.days ? 'selected' : ''}>آخر ${n} يوماً</option>`)}</select></label></div>
      ${rec.groups.length ? html`<div class="stack mb">${rec.groups.map((g) => html`<section class="card tx-group">
        <div class="row between"><h2>${g.provider}: ${g.category}</h2><div class="row"><span class="badge ${LEVEL[g.level][1]}">${LEVEL[g.level][0]}</span><span class="badge ${TREND[g.trend][1]}">${TREND[g.trend][0]}</span></div></div>
        <div class="kpis tx-mini">
          <div class="kpi"><div class="v num">${g.count}</div><div class="l">شكوى في النافذة</div><div class="s">${g.previous} في النافذة السابقة</div></div>
          <div class="kpi"><div class="v num">${show(g.share_of_provider_pct, '%')}</div><div class="l">من شكاوى مقدم الخدمة</div><div class="s">في الفترة نفسها</div></div>
          <div class="kpi"><div class="v num">${show(g.upheld_pct, '%')}</div><div class="l">نسبة التأييد</div><div class="s">${g.upheld} من ${g.decided} قراراً صادراً</div></div>
          <div class="kpi"><div class="v num">${g.open}</div><div class="l">ما زالت مفتوحة</div><div class="s">تحت الدراسة أو الفرز</div></div>
        </div>
        ${g.common_words.length ? html`<p class="small"><span class="muted">كلمات تتكرر في نصوصها:</span> <span class="chips">${g.common_words.map((w) => html`<span class="chip">${w}</span>`)}</span></p>` : ''}
        <p class="small"><span class="muted">الشكاوى:</span> ${g.complaints.map((c, i) => html`${i ? '، ' : ''}<a href="#/complaints/${c.id}">${ref(c.reference_no)}</a>`)}</p>
        ${g.referral ? html`<p class="small"><span class="badge b-info">أُحيلت</span> برقم ${ref(g.referral.ref_no)}</p>`
          : html`<button class="btn primary sm" data-act="refer" data-p="${g.provider_id}" data-c="${g.category_id}" data-name="${g.provider}: ${g.category}">أحِل لفريق الامتثال</button>`}
      </section>`)}</div>` : html`<div class="card mb"><p class="muted">لا توجد مشكلة متكررة في هذه النافذة: لا مجموعة بلغت حد التكرار.</p></div>`}
      <section class="card"><h2>إحالات الامتثال</h2>${refs.length ? html`<div class="scroll"><table class="table"><thead><tr><th>الإحالة</th><th>المشكلة</th><th>الأدلة</th><th>الحالة</th><th></th></tr></thead>
        <tbody>${refs.map((r) => html`<tr><td>${ref(r.ref_no)}<div class="small muted">${fmtDate(r.created_at)}، ${r.created_by}</div></td>
          <td>${r.provider}<div class="small muted">${r.category}</div><div class="small">${r.note}</div></td>
          <td class="small">${r.complaint_count} شكاوى خلال ${r.window_days} يوماً${r.evidence.upheld_pct !== null ? `، تأييد ${r.evidence.upheld_pct}%` : ''}<div class="muted">${r.evidence.complaints.join('، ')}</div></td>
          <td>${r.status === 'OPEN' ? html`<span class="badge b-warn">مفتوحة</span>` : html`<span class="badge b-ok">مقفلة</span><div class="small muted">${r.close_note}</div>`}</td>
          <td>${r.status === 'OPEN' ? html`<button class="btn sm" data-act="close-ref" data-id="${r.id}">أقفل الإحالة</button>` : ''}</td></tr>`)}</tbody></table></div>`
        : html`<p class="muted small">لا إحالات بعد.</p>`}</section>`;
  }

  // ------------------------------------------------------------ scorecard
  function scorecard(s) {
    return html`<div class="note info mb"><b>هل صارت الخدمة أسهل؟</b> الجواب على أربعة مستويات، وإطلاق النظام أولها فقط. ${s.note}.</div>
      ${s.levels.map((lvl, i) => html`<section class="card mb"><div class="row between"><h2><span class="num tx-step">${i + 1}</span> ${lvl.name}</h2></div>
        <p class="small muted">${lvl.question}</p>
        <div class="scroll"><table class="table"><thead><tr><th>المؤشر</th><th>القيمة</th><th>المستهدف</th><th>التعريف</th><th>المصدر</th><th>المسؤول</th><th>الدورية</th></tr></thead>
        <tbody>${lvl.kpis.map((k) => html`<tr><td><b>${k.label}</b></td>
          <td class="num"><b>${show(k.value, k.unit)}</b> ${k.unit !== '%' ? html`<span class="small muted">${k.unit}</span>` : ''}
            ${k.status ? html`<div><span class="badge ${k.status === 'GOOD' ? 'b-ok' : 'b-warn'}">${k.status === 'GOOD' ? 'ضمن المستهدف' : 'يحتاج متابعة'}</span></div>` : ''}</td>
          <td class="small num">${k.target === null ? '—' : `${k.better === 'lower' ? '≤' : '≥'} ${k.target}${k.unit === '%' ? '%' : ''}`}</td>
          <td class="small">${k.definition}</td><td class="small ltr">${k.source}</td><td class="small">${k.owner}</td><td class="small">${k.frequency}</td></tr>`)}</tbody></table></div></section>`)}`;
  }

  // ------------------------------------------------------------ AI governance
  function governance(g) {
    const kr = g.known_results, ar = g.agent_review;
    return html`<div class="note info mb"><b>ما نمنع الخطأ، نكشفه قبل ما يأثر:</b> مراجع يعتمد، واختبار على نتائج معروفة، وقياس مستمر بعد الإطلاق.</div>
      <div class="kpis mb">
        <div class="kpi"><div class="v num">${g.baseline_accuracy_pct}%</div><div class="l">الدقة المعتمدة للتصنيف</div><div class="s">${g.baseline_method}</div></div>
        <div class="kpi ${g.drift.status === 'DRIFT' ? 'alert' : ''}"><div class="v num">${show(g.windows[g.windows.length - 1].accepted_pct, '%')}</div><div class="l">اعتماد الاقتراحات في آخر 30 يوماً</div><div class="s">${DRIFT[g.drift.status][0]}</div></div>
        <div class="kpi"><div class="v num">${kr ? `${Math.round(kr.accuracy * 100)}%` : '—'}</div><div class="l">آخر اختبار على نتائج معروفة</div><div class="s">${kr ? `${kr.passed ? 'ناجح' : 'دون الحد'}، ${fmtDateTime(kr.ran_at)}` : 'لم يُشغّل بعد'}</div></div>
        <div class="kpi"><div class="v num">${ar.approved_with_review}/${ar.approved}</div><div class="l">اعتمادات الوكيل بعد تأكيد المراجعة</div><div class="s">${ar.rejected_with_reason} رفض بسبب مكتوب</div></div>
      </div>
      <div class="cols2 mb">
        <section class="card"><h2>مراقبة التغير الصامت</h2><div class="note ${DRIFT[g.drift.status][1]} mb">${g.drift.text}</div>
          <table class="table"><thead><tr><th>الفترة</th><th>اقتراحات رُوجعت</th><th>نسبة الاعتماد</th><th>متوسط الثقة</th></tr></thead>
          <tbody>${g.windows.map((w) => html`<tr><td class="small num ltr">${w.from} → ${w.to}</td><td class="num">${w.reviewed}</td><td class="num">${show(w.accepted_pct, '%')}</td><td class="num">${show(w.avg_confidence, '%')}</td></tr>`)}</tbody></table>
          <p class="small muted mt">يُرفع تنبيه إذا نزلت نسبة الاعتماد عن الدقة المعتمدة بأكثر من ${g.tolerance} نقطة، على عينة لا تقل عن خمس شكاوى.</p></section>
        <section class="card"><h2>اختبار على نتائج معروفة</h2>
          <p class="small">شكاوى كُتبت بعد بناء النموذج ولم يتدرب عليها، وتصنيفها الصحيح معروف مسبقاً. يُشغّل بعد أي تحديث للنموذج أو لبياناته.</p>
          <button class="btn primary" data-act="known">شغّل الاختبار الآن</button><div data-known class="mt"></div></section>
      </div>
      <section class="card mb"><h2>لكل خطر ضابط في التصميم</h2><div class="scroll"><table class="table"><thead><tr><th>الخطر</th><th>الضابط في مِراس</th><th>الدليل</th></tr></thead>
        <tbody>${g.controls.map((c) => html`<tr><td><b>${c.risk}</b></td><td class="small">${c.control}</td><td class="small ltr">${c.evidence}</td></tr>`)}</tbody></table></div></section>
      <section class="card"><h2>خمسة أسئلة قبل استخدام الذكاء الاصطناعي</h2><p class="small muted">طُرحت على كل قدرة في النظام قبل بنائها، والقرار في العمود الأخير.</p>
        <div class="scroll"><table class="table tx-q"><thead><tr><th>القدرة</th>${g.five_questions.map((q) => html`<th>${q.label}</th>`)}<th>القرار</th></tr></thead>
        <tbody>${g.ai_use.map((u) => html`<tr><td><b>${u.capability}</b><div class="small muted">${u.type}</div></td>${g.five_questions.map((q) => html`<td class="small">${u.answers[q.key]}</td>`)}<td><span class="badge b-info">${u.decision}</span></td></tr>`)}</tbody></table></div></section>`;
  }

  // ------------------------------------------------------------ the framework on Miras
  function framework(s) {
    return html`<section class="card mb"><h2>ثلاثة مستويات، وليست كلها تحولاً</h2><p class="small muted">الذكاء الاصطناعي ليس مستوى رابعاً: يوسّع ما نقدر نؤتمته، وقواعد الأتمتة كلها باقية.</p>
        <div class="tx-pyr">${[...s.pyramid].reverse().map((p, i) => html`<div class="tx-lvl l${2 - i}"><div class="tx-lvl-h"><b>${p.name}</b><span class="small">${p.meaning}</span></div>
          <ul>${p.in_miras.map((x) => html`<li>${x}</li>`)}</ul></div>`)}</div></section>
      <section class="card"><h2>خمسة أبعاد، ولكل بعد سؤال</h2><div class="scroll"><table class="table"><thead><tr><th>البعد</th><th>سؤاله</th><th>جوابه في مِراس</th></tr></thead>
        <tbody>${s.dimensions.map((d) => html`<tr><td><b>${d.name}</b></td><td class="small">${d.question}</td><td class="small">${d.answer}</td></tr>`)}</tbody></table></div></section>`;
  }

  // ------------------------------------------------------------ events
  root.onchange = (e) => { if (e.target.matches('[data-days]')) { v.days = +e.target.value; draw(); } };
  root.onclick = (e) => {
    const tab = e.target.closest('[data-tab]');
    if (tab) { v.tab = tab.dataset.tab; draw(); return; }
    const el = e.target.closest('[data-act]');
    if (!el) return;
    if (el.dataset.act === 'refer') {
      const dlg = modal(`إحالة لفريق الامتثال: ${el.dataset.name}`, html`<form class="stack">
        <p class="small muted">تُحفظ مع الإحالة لقطة من الأدلة: أرقام الشكاوى ونسبة التأييد والاتجاه، كما هي الآن.</p>
        <label class="f">السبب المرجح والمطلوب من فريق الامتثال<textarea name="note" required minlength="10" style="min-height:100px"></textarea></label>
        <div class="actions"><button class="btn primary">أحِل الآن</button><button type="button" class="btn" data-close>إلغاء</button></div></form>`);
      $('form', dlg.el).onsubmit = (ev) => {
        ev.preventDefault();
        run($('button', dlg.el), async () => {
          const r = await api('/api/transformation/referrals', { json: { provider_id: +el.dataset.p, category_id: +el.dataset.c, days: v.days, note: read(ev.target).note } });
          dlg.close(); toast(`أُحيلت المشكلة لفريق الامتثال برقم ${r.ref_no}`, 'ok'); draw();
        });
      };
    }
    if (el.dataset.act === 'close-ref') {
      const dlg = modal('إقفال الإحالة', html`<form class="stack"><label class="f">ما انتهت إليه الإحالة<textarea name="note" required minlength="10" style="min-height:90px"></textarea></label>
        <div class="actions"><button class="btn primary">أقفل</button><button type="button" class="btn" data-close>إلغاء</button></div></form>`);
      $('form', dlg.el).onsubmit = (ev) => {
        ev.preventDefault();
        run($('button', dlg.el), async () => {
          await api(`/api/transformation/referrals/${el.dataset.id}/close`, { json: { note: read(ev.target).note } });
          dlg.close(); toast('أُقفلت الإحالة', 'ok'); draw();
        });
      };
    }
    if (el.dataset.act === 'known') run(el, async () => {
      const r = await api('/api/transformation/ai-governance/known-results', { method: 'POST' });
      await draw();
      put($('[data-known]', root), html`<div class="note ${r.passed ? 'ok' : 'bad'}"><b>${r.correct} من ${r.items} صحيحة (${Math.round(r.accuracy * 100)}%)</b>،
        والحد ${Math.round(r.threshold * 100)}%: ${r.passed ? 'ناجح' : 'دون الحد، فلا يُعتمد التحديث'}.</div>
        ${r.misses.length ? html`<table class="table mt"><thead><tr><th>النص</th><th>المتوقع</th><th>ما اقترحه</th></tr></thead><tbody>${r.misses.map((m) => html`<tr><td class="small">${m.text}</td><td class="small">${m.expected}</td><td class="small">${m.predicted} <span class="muted num">(${Math.round(m.confidence * 100)}%)</span></td></tr>`)}</tbody></table>` : ''}`);
      toast('سُجّل الاختبار في سجل التدقيق', 'ok');
    });
  };
  await draw();
}
