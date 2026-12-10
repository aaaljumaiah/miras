// Shared kernel: state, bilingual text, safe templating, API client, formatting, UI primitives, router.
export const state = { user: null, config: {}, lookups: null, lang: 'ar', unread: 0, clockOffset: 0 };

/** Bilingual text: T('عربي', 'English'). Staff screens are Arabic only and simply omit the second argument. */
export const T = (ar, en) => (state.lang === 'en' && en ? en : ar);

// ---------------------------------------------------------------- safe templating
// Every value interpolated in html`...` is HTML-escaped unless it is itself the result of html`` or raw().
// This makes cross-site scripting impossible by construction rather than by remembering to escape.
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Safe(String(s ?? ''));
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const render = (v) => (v instanceof Safe ? v.s : Array.isArray(v) ? v.map(render).join('') : v === null || v === undefined || v === false ? '' : esc(v));
export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((v, i) => { out += render(v) + strings[i + 1]; });
  return new Safe(out);
}
export const put = (el, content) => { el.innerHTML = render(content); return el; };
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// ---------------------------------------------------------------- API client
export class ApiError extends Error {
  constructor(message, code, status, data) { super(message); this.code = code; this.status = status; this.data = data || {}; }
}
export async function api(path, opts = {}) {
  const method = opts.method || (opts.json !== undefined || opts.form ? 'POST' : 'GET');
  const init = { method, headers: {}, credentials: 'same-origin' };
  if (method !== 'GET' && state.user?.csrf) init.headers['X-CSRF-Token'] = state.user.csrf;
  if (opts.json !== undefined) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(opts.json); }
  if (opts.form) init.body = opts.form;
  let res;
  try { res = await fetch(path, init); } catch { throw new ApiError(T('تعذر الاتصال بالخادم', 'Cannot reach the server'), 'network', 0); }
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    const e = data?.error || {};
    if (res.status === 401 && state.user) { state.user = null; go('#/login'); }
    throw new ApiError(e.message || T('حدث خطأ غير متوقع', 'Something went wrong'), e.code || 'error', res.status, e);
  }
  return data;
}

// ---------------------------------------------------------------- formatting
const locale = () => (state.lang === 'en' ? 'en-GB' : 'ar-SA-u-ca-gregory-nu-latn');
const fmt = (iso, o) => (iso ? new Intl.DateTimeFormat(locale(), { timeZone: 'Asia/Riyadh', ...o }).format(new Date(iso)) : '—');
export const fmtDate = (iso) => fmt(iso, { year: 'numeric', month: 'short', day: 'numeric' });
export const fmtDateTime = (iso) => fmt(iso, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
export const now = () => Date.now() + state.clockOffset;   // follows the server's (possibly simulated) clock
export const bytes = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
export function dueChip(iso, breached = false) {
  if (!iso) return '';
  const days = Math.ceil((new Date(iso).getTime() - now()) / 86400000);
  const dayAr = (n) => (n === 1 ? 'يوماً' : n === 2 ? 'يومين' : n <= 10 ? `${n} أيام` : `${n} يوماً`);
  if (days < 0 || breached) return html`<span class="badge b-bad">${T(`متأخرة ${dayAr(Math.max(1, -days))}`, `${Math.max(1, -days)} d overdue`)}</span>`;
  if (days <= 1) return html`<span class="badge b-warn">${days === 0 ? T('تنتهي اليوم', 'Due today') : T('باقي يوم واحد', '1 day left')}</span>`;
  return html`<span class="badge b-mute">${T(days === 2 ? 'باقي يومان' : days <= 10 ? `باقي ${days} أيام` : `باقي ${days} يوماً`, `${days} days left`)}</span>`;
}
export const stBadge = (c) => html`<span class="badge st-${c.status}">${T(c.status_ar, c.status_en)}</span>`;
const PR = { URGENT: ['عاجلة', 'Urgent'], HIGH: ['عالية', 'High'], NORMAL: ['عادية', 'Normal'] };
export const prBadge = (p) => html`<span class="badge pr-${p}">${T(...(PR[p] || [p, p]))}</span>`;
export const ref = (text) => html`<span class="ltr num">${text}</span>`;

const PHASES = [['التقديم', 'Submitted'], ['الفرز', 'Triage'], ['الدراسة', 'Study'], ['اللجنة', 'Committee'], ['التنفيذ', 'Execution'], ['الإغلاق', 'Closed']];
const AT = { SUBMITTED: 1, RETURNED: 1, ROUTED: 2, UNDER_STUDY: 2, STUDY_REVIEW: 2, AT_COMMITTEE: 3, IN_EXECUTION: 4, CLOSED: 6, REJECTED: 1, WITHDRAWN: 1 };
/** The signature element: where the complaint stands on its path from submission to closure. */
export function rail(status, mini = false) {
  const at = AT[status] ?? 0;
  const stopped = status === 'REJECTED' || status === 'WITHDRAWN';
  return html`<ol class="rail ${mini ? 'mini' : ''}" aria-label="${T('مسار الشكوى', 'Complaint path')}">${PHASES.map((p, i) =>
    html`<li class="${i < at ? 'done' : i === at ? (stopped ? 'stop' : 'now') : ''}" title="${T(...p)}">${mini ? '' : T(...p)}</li>`)}</ol>`;
}

// ---------------------------------------------------------------- UI primitives
export function toast(message, kind = '') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = message;
  const box = $('#toasts');
  while (box.children.length >= 2) box.firstChild.remove();   // never let messages pile up
  box.append(el);
  setTimeout(() => el.remove(), kind === 'bad' ? 7000 : 4000);
}
export function modal(title, body) {
  const wrap = document.createElement('div');
  wrap.className = 'backdrop';
  put(wrap, html`<div class="modal" role="dialog" aria-modal="true" aria-label="${title}"><h2>${title}</h2>${body}</div>`);
  const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) close(); });
  wrap.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });
  document.body.append(wrap);
  ($('input,select,textarea,button', $('.modal', wrap)) || wrap).focus?.();
  return { el: $('.modal', wrap), close };
}
/** Run an async action from a button: disables it meanwhile and reports any error as a toast. */
export async function run(button, fn) {
  if (button) button.disabled = true;
  try { return await fn(); } catch (e) { toast(e.message, 'bad'); return undefined; } finally { if (button) button.disabled = false; }
}
/** Read a form into a plain object (trimmed strings; checkboxes as booleans). */
export function read(form) {
  const out = {};
  $$('[name]', form).forEach((el) => {
    if (el.type === 'checkbox') out[el.name] = el.checked;
    else if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; }
    else if (el.type !== 'file') out[el.name] = el.value.trim();
  });
  return out;
}
export const fileList = (files) => html`<ul class="files">${files.map((a) =>
  html`<li><a href="/api/attachments/${a.id}/download" title="SHA-256: ${a.sha256}">${a.name} <span class="muted">${bytes(a.size)}</span></a></li>`)}</ul>`;

// ---------------------------------------------------------------- router (hash based: no server-side routes needed)
const routes = [];
export function route(pattern, handler, opts = {}) {
  routes.push({ re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/?]+)') + '$'), handler, ...opts });
}
export function go(hash) { if (location.hash === hash) window.dispatchEvent(new Event('hashchange')); else location.hash = hash; }
export function match() {
  const [path, query = ''] = (location.hash.slice(1) || '/').split('?');
  for (const r of routes) {
    const m = path.match(r.re);
    if (m) return { ...r, params: m.groups || {}, query: Object.fromEntries(new URLSearchParams(query)), path };
  }
  return null;
}
