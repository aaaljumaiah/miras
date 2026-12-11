/* Miras in the browser: starts the real Python server (FastAPI + SQLAlchemy + SQLite) in Pyodide,
   then answers every /api/ request of the unmodified web interface from it. No data leaves the browser. */
(() => {
  // Single-file edition: every runtime file is embedded in the page itself (window.__MIRAS_EMBED), so it opens with a double click.
  const EMBED = window.__MIRAS_EMBED || null;
  const nativeFetch = window.fetch.bind(window);
  const realFetch = !EMBED ? nativeFetch : (input, init) => {
    const u = String(input && input.url ? input.url : input);
    return u.startsWith(EMBED.base) ? EMBED.respond(u.slice(EMBED.base.length).split(/[?#]/)[0]) : nativeFetch(input, init);
  };
  const base = EMBED ? EMBED.base : new URL('runtime/', document.baseURI).href;
  const jar = {};
  let py = null, handle = null, failed = null;
  let readyResolve;
  const ready = new Promise((r) => { readyResolve = r; });
  let chain = Promise.resolve();

  const $ = (id) => document.getElementById(id);
  // The public page is shown at once; this chip tells the visitor the server is still starting in the background.
  const STEPS = ['تحميل محرك Python', 'تثبيت مكتبات الخادم', 'تشغيل الخادم وبيانات العرض'];
  const step = (n, state) => {
    if (state !== 'run' || !$('engine')) return;
    $('engine-t').textContent = 'تجهيز النظام: ' + STEPS[n - 1];
    $('engine-n').textContent = n + '/3';
  };
  // Answers the two requests the first screen needs before Python is up: the public settings (a snapshot taken
  // from the same server at build time, with the current time) and "nobody is signed in yet" (always true on load).
  const snapshot = realFetch(base + 'config.json').then((r) => r.json()).catch(() => null);
  let live = false;
  async function early(url) {
    if (url === '/api/auth/session') return new Response(JSON.stringify({ user: null }), { status: 200, headers: { 'content-type': 'application/json' } });
    const cfg = await snapshot;
    if (!cfg) return null;
    return new Response(JSON.stringify({ ...cfg, now: new Date().toISOString() }), { status: 200, headers: { 'content-type': 'application/json' } });
  }

  // downloads begin at once (they do not block the page); only the start-up itself waits for the first paint
  const assetsReady = realFetch(base + 'assets.json').then((r) => r.json());
  const bundleBytes = assetsReady.then((a) => realFetch(a.bundle)).then((r) => { if (!r.ok) throw new Error('bundle ' + r.status); return r.arrayBuffer(); });
  bundleBytes.catch(() => {});

  async function start() {
    const t0 = performance.now();
    try {
      step(1, 'run');
      const assets = await assetsReady;
      const { loadPyodide } = EMBED ? await EMBED.load() : await import(base + 'pyodide.mjs');
      py = await loadPyodide({ indexURL: base, stdLibURL: assets.stdlib, stdout: () => {}, stderr: () => {} });
      step(1, 'done'); step(2, 'run');
      py.FS.writeFile('/tmp/bundle.zip', new Uint8Array(await bundleBytes));
      const libs = JSON.parse(py.runPython([
        'import zipfile, json, sysconfig, importlib',
        "z = zipfile.ZipFile('/tmp/bundle.zip'); z.extractall('/tmp')",
        "sp = sysconfig.get_paths()['purelib']; libs = []",
        "for n in sorted(x for x in z.namelist() if x.endswith('.whl')):",
        "    w = zipfile.ZipFile('/tmp/' + n); w.extractall(sp)",
        "    libs += [sp + '/' + f for f in w.namelist() if f.endswith('.so')]",
        'importlib.invalidate_caches()',
        'json.dumps(libs)'].join('\n')));
      for (const lib of libs) await py._api.loadDynlib(lib);
      step(2, 'done'); step(3, 'run');
      await py.runPythonAsync(py.FS.readFile('/tmp/boot.py', { encoding: 'utf8' }));
      handle = py.globals.get('handle');
      step(3, 'done');
      const secs = ((performance.now() - t0) / 1000).toFixed(1);
      setInterval(() => { chain = chain.then(() => py.runPythonAsync('sla_tick()')).catch(() => {}); }, 300000);
      live = true;
      readyResolve();
      document.body.classList.add('booted');
      const chip = $('engine');
      if (chip) {
        chip.classList.remove('busy');
        chip.classList.add('done');
        $('engine-t').textContent = 'النظام جاهز';
        $('engine-n').textContent = `${secs} ث`;
        setTimeout(() => { chip.classList.add('gone'); setTimeout(() => chip.remove(), 500); }, 1800);
      }
      addSwitcher();
    } catch (e) {
      failed = e;
      console.error(e);
      if ($('engine')) {
        $('engine').classList.remove('busy');
        $('engine').classList.add('failed');
        $('engine-t').textContent = 'تعذر تشغيل النظام في هذا المتصفح. جرّب متصفحاً حديثاً (Chrome أو Safari أو Edge) ثم أعد تحميل الصفحة.';
        $('engine-n').textContent = '';
      }
      readyResolve();
    }
  }

  function setCookie(v) {
    const [pair, ...attrs] = v.split(';');
    const i = pair.indexOf('=');
    const name = pair.slice(0, i).trim(), val = pair.slice(i + 1).trim();
    const expired = attrs.some((a) => /^\s*max-age=0\s*$/i.test(a) || (/^\s*expires=/i.test(a) && new Date(a.split('=')[1]) < new Date()));
    if (expired || val === '' || val === '""') delete jar[name]; else jar[name] = val;
  }

  async function dispatch(url, init) {
    if (failed) throw new TypeError('demo backend unavailable');
    const [path, query = ''] = url.split('?');
    const method = (init.method || 'GET').toUpperCase();
    const h = new Headers(init.headers || {});
    const headers = [['host', 'miras.demo'], ['user-agent', navigator.userAgent]];
    let body = null;
    if (init.body != null) {
      if (typeof init.body === 'string') body = new TextEncoder().encode(init.body);
      else {
        const req = new Request('https://miras.demo/', { method: 'POST', body: init.body });
        body = new Uint8Array(await req.arrayBuffer());
        const ct = req.headers.get('content-type');
        if (ct && !h.has('content-type')) h.set('content-type', ct);
      }
    }
    h.forEach((v, k) => headers.push([k, v]));
    const cookie = Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ');
    if (cookie) headers.push(['cookie', cookie]);
    const pyHeaders = py.toPy(headers);
    const r = await handle(method, path, query, pyHeaders, body || new Uint8Array(0));
    pyHeaders.destroy();
    const [status, hdrs, bytes] = r.toJs();
    r.destroy();
    const out = new Headers();
    for (const [k, v] of hdrs) { if (k === 'set-cookie') setCookie(v); else out.append(k, v); }
    const empty = status === 204 || status === 304 || method === 'HEAD';
    return new Response(empty ? null : bytes, { status, headers: out });
  }

  window.fetch = (input, init = {}) => {
    const url = typeof input === 'string' ? input : '';
    if (!(url.startsWith('/api/') || url === '/health')) return realFetch(input, init);
    if (!live && !failed && (url === '/api/public/config' || url === '/api/auth/session') && (init.method || 'GET') === 'GET') {
      return early(url).then((res) => res || chain.then(() => ready).then(() => dispatch(url, init)));
    }
    if (!live && !failed) $('engine')?.classList.add('busy');   // the visitor asked for something the server must answer: say clearly that it is still starting
    const job = chain.then(() => ready).then(() => dispatch(url, init));
    chain = job.catch(() => {});
    return job;
  };

  // ---------------------------------------------------------------- files: show them in the page
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function sheet(title, inner) {
    const d = document.createElement('div');
    d.className = 'demo-sheet';
    d.innerHTML = `<div class="demo-card" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="demo-head"><strong>${esc(title)}</strong><button type="button" class="demo-x" aria-label="إغلاق">✕</button></div>${inner}</div>`;
    const close = () => d.remove();
    d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('.demo-x')) close(); });
    document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', k); } });
    document.body.append(d);
    d.querySelector('.demo-x').focus();
    return d;
  }
  document.addEventListener('click', async (e) => {
    const a = e.target.closest('a[href^="/api/"]');
    if (!a) return;
    e.preventDefault();
    const res = await window.fetch(a.getAttribute('href'));
    const type = res.headers.get('content-type') || '';
    const disp = res.headers.get('content-disposition') || '';
    const name = decodeURIComponent((disp.match(/filename\*=UTF-8''([^;]+)/i) || disp.match(/filename="?([^";]+)/i) || [, a.textContent.trim()])[1]);
    if (!res.ok) { sheet(name, '<p class="demo-p">تعذر فتح الملف: لا تملك صلاحية عليه.</p>'); return; }
    const blob = await res.blob();
    if (type.startsWith('image/')) {
      sheet(name, `<img class="demo-img" alt="${esc(name)}" src="${URL.createObjectURL(blob)}">`);
    } else if (type.includes('csv') || type.startsWith('text/')) {
      const text = await blob.text();
      const d = sheet(name, `<pre class="demo-pre">${esc(text)}</pre><button type="button" class="btn demo-copy">نسخ المحتوى</button>`);
      d.querySelector('.demo-copy').onclick = async (ev) => { try { await navigator.clipboard.writeText(text); ev.target.textContent = 'نُسخ'; } catch { ev.target.textContent = 'تعذر النسخ'; } };
    } else {
      const sha = a.getAttribute('title') || '';
      sheet(name, `<p class="demo-p">الملف محفوظ في النظام (${(blob.size / 1024).toFixed(1)} كيلوبايت) ويُفتح للأدوار المصرّح لها فقط. المعاينة غير متاحة داخل النسخة التجريبية.</p>${sha ? `<p class="demo-p demo-mono">${esc(sha)}</p>` : ''}`);
    }
  }, true);

  // ---------------------------------------------------------------- account switcher for live demos
  async function addSwitcher() {
    const cfg = await (await window.fetch('/api/public/config')).json();
    const accounts = (cfg.demo_accounts || []).filter((a) => a.email);
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'demo-fab'; btn.textContent = 'جرّب بدور آخر';
    document.body.append(btn);
    btn.onclick = () => {
      const groups = {};
      accounts.forEach((a, i) => (groups[a.group] ||= []).push({ ...a, i }));
      const inner = Object.entries(groups).map(([g, list]) => `<h4 class="demo-g">${esc(g)}</h4><ul class="demo-list">${list.map((a) =>
        `<li><button type="button" data-i="${a.i}"><span>${esc(a.label)}${a.detail ? ` <small>${esc(a.detail)}</small>` : ''}</span><small>${esc(a.name)}</small></button></li>`).join('')}</ul>`).join('');
      const d = sheet('اختر الحساب الذي تجرّب به', `<p class="demo-p">الدخول يجري تلقائياً بخطوات النظام نفسها، ومنها رمز التحقق للمنسوبين.</p>${inner}`);
      d.addEventListener('click', async (e) => {
        const b = e.target.closest('button[data-i]');
        if (!b) return;
        b.disabled = true;
        const a = accounts[+b.dataset.i];
        const post = (path, json) => window.fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(json) }).then((r) => r.json());
        await window.fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
        let r = await post('/api/auth/password', { email: a.email, password: cfg.demo_password });
        if (r.mfa_required) r = await post('/api/auth/mfa/verify', { challenge_id: r.challenge_id, code: r.demo_code });
        d.remove();
        window.dispatchEvent(new Event('miras:session'));
      });
    };
  }

  // Let the first screen paint before the heavy start-up begins: loading Python blocks the page for moments at a time.
  const app = $('app');
  let begun = false;
  const begin = () => { if (begun) return; begun = true; setTimeout(start, 150); };
  if (app && !app.firstChild) {
    new MutationObserver((_, o) => { o.disconnect(); begin(); }).observe(app, { childList: true });
    setTimeout(begin, 2500);
  } else begin();
})();
