// Application bootstrap: session, navigation shell and route table.
import { state, T, html, put, $, $$, api, route, match, go, toast, raw } from './core.js';
import * as pub from './public.js';
import * as ben from './beneficiary.js';
import * as cmp from './complaint.js';
import * as staff from './staff.js';
import * as admin from './admin.js';
import * as tx from './transformation.js';
import * as aic from './ai.js';

// The mark: the letter «مِ» (the first letter of the name with its kasra) inside an arch, the shape used for the deadline card.
const MARK = raw('<svg width="34" height="34" viewBox="0 0 64 64" aria-hidden="true"><path d="M6 56V28a26 26 0 0 1 52 0v28a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6z" fill="#D8C3A0"/><path transform="translate(18.52 32.44) scale(0.036 -0.036)" d="M89 -368Q85 -333 81.0 -292.0Q77 -251 73.0 -210.5Q69 -170 66.5 -135.5Q64 -101 64 -80Q64 -23 80.0 28.0Q96 79 126.5 119.0Q157 159 200.0 181.5Q243 204 297 204Q317 204 352.5 197.5Q388 191 436.0 178.5Q484 166 540.0 150.0Q596 134 656 113L625 -27Q576 -17 525.0 -6.5Q474 4 428.5 12.5Q383 21 349.0 25.5Q315 30 300 30Q279 30 259.5 20.0Q240 10 227.0 -14.5Q214 -39 214 -81Q214 -100 217.0 -133.5Q220 -167 224.0 -208.5Q228 -250 232.5 -291.5Q237 -333 241 -368ZM625 -27 478 38Q504 80 517.5 128.0Q531 176 531 224Q531 289 510.5 319.5Q490 350 453 350Q430 350 405.0 337.0Q380 324 353.5 296.0Q327 268 295 222L160 312Q185 349 214.0 386.5Q243 424 278.0 455.5Q313 487 356.0 506.5Q399 526 452 526Q509 526 553.0 502.5Q597 479 626.0 438.0Q655 397 670.0 343.0Q685 289 685 227Q685 165 669.5 97.0Q654 29 625 -27Z" fill="#1D4144"/><path transform="translate(26.60 50.20) scale(0.036 -0.036)" d="M0 -89V-13H300V-89Z" fill="#2A5655"/></svg>');
export const brandMark = () => MARK;
export const brand = (href) => html`<a class="brand" href="${href}">${MARK}<span>${T('مِراس', 'Miras')}<small>${T('إدارة شكاوى المستفيدين', 'Beneficiary complaints')}</small></span></a>`;

const NOTIF = ['#/notifications', 'الإشعارات', 'Notifications'];
const AGENT = ['#/agent', 'وكيل مِراس'];
const NAV = {
  BENEFICIARY: [['#/complaints', 'شكاواي', 'My complaints'], ['#/complaints/new', 'شكوى جديدة', 'New complaint'], ['#/services', 'الخدمات الرقمية', 'Digital services'], NOTIF],
  INTAKE: [['#/inbox', 'بانتظار الفرز'], ['#/complaints', 'كل الشكاوى'], AGENT, NOTIF],
  TEAM_LEAD: [['#/inbox', 'المطلوب مني'], ['#/complaints', 'شكاوى الفريق'], AGENT, NOTIF],
  RESEARCHER: [['#/inbox', 'المطلوب مني'], ['#/complaints', 'الشكاوى المسندة إليّ'], AGENT, NOTIF],
  COMMITTEE_MEMBER: [['#/inbox', 'بانتظار اللجنة'], ['#/complaints', 'ما عُرض على اللجنة'], NOTIF],
  COMMITTEE_CHAIR: [['#/inbox', 'بانتظار اللجنة'], ['#/complaints', 'ما عُرض على اللجنة'], NOTIF],
  MANAGER: [['#/analytics', 'المؤشرات'], ['#/ai', 'مركز الذكاء'], ['#/transformation', 'التحول الرقمي'], ['#/inbox', 'يحتاج متابعة'], ['#/complaints', 'كل الشكاوى'], ['#/admin/ai', 'المساعد الذكي'], AGENT, NOTIF],
  ADMIN: [['#/admin/users', 'المستخدمون'], ['#/admin/roles', 'الأدوار والصلاحيات'], ['#/admin/settings', 'الإعدادات'], ['#/admin/audit', 'سجل التدقيق'],
    ['#/admin/outbox', 'الرسائل المحاكاة'], ['#/admin/demo', 'أدوات العرض'], AGENT, NOTIF],
  DEPT_REP: [['#/tasks', 'المطلوب من إدارتي'], NOTIF],
  PROVIDER_REP: [['#/tasks', 'المطلوب من جهتي'], ['#/services', 'الخدمات الرقمية'], NOTIF],
};
// Which portal the signed-in person is in and what this page is for: shown at the top of every page.
const PORTAL = {
  BENEFICIARY: ['ben', () => T('بوابة المستفيد (العميل)', 'Beneficiary portal (customer)'), () => T('هذه صفحتك كعميل: تقدّم شكواك وتتابعها حتى تُغلق.', 'Your page as a customer: file your complaint and follow it until it is closed.')],
  INTAKE: ['staff', () => 'بوابة موظفي الهيئة', () => 'صفحة موظف الفرز: تستقبل الشكاوى الجديدة، تتحقق منها وتحيلها للفريق المختص.'],
  TEAM_LEAD: ['staff', () => 'بوابة موظفي الهيئة', () => 'صفحة رئيس الفريق: تسند الشكاوى لباحثي فريقك وتراجع دراساتهم.'],
  RESEARCHER: ['staff', () => 'بوابة موظفي الهيئة', () => 'صفحة الباحث المختص: تدرس الشكوى، تطلب الإفادات، وتتابع التنفيذ.'],
  DEPT_REP: ['staff', () => 'بوابة موظفي الهيئة', () => 'صفحة ممثل الإدارة الداخلية: ترد على طلبات الإيضاح الموجهة لإدارتك.'],
  COMMITTEE_MEMBER: ['staff', () => 'بوابة اللجنة المختصة', () => 'صفحة عضو اللجنة: تبدي رأيك في الدراسات المرفوعة.'],
  COMMITTEE_CHAIR: ['staff', () => 'بوابة اللجنة المختصة', () => 'صفحة رئيس اللجنة: تصدر القرار بعد اكتمال النصاب.'],
  PROVIDER_REP: ['provider', () => 'بوابة مقدم الخدمة', () => 'صفحة الجهة المشكو ضدها: ترد على طلبات الإفادة وتنفّذ ما يلزمك به القرار.'],
  MANAGER: ['admin', () => 'لوحة الإدارة', () => 'صفحة مدير الشكاوى: تراقب الأداء والمدد وتعيد التوزيع، ومعك مركز الذكاء.'],
  ADMIN: ['admin', () => 'لوحة إدارة النظام', () => 'صفحة مدير النظام: تدير الحسابات والإعدادات وسجل التدقيق دون فتح ملفات الشكاوى.'],
};
export const home = () => NAV[state.user.role.code][0][0];
export const can = (perm) => !!state.user?.permissions.includes(perm);

export function setLang(lang) {
  state.lang = lang === 'en' ? 'en' : 'ar';
  try { localStorage.setItem('miras.lang', state.lang); } catch { /* storage unavailable: keep in memory */ }
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'en' ? 'ltr' : 'rtl';
}

export async function refreshUnread() {
  if (!state.user) return;
  try {
    state.unread = (await api('/api/notifications')).unread;
    const el = $('#unread');
    if (el) { el.textContent = state.unread; el.hidden = !state.unread; }
  } catch { /* the next poll will retry */ }
}

export async function afterLogin(redirect = true) {
  if (state.user.role.code !== 'BENEFICIARY') setLang('ar');   // staff screens are Arabic
  state.lookups = await api('/api/lookups');
  refreshUnread();
  if (redirect) go(home());
}

async function logout() {
  try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* session may already be gone */ }
  state.user = null;
  go('#/');
}

function shell(path) {
  const u = state.user;
  const who = u.team || u.department || u.provider || '';
  const items = NAV[u.role.code];
  const [pkind, pname, pwhat] = PORTAL[u.role.code];
  const active = [...items].sort((a, b) => b[0].length - a[0].length).find((i) => path === i[0].slice(1) || path.startsWith(i[0].slice(1) + '/'));
  put($('#app'), html`
    <div class="ribbon">${T('نسخة تدريبية: جميع البيانات والأسماء افتراضية، والخدمات الخارجية محاكاة', 'Training version: all data and names are fictional; external services are simulated')}</div>
    <div class="shell"><nav class="nav" aria-label="${T('التنقل الرئيس', 'Main navigation')}">${brand(home())}
      ${items.map((i) => html`<a class="item ${active && active[0] === i[0] ? 'active' : ''}" href="${i[0]}">${T(i[1], i[2])}${i === NOTIF ? html`<span class="count" id="unread" ${state.unread ? '' : 'hidden'}>${state.unread}</span>` : ''}</a>`)}
      <div class="me"><b>${u.full_name}</b><span>${T(u.role.name_ar, u.role.name_en)}${who ? ' - ' + who : ''}</span>
        <div class="row">${u.role.code === 'BENEFICIARY' ? html`<button class="btn onink sm" id="lang">${state.lang === 'en' ? 'العربية' : 'English'}</button>` : ''}
        <button class="btn onink sm" id="logout">${T('خروج', 'Sign out')}</button></div></div>
    </nav><div class="col"><div class="portal p-${pkind}" role="note" aria-label="${T('البوابة الحالية', 'Current portal')}"><b>${pname()}</b><span>${pwhat()}</span></div>
      <main class="main" id="main" tabindex="-1"></main></div></div>`);
  $('#logout').onclick = logout;
  if ($('#lang')) $('#lang').onclick = () => { setLang(state.lang === 'en' ? 'ar' : 'en'); renderRoute(); };
}

async function renderRoute() {
  const m = match();
  if (!m) return go(state.user ? home() : '#/');
  if (m.auth && !state.user) return go('#/login');
  if (m.guest && state.user) return go(home());
  if (m.perm && !can(m.perm)) return go(home());
  if (m.roles && !m.roles.includes(state.user.role.code)) return go(home());
  const app = $('#app');
  app.onclick = app.onsubmit = app.onchange = app.oninput = null;   // drop the previous page's handlers
  let root = app;
  const inShell = !!(m.auth || (m.either && state.user));
  document.body.classList.toggle('has-nav', inShell);
  aic.closeAssistant();
  if (inShell) { shell(m.path); root = $('#main'); }
  try {
    await m.handler(root, m);
  } catch (e) {
    if (!state.user && m.auth) return;
    put(root, html`<div class="card empty"><h3>${e.status === 404 ? T('الصفحة أو السجل غير موجود', 'Not found') : T('تعذر عرض الصفحة', 'This page could not be shown')}</h3>
      <p>${e.message}</p><a class="btn" href="${state.user ? home() : '#/'}">${T('العودة', 'Go back')}</a></div>`);
  }
  window.scrollTo(0, 0);
  arrows.sync();
  setTimeout(arrows.sync, 500);
  askFab.sync();
}

// «اسأل مِراس»: one quiet button at the bottom of every page, with a soft glow. It opens the assistant panel at the side.
const askFab = (() => {
  const b = document.createElement('button');
  b.type = 'button'; b.id = 'ai-open'; b.className = 'ask-fab';
  document.body.append(b);
  b.onclick = () => aic.openAssistant();
  const sync = () => { b.innerHTML = `<i aria-hidden="true"></i><span>${T('اسأل مِراس', 'Ask Miras')}</span>`; };
  return { sync };
})();

// Small up and down arrows at the edge of the screen: they step through the page's sections.
const arrows = (() => {
  const box = document.createElement('div');
  box.className = 'scroller'; box.id = 'scroller'; box.hidden = true;
  const icon = (d) => `<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  box.innerHTML = `<button type="button" data-dir="up">${icon('M3 10l5-5 5 5')}</button><button type="button" data-dir="down">${icon('M3 6l5 5 5-5')}</button>`;
  document.body.append(box);
  const [up, down] = box.children;
  const limit = () => document.documentElement.scrollHeight - innerHeight;
  const stops = () => [0, ...$$('#app section, #app footer').map((el) => Math.round(el.getBoundingClientRect().top + scrollY))].filter((v, i, all) => i === 0 || v - all[i - 1] > 120);
  const sync = () => {
    up.setAttribute('aria-label', T('إلى الأعلى', 'Scroll up')); down.setAttribute('aria-label', T('إلى الأسفل', 'Scroll down'));
    box.hidden = limit() < 240; up.disabled = scrollY < 60; down.disabled = scrollY > limit() - 60;
  };
  const step = (dir) => {
    const all = stops();
    let to = scrollY + dir * innerHeight * 0.85;
    if (all.length > 2) to = dir > 0 ? all.find((v) => v > scrollY + 40) ?? limit() : [...all].reverse().find((v) => v < scrollY - 40) ?? 0;
    scrollTo({ top: Math.max(0, Math.min(limit(), to)), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  up.onclick = () => step(-1); down.onclick = () => step(1);
  addEventListener('scroll', sync, { passive: true }); addEventListener('resize', sync);
  return { sync };
})();

route('/', pub.landing, { guest: true });
route('/login', pub.login, { guest: true });
route('/register', pub.register, { guest: true });
route('/complaints', staff.list, { auth: true });
route('/inbox', staff.inbox, { auth: true });
route('/complaints/new', ben.newComplaint, { auth: true, perm: 'complaint.create' });
route('/complaints/:id', cmp.detail, { auth: true });
route('/tasks', staff.tasks, { auth: true, roles: ['DEPT_REP', 'PROVIDER_REP'] });
route('/notifications', staff.notifications, { auth: true });
route('/analytics', admin.analytics, { auth: true, perm: 'analytics.view' });
route('/transformation', tx.page, { auth: true, perm: 'analytics.view' });
route('/ai', aic.centre, { auth: true, perm: 'analytics.view' });
route('/ai-guide', pub.aiGuide, { either: true });
route('/services', pub.servicesPage, { either: true });
route('/admin/ai', admin.modelCard, { auth: true, roles: ['MANAGER', 'ADMIN'] });
route('/agent', admin.agentCard, { auth: true, roles: ['INTAKE', 'TEAM_LEAD', 'RESEARCHER', 'MANAGER', 'ADMIN'] });
route('/admin/users', admin.users, { auth: true, perm: 'admin.users' });
route('/admin/roles', admin.roles, { auth: true, perm: 'admin.users' });
route('/admin/settings', admin.settings, { auth: true, perm: 'admin.settings' });
route('/admin/audit', admin.auditLog, { auth: true, perm: 'admin.audit' });
route('/admin/outbox', admin.outbox, { auth: true, perm: 'admin.tools' });
route('/admin/demo', admin.demoTools, { auth: true, perm: 'admin.tools' });

async function boot() {
  let saved = 'ar';
  try { saved = localStorage.getItem('miras.lang') || 'ar'; } catch { /* ignore */ }
  setLang(saved);
  try {
    state.config = await api('/api/public/config');
    state.clockOffset = new Date(state.config.now).getTime() - Date.now();
  } catch (e) { toast(e.message, 'bad'); }
  try { state.user = (await api('/api/auth/session')).user; } catch { state.user = null; }
  if (state.user) await afterLogin(false);
  window.addEventListener('hashchange', renderRoute);
  renderRoute();
  setInterval(refreshUnread, 30000);
}
// Lets an embedding page (the in-browser demo's account switcher) change the signed-in account without a reload.
window.addEventListener('miras:session', async () => {
  try { state.user = (await api('/api/auth/session')).user; } catch { state.user = null; }
  if (state.user) await afterLogin(true); else go('#/');
  renderRoute();
});
boot();
