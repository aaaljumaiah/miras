// AI centre screens: live demo on the public page, the officer's smart brief, the manager's centre, and the audit watch.
// Everything here shows suggestions with their reasons. No screen in this file changes a complaint.
import { state, T, html, put, $, api, run, read, fmtDateTime, ref } from './core.js';

const RISK = { HIGH: 'b-bad', MEDIUM: 'b-warn', LOW: 'b-mute' };
export const riskChip = (r) => html`<span class="badge plain ${RISK[r.level]}">${r.level_ar} <b class="num">${r.score}%</b></span>`;
const PR = { URGENT: ['عاجلة', 'Urgent'], HIGH: ['عالية', 'High'], NORMAL: ['عادية', 'Normal'] };
const PII = { MOBILE: ['رقم جوال', 'Mobile number'], NATIONAL_ID: ['رقم هوية أو إقامة', 'ID or Iqama number'], IBAN: ['رقم آيبان', 'IBAN'], EMAIL: ['بريد إلكتروني', 'E-mail'] };
const pct = (v) => Math.round(v * 100);
const daysAr = (n) => (n === 1 ? 'يوم عمل واحد' : n === 2 ? 'يومي عمل' : n <= 10 ? `${n} أيام عمل` : `${n} يوم عمل`);

// ---------------------------------------------------------------- public page: try the assistant live
const SAMPLES = [
  [['رسوم مكررة', 'Duplicate charges'], 'ظهرت في فاتورتي رسوم مكررة بمبلغ 1,450 ريال عن شهر واحد، وراجعت الشركة ثلاث مرات ولم تصحح الفاتورة. رقم جوالي 0551234567.'],
  [['انقطاع الإنترنت', 'Internet outage'], 'الإنترنت المنزلي منقطع منذ عشرة أيام، ووالدي مريض ويحتاج الاتصال بالمستشفى، وفتحت بلاغاً ولم يحضر الفني حتى الآن.'],
  [['عرض مضلل', 'Misleading offer'], 'اشتركت في باقة أُعلن أنها غير محدودة، ثم خُفضت السرعة بعد أسبوع دون إشعار، والإعلان لم يذكر أي حد للاستخدام.'],
  [['بياناتي الشخصية', 'My personal data'], 'وصلتني رسائل تسويقية من جهة لا أعرفها فيها رقم هويتي 1012345678 بعد أن سجلته لدى مقدم الخدمة فقط، ولم أوافق على مشاركة بياناتي.'],
];
const WHERE = [
  [['للمستفيد (العميل)', 'For the beneficiary (customer)'], ['يقترح التصنيف وأنت تكتب، وينبهك إن كتبت رقم هوية أو جوال في النص.', 'Suggests a category as you type and warns you about an ID or mobile number in your text.']],
  [['لموظف الفرز', 'For the triage officer'], ['فحوص الأهلية، التقاط الشكوى المكررة، الأولوية بأسبابها، وقائمة مرتبة بخطر التأخر.', 'Eligibility checks, duplicate detection, priority with its reasons, and a queue ordered by delay risk.']],
  [['للباحث ورئيس الفريق', 'For the researcher and the team lead'], ['وكيل يجهّز طلب الإفادة ومسودة الوقائع والسوابق، وتوصية بإسناد الشكوى للباحث الأقل عبئاً.', 'An agent that drafts the statement request, the facts and precedents, and advises assigning to the lightest load.']],
  [['لمدير الشكاوى', 'For the complaints manager'], ['مركز الذكاء: توقع التأخر، موازنة الحمل، المشاكل المتكررة، و«اسأل مِراس» بالعربية.', 'The AI centre: delay forecast, workload balance, recurring problems, and questions asked in plain Arabic.']],
  [['لمدير النظام', 'For the system administrator'], ['رصد ذكي لسجل التدقيق يلتقط محاولات الدخول المتكررة والتنزيل الكثيف.', 'A smart watch over the audit log that catches repeated sign-in failures and bulk downloads.']],
];

export const trySection = () => html`
  <section class="band mint" id="ai"><h2>${T('الذكاء الاصطناعي في مِراس: جرّبه الآن', 'AI in Miras: try it now')}</h2>
    <p class="muted lead-p">${T('اكتب شكوى تجريبية أو اختر مثالاً. النموذج نفسه الذي يعمل داخل النظام يحللها أمامك، ولا يُحفظ النص.',
      'Write a sample complaint or pick an example. The same model that runs inside the system analyses it in front of you, and the text is not stored.')}</p>
    <ol class="howto">
      <li>${T('اكتب شكوى تجريبية بالعربية، أو اضغط أحد الأمثلة الجاهزة.', 'Write a sample complaint in Arabic, or press one of the ready examples.')}</li>
      <li>${T('اضغط «حلّل النص» واقرأ الاقتراح: التصنيف، الأولوية، والسبب.', 'Press "Analyse the text" and read the suggestion: category, priority and the reason.')}</li>
      <li>${T('داخل النظام يعتمد الموظف الاقتراح أو يعدّله، ويُسجَّل اختياره.', 'Inside the system the officer accepts or changes the suggestion, and the choice is recorded.')}</li>
    </ol>
    <div class="aitry">
      <form class="card" id="ai-try">
        <label class="f">${T('نص الشكوى (بالعربية)', 'Complaint text (in Arabic)')}<textarea name="text" rows="5" maxlength="1500" dir="rtl" required></textarea></label>
        <div class="chips" role="group" aria-label="${T('أمثلة جاهزة', 'Ready examples')}">${SAMPLES.map(([label], i) => html`<button type="button" class="chip pick" data-sample="${i}">${T(...label)}</button>`)}</div>
        <div class="row"><button class="btn primary">${T('حلّل النص', 'Analyse the text')}</button><span class="small muted">${T('المساعد يقترح، والقرار للموظف.', 'The assistant suggests; the officer decides.')}</span></div>
      </form>
      <div class="card ai-out" id="ai-out" aria-live="polite"><p class="muted">${T('ستظهر هنا نتيجة التحليل: التصنيف المقترح ودرجة الثقة، الأولوية وأسبابها، ملخص الشكوى، وما رُصد فيها من بيانات شخصية.',
        'The analysis appears here: suggested category and confidence, priority and its reasons, a summary, and any personal data found.')}</p></div>
    </div>
    <div class="ai-where">${WHERE.map(([who, what]) => html`<div><h3>${T(...who)}</h3><p class="muted">${T(...what)}</p></div>`)}</div>
    <p class="small muted ai-foot">${T('كل ما سبق يعمل داخل الخادم دون إرسال نص الشكوى إلى الخارج، ويقترح فقط: الاعتماد لموظف والقرار للجنة.',
      'All of this runs inside the server with no complaint text sent out, and only suggests: approval is by an officer and the decision by the committee.')}</p>
    <div class="ai-links"><a class="btn primary" href="#/ai-guide">${T('دليل استخدام الذكاء الاصطناعي', 'How to use the AI')}</a>
      <a class="btn" href="#/login?as=staff">${T('جرّبه داخل بوابة الموظفين', 'Try it inside the staff portal')}</a></div>
  </section>`;

function tryResult(d) {
  const c = d.category;
  return html`<h3>${T('نتيجة التحليل', 'Analysis result')}</h3>
    <dl class="ai-res">
      <div><dt>${T('التصنيف المقترح', 'Suggested category')}</dt><dd><b>${T(c.name_ar, c.name_en)}</b> <span class="num muted">${pct(c.confidence)}%</span>
        <div class="conf" role="img" aria-label="${T('درجة الثقة', 'Confidence')} ${pct(c.confidence)}%"><i style="width:${pct(c.confidence)}%"></i></div>
        ${d.low_confidence ? html`<div class="note warn small">${T('الثقة منخفضة: يُطلب من موظف الفرز تحقق دقيق.', 'Low confidence: the triage officer is asked to check carefully.')}</div>` : ''}
        ${d.team ? html`<div class="small muted">${T('يُحال إلى', 'Routed to')}: ${d.team}</div>` : ''}
        ${d.alternatives.length ? html`<div class="small muted">${T('بدائل', 'Alternatives')}: ${d.alternatives.map((a) => `${T(a.name_ar, a.name_en)} ${pct(a.confidence)}%`).join(T('، ', ', '))}</div>` : ''}</dd></div>
      <div><dt>${T('الأولوية المقترحة', 'Suggested priority')}</dt><dd><span class="badge pr-${d.priority}">${T(...PR[d.priority])}</span>
        ${d.priority_reasons.length ? html`<ul class="small tight">${d.priority_reasons.map((r) => html`<li>${r}</li>`)}</ul>` : html`<div class="small muted">${T('لا مؤشرات استعجال في النص.', 'No urgency signals in the text.')}</div>`}</dd></div>
      <div><dt>${T('الملخص', 'Summary')}</dt><dd class="small" dir="rtl">${d.summary}</dd></div>
      <div><dt>${T('بيانات شخصية في النص', 'Personal data in the text')}</dt><dd>${d.pii.length
        ? html`<div class="chips">${d.pii.map((p) => html`<span class="chip">${T(...(PII[p.type] || [p.label, p.type]))} × ${p.count}</span>`)}</div><div class="small muted">${T('تُحجب تلقائياً قبل مخاطبة مقدم الخدمة.', 'Masked automatically before the provider is contacted.')}</div>`
        : html`<span class="small muted">${T('لم يُرصد شيء.', 'Nothing found.')}</span>`}</dd></div>
      <div><dt>${T('الكلمات المؤثرة في التصنيف', 'Words that drove the category')}</dt><dd><div class="chips">${d.keywords.map((k) => html`<span class="chip">${k}</span>`)}</div></dd></div>
      <div><dt>${T('المسار المتوقع', 'Expected path')}</dt><dd class="small">${T(`الفرز خلال ${daysAr(d.stage_days)}، والقرار المستهدف خلال ${daysAr(d.overall_days)} من التقديم.`,
        `Triage within ${d.stage_days} working days, and a target decision within ${d.overall_days} working days of submission.`)}</dd></div>
    </dl>`;
}

export function bindTry(root) {
  const form = $('#ai-try', root), out = $('#ai-out', root);
  if (!form) return;
  const area = $('textarea', form);
  const analyse = (button) => run(button, async () => {
    put(out, html`<p class="muted">${T('يحلل النموذج النص…', 'The model is analysing the text…')}</p>`);
    try { put(out, tryResult(await api('/api/public/ai/try', { json: { text: area.value.trim() } }))); } catch (e) { put(out, html`<div class="note warn">${e.message}</div>`); }
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); analyse($('button.primary', form)); });
  form.addEventListener('click', (e) => {
    const pick = e.target.closest('[data-sample]');
    if (pick) { area.value = SAMPLES[+pick.dataset.sample][1]; analyse(pick); }
  });
}

// ---------------------------------------------------------------- officer's queue: the smart brief
/** Fetch the brief for the signed-in officer. Returns null when the role has none, so the page works without it. */
export async function loadBrief() { try { return await api('/api/ai/brief'); } catch { return null; } }

export function briefPanel(b) {
  if (!b || !b.total) return '';
  return html`<section class="ai brief mb" data-brief><h3>الملخص الذكي لقائمتك <span class="badge plain b-mute">يرتّب، والقرار لك</span></h3>
    <p class="strong">${b.headline}</p>
    <ol class="brief-top">${b.items.slice(0, 3).map((i) => html`<li><div class="row between"><a href="#/complaints/${i.id}">${ref(i.reference_no)} ${i.title}</a>${riskChip(i.risk)}</div>
      <div class="small"><span class="muted">السبب:</span> ${i.risk.reasons.slice(0, 2).join('، ')}</div>
      <div class="small"><span class="muted">الخطوة المقترحة:</span> ${i.risk.advice}</div>
      ${i.summary ? html`<div class="small muted">الملخص: ${i.summary}</div>` : ''}</li>`)}</ol>
    <p class="small muted">${b.note}</p></section>`;
}

// ---------------------------------------------------------------- manager: the AI centre
const TREND = { RISING: 'في ارتفاع', STABLE: 'مستقر', FALLING: 'في انخفاض' };
const barRows = (rows) => {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return html`<table class="bars"><tbody>${rows.map((r) => html`<tr><td class="n">${r.name}</td><td><span class="track"><span class="bar" style="width:${(r.value / max) * 100}%"></span></span></td><td class="v">${r.value}</td></tr>`)}</tbody></table>`;
};
function answerView(a) {
  if (!a.understood) {
    return html`<div class="note warn"><b>لم أفهم السؤال.</b> ${a.answer}</div>`;
  }
  return html`<div class="answer"><p class="small muted">فهمتُ أنك تسأل عن: <b>${a.label}</b> <span class="badge plain b-mute">تطابق <span class="num">${pct(a.confidence)}%</span></span>${a.filter ? html` <span class="badge plain b-info">${a.filter}</span>` : ''}</p>
    <p class="strong">${a.answer}</p>
    ${a.table.length ? barRows(a.table) : ''}
    ${a.items.length ? html`<ul class="ans-items">${a.items.map((i) => html`<li><a href="#/complaints/${i.id}">${ref(i.reference_no)} ${i.title}</a> <span class="small muted">${i.extra}</span></li>`)}</ul>` : ''}</div>`;
}

export async function centre(root) {
  const d = await api('/api/ai/centre');
  const f = d.forecast;
  put(root, html`<div class="page-head"><div><h1>مركز الذكاء</h1><p>يتوقع التأخر، يوازن الحمل، ويجيب عن أسئلتك من البيانات الحية. يقترح فقط، والإجراء لك. آخر تحديث ${fmtDateTime(d.generated_at)}</p></div>
      <a class="btn" href="#/admin/ai">بطاقة النموذج</a></div>
    <section class="card ask mb"><h2>اسأل مِراس</h2>
      <form class="row" id="ask"><input class="grow" name="question" maxlength="300" placeholder="مثال: ما الشكاوى المعرضة للتأخر؟" aria-label="سؤالك" required><button class="btn primary">اسأل</button></form>
      <div class="chips" role="group" aria-label="أسئلة مقترحة">${d.ask.suggestions.map((q) => html`<button type="button" class="chip pick" data-q="${q}">${q}</button>`)}</div>
      <div id="answer" aria-live="polite"></div>
      <details class="small mt"><summary>كيف يفهم السؤال؟</summary><p class="muted">${d.ask.method}</p><p class="muted">ما يجيب عنه الآن: ${d.ask.supported.join('، ')}.</p></details></section>
    <div class="kpis">
      <div class="kpi"><div class="v num">${f.open}</div><div class="l">شكاوى مفتوحة</div><div class="s">يشملها التوقع</div></div>
      <div class="kpi ${f.counts.HIGH ? 'alert' : ''}"><div class="v num">${f.counts.HIGH}</div><div class="l">خطر تأخر مرتفع</div><div class="s">60% فأكثر</div></div>
      <div class="kpi"><div class="v num">${f.counts.MEDIUM}</div><div class="l">خطر متوسط</div><div class="s">من 30% إلى 59%</div></div>
      <div class="kpi"><div class="v num">${f.expected_late}</div><div class="l">المتوقع أن تتأخر</div><div class="s">مجموع الاحتمالات</div></div>
    </div>
    ${d.signals.length ? html`<div class="stack mb">${d.signals.map((s) => html`<div class="note ${s.level === 'warning' ? 'warn' : 'info'}"><b>${s.kind === 'spike' ? 'تنبيه مبكر:' : 'ملاحظة:'}</b> ${s.text}</div>`)}</div>` : ''}
    <section class="card mb"><h2>توقع التأخر</h2><p class="small muted">الأعلى خطراً أولاً، مع السبب والخطوة التي تخفضه.</p>
      <div class="scroll"><table class="table forecast"><thead><tr><th>الشكوى</th><th>المرحلة ومن يحملها</th><th>خطر التأخر</th><th>السبب</th><th>الخطوة المقترحة</th></tr></thead>
        <tbody>${f.items.map((i) => html`<tr class="click" data-href="#/complaints/${i.id}" tabindex="0"><td>${ref(i.reference_no)}<div class="title">${i.title}</div><div class="small muted">${i.provider}</div></td>
          <td class="small">${i.status_ar}<div class="muted">${i.researcher || i.holder || ''}</div></td><td>${riskChip(i.risk)}</td>
          <td class="small">${i.risk.reasons.slice(0, 3).map((r) => html`<div>${r}</div>`)}</td><td class="small">${i.risk.advice}</td></tr>`)}</tbody></table></div>
      <details class="small mt"><summary>كيف يُحسب المؤشر؟</summary><p class="muted">${d.model.kind}: تُجمع العوامل بأوزانها ثم تُحوَّل إلى احتمال. ${d.model.limit}</p>
        <table class="table"><thead><tr><th>العامل</th><th>الوزن</th></tr></thead><tbody>${d.model.factors.map((x) => html`<tr><td>${x.meaning}</td><td class="num ltr">${x.weight}</td></tr>`)}</tbody></table></details></section>
    <div class="cols2">
      <section class="card"><h2>موازنة الحمل</h2>${d.balance.length ? d.balance.map((t) => html`<h3 class="mt">${t.team}</h3>${barRows(t.researchers.map((r) => ({ name: r.name, value: r.open_cases })))}
        ${t.suggestion ? html`<div class="note info small">${t.suggestion.text}</div>` : html`<p class="small muted">الحمل متقارب، لا اقتراح.</p>`}`) : html`<p class="small muted">لا فرق فيها أكثر من باحث.</p>`}</section>
      <section class="card"><h2>مشاكل متكررة</h2><p class="small muted">${d.recurring.rule}.</p>
        ${d.recurring.groups.length ? html`<ul class="recur">${d.recurring.groups.map((g) => html`<li><b>${g.provider}</b> · ${g.category} <span class="badge plain ${g.level === 'HIGH' ? 'b-bad' : 'b-warn'}"><span class="num">${g.count}</span> شكاوى</span>
          <div class="small muted">${TREND[g.trend] || ''}${g.common_words.length ? ` · كلمات مشتركة: ${g.common_words.join('، ')}` : ''}${g.referral ? ` · أُحيلت للامتثال برقم ${g.referral.ref_no}` : ''}</div></li>`)}</ul>
          <a class="btn sm" href="#/transformation">افتح الإحالة لفريق الامتثال</a>` : html`<p class="small muted">لا مشاكل متكررة في النافذة الحالية.</p>`}</section>
    </div>`);
  const ask = (q, button) => run(button, async () => { $('[name=question]', root).value = q; put($('#answer', root), answerView(await api('/api/ai/ask', { json: { question: q } }))); });
  root.onsubmit = (e) => { e.preventDefault(); const q = read(e.target).question; if (q) ask(q, $('button', e.target)); };
  root.onclick = (e) => {
    const q = e.target.closest('[data-q]');
    if (q) return ask(q.dataset.q, q);
    const row = e.target.closest('[data-href]');
    if (row && !e.target.closest('a')) location.hash = row.dataset.href;
  };
}

// ---------------------------------------------------------------- administrator: the audit watch
const LEVEL = { HIGH: 'bad', MEDIUM: 'warn', LOW: 'info' };
export async function watchPanel() {
  let w;
  try { w = await api('/api/admin/audit/watch'); } catch { return ''; }
  return html`<section class="ai mb" id="watch"><h3>الرصد الذكي لسجل التدقيق <span class="badge plain b-mute">يشير، والإجراء لك</span></h3>
    <p class="small muted">فُحصت ${w.scanned} عملية من آخر ${w.window_days} أيام بحثاً عن أنماط غير معتادة.</p>
    ${w.findings.length ? html`<div class="stack">${w.findings.map((x) => html`<div class="note ${LEVEL[x.level]}"><b>${x.title}:</b> ${x.actor}. ${x.detail}.
      <span class="small"> آخر مرة ${fmtDateTime(x.last_at)}، القيود: <span class="ltr num">#${x.entry_ids.slice(0, 6).join(' #')}</span></span></div>`)}</div>`
      : html`<div class="note ok">لا أنماط غير معتادة في آخر ${w.window_days} أيام.</div>`}
    <details class="small mt"><summary>ما الذي يُرصد؟</summary><ul class="tight">${w.rules.map((r) => html`<li><b>${r.title}:</b> ${r.rule}</li>`)}</ul><p class="muted">${w.note}</p></details></section>`;
}



// ---------------------------------------------------------------- how to use the AI: one source for the guide page and the assistant panel
// Each entry: who it is for, where it shows up, and the steps to use it. The wording matches the screens as built.
export const GUIDE = [
  { roles: ['BENEFICIARY'], who: ['المستفيد (العميل)', 'Beneficiary (customer)'], where: ['نموذج «شكوى جديدة»', 'The "New complaint" form'], steps: [
    ['اكتب شكواك بكلماتك في خانة الوصف.', 'Describe your complaint in your own words.'],
    ['يظهر «اقتراح المساعد الذكي» بالتصنيف الأقرب ودرجة الثقة. اضغط «اعتمد الاقتراح» أو اختر تصنيفاً آخر بنفسك.', 'The "Smart assistant suggestion" shows the closest category and its confidence. Press "Use it" or choose another category yourself.'],
    ['إن نبّهك إلى رقم هوية أو جوال داخل النص فاحذفه من الوصف: بياناتك محفوظة في حسابك ولا حاجة لتكرارها.', 'If it warns you about an ID or mobile number in the text, remove it: your details are already in your account.'],
  ] },
  { roles: ['INTAKE'], who: ['موظف الفرز', 'Triage officer'], where: ['قائمة «بانتظار الفرز» وملف الشكوى', 'The triage queue and the complaint file'], steps: [
    ['ابدأ من «الملخص الذكي لقائمتك» أعلى القائمة: يرتب الأولى بالمعالجة ويذكر السبب والخطوة المقترحة.', 'Start with the smart brief above your queue: it ranks what to handle first, with the reason and a suggested step.'],
    ['افتح الشكوى: بطاقة «المساعد الذكي» تعرض التصنيف والأولوية المقترحين وأسبابهما، والشكاوى المشابهة السابقة.', 'Open the complaint: the assistant card shows the suggested category and priority with reasons, and earlier similar complaints.'],
    ['اعتمد الاقتراح أو عدّله. القرار لك، واختيارك يُحفظ في سجل الشكوى.', 'Accept the suggestion or change it. The decision is yours and your choice is kept in the complaint record.'],
  ] },
  { roles: ['TEAM_LEAD', 'RESEARCHER'], who: ['الباحث ورئيس الفريق', 'Researcher and team lead'], where: ['ملف الشكوى: بطاقة «وكيل مِراس»', 'The complaint file: the Miras agent card'], steps: [
    ['من ملف الشكوى اضغط «شغّل الوكيل»: يقرأ الملف ويعرض خطواته واحدة واحدة.', 'In the complaint file press "Run the agent": it reads the file and lists its steps one by one.'],
    ['راجع ما يقترحه: نص طلب الإفادة، أو مسودة الوقائع والتوصية المبدئية، مع السوابق المشابهة.', 'Review what it proposes: the information request text, or the draft facts and initial recommendation, with similar precedents.'],
    ['حدّد خيار «راجعتُ خطوات الوكيل وأدلته» ثم اعتمد المقترح أو ارفضه. لا يُنفَّذ شيء قبل اعتمادك.', 'Tick "I reviewed the agent\'s steps and evidence", then accept or reject. Nothing is carried out before you accept.'],
  ] },
  { roles: ['COMMITTEE_MEMBER', 'COMMITTEE_CHAIR'], who: ['اللجنة المختصة', 'The committee'], where: ['ملف الشكوى المعروضة', 'The file of the complaint presented'], steps: [
    ['اقرأ الدراسة المرفوعة، وتجد معها السوابق المشابهة التي صدر فيها قرار.', 'Read the study; similar precedents that already have a decision are listed with it.'],
    ['السوابق للاستئناس فقط: الرأي والقرار للأعضاء والرئيس.', 'Precedents are for reference only: the opinion and the decision belong to the members and the chair.'],
  ] },
  { roles: ['MANAGER'], who: ['مدير الشكاوى', 'Complaints manager'], where: ['صفحة «مركز الذكاء»', 'The AI centre page'], steps: [
    ['اكتب سؤالك بالعربية في «اسأل مِراس»، مثل: ما الشكاوى المعرضة للتأخر؟ أو اضغط أحد الأسئلة المقترحة.', 'Type your question in Arabic in "Ask Miras", for example: which complaints are at risk of delay? Or press a suggested question.'],
    ['اقرأ جدول «توقع التأخر»: لكل شكوى نسبة الخطر وسببها والخطوة التي تخفض هذا الخطر.', 'Read the delay forecast: each complaint has its risk, the reason and the step that lowers it.'],
    ['استخدم «موازنة الحمل» و«مشاكل متكررة» لإعادة التوزيع أو الإحالة لفريق الامتثال. التنفيذ بيدك.', 'Use the workload balance and the recurring problems to reassign or refer to compliance. Acting is up to you.'],
  ] },
  { roles: ['ADMIN'], who: ['مدير النظام', 'System administrator'], where: ['صفحة «سجل التدقيق»', 'The audit log page'], steps: [
    ['افتح «سجل التدقيق»: لوحة «الرصد الذكي» أعلى الصفحة تعرض الأنماط غير المعتادة في آخر سبعة أيام.', 'Open the audit log: the smart watch panel at the top lists unusual patterns from the last seven days.'],
    ['كل تنبيه يذكر صاحبه وتفاصيله وأرقام القيود لتراجعها في السجل نفسه.', 'Each alert names the account, the details and the entry numbers so you can check them in the log.'],
    ['قرّر الإجراء المناسب، مثل إيقاف الحساب. الرصد يشير فقط.', 'Decide what to do, such as suspending the account. The watch only points.'],
  ] },
  { roles: ['PROVIDER_REP', 'DEPT_REP'], who: ['مقدم الخدمة والإدارات الداخلية', 'Service provider and internal departments'], where: ['طلبات الإفادة الواردة', 'Incoming information requests'], steps: [
    ['الطلب يصلك بعد حجب البيانات الشخصية للمستفيد آلياً من نص الشكوى.', 'The request reaches you after the beneficiary\'s personal data is masked automatically.'],
    ['ردّك يقرؤه الباحث المختص. لا يقيّم الذكاء الاصطناعي ردك ولا يصدر حكماً عليه.', 'Your reply is read by the researcher. The AI does not grade your reply or rule on it.'],
  ] },
];
export const LIMITS = [
  ['يقترح ويشرح السبب، ولا يصدر قراراً ولا يغلق شكوى.', 'It suggests and explains why; it never issues a decision or closes a complaint.'],
  ['يعمل داخل الخادم، ولا يُرسل نص الشكوى إلى أي خدمة خارجية.', 'It runs inside the server; no complaint text is sent to an outside service.'],
  ['نماذج محلية قابلة للتفسير (تصنيف نصي، مؤشر خطر بأوزان معلنة، قواعد رصد)، وليست نموذجاً توليدياً.', 'Local, explainable models (text classification, a risk score with published weights, watch rules), not a generative model.'],
  ['إذا انخفضت الثقة يقول ذلك صراحة ويطلب تحققاً بشرياً.', 'When confidence is low it says so and asks for a human check.'],
];
const guideFor = (role) => GUIDE.find((g) => g.roles.includes(role === 'GUEST' ? 'BENEFICIARY' : role));
const stepsList = (g) => html`<ol>${g.steps.map((x) => html`<li>${T(...x)}</li>`)}</ol>`;

/** The guide's body: used by the public guide page and, inside the system, under the portal bar. */
export const guideBody = () => html`
  <div class="page-head"><div><h1>${T('دليل استخدام الذكاء الاصطناعي في مِراس', 'How to use the AI in Miras')}</h1>
    <p>${T('أين تجده في كل بوابة، وكيف تستخدمه في ثلاث خطوات، وما الذي لا يفعله.', 'Where it is in each portal, how to use it in three steps, and what it does not do.')}</p></div></div>
  ${GUIDE.map((g) => html`<section class="role${state.user && g.roles.includes(state.user.role.code) ? ' mine' : ''}"><h2>${T(...g.who)}</h2>
    <p class="small muted">${T('أين تجده', 'Where')}: ${T(...g.where)}</p>${stepsList(g)}</section>`)}
  <section class="role"><h2>${T('ما الذي لا يفعله', 'What it does not do')}</h2><ul class="tight">${LIMITS.map((x) => html`<li>${T(...x)}</li>`)}</ul></section>`;

// ---------------------------------------------------------------- the assistant inside the system: one button in every portal
let drawer = null;
const onEsc = (e) => { if (e.key === 'Escape') closeAssistant(); };
export function closeAssistant() {
  if (!drawer) return;
  drawer.forEach((el) => el.remove());
  drawer = null;
  document.removeEventListener('keydown', onEsc);
}

// ---- «اسأل مِراس» for the beneficiary and the visitor: matches the question to known topics, in the browser. It retrieves; it does not generate.
const norm = (t) => t.normalize('NFKD').replace(/[ً-ْٰـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase();
function topics() {
  const c = state.config, s = c.sla || {};
  return [
    { name: 'متى يحق لي التصعيد', keys: 'تصعيد اصعد يحق شروط شرط متي مهله مقدم الخدمه اغلق رفض', say: () => `يحق لك التصعيد إذا أغلق مقدم الخدمة شكواك دون حل، أو مضت ${c.provider_wait_days} أيام عمل دون معالجة، أو رفض تسجيل شكواك.`, go: ['#/services', 'الخدمات الرقمية'] },
    { name: 'كم تأخذ الشكوى', keys: 'كم مده وقت يوم ايام القرار متي ينتهي تاخذ تستغرق مهل', say: () => `الفرز خلال ${s.triage ?? 2} يوم عمل، والقرار المستهدف خلال ${c.overall_days} يوم عمل من التقديم. تجد الموعد في ملف شكواك من لحظة التقديم.` },
    { name: 'أين وصلت شكواي', keys: 'اين وين وصلت شكواي حاله متابعه تابع مرحله رقم مرجعي', mine: true, say: () => 'سجّل الدخول وافتح «شكاواي»: ترى المحطة الحالية ومن يحمل الشكوى والمهلة المتبقية.', go: ['#/login?as=ben', 'دخول المستفيد'] },
    { name: 'ما المستندات المطلوبة', keys: 'مستند مستندات مرفق مرفقات ارفق فاتوره اثبات ملف صوره', say: () => `أرفق ما يؤيد شكواك مثل الفاتورة أو رد مقدم الخدمة. الصيغ المقبولة PDF والصور و Word، وحجم الملف حتى ${c.max_upload_mb} ميغابايت.` },
    { name: 'من يرى بياناتي', keys: 'بيانات بياناتي خصوصيه يري يشوف رقمي جوال هويه اسمي سريه حجب', say: () => 'الموظف يرى اسمك الأول فقط، ورقم هويتك وجوالك محجوبان عنه. يصلك الرد على القناة التي تختارها (رسالة نصية أو بريد) دون أن يُكشف رقمك لأحد.' },
    { name: 'كيف يصلني الرد', keys: 'رد الرد يوصلني يصلني رساله نصيه بريد ايميل قناه اشعار', say: () => 'تختار عند التقديم: رسالة نصية أو بريد إلكتروني. يصلك عليها قبول التصعيد أو رفضه، ثم القرار، ثم إشعار الحل. وكل ذلك يبقى في حسابك.' },
    { name: 'التقييم', keys: 'تقييم اقيم قيم نجوم رضا', say: () => 'بعد حل المشكلة وإغلاق الشكوى تُدعى لتقييم ثلاثة أشياء: الخدمة، والموظف الذي عالج شكواك، والموقع.' },
    { name: 'هل يقرر الذكاء الاصطناعي في شكواي', keys: 'ذكاء اصطناعي يقرر الي روبوت ai مساعد', say: () => 'لا. الذكاء الاصطناعي يقترح التصنيف والأولوية ويرتب العمل، والقرار للموظف واللجنة.', go: ['#/ai-guide', 'دليل استخدام الذكاء الاصطناعي'] },
    { name: 'كيف أقدّم شكوى', keys: 'كيف اقدم تقديم شكوي جديده ابدا ارفع بلاغ', say: () => 'سجّل الدخول، ثم «شكوى جديدة»: شرط التصعيد، التفاصيل، المرفقات، ثم المراجعة واختيار قناة الرد.', go: [state.user ? '#/complaints/new' : '#/login?as=ben', 'ابدأ الآن'] },
  ];
}
async function askLocal(q) {
  const words = norm(q).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1);
  const scored = topics().map((t) => { const keys = norm(t.keys).split(' '); return [words.filter((w) => keys.some((k) => w.includes(k) || k.includes(w))).length, t]; }).sort((x, y) => y[0] - x[0]);
  const [hits, t] = scored[0];
  if (!hits) return html`<div class="note warn small"><b>لم أجد موضوعاً يطابق سؤالك.</b> جرّب أحد الأسئلة المقترحة، أو افتح الأسئلة الشائعة في الصفحة الرئيسة.</div>`;
  let mine = '';
  if (t.mine && state.user?.role.code === 'BENEFICIARY') {
    try { const list = (await api('/api/complaints')).items.slice(0, 3);
      mine = list.length ? html`<ul class="ans-items">${list.map((i) => html`<li><a href="#/complaints/${i.id}">${ref(i.reference_no)} ${i.title}</a> <span class="small muted">${i.status_ar}</span></li>`)}</ul>` : html`<p class="small muted">لا شكاوى في حسابك بعد.</p>`;
    } catch { /* the general answer below still applies */ }
  }
  return html`<div class="answer"><p class="small muted">فهمتُ أن سؤالك عن: <b>${t.name}</b></p><p class="strong">${mine ? 'هذه آخر شكاواك وحالتها:' : t.say()}</p>${mine}
    ${t.go && !mine ? html`<a class="btn sm" href="${t.go[0]}">${t.go[1]}</a>` : ''}</div>`;
}

async function assistantBody(role) {
  if (role === 'BENEFICIARY' || role === 'GUEST') {
    return html`<section><h3>اسأل عن الشكاوى والمهل وبياناتك</h3>
      <form class="row" id="as-faq"><input class="grow" name="question" maxlength="200" placeholder="مثال: متى يحق لي التصعيد؟" aria-label="سؤالك" required><button class="btn primary">اسأل</button></form>
      <div class="chips mt">${['متى يحق لي التصعيد؟', 'أين وصلت شكواي؟', 'من يرى بياناتي؟', 'كيف يصلني الرد؟'].map((q) => html`<button type="button" class="chip pick" data-faq="${q}">${q}</button>`)}</div>
      <div id="as-ans" aria-live="polite"></div></section>
    <section><h3>حلّل نص شكواك قبل تقديمها</h3>
      <form id="as-try"><label class="f">نص الشكوى<textarea name="text" rows="4" maxlength="1500" dir="rtl" required></textarea></label>
        <button class="btn primary">حلّل النص</button></form>
      <div id="as-out" aria-live="polite"></div>
      <a class="btn mt" href="${role === 'GUEST' ? '#/login?as=ben' : '#/complaints/new'}">ابدأ شكوى جديدة</a></section>`;
  }
  if (role === 'MANAGER') {
    return html`<section><h3>اسأل مِراس</h3>
      <form class="row" id="as-ask"><input class="grow" name="question" maxlength="300" placeholder="مثال: ما الشكاوى المعرضة للتأخر؟" aria-label="سؤالك" required><button class="btn primary">اسأل</button></form>
      <div class="chips mt">${['ما الشكاوى المعرضة للتأخر؟', 'من أكثر الباحثين حملاً؟', 'كم شكوى مفتوحة؟'].map((q) => html`<button type="button" class="chip pick" data-asq="${q}">${q}</button>`)}</div>
      <div id="as-out" aria-live="polite"></div>
      <a class="btn mt" href="#/ai">افتح مركز الذكاء</a></section>`;
  }
  if (role === 'ADMIN') {
    let w = null;
    try { w = await api('/api/admin/audit/watch'); } catch { /* shown as unavailable below */ }
    return html`<section><h3>الرصد الذكي لسجل التدقيق</h3>
      ${!w ? html`<p class="small muted">تعذر تحميل الرصد الآن.</p>` : w.findings.length
        ? html`<p class="small muted">فُحصت ${w.scanned} عملية من آخر ${w.window_days} أيام.</p><div class="stack">${w.findings.slice(0, 3).map((x) => html`<div class="note ${LEVEL[x.level]} small"><b>${x.title}:</b> ${x.actor}. ${x.detail}.</div>`)}</div>`
        : html`<div class="note ok small">لا أنماط غير معتادة في آخر ${w.window_days} أيام.</div>`}
      <a class="btn mt" href="#/admin/audit">افتح سجل التدقيق</a></section>`;
  }
  if (role === 'PROVIDER_REP' || role === 'DEPT_REP') {
    return html`<section><h3>ما دور الذكاء الاصطناعي هنا؟</h3>
      <div class="note info small">الطلبات التي تصلك حُجبت منها البيانات الشخصية للمستفيد آلياً. لا يقيّم الذكاء الاصطناعي ردك ولا يصدر حكماً عليه.</div></section>`;
  }
  const b = await loadBrief();
  return html`<section><h3>الملخص الذكي لقائمتك</h3>
    ${b && b.total ? html`<p class="strong small">${b.headline}</p><ol class="brief-top">${b.items.slice(0, 3).map((i) => html`<li><div class="row between"><a href="#/complaints/${i.id}">${ref(i.reference_no)} ${i.title}</a>${riskChip(i.risk)}</div>
        <div class="small"><span class="muted">الخطوة المقترحة:</span> ${i.risk.advice}</div></li>`)}</ol>`
      : html`<div class="note ok small">لا شيء في قائمتك يحتاج انتباهاً خاصاً الآن.</div>`}
    <a class="btn mt" href="#/inbox">افتح قائمتي</a></section>`;
}

/** Open the assistant panel for the signed-in person's role. It reads and suggests; it changes nothing. */
export async function openAssistant() {
  closeAssistant();
  const role = state.user?.role.code || 'GUEST';
  const back = document.createElement('div'); back.className = 'drawer-back';
  const box = document.createElement('aside'); box.className = 'drawer'; box.id = 'assistant';
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', T('المساعد الذكي', 'AI assistant'));
  document.body.append(back, box);
  drawer = [back, box];
  back.onclick = closeAssistant;
  document.addEventListener('keydown', onEsc);
  const g = guideFor(role);
  const frame = (body) => html`<header><div><h2>${T('اسأل مِراس', 'Ask Miras')}</h2><p>${T('يقترح ويشرح السبب، والقرار لك.', 'It suggests and explains why; the decision is yours.')}</p></div>
      <button type="button" data-close>${T('إغلاق', 'Close')}</button></header>
    <div class="body">${body}
      ${g ? html`<section class="guide"><h3>${T('كيف تستخدمه في صفحتك', 'How to use it on your page')}</h3><p class="small muted">${T('أين تجده', 'Where')}: ${T(...g.where)}</p>${stepsList(g)}</section>` : ''}</div>
    <footer><a href="#/ai-guide">${T('دليل الاستخدام الكامل', 'Full usage guide')}</a><span>${T('نماذج محلية، لا يخرج نص الشكوى من الخادم.', 'Local models; no complaint text leaves the server.')}</span></footer>`;
  put(box, frame(html`<p class="muted small">${T('يجهّز المساعد ما يخص صفحتك…', 'Preparing what matters to your page…')}</p>`));
  let body;
  try { body = await assistantBody(role); } catch (e) { body = html`<div class="note warn small">${e.message}</div>`; }
  if (!drawer || drawer[1] !== box) return;
  put(box, frame(body));
  $('[data-close]', box).focus();
  const out = () => $('#as-out', box);
  box.onclick = (e) => {
    if (e.target.closest('[data-close]') || e.target.closest('a[href]')) return closeAssistant();
    const f = e.target.closest('[data-faq]');
    if (f) { $('#as-faq [name=question]', box).value = f.dataset.faq; run(f, async () => put($('#as-ans', box), await askLocal(f.dataset.faq))); }
    const q = e.target.closest('[data-asq]');
    if (q) { $('[name=question]', box).value = q.dataset.asq; run(q, async () => put(out(), answerView(await api('/api/ai/ask', { json: { question: q.dataset.asq } })))); }
  };
  box.onsubmit = (e) => {
    e.preventDefault();
    const button = $('button', e.target);
    if (e.target.id === 'as-faq') run(button, async () => put($('#as-ans', box), await askLocal(read(e.target).question)));
    if (e.target.id === 'as-ask') run(button, async () => put(out(), answerView(await api('/api/ai/ask', { json: { question: read(e.target).question } }))));
    if (e.target.id === 'as-try') run(button, async () => { try { put(out(), tryResult(await api('/api/public/ai/try', { json: { text: read(e.target).text.trim() } }))); } catch (err) { put(out(), html`<div class="note warn small">${err.message}</div>`); } });
  };
}
