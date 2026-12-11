// Public pages: landing, sign-in (three methods) and beneficiary registration.
import { state, T, html, put, $, $$, api, run, read, go, toast, raw } from './core.js';
import { afterLogin, brand, brandMark, setLang } from './app.js';
import { trySection, bindTry, guideBody } from './ai.js';

let heroTimer = null, heroResize = null, heroReveal = null;
const STAG = '.limits, .portals, .fixes, .ai-where, .inside, .steps3, .cols2, .howto, .svcs, .foot-grid';
const langButton = () => html`<button class="btn onink sm" data-lang>${state.lang === 'en' ? 'العربية' : 'English'}</button>`;
export const topbar = () => html`
  <div class="ribbon">${T('نسخة تدريبية: جميع البيانات والأسماء افتراضية، والخدمات الخارجية محاكاة', 'Training version: all data and names are fictional; external services are simulated')}</div>
  <header class="pub-top">${brand('#/')}<nav class="pub-nav" aria-label="${T('روابط الموقع', 'Site links')}"><a href="#/services">${T('الخدمات الرقمية', 'Digital services')}</a><a href="#/ai-guide">${T('دليل الذكاء الاصطناعي', 'AI guide')}</a></nav>
    <div class="row">${langButton()}<a class="btn onink sm" href="#/login">${T('تسجيل الدخول', 'Sign in')}</a></div></header>`;

// ---------------------------------------------------------------- the digital services catalogue
// Every entry is a service this system itself provides, written as a service card: what it is, who it is for, conditions, steps and time.
// The last group lists services that are not built yet and says so.
const SVC_TYPES = { complaint: ['الشكاوى', 'Complaints'], report: ['البلاغات', 'Reports'], follow: ['المتابعة', 'Follow-up'], provider: ['مقدمو الخدمات', 'Service providers'], planned: ['مقترحة للإضافة', 'Proposed'] };
const WHO_BEN = ['الأفراد', 'Individuals'], WHO_PROV = ['مقدمو الخدمات', 'Service providers'];
function services() {
  const c = state.config, wait = c.provider_wait_days, total = c.overall_days;
  const time = T(`القرار المستهدف خلال ${total} يوم عمل من التقديم`, `Target decision within ${total} working days of submission`);
  return [
    { code: 'escalate', type: 'complaint', who: WHO_BEN, as: 'ben', start: '#/complaints/new?reason=CLOSED_UNRESOLVED', name: ['تصعيد شكوى على مقدم الخدمة', 'Escalate a complaint against a provider'],
      what: ['إذا أغلق مقدم الخدمة شكواك دون حل، أو مضت مهلته دون معالجة، تصعّدها إلى الهيئة لتدرسها وتصدر فيها قراراً.', 'If the provider closed your complaint unresolved, or its period passed, escalate it to the Authority for study and a decision.'],
      needs: [['سبق تقديم الشكوى لدى مقدم الخدمة ولديك رقم التذكرة وتاريخها.', 'You already complained to the provider and have the ticket number and date.'], [`أُغلقت دون حل، أو مضت ${wait} أيام عمل دون معالجة.`, `It was closed unresolved, or ${wait} working days passed without resolution.`]],
      steps: [['سجّل الدخول عبر النفاذ الوطني (محاكاة).', 'Sign in with the national single sign-on (simulated).'], ['اختر سبب التصعيد وأدخل رقم التذكرة.', 'Choose the escalation reason and enter the ticket number.'], ['اكتب التفاصيل وأرفق ما يؤيدها، ثم راجع وأقرّ.', 'Write the details, attach evidence, then review and confirm.']], time },
    { code: 'no-ticket', type: 'report', who: WHO_BEN, as: 'ben', start: '#/complaints/new?reason=TICKET_REFUSED', name: ['بلاغ رفض مقدم الخدمة تسجيل الشكوى', 'Report a provider that refused to register a complaint'],
      what: ['إذا حاولت تقديم شكواك عبر قنوات مقدم الخدمة ولم يفتح لها تذكرة، تبلّغ الهيئة مباشرة دون رقم تذكرة.', "If you tried to complain through the provider's channels and no ticket was opened, report it to the Authority without a ticket number."],
      needs: [['حاولت تقديم الشكوى لدى مقدم الخدمة ورفض تسجيلها.', 'You tried to complain to the provider and it refused to register it.']],
      steps: [['سجّل الدخول.', 'Sign in.'], ['اختر «رفض مقدم الخدمة تسجيل شكواي» واذكر القناة والتاريخ.', 'Choose "The provider refused to register my complaint" and give the channel and date.'], ['اكتب التفاصيل وأرسل.', 'Write the details and submit.']], time },
    { code: 'delay', type: 'complaint', who: WHO_BEN, as: 'ben', start: '#/complaints/new?category=DELAY', name: ['شكوى تأخر التركيب أو إيصال الخدمة', 'Complaint about delayed installation or delivery'],
      what: ['تأخر مقدم الخدمة في تركيب الخدمة أو إيصال الألياف الضوئية إلى موقعك أو إصلاح عطل قائم.', 'The provider is late installing the service, delivering fibre to your location, or repairing a fault.'],
      needs: [['لديك طلب تركيب أو بلاغ عطل لدى مقدم الخدمة تجاوز موعده.', 'You have an installation order or fault report with the provider that is past its date.']],
      steps: [['سجّل الدخول وابدأ شكوى جديدة.', 'Sign in and start a new complaint.'], ['يُختار تصنيف «تأخر التركيب أو الإصلاح» تلقائياً ويمكنك تغييره.', 'The category "Delayed installation or repair" is chosen for you and you can change it.'], ['أرفق ما يثبت الموعد المتفق عليه.', 'Attach proof of the agreed date.']], time },
    { code: 'track', type: 'follow', who: WHO_BEN, as: 'ben', start: '#/complaints', name: ['متابعة شكوى واستكمال نواقصها', 'Track a complaint and complete what is missing'],
      what: ['ترى مرحلة شكواك والمهلة المتبقية، وتستكمل ما يُطلب منك، وتقيّم المعالجة بعد الإغلاق.', "See your complaint's stage and the time left, complete what is asked of you, and rate the handling after closure."],
      needs: [['لديك شكوى مسجلة في حسابك.', 'You have a complaint registered in your account.']],
      steps: [['افتح «شكاواي».', 'Open "My complaints".'], ['اقرأ المرحلة الحالية وما المطلوب منك.', 'Read the current stage and what is asked of you.'], ['بعد القرار: قيّم المعالجة من خمس نجوم.', 'After the decision: rate the handling out of five stars.']], time: T('فورية', 'Immediate') },
    { code: 'reply', type: 'provider', who: WHO_PROV, as: 'provider', start: '#/tasks', name: ['الرد على طلب إفادة', 'Reply to an information request'],
      what: ['يرد مقدم الخدمة على ما يطلبه الباحث المختص، وتصله الشكوى بعد حجب البيانات الشخصية للمستفيد.', "The provider answers what the researcher asks; the complaint arrives with the beneficiary's personal data masked."],
      needs: [['حساب ممثل معتمد لمقدم الخدمة.', 'An authorised representative account for the provider.']],
      steps: [['افتح «المطلوب من جهتي».', 'Open "Requested from us".'], ['اقرأ الطلب ومهلته.', 'Read the request and its deadline.'], ['اكتب الرد وأرفق المستندات.', 'Write the reply and attach documents.']], time: T('حسب مهلة الطلب المحددة', "Within the request's stated deadline") },
    { code: 'proof', type: 'provider', who: WHO_PROV, as: 'provider', start: '#/tasks', name: ['رفع إثبات تنفيذ القرار', 'Upload proof that a decision was carried out'],
      what: ['بعد صدور القرار يرفع مقدم الخدمة ما يثبت تنفيذه، ويتحقق الباحث قبل إغلاق الشكوى.', 'After the decision the provider uploads proof of carrying it out; the researcher checks it before the complaint is closed.'],
      needs: [['قرار صادر يُلزم مقدم الخدمة بإجراء.', 'A decision that requires the provider to act.']],
      steps: [['افتح طلب التنفيذ.', 'Open the implementation request.'], ['ارفع الإثبات.', 'Upload the proof.'], ['انتظر تحقق الباحث.', "Wait for the researcher's check."]], time: T('حسب مهلة التنفيذ في القرار', "Within the decision's implementation deadline") },
    { code: 'emf', type: 'planned', who: WHO_BEN, name: ['شكوى التعرض للمجالات الكهرومغناطيسية', 'Complaint about exposure to electromagnetic fields'],
      what: ['تحتاج مساراً فنياً فيه زيارة ميدانية وقياس، وهو غير منفَّذ في هذه النسخة.', 'Needs a technical path with a site visit and measurement, which this version does not have.'] },
    { code: 'interference', type: 'planned', who: ['الجهات المرخصة', 'Licensees'], name: ['شكوى التداخلات اللاسلكية', 'Radio interference complaint'],
      what: ['تخص الجهات المرخص لها باستخدام الطيف الترددي، وتحتاج فريقاً فنياً ونموذج بيانات مختلفاً.', 'For spectrum licensees; needs a technical team and a different data form.'] },
    { code: 'nuisance', type: 'planned', who: WHO_BEN, name: ['بلاغات الإزعاج والرسائل الاحتيالية', 'Nuisance and fraud message reports'],
      what: ['بلاغات قصيرة عن رقم محدد، مسارها أبسط من الشكوى ولا يصدر فيها قرار لجنة.', 'Short reports about a specific number; a simpler path than a complaint, with no committee decision.'] },
  ];
}
function svcCard(x) {
  const role = state.user?.role.code, mine = x.as === 'ben' ? role === 'BENEFICIARY' : x.as === 'provider' ? role === 'PROVIDER_REP' : false;
  const start = !x.start ? '' : mine ? html`<a class="btn primary sm" href="${x.start}">${T('ابدأ الخدمة', 'Start the service')}</a>`
    : !state.user ? html`<a class="btn primary sm" href="#/login?as=${x.as}">${T('ابدأ الخدمة', 'Start the service')}</a>` : '';
  return html`<article class="svc" data-type="${x.type}" data-svc="${x.code}">
    <div class="row between"><span class="badge plain ${x.type === 'planned' ? 'b-warn' : 'b-info'}">${T(...SVC_TYPES[x.type])}</span><span class="small muted">${T(...x.who)}</span></div>
    <h3>${T(...x.name)}</h3><p class="muted">${T(...x.what)}</p>
    ${x.steps ? html`<details><summary>${T('بطاقة الخدمة', 'Service card')}</summary><dl>
        <dt>${T('الشروط', 'Conditions')}</dt><dd><ul class="tight">${x.needs.map((n) => html`<li>${T(...n)}</li>`)}</ul></dd>
        <dt>${T('الخطوات', 'Steps')}</dt><dd><ol class="tight">${x.steps.map((n) => html`<li>${T(...n)}</li>`)}</ol></dd>
        <dt>${T('المدة', 'Time')}</dt><dd>${x.time}</dd>
        <dt>${T('القناة', 'Channel')}</dt><dd>${T('هذه البوابة الإلكترونية', 'This online portal')}</dd></dl></details>` : html`<p class="small muted">${T('غير منفَّذة في هذه النسخة.', 'Not built in this version.')}</p>`}
    ${start}</article>`;
}
export function servicesPage(root, m) {
  const all = services(), want = m?.query?.type;
  const draw = (type) => {
    const list = type ? all.filter((x) => x.type === type) : all;
    const body = html`<div class="page-head"><div><h1>${T('الخدمات الرقمية', 'Digital services')}</h1>
        <p>${T('كل ما يقدمه مِراس كخدمة، ببطاقة توضّح شروطها وخطواتها ومدتها.', 'Everything Miras offers as a service, each with a card that states its conditions, steps and time.')}</p></div></div>
      <div class="chips svc-filter" role="group" aria-label="${T('نوع الخدمة', 'Service type')}"><button type="button" class="chip pick ${type ? '' : 'on'}" data-type="">${T('الكل', 'All')} <span class="num">${all.length}</span></button>
        ${Object.entries(SVC_TYPES).map(([k, label]) => html`<button type="button" class="chip pick ${type === k ? 'on' : ''}" data-type="${k}">${T(...label)} <span class="num">${all.filter((x) => x.type === k).length}</span></button>`)}</div>
      <div class="svcs">${list.map(svcCard)}</div>`;
    if (state.user) put(root, html`<div class="svc-page">${body}</div>`);
    else { put(root, html`${topbar()}<div class="svc-page pubpage">${body}</div>`); bindLang(root, () => draw(type)); }
    $$('.svc-filter [data-type]', root).forEach((b) => b.addEventListener('click', () => draw(b.dataset.type || null)));
  };
  draw(SVC_TYPES[want] ? want : null);
}
export function bindLang(root, redraw) {
  $('[data-lang]', root)?.addEventListener('click', () => { setLang(state.lang === 'en' ? 'ar' : 'en'); redraw(); });
}

// ---------------------------------------------------------------- landing
export function landing(root) {
  const c = state.config, s = c.sla || {};
  const d = { triage: s.triage ?? 2, assign: s.assign ?? 1, study: s.study ?? 12, review: s.review ?? 2, committee: s.committee ?? 8,
    action: s.action ?? 10, returned: s.returned ?? 10, provider: s.provider_reply ?? 5 };
  const total = c.overall_days, wait = c.provider_wait_days, studyAll = d.assign + d.study + d.review;
  const slack = Math.max(0, total - d.triage - studyAll - d.committee);
  // working days exactly as the server counts them: Sunday to Thursday, Riyadh time
  const start = new Date(Date.parse(c.now) + 3 * 3600e3);
  const due = (n) => { const x = new Date(start); for (let r = n; r > 0;) { x.setUTCDate(x.getUTCDate() + 1); if (x.getUTCDay() !== 5 && x.getUTCDay() !== 6) r--; } return x; };
  const date = (x, long) => new Intl.DateTimeFormat(state.lang === 'en' ? 'en-GB' : 'ar-SA-u-ca-gregory-nu-latn',
    { timeZone: 'UTC', day: 'numeric', month: 'long', ...(long ? { weekday: 'long', year: 'numeric' } : {}) }).format(x);
  const days = (n) => T(n === 1 ? 'يوم عمل واحد' : n === 2 ? 'يوما عمل' : n <= 10 ? `${n} أيام عمل` : `${n} يوم عمل`, `${n} working day${n === 1 ? '' : 's'}`);

  const stations = [
    { ar: 'التقديم', en: 'Submission', who: T('أنت', 'You'), limit: T('فوري', 'Immediate'),
      what: T('نموذج من أربع خطوات يتحقق من شرط التصعيد واكتمال البيانات، والمساعد الذكي يقترح التصنيف وأنت تكتب.', 'A four-step form checks the escalation condition and completeness, while the assistant suggests a category as you type.'),
      get: T('رقم مرجعي فوري، وموعد مستهدف للقرار يظهر في ملف شكواك.', 'An instant reference number and a target decision date shown in your file.'),
      ai: T('المساعد الذكي يقترح التصنيف وأنت تكتب، وينبهك إن كتبت رقم هوية أو جوال في النص.', 'The assistant suggests a category as you type and warns you if your text holds an ID or a mobile number.') },
    { ar: 'الفرز', en: 'Triage', who: T('موظف الفرز', 'Triage officer'), limit: days(d.triage),
      what: T('يتحقق من الاكتمال والاختصاص، ثم يحيل الشكوى للفريق المختص، أو يعيدها إليك لاستكمال نقص، أو يرفضها بسبب مكتوب.', 'Checks completeness and jurisdiction, then routes the complaint to the right team, returns it to you for missing items, or rejects it with a written reason.'),
      get: T(`إشعار بالنتيجة. وإن أُعيدت إليك فلديك ${d.returned} أيام عمل للاستكمال.`, `A notification of the outcome. If it is returned you have ${d.returned} working days to complete it.`),
      ai: T('يقترح الأولوية بأسبابها، يلتقط الشكوى المكررة، ويرتّب قائمة الموظف حسب خطر التأخر.', 'Suggests the priority with its reasons, catches duplicates, and orders the officer\'s queue by delay risk.') },
    { ar: 'الدراسة', en: 'Study', who: T('رئيس الفريق ثم الباحث المختص', 'Team lead, then a researcher'), limit: days(studyAll),
      what: T(`رئيس الفريق يسندها لباحث، والباحث يطلب إفادة مقدم الخدمة (مهلته ${d.provider} أيام عمل) ويكتب تقرير الدراسة، ثم يراجعه رئيس الفريق.`, `The team lead assigns a researcher, who requests the provider's statement (due in ${d.provider} working days) and writes the study report, which the lead then reviews.`),
      get: T('ترى في المسار من يحمل شكواك الآن، وبياناتك الشخصية تُحجب قبل مخاطبة مقدم الخدمة.', 'The path shows who holds your complaint now, and your personal data is masked before the provider is contacted.'),
      ai: T('الوكيل يجهّز مسودة طلب الإفادة وملخص الوقائع، ويعرض سوابق مشابهة صدر فيها قرار.', 'The agent drafts the statement request and the summary of facts, and shows similar decided precedents.') },
    { ar: 'اللجنة', en: 'Committee', who: T('اللجنة المختصة', 'The committee'), limit: days(d.committee),
      what: T('كل عضو يبدي رأيه بعد إقرار بعدم تعارض المصالح، ورئيس اللجنة يصدر القرار بعد اكتمال النصاب.', 'Each member records an opinion after declaring no conflict of interest, and the chair issues the decision once quorum is met.'),
      get: T('القرار بمنطوقه والإجراءات الملزمة المترتبة عليه.', 'The decision, its wording and the binding actions that follow.'),
      ai: T('لا دور له في القرار. يعرض السوابق المشابهة فقط ليتسق القرار معها.', 'No role in the decision. It only shows similar precedents so decisions stay consistent.') },
    { ar: 'التنفيذ', en: 'Execution', who: T('مقدم الخدمة أو الإدارة المعنية', 'The provider or the department concerned'), tag: T('مهلة لكل إجراء', 'Per-action deadline'), limit: T(`مهلة لكل إجراء، والافتراضي ${d.action} أيام عمل`, `A deadline per action, ${d.action} working days by default`),
      what: T('لكل إجراء ملزم مسؤول ومهلة، والمنفذ يرفع إثبات التنفيذ، ويُرسَل تنبيه تلقائي عند التأخر.', 'Every binding action has an owner and a deadline; the owner uploads proof, and overdue actions raise an alert.'),
      get: T('حالة كل إجراء ومهلته أمامك في ملف الشكوى.', 'The status and deadline of every action, visible in your file.'),
      ai: T('مؤشر خطر التأخر يرفع الشكوى التي شارفت مهلة تنفيذها على الانتهاء إلى رأس قائمة الباحث.', 'The delay-risk score lifts a complaint whose execution nears its deadline to the top of the researcher\'s queue.') },
    { ar: 'الإغلاق', en: 'Closure', who: T('الباحث المختص', 'The researcher'), tag: T('بعد التحقق', 'Once verified'), limit: T('بعد التحقق من التنفيذ', 'After execution is verified'),
      what: T('الباحث يتحقق من إثبات التنفيذ ويقبله أو يرفضه بسبب، ولا تُغلق الشكوى وفيها إجراء لم يُتحقق منه.', 'The researcher verifies the proof and accepts or rejects it with a reason; a complaint cannot close while an action is unverified.'),
      get: T('إشعار بالإغلاق، ودعوة لتقييم المعالجة.', 'A closure notice and an invitation to rate how it was handled.'),
      ai: T('الشكاوى المتشابهة على مقدم الخدمة تُرصد وتُعرض على مدير الشكاوى ليحيلها لفريق الامتثال.', 'Similar complaints against a provider are detected and shown to the manager for referral to the compliance team.') },
  ];
  const budget = [
    [T('الفرز والإحالة', 'Triage and routing'), d.triage, 'a'], [T('الدراسة والمراجعة', 'Study and review'), studyAll, 'b'],
    [T('نظر اللجنة والقرار', 'Committee and decision'), d.committee, 'c'], ...(slack ? [[T('هامش للاستكمال والردود', 'Allowance for completion and replies'), slack, 'd']] : []),
  ];
  let acc = 0;
  const marks = budget.map(([name, n, k]) => { acc += n; return { name, n, k, upto: acc }; });
  const fixes = [
    [T('لا أعرف أين وصلت شكواي', 'I do not know where my complaint is'), T('مسار ظاهر في ملف الشكوى: المحطة الحالية، من يحملها، والموعد المستهدف، وإشعار عند كل انتقال.', 'A visible path in the file: the current station, who holds it, the target date, and a notification at every move.')],
    [T('الشكوى تتأخر ولا يُنبَّه أحد', 'It gets delayed and nobody is alerted'), T('مهلة لكل مرحلة بأيام العمل، والمتجاوز يُوسم ويصل تنبيهه لصاحب المرحلة ومدير الشكاوى.', 'A working-day deadline per stage; overdue items are flagged and alert the stage owner and the complaints manager.')],
    [T('مقدم الخدمة لا يرد', 'The provider does not reply'), T('مهلة للإفادة وتذكير عند التأخر، ثم يوثّق الباحث عدم الرد وتستمر الدراسة بما توفر.', 'A reply deadline with a reminder; after it passes the researcher records the non-reply and the study continues.')],
    [T('يصدر القرار ولا يُنفَّذ', 'A decision is issued but not carried out'), T('إجراءات ملزمة بمسؤول ومهلة وإثبات، ولا إغلاق قبل أن يتحقق الباحث من التنفيذ.', 'Binding actions with an owner, a deadline and proof; no closure until the researcher verifies execution.')],
    [T('المشكلة نفسها تتكرر على غيري', 'The same problem keeps hitting others'), T('الشكاوى المتشابهة على مقدم الخدمة تُرصد وتُحال لفريق الامتثال بأدلتها، لمعالجة السبب لا الحالة فقط.', 'Similar complaints against a provider are detected and referred to the compliance team with their evidence, to fix the cause, not only the case.')],
  ];
  const inside = [
    [T('مساعد ذكي محلي', 'A local AI assistant'), T('يقترح التصنيف والأولوية مع السبب ودرجة الثقة، ويعمل داخل الخادم دون إرسال نص الشكوى للخارج.', 'Suggests category and priority with a reason and a confidence score, running inside the server with no complaint text sent out.')],
    [T('وكيل يجهّز الخطوة التالية', 'An agent that prepares the next step'), T('يعرض خطواته وأدلته ويقترح، ولا يُعتمد مقترحه قبل أن يؤكد الموظف أنه راجعه.', 'Shows its steps and evidence and proposes; nothing is approved until the officer confirms having reviewed it.')],
    [T('سجل تدقيق متسلسل', 'A chained audit log'), T('كل عملية مربوطة بما قبلها، وأي تعديل في السجل يكشفه التحقق.', 'Every operation is linked to the one before it, so verification exposes any tampering.')],
    [T('فصل المهام', 'Separation of duties'), T('عشرة أدوار بصلاحيات يفرضها الخادم، ومن يدير النظام لا يفتح ملفات الشكاوى.', 'Ten roles with server-enforced permissions; the system administrator cannot open complaint files.')],
    [T('نزاهة القرار', 'Decision integrity'), T('إقرار بعدم تعارض المصالح من كل عضو، ولا قرار قبل اكتمال النصاب.', 'A no-conflict declaration from every member, and no decision before quorum.')],
    [T('قياس بعد الإطلاق', 'Measurement after launch'), T('مؤشرات للتبني والنتائج والأثر، ومراقبة لأداء المساعد الذكي باختبار على نتائج معروفة.', 'Indicators for adoption, outcomes and impact, and monitoring of the assistant against known results.')],
  ];
  const faq = [
    [T('متى يحق لي تصعيد الشكوى إلى الهيئة؟', 'When can I escalate to the Authority?'), T(`بعد أن تقدّمها لمقدم الخدمة أولاً، ثم إذا أغلقها دون حل، أو مضت ${wait} أيام عمل دون معالجة، أو رفض تسجيلها. النموذج يتحقق من الشرط ويبيّن أول تاريخ يُسمح فيه بالتصعيد.`, `After you complain to the provider first: if it closed the complaint without a solution, ${wait} working days passed without resolution, or it refused to register it. The form checks this and shows the first date escalation is allowed.`)],
    [T('كم تستغرق الشكوى؟', 'How long does a complaint take?'), T(`المدة المستهدفة من التقديم حتى قرار اللجنة ${total} يوم عمل، موزعة على المراحل كما في المخطط أعلاه. وبعد القرار لكل إجراء ملزم مهلة تنفيذ تظهر في ملف الشكوى.`, `The target from submission to the committee's decision is ${total} working days, split across stages as charted above. After the decision, each binding action has its own deadline shown in the file.`)],
    [T('ماذا لو طُلب مني استكمال نواقص؟', 'What if I am asked to complete missing items?'), T(`يصلك إشعار بما ينقص، ولديك ${d.returned} أيام عمل لاستكماله. إن انتهت المهلة دون استكمال تُغلق الشكوى تلقائياً ويصلك إشعار بذلك.`, `You are told what is missing and have ${d.returned} working days to supply it. If the deadline passes, the complaint closes automatically and you are notified.`)],
    [T('هل يطّلع مقدم الخدمة على بياناتي الشخصية؟', 'Does the provider see my personal data?'), T('يُرسل له ما يلزم لمعالجة الشكوى فقط. رقم الهوية والجوال والآيبان والبريد تُحجب من نص الطلب قبل إرساله، والباحث يُبلَّغ بما حُجب.', 'Only what is needed to handle the complaint. ID, mobile, IBAN and e-mail are masked from the request before it is sent, and the researcher is told what was masked.')],
    [T('هل أستطيع سحب شكواي؟', 'Can I withdraw my complaint?'), T('نعم، ما دامت بانتظار الفرز أو معادة إليك للاستكمال.', 'Yes, while it is awaiting triage or has been returned to you for completion.')],
    [T('هل يقرر الذكاء الاصطناعي في شكواي؟', 'Does AI decide my complaint?'), T('لا. المساعد والوكيل يقترحان مع بيان السبب، والاعتماد لموظف يؤكد أنه راجع، والقرار في الشكوى للجنة المختصة.', 'No. The assistant and the agent only propose, with reasons; approval is by an officer who confirms the review, and the decision belongs to the committee.')],
  ];
  const portals = [
    ['ben', T('بوابة المستفيد (العميل)', 'Beneficiary portal (customer)'), T('تقدّم شكواك، ترفق مستنداتك، وتتابع مسارها وقرارها ثم تقيّم المعالجة.', 'File your complaint, attach documents, follow its path and decision, then rate the handling.'), T('ادخل كمستفيد', 'Enter as a beneficiary')],
    ['staff', T('بوابة موظفي الهيئة', 'Authority staff portal'), T('موظف الفرز ورئيس الفريق والباحث واللجنة: لكلٍّ قائمته وما يُطلب منه، ومعه مساعد ذكي.', 'Triage officer, team lead, researcher and committee: each has a queue and tasks, with an AI assistant.'), T('ادخل كموظف', 'Enter as staff')],
    ['provider', T('بوابة مقدم الخدمة', 'Service provider portal'), T('الجهة المشكو ضدها: ترد على طلبات الإفادة وترفع إثبات تنفيذ القرار.', 'The party complained against: answers statement requests and uploads proof of execution.'), T('ادخل كمقدم خدمة', 'Enter as a provider')],
    ['admin', T('لوحة الإدارة', 'Management console'), T('مدير الشكاوى يرى المؤشرات ومركز الذكاء، ومدير النظام يدير الحسابات وسجل التدقيق.', 'The complaints manager sees indicators and the AI centre; the administrator manages accounts and the audit log.'), T('ادخل كمدير', 'Enter as management')],
  ];
  const jump = (id, ar, en) => html`<button type="button" data-jump="${id}">${T(ar, en)}</button>`;

  put(root, html`${topbar()}
    <section class="hero">
      <div class="hero-grid">
        <div>
          <p class="where"><span>${T('صفحة المستفيد (العميل)', 'Beneficiary page (customer)')}</span></p>
          <h1>${T('شكواك لها مسار واضح حتى تُغلق', 'Your complaint follows a clear path until it is closed')}</h1>
          <p class="lede">${T('قدّم شكواك ضد مقدم الخدمة وتابع كل خطوة: من يدرسها الآن، ماذا طُلب من مقدم الخدمة، ومتى يصدر القرار.',
            'File a complaint against a service provider and follow every step: who is studying it now, what the provider was asked, and when the decision is due.')}</p>
          <div class="row"><a class="btn primary lg" href="#/login">${T('قدّم شكوى', 'File a complaint')}</a>
            <a class="btn lg" href="#/login">${T('تابع شكواك', 'Track your complaint')}</a></div>
        </div>
        <aside class="due" aria-label="${T('الموعد المستهدف للقرار', 'Target decision date')}">
          <p class="due-k">${T('إذا قدّمت شكواك اليوم، فالموعد المستهدف للقرار', 'If you filed today, the target decision date would be')}</p>
          <p class="due-d">${date(due(total), true)}</p>
          <p class="due-n"><b class="num">${total}</b> ${T('يوم عمل من التقديم حتى قرار اللجنة', 'working days from submission to the committee decision')}</p>
          <p class="due-f">${T('أيام العمل من الأحد إلى الخميس. الموعد مستهدف، ويظهر في ملف شكواك من لحظة التقديم.', 'Working days run Sunday to Thursday. The date is a target and appears in your file from the moment you submit.')}</p>
        </aside>
      </div>
      <nav class="jumps" aria-label="${T('أقسام الصفحة', 'Page sections')}">${jump('path', 'المسار', 'The path')}${jump('deadlines', 'المهل', 'Deadlines')}${jump('fixes', 'ما الذي يحله', 'What it solves')}${jump('ai', 'الذكاء الاصطناعي', 'AI')}${jump('portals', 'البوابات', 'Portals')}${jump('faq', 'أسئلة شائعة', 'FAQ')}${jump('team', 'فريق العمل', 'Team')}</nav>
    </section>

    <section class="hero path" id="path">
      <h2>${T('ست محطات، ولكل محطة مسؤول ومهلة', 'Six stations, each with an owner and a deadline')}</h2>
      <div class="row between path-head"><p class="lede">${T('المحطات تتوالى تلقائياً. اضغط أي محطة لتتوقف عندها.', 'The stations advance on their own. Press any station to stop on it.')}</p>
        <button type="button" class="btn sm" id="st-toggle" aria-pressed="false"></button></div>
      <ol class="rail" id="hero-rail">${stations.map((x, i) => html`<li><button type="button" data-st="${i}"><b>${T(x.ar, x.en)}</b>${x.tag || x.limit}</button></li>`)}</ol>
      <div class="st-bar" aria-hidden="true"><i id="st-bar"></i></div>
      <div class="st-panel" id="st-panel"></div>
    </section>

    <section class="band white" id="services"><h2>${T('الخدمات الرقمية', 'Digital services')}</h2>
      <p class="muted lead-p">${T('اختر الخدمة التي تناسب حالتك. لكل خدمة بطاقة توضّح شروطها وخطواتها ومدتها.', 'Choose the service that fits your case. Each has a card stating its conditions, steps and time.')}</p>
      <div class="svcs">${services().filter((x) => x.as === 'ben').map(svcCard)}</div>
      <div class="ai-links"><a class="btn" href="#/services">${T('كل الخدمات الرقمية', 'All digital services')}</a></div></section>
    <section class="band" id="deadlines"><h2>${T('المهل واضحة من أول يوم', 'Deadlines are clear from day one')}</h2>
      <p class="muted lead-p">${T(`المدة الكلية المستهدفة ${total} يوم عمل، وهذا توزيعها. التواريخ محسوبة كما لو قُدمت الشكوى اليوم.`, `The overall target is ${total} working days, split as follows. Dates are worked out as if the complaint were filed today.`)}</p>
      <div class="budget-card">
        <div class="budget-ends"><div><small>${T('تقديم الشكوى', 'Complaint filed')}</small><b>${T('اليوم', 'Today')} · ${date(start)}</b></div>
          <div class="end"><small>${T('القرار المستهدف', 'Target decision')}</small><b>${date(due(total), true)}</b></div></div>
        <div class="budget" role="img" aria-label="${T('توزيع المدة الكلية على المراحل', 'How the overall period is split across stages')}">${marks.map((m) => html`<span class="seg ${m.k}" style="flex:${m.n}"><b class="num">${m.n}</b></span>`)}</div>
        <ul class="budget-key">${marks.map((m) => html`<li><i class="dot ${m.k}"></i><span><b>${m.name}</b><small>${days(m.n)}${m.k === 'd' ? '' : html` · ${T('حتى', 'by')} ${date(due(m.upto))}`}</small></span></li>`)}</ul>
      </div>
      <h3 class="sub-h">${T('ومهل أخرى تخصك وتخص مقدم الخدمة', 'Other deadlines for you and the provider')}</h3>
      <div class="limits">
        <div><b class="num">${wait}</b><span>${T('أيام عمل لدى مقدم الخدمة قبل أن يحق لك التصعيد', 'working days with the provider before you may escalate')}</span></div>
        <div><b class="num">${d.returned}</b><span>${T('أيام عمل لك لاستكمال النواقص إن أُعيدت الشكوى', 'working days for you to complete a returned complaint')}</span></div>
        <div><b class="num">${d.provider}</b><span>${T('أيام عمل لمقدم الخدمة ليرد على طلب الإفادة', 'working days for the provider to answer a statement request')}</span></div>
        <div><b class="num">${d.action}</b><span>${T('أيام عمل لتنفيذ الإجراء الملزم، ما لم يحدد القرار غيرها', 'working days to carry out a binding action, unless the decision sets another')}</span></div>
      </div>
      <p class="muted small">${T('عند تجاوز أي مهلة يُوسم البند بالتأخر ويصل تنبيه لصاحبه ولمدير الشكاوى.', 'When any deadline passes, the item is flagged overdue and its owner and the complaints manager are alerted.')}</p>
    </section>

    <section class="band white" id="fixes"><h2>${T('المشكلة، وكيف يحلها مِراس', 'The problem, and how Miras solves it')}</h2>
      <div class="fixes">${fixes.map(([p, a]) => html`<div class="fix"><p class="fix-p">«${p}»</p><p class="fix-a">${a}</p></div>`)}</div>
    </section>

    ${trySection()}

    <section class="band white" id="portals"><h2>${T('لكل طرف بوابته', 'A portal for each party')}</h2>
      <p class="muted lead-p">${T('أنت الآن في الصفحة العامة للمستفيد. بعد الدخول يظهر اسم البوابة أعلى كل صفحة، فتعرف دائماً في أي صفحة أنت ولمن هي.', 'You are on the public page for beneficiaries. After sign-in the portal name appears at the top of every page, so you always know where you are and who the page is for.')}</p>
      <div class="portals">${portals.map(([k, name, what, go]) => html`<div class="pcard pc-${k}"><h3>${name}</h3><p class="muted">${what}</p><a class="btn sm" href="#/login?as=${k}">${go}</a></div>`)}</div>
    </section>

    <section class="band"><h2>${T('قبل أن تبدأ', 'Before you start')}</h2>
      <div class="steps3">
        <div class="card"><h3>${T('قدّم شكواك لمقدم الخدمة أولاً', 'Complain to the provider first')}</h3>
          <p class="muted">${T(`تصعيد الشكوى إلى الهيئة متاح إذا أغلقها مقدم الخدمة دون حل، أو مضت ${wait} أيام عمل دون معالجة، أو رفض تسجيلها.`,
            `You can escalate to the Authority if the provider closed your complaint without a solution, ${wait} working days passed without resolution, or it refused to register it.`)}</p></div>
        <div class="card"><h3>${T('جهّز رقم الشكوى ومستنداتك', 'Have your reference and documents ready')}</h3>
          <p class="muted">${T(`رقم شكواك لدى مقدم الخدمة، والفاتورة أو العقد أو لقطات الشاشة (PDF أو صورة أو Word، حتى ${c.max_upload_mb} ميجابايت للملف).`,
            `Your complaint number with the provider, plus the invoice, contract or screenshots (PDF, image or Word, up to ${c.max_upload_mb} MB per file).`)}</p></div>
        <div class="card"><h3>${T('تابع من حسابك', 'Follow it from your account')}</h3>
          <p class="muted">${T('يصلك إشعار عند كل تحديث، وترى المسار كاملاً والموعد المستهدف للبت في الشكوى.',
            'You are notified at every update and can see the full path and the target date for a decision.')}</p></div>
      </div></section>

    <section class="band white" id="inside"><h2>${T('ما وراء الواجهة', 'Under the hood')}</h2>
      <p class="muted lead-p">${T('ما يجعل المسار موثوقاً: كل بند هنا منفَّذ في النظام وعليه اختبار آلي.', 'What makes the path trustworthy: every item here is implemented in the system and covered by an automated test.')}</p>
      <div class="inside">${inside.map(([t, b]) => html`<div><h3>${t}</h3><p class="muted">${b}</p></div>`)}</div>
      ${c.demo_mode ? html`<div class="try"><div><h3>${T('جرّب النظام بكل الأدوار', 'Try the system in every role')}</h3>
        <p class="muted">${T('حسابات العرض معروضة في صفحة الدخول: مستفيد، موظف فرز، رئيس فريق، باحث، لجنة، ممثل مقدم خدمة، مدير شكاوى، ومدير نظام.', 'Demo accounts are listed on the sign-in page: beneficiary, triage officer, team lead, researcher, committee, provider representative, complaints manager and administrator.')}</p></div>
        <a class="btn primary" href="#/login?tab=password">${T('افتح حسابات العرض', 'Open the demo accounts')}</a></div>` : ''}
    </section>

    <section class="band"><h2>${T('ثلاث وسائل للدخول', 'Three ways to sign in')}</h2>
      <div class="cols2">
        <div class="panel"><h3 class="strong">${T('النفاذ الوطني الموحد', 'National single sign-on')} <span class="badge plain simtag">${T('محاكاة', 'simulated')}</span></h3><p class="muted small">${T('للمواطن والمقيم برقم الهوية أو الإقامة.', 'For citizens and residents, with the ID or Iqama number.')}</p></div>
        <div class="panel"><h3 class="strong">${T('رقم الجوال ورمز تحقق', 'Mobile number and one-time code')}</h3><p class="muted small">${T('لكل المستفيدين، ومنهم الزوار بأرقامهم الدولية.', 'For all beneficiaries, including visitors with international numbers.')}</p></div>
        <div class="panel"><h3 class="strong">${T('البريد وكلمة المرور', 'E-mail and password')}</h3><p class="muted small">${T('لمنسوبي الهيئة وممثلي مقدمي الخدمة مع رمز تحقق إضافي.', 'Also for staff and provider representatives, with an extra verification code.')}</p></div>
      </div></section>

    <section class="band white" id="faq"><h2>${T('أسئلة شائعة', 'Frequently asked questions')}</h2>
      <div class="faq">${faq.map(([q, a]) => html`<details><summary>${q}</summary><p class="muted">${a}</p></details>`)}</div>
      <div class="row cta-end center"><a class="btn primary lg" href="#/login">${T('قدّم شكوى', 'File a complaint')}</a></div>
    </section>
    <section class="band mint" id="team"><h2>${T('فريق العمل', 'The team')}</h2>
      <div class="team"><div class="member"><span class="avatar" aria-hidden="true">ع</span><div>
        <h3>${T('عبدالرحمن صالح الجميعة', 'Abdulrahman Saleh Al-Jumaiah')}</h3>
        <p class="role">${T('صمّم الموقع وأعدّ المشروع', 'Designed the site and prepared the project')}</p>
        <p class="muted">${T('طالب هندسة البرمجيات، كلية علوم الحاسب والمعلومات، جامعة الملك سعود.', 'Software Engineering student, College of Computer and Information Sciences, King Saud University.')}</p>
        <p class="small"><a href="https://www.linkedin.com/in/aljumaiah1" target="_blank" rel="noopener noreferrer">LinkedIn: aljumaiah1</a></p></div></div></div>
    </section>
    <footer class="foot">
      <div class="foot-grid">
        <div><div class="brandline">${brandMark()}<span>${T('مِراس', 'Miras')}</span></div>
          <p>${T('نظام إلكتروني لإدارة شكاوى المستفيدين: مسار واضح بمهل معلنة، ومساعد ذكي يقترح ولا يقرر.', 'An electronic system for beneficiary complaints: a clear path with published deadlines, and an AI assistant that suggests but never decides.')}</p></div>
        <div><h4>${T('في هذه الصفحة', 'On this page')}</h4><ul>
          <li>${jump('path', 'مسار الشكوى', 'The complaint path')}</li><li><a href="#/services">${T('الخدمات الرقمية', 'Digital services')}</a></li><li>${jump('deadlines', 'المهل', 'Deadlines')}</li><li>${jump('ai', 'الذكاء الاصطناعي', 'AI')}</li>
          <li>${jump('portals', 'البوابات', 'Portals')}</li><li>${jump('faq', 'أسئلة شائعة', 'FAQ')}</li></ul></div>
        <div><h4>${T('الدخول', 'Sign in')}</h4><ul>${portals.map(([k, name]) => html`<li><a href="#/login?as=${k}">${name}</a></li>`)}
          <li><a href="#/ai-guide">${T('دليل استخدام الذكاء الاصطناعي', 'How to use the AI')}</a></li></ul></div>
        <div><h4>${T('البيانات والخصوصية', 'Data and privacy')}<span class="tag">${T('نص تجريبي', 'Sample text')}</span></h4>
          <p>${T('بيانات المستفيدين محفوظة لدى الهيئة، ولا تُستخدم إلا لمعالجة الشكوى، وتُحجب البيانات الشخصية قبل مخاطبة مقدم الخدمة.', 'Beneficiary data is kept by the Authority, used only to handle the complaint, and personal data is masked before the provider is contacted.')}</p></div>
      </div>
      <div class="foot-bar"><span>${T('© 2026 جميع الحقوق محفوظة للهيئة · نسخة تجريبية', '© 2026 All rights reserved to the Authority · Demo version')}</span>
        <p class="credit">${T('إعداد عبدالرحمن صالح الجميعة، طالب هندسة البرمجيات في جامعة الملك سعود', 'By Abdulrahman Saleh Al-Jumaiah, Software Engineering student at King Saud University')}</p></div>
      <p class="foot-note">${T('مِراس نسخة تدريبية أُعدّت ضمن تكليف مشروع تدريبي، وليست منصة رسمية لأي جهة. «الهيئة» هنا جهة افتراضية، والبيانات والأسماء غير حقيقية.', 'Miras is a training version prepared for a training assignment; it is not an official platform of any organisation. "The Authority" here is hypothetical, and all data and names are fictional.')}</p>
    </footer>`);
  bindLang(root, () => landing(root));

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  $$('[data-jump]', root).forEach((b) => b.addEventListener('click', () => $('#' + b.dataset.jump, root)?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' })));
  const items = $$('#hero-rail li', root), panel = $('#st-panel', root);
  let i = 0;
  const show = (k) => {
    i = k;
    items.forEach((li, n) => { li.classList.toggle('past', n < k); li.classList.toggle('lit', n === k); li.firstElementChild.setAttribute('aria-pressed', n === k); });
    const x = stations[k];
    put(panel, html`<h3><span class="num">${k + 1}</span> ${T(x.ar, x.en)}</h3>
      <dl><div><dt>${T('من يحملها', 'Who holds it')}</dt><dd>${x.who}</dd></div><div><dt>${T('المهلة', 'Deadline')}</dt><dd>${x.limit}</dd></div>
      <div class="wide"><dt>${T('ماذا يحدث', 'What happens')}</dt><dd>${x.what}</dd></div><div class="wide"><dt>${T('ماذا يصلك', 'What you get')}</dt><dd>${x.get}</dd></div>
      <div class="full"><dt>${T('دور الذكاء الاصطناعي', 'What AI does here')}</dt><dd>${x.ai}</dd></div></dl>`);
  };
  // keep the panel as tall as its longest station, so the page below never jumps while the stations advance
  const fit = () => { panel.style.minHeight = ''; let tall = 0; stations.forEach((_, k) => { show(k); tall = Math.max(tall, panel.offsetHeight); }); panel.style.minHeight = tall + 'px'; show(0); };
  fit();
  const TICK = 2000, bar = $('#st-bar', root), toggle = $('#st-toggle', root);
  let paused = false, hold = false;
  const label = () => { toggle.textContent = paused ? T('تشغيل', 'Play') : T('إيقاف مؤقت', 'Pause'); toggle.setAttribute('aria-pressed', paused); };
  const sweep = () => { bar.classList.remove('run'); void bar.offsetWidth; if (!paused && !calm) bar.classList.add('run'); };
  const pause = () => { paused = true; clearInterval(heroTimer); bar.classList.remove('run'); label(); };
  const play = () => {
    paused = false; clearInterval(heroTimer); label(); sweep();
    heroTimer = setInterval(() => { if (!document.body.contains(panel)) return clearInterval(heroTimer); if (hold) return; show((i + 1) % stations.length); sweep(); }, TICK);
  };
  toggle.addEventListener('click', () => (paused ? play() : pause()));
  items.forEach((li, n) => li.firstElementChild.addEventListener('click', () => { pause(); show(n); }));
  panel.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hold = true; });
  panel.addEventListener('pointerleave', () => { hold = false; });
  let resizing = null;
  window.removeEventListener('resize', heroResize);   // one listener only, however many times the page is redrawn
  heroResize = () => { clearTimeout(resizing); resizing = setTimeout(() => { if (document.body.contains(panel)) { const at = i; fit(); show(at); } }, 200); };
  window.addEventListener('resize', heroResize);
  play();
  bindTry(root);

  // content fades in as it enters the screen (not when the visitor prefers reduced motion)
  window.removeEventListener('scroll', heroReveal);
  if (!calm) {
    const waiting = new Set($$('.band > *, .foot-grid, .foot-bar', root));
    waiting.forEach((el) => { el.classList.add('rv'); if (el.matches(STAG)) el.classList.add('stag'); });
    let queued = false;
    const check = () => { queued = false; waiting.forEach((el) => { if (!document.body.contains(el)) return waiting.delete(el); if (el.getBoundingClientRect().top < innerHeight * 0.92) { el.classList.add('in'); waiting.delete(el); } }); };
    heroReveal = () => { if (!queued) { queued = true; requestAnimationFrame(check); } };
    window.addEventListener('scroll', heroReveal, { passive: true });
    requestAnimationFrame(check);
  }
}

// ---------------------------------------------------------------- sign in
const simNote = (code) => html`<div class="sim mb"><b>${T('محاكاة:', 'Simulation:')}</b> ${T('في النسخة التدريبية لا تُرسل رسالة فعلية، ورمز التحقق هو', 'no real message is sent in the training version; the code is')}
  <b class="ltr num">${code}</b> <button type="button" class="btn sm" data-fill="${code}">${T('تعبئة', 'Fill in')}</button></div>`;
const otpForm = (label, code) => html`<form data-form="code">${code ? simNote(code) : ''}
  <label class="f">${label}<input class="otp num" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></label>
  <div class="row"><button class="btn primary">${T('تحقق وادخل', 'Verify and sign in')}</button><button type="button" class="btn" data-back>${T('رجوع', 'Back')}</button></div></form>`;

export function login(root, m) {
  const MGMT = ['مدير الشكاوى', 'مدير النظام'];
  // who is signing in: decides the heading, the methods offered and which demo accounts are listed (any account still signs in from any view)
  const WHO = {
    ben: [T('مستفيد (عميل)', 'Beneficiary (customer)'), T('دخول المستفيد (العميل)', 'Beneficiary sign-in (customer)'), T('من هنا تقدّم شكواك وتتابعها. للمواطن والمقيم والزائر.', 'File and follow your complaint from here. For citizens, residents and visitors.'), (a) => a.group === 'المستفيدون'],
    staff: [T('موظف في الهيئة', 'Authority staff'), T('دخول موظفي الهيئة', 'Authority staff sign-in'), T('لموظف الفرز ورؤساء الفرق والباحثين واللجنة وممثلي الإدارات. بالبريد وكلمة المرور ثم رمز تحقق.', 'For triage, team leads, researchers, the committee and department representatives. E-mail and password, then a verification code.'), (a) => a.group === 'منسوبو الهيئة' && !MGMT.includes(a.label)],
    provider: [T('مقدم خدمة', 'Service provider'), T('دخول مقدم الخدمة', 'Service provider sign-in'), T('لممثل الجهة المشكو ضدها: يرد على طلبات الإفادة وينفّذ القرارات.', 'For the representative of the party complained against: answers requests and carries out decisions.'), (a) => a.group === 'مقدمو الخدمة'],
    admin: [T('الإدارة', 'Management'), T('دخول الإدارة', 'Management sign-in'), T('لمدير الشكاوى ومدير النظام.', 'For the complaints manager and the system administrator.'), (a) => MGMT.includes(a.label)],
  };
  const as = WHO[m?.query?.as] ? m.query.as : null;
  const v = { as, tab: as && as !== 'ben' ? 'password' : m?.query?.tab || 'sso', step: 1, challenge: null, code: null, number: null, kind: null, fill: {} };
  const tabs = [['sso', T('النفاذ الوطني الموحد', 'National SSO')], ['otp', T('رقم الجوال', 'Mobile number')], ['password', T('البريد وكلمة المرور', 'E-mail and password')]];
  const finish = async (data) => { state.user = data.user; toast(T('مرحباً ', 'Welcome ') + data.user.full_name, 'ok'); await afterLogin(); };

  function body() {
    if (v.step === 2 && v.kind === 'sso') {
      return html`<p>${T('افتح تطبيق مزوّد الهوية واختر الرقم الظاهر لتأكيد الدخول:', 'Open the identity provider app and pick this number to confirm:')}</p>
        <div class="ssonum num">${v.number}</div>
        <div class="sim mt"><b>${T('محاكاة تطبيق مزوّد الهوية:', 'Simulated identity-provider app:')}</b>
          ${T('الربط الفعلي بالنفاذ الوطني غير متاح خلال مدة التكليف، فهذان الزران يقومان مقام تأكيد المستخدم في تطبيقه.', 'The real national SSO cannot be connected during the assignment; these two buttons stand in for the user confirming in the app.')}
          <div class="row mt"><button class="btn primary" data-sso="1">${T('موافقة على الطلب', 'Approve')}</button><button class="btn danger" data-sso="0">${T('رفض', 'Reject')}</button>
          <button type="button" class="btn" data-back>${T('رجوع', 'Back')}</button></div></div>`;
    }
    if (v.step === 2) return otpForm(v.kind === 'mfa' ? T('رمز التحقق المرسل إلى بريدك (العامل الثاني)', 'Code sent to your e-mail (second factor)') : T('رمز التحقق المرسل إلى جوالك', 'Code sent to your mobile'), v.code);
    if (v.tab === 'sso') return html`<form data-form="sso"><p class="muted">${T('للمواطن والمقيم. يُنشأ حسابك تلقائياً عند أول دخول موثق.', 'For citizens and residents. Your account is created on your first verified sign-in.')}</p>
      <label class="f">${T('رقم الهوية الوطنية أو الإقامة', 'National ID or Iqama number')}<input class="num" name="id_number" inputmode="numeric" maxlength="10" dir="ltr" required value="${v.fill.id_number || ''}"></label>
      <button class="btn primary">${T('متابعة', 'Continue')}</button></form>`;
    if (v.tab === 'otp') return html`<form data-form="otp"><p class="muted">${T('لكل المستفيدين المسجلين، ومنهم الزوار.', 'For all registered beneficiaries, including visitors.')}</p>
      <label class="f">${T('رقم الجوال', 'Mobile number')}<input class="num" name="mobile" type="tel" dir="ltr" placeholder="05XXXXXXXX" required value="${v.fill.mobile || ''}"></label>
      <button class="btn primary">${T('أرسل رمز التحقق', 'Send the code')}</button></form>`;
    return html`<form data-form="password">${v.as ? '' : html`<p class="muted">${T('للمستفيدين، ولمنسوبي الهيئة وممثلي مقدمي الخدمة (مع رمز تحقق إضافي).', 'For beneficiaries, and for staff and provider representatives (with an extra code).')}</p>`}
      <label class="f">${T('البريد الإلكتروني', 'E-mail')}<input name="email" type="email" dir="ltr" autocomplete="username" required value="${v.fill.email || ''}"></label>
      <label class="f">${T('كلمة المرور', 'Password')}<input name="password" type="password" dir="ltr" autocomplete="current-password" required value="${v.fill.password || ''}"></label>
      <button class="btn primary">${T('دخول', 'Sign in')}</button></form>`;
  }
  function demo() {
    if (!state.config.demo_mode) return '';
    const groups = {};
    (state.config.demo_accounts || []).forEach((a, i) => { if (!v.as || WHO[v.as][3](a)) (groups[a.group] ||= []).push({ ...a, i }); });
    return html`<aside class="card"><h2>${T('حسابات العرض', 'Demo accounts')}${v.as ? html` <span class="badge plain b-mute">${WHO[v.as][0]}</span>` : ''}</h2>
      <p class="small muted">${T('اضغط على أي حساب لتعبئة بياناته. كلمة المرور لكل الحسابات:', 'Click an account to fill it in. Password for every account:')} <b class="ltr">${state.config.demo_password}</b></p>
      <div class="demo-list">${Object.entries(groups).map(([g, list]) => html`<h4>${g}</h4>${list.map((a) =>
        html`<button type="button" data-demo="${a.i}"><b>${a.label}${a.detail ? html`<br><span style="font-weight:400">${a.detail}</span>` : ''}</b><span>${a.name}</span></button>`)}`)}</div></aside>`;
  }
  function draw() {
    put(root, html`${topbar()}<div class="auth"><section class="card">
      ${v.step === 1 ? html`<p class="small muted who-q">${T('من أنت؟ اختر بوابتك:', 'Who are you? Choose your portal:')}</p>
        <div class="who mb" role="group" aria-label="${T('نوع الحساب', 'Account type')}">${Object.entries(WHO).map(([k, w]) => html`<button type="button" data-as="${k}" aria-pressed="${v.as === k}" class="${v.as === k ? 'on' : ''}">${w[0]}</button>`)}</div>` : ''}
      <h1>${v.as ? WHO[v.as][1] : T('تسجيل الدخول', 'Sign in')}</h1>
      <p class="muted mb">${v.as ? WHO[v.as][2] : T('اختر بوابتك أعلاه، أو ادخل مباشرة بأي وسيلة.', 'Choose your portal above, or sign in directly with any method.')}</p>
      ${v.step === 1 && (!v.as || v.as === 'ben') ? html`<div class="seg mb" role="tablist">${tabs.map(([k, label]) => html`<label><input type="radio" name="tab" value="${k}" ${k === v.tab ? 'checked' : ''}>${label}${k === 'sso' ? html` <span class="badge plain simtag">${T('محاكاة', 'simulated')}</span>` : ''}</label>`)}</div>` : ''}
      ${body()}
      ${!v.as || v.as === 'ben' ? html`<hr><p class="small">${T('ليس لديك حساب؟', 'No account yet?')} <a href="#/register">${T('سجّل كمستفيد (مواطن، مقيم، زائر)', 'Register as a beneficiary (citizen, resident, visitor)')}</a></p>` : ''}
    </section>${demo()}</div>`);
    bindLang(root, draw);
  }
  root.onchange = (e) => { if (e.target.name === 'tab') { v.tab = e.target.value; v.fill = {}; draw(); } };
  root.onclick = (e) => {
    const t = e.target;
    if (t.closest('[data-back]')) { v.step = 1; draw(); }
    const who = t.closest('[data-as]');
    if (who) { v.as = who.dataset.as; v.step = 1; v.fill = {}; if (v.as !== 'ben') v.tab = 'password'; draw(); }
    const fill = t.closest('[data-fill]');
    if (fill) { $('[name=code]', root).value = fill.dataset.fill; $('[name=code]', root).focus(); }
    const d = t.closest('[data-demo]');
    if (d) {
      const a = state.config.demo_accounts[+d.dataset.demo];
      v.step = 1;
      if (a.email) { v.tab = 'password'; v.fill = { email: a.email, password: state.config.demo_password }; }
      else { v.tab = 'sso'; v.fill = { id_number: a.id_number }; }
      if (a.mobile && !a.email) v.tab = 'otp';
      draw();
      toast(T('عُبّئت بيانات الحساب. اضغط زر الدخول.', 'Account filled in. Press the sign-in button.'));
    }
    const sso = t.closest('[data-sso]');
    if (sso) run(sso, async () => {
      await api('/api/auth/sso/simulate', { json: { challenge_id: v.challenge, approve: sso.dataset.sso === '1' } });
      if (sso.dataset.sso !== '1') { v.step = 1; draw(); return toast(T('رُفض طلب الدخول في تطبيق مزوّد الهوية', 'The sign-in request was rejected'), 'bad'); }
      await finish(await api('/api/auth/sso/complete', { json: { challenge_id: v.challenge } }));
    });
  };
  root.onsubmit = (e) => {
    e.preventDefault();
    const form = e.target, kind = form.dataset.form, data = read(form);
    run($('button', form), async () => {
      if (kind === 'sso') { const r = await api('/api/auth/sso/start', { json: data }); Object.assign(v, { step: 2, kind: 'sso', challenge: r.challenge_id, number: r.number }); draw(); }
      else if (kind === 'otp') { const r = await api('/api/auth/otp/request', { json: data }); Object.assign(v, { step: 2, kind: 'otp', challenge: r.challenge_id, code: r.demo_code }); draw(); if (!r.demo_code) toast(r.message); }
      else if (kind === 'password') {
        const r = await api('/api/auth/password', { json: data });
        if (r.mfa_required) { Object.assign(v, { step: 2, kind: 'mfa', challenge: r.challenge_id, code: r.demo_code }); draw(); } else await finish(r);
      } else if (kind === 'code') {
        await finish(await api(v.kind === 'mfa' ? '/api/auth/mfa/verify' : '/api/auth/otp/verify', { json: { challenge_id: v.challenge, code: data.code } }));
      }
    });
  };
  draw();
}

// ---------------------------------------------------------------- registration
export function register(root) {
  const v = { step: 1, category: 'CITIZEN', challenge: null, code: null, data: {} };
  const idLabel = () => ({ CITIZEN: T('رقم الهوية الوطنية', 'National ID number'), RESIDENT: T('رقم الإقامة', 'Iqama number'), VISITOR: T('رقم جواز السفر', 'Passport number') }[v.category]);
  function draw() {
    const d = v.data;
    put(root, html`${topbar()}<div class="auth" style="grid-template-columns:minmax(0,640px);justify-content:center"><section class="card">
      <h1 class="mb">${T('تسجيل مستفيد جديد', 'Register as a beneficiary')}</h1>
      ${v.step === 2 ? otpForm(T('رمز التحقق المرسل إلى جوالك', 'Code sent to your mobile'), v.code) : html`<form data-form="register">
        <div class="f">${T('أنا', 'I am a')}<br><div class="seg" style="margin-top:4px">${[['CITIZEN', T('مواطن', 'Citizen')], ['RESIDENT', T('مقيم', 'Resident')], ['VISITOR', T('زائر', 'Visitor')]].map(([k, l]) =>
          html`<label><input type="radio" name="category" value="${k}" ${k === v.category ? 'checked' : ''}>${l}</label>`)}</div></div>
        <label class="f">${idLabel()}<input class="num" name="id_number" dir="ltr" required value="${d.id_number || ''}"></label>
        ${v.category === 'VISITOR' ? html`<label class="f">${T('الجنسية', 'Nationality')}<input name="nationality" required value="${d.nationality || ''}"></label>` : ''}
        <label class="f">${T('الاسم الكامل', 'Full name')}<input name="full_name" required value="${d.full_name || ''}"></label>
        <label class="f">${T('رقم الجوال', 'Mobile number')}<input class="num" name="mobile" type="tel" dir="ltr" required placeholder="${v.category === 'VISITOR' ? '+447700900123' : '05XXXXXXXX'}" value="${d.mobile || ''}">
          <span class="hint">${T('يصلك عليه رمز التحقق وإشعارات شكواك.', 'You will receive the verification code and complaint updates on it.')}</span></label>
        <label class="f">${T('البريد الإلكتروني', 'E-mail')} <span class="opt">${T('(اختياري)', '(optional)')}</span><input name="email" type="email" dir="ltr" value="${d.email || ''}"></label>
        <label class="f">${T('كلمة المرور', 'Password')} <span class="opt">${T('(اختيارية، للدخول بالبريد)', '(optional, for e-mail sign-in)')}</span><input name="password" type="password" dir="ltr" autocomplete="new-password">
          <span class="hint">${T('10 أحرف على الأقل، فيها حرف كبير وصغير ورقم ورمز.', 'At least 10 characters with upper and lower case, a digit and a symbol.')}</span></label>
        <button class="btn primary">${T('أرسل رمز التحقق', 'Send the verification code')}</button></form>`}
      <hr><p class="small">${T('لديك حساب؟', 'Already registered?')} <a href="#/login">${T('سجّل الدخول', 'Sign in')}</a></p></section></div>`);
    bindLang(root, draw);
  }
  root.onchange = (e) => { if (e.target.name === 'category') { v.data = read($('form', root)); v.category = e.target.value; draw(); } };
  root.onclick = (e) => {
    if (e.target.closest('[data-back]')) { v.step = 1; draw(); }
    const fill = e.target.closest('[data-fill]');
    if (fill) $('[name=code]', root).value = fill.dataset.fill;
  };
  root.onsubmit = (e) => {
    e.preventDefault();
    const form = e.target, data = read(form);
    run($('button', form), async () => {
      if (form.dataset.form === 'register') {
        v.data = data;
        const r = await api('/api/auth/register', { json: { ...data, category: v.category, lang: state.lang, email: data.email || null, password: data.password || null } });
        Object.assign(v, { step: 2, challenge: r.challenge_id, code: r.demo_code }); draw();
      } else {
        const r = await api('/api/auth/register/verify', { json: { challenge_id: v.challenge, code: data.code } });
        state.user = r.user; toast(T('تم إنشاء حسابك', 'Your account was created'), 'ok'); await afterLogin();
      }
    });
  };
  draw();
}


// ---------------------------------------------------------------- how to use the AI: open to visitors, and shown inside the portal when signed in
export function aiGuide(root) {
  if (state.user) return put(root, html`<div class="guide">${guideBody()}</div>`);
  put(root, html`${topbar()}<div class="guide pubpage">${guideBody()}
    <div class="ai-links"><a class="btn primary" href="#/">${T('العودة للصفحة الرئيسية', 'Back to the home page')}</a><a class="btn" href="#/login?as=staff">${T('ادخل وجرّبه', 'Sign in and try it')}</a></div></div>`);
  bindLang(root, () => aiGuide(root));
}
