/* SafeCBT — api.js
   Klien REST ke Google Apps Script. Pola gas-pro-api + gas-scale-turbo:
   - POST selalu 'text/plain;charset=utf-8' (menghindari preflight CORS GAS)
   - pembacaan dikelompokkan (batcher) dan request kembar menumpang promise yang sama (in-flight dedup)
   - SWR: tampilkan cache lokal seketika, perbarui di latar belakang
   - polling adaptif (berhenti saat tab tersembunyi, melambat saat tidak aktif) */
(function () {
  const LS = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* kuota penuh */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { } }
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const mkErr = (m, c) => { const e = new Error(m); e.code = c; return e; };

  const A = window.API = {
    LS,
    token: LS.get('scbt_t') || '',
    user: (() => { try { return JSON.parse(LS.get('scbt_u') || 'null'); } catch (e) { return null; } })(),
    device: LS.get('scbt_d') || (() => { const d = Math.random().toString(36).slice(2, 12) + Date.now().toString(36); LS.set('scbt_d', d); return d; })(),
    skew: 0, lastMs: 0, online: true, onAuthFail: null, onStatus: null, mem: {}
  };
  A.now = () => Date.now() + A.skew;   // waktu server (perkiraan)
  A.setSession = (token, user) => { A.token = token; A.user = user; LS.set('scbt_t', token); LS.set('scbt_u', JSON.stringify(user)); };
  A.clearSession = () => {
    A.token = ''; A.user = null; A.mem = {};
    LS.del('scbt_t'); LS.del('scbt_u');
    try { Object.keys(localStorage).filter((k) => k.indexOf('scbt_c_') === 0).forEach((k) => localStorage.removeItem(k)); } catch (e) { }
  };

  function setOnline(v) { if (A.online !== v) { A.online = v; if (A.onStatus) A.onStatus(v); } }

  async function post(body, o) {
    o = o || {};
    const url = (window.APP_CONFIG || {}).GAS_URL;
    if (!url) throw mkErr('Alamat server belum diisi. Buka js/config.js lalu isi GAS_URL dengan URL Web App Anda.', 'CONFIG');
    const tries = o.retry === false ? 1 : 3;
    let last;
    for (let i = 0; i < tries; i++) {
      const ac = new AbortController();
      const to = setTimeout(() => ac.abort(), o.timeout || 30000);
      try {
        const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ac.signal, redirect: 'follow' });
        clearTimeout(to);
        const txt = await r.text();
        let j;
        try { j = JSON.parse(txt); } catch (e) { throw mkErr('Server sedang sibuk. Coba lagi sebentar.', 'PARSE'); }
        setOnline(true);
        if (j.t) A.skew = j.t - Date.now();
        A.lastMs = j.ms || 0;
        return j;
      } catch (e) {
        clearTimeout(to);
        last = e;
        const net = e.name === 'TypeError' || e.name === 'AbortError';
        if (net) setOnline(false);
        if ((net || e.code === 'PARSE') && i < tries - 1) { await sleep(500 * (i + 1) * (i + 1)); continue; }
        if (net) throw mkErr('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.', 'NET');
        throw e;
      }
    }
    throw last;
  }

  function handle(res) {
    if (res.success) return res.data;
    const e = mkErr(res.message || 'Terjadi kesalahan.', res.code);
    if ((res.code === 'AUTH' || res.code === 'SESI') && A.onAuthFail) A.onAuthFail(res.code, e.message);
    throw e;
  }

  /** Panggilan tunggal. o.retry=false untuk aksi non-idempoten. */
  A.call = async (action, data, o) => {
    const res = await post({ action, data: data || {}, token: A.token }, o);
    return handle(res);
  };
  A.login = async (username, password) => {
    const res = await post({ action: 'auth.login', data: { username, password, device: A.device } }, { retry: false });
    return handle(res);
  };

  // ---- batcher untuk pembacaan ----
  let queue = [], timer = null;
  const inflight = {};
  A.read = (action, data) => {
    const key = action + '|' + JSON.stringify(data || {});
    if (inflight[key]) return inflight[key];
    const p = new Promise((resolve, reject) => {
      queue.push({ action, data: data || {}, resolve, reject });
      if (!timer) timer = setTimeout(flush, 5);
    });
    inflight[key] = p;
    const done = () => { delete inflight[key]; };
    p.then(done, done);
    return p;
  };
  async function flush() {
    const items = queue; queue = []; timer = null;
    if (!items.length) return;
    try {
      if (items.length === 1) {
        const it = items[0];
        it.resolve(await A.call(it.action, it.data));
        return;
      }
      const res = await post({ action: 'batch', token: A.token, calls: items.map((i) => ({ action: i.action, data: i.data })) });
      if (!res.success) { try { handle(res); } catch (e) { items.forEach((i) => i.reject(e)); } return; }
      res.results.forEach((r, k) => { try { items[k].resolve(handle(r)); } catch (e) { items[k].reject(e); } });
    } catch (e) { items.forEach((i) => i.reject(e)); }
  }

  // ---- SWR (cache lokal + penyegaran latar belakang) ----
  const ckey = (k) => 'scbt_c_' + (A.user ? A.user.id : 'x') + '_' + k;
  A.cached = (k) => { if (A.mem[k]) return A.mem[k]; const c = LS.get(ckey(k)); if (!c) return null; try { return (A.mem[k] = JSON.parse(c)); } catch (e) { return null; } };
  A.store = (k, d) => { A.mem[k] = d; LS.set(ckey(k), JSON.stringify(d)); };
  A.drop = (prefix) => {
    Object.keys(A.mem).forEach((k) => { if (k.indexOf(prefix) === 0) delete A.mem[k]; });
    try { Object.keys(localStorage).filter((k) => k.indexOf(ckey(prefix)) === 0).forEach((k) => localStorage.removeItem(k)); } catch (e) { }
  };
  /** cb(data, dariCache). Mengembalikan promise penyegaran; galat jaringan diabaikan bila cache sudah tampil. */
  A.swr = (key, action, data, cb) => {
    const c = A.cached(key);
    if (c !== null) cb(c, true);
    return A.read(action, data).then((d) => {
      if (c === null || JSON.stringify(c) !== JSON.stringify(d)) { A.store(key, d); cb(d, false); }
      return d;
    }).catch((e) => { if (c === null) throw e; });
  };

  // ---- polling adaptif ----
  A.poll = (fn, base, idleMax) => {
    let stop = false, t = null, last = Date.now();
    const bump = () => { last = Date.now(); };
    ['pointerdown', 'keydown', 'scroll'].forEach((ev) => addEventListener(ev, bump, { passive: true }));
    async function tick() {
      if (stop) return;
      if (document.visibilityState === 'visible' && A.token) { try { await fn(); } catch (e) { } }
      const idle = Date.now() - last > 120000;
      t = setTimeout(tick, document.visibilityState === 'visible' ? (idle ? Math.min(idleMax || base * 4, 60000) : base) : (idleMax || base * 4));
    }
    t = setTimeout(tick, base);
    const vis = () => { if (document.visibilityState === 'visible' && !stop) { clearTimeout(t); t = setTimeout(tick, 300); } };
    document.addEventListener('visibilitychange', vis);
    return () => { stop = true; clearTimeout(t); document.removeEventListener('visibilitychange', vis); ['pointerdown', 'keydown', 'scroll'].forEach((ev) => removeEventListener(ev, bump)); };
  };
})();
