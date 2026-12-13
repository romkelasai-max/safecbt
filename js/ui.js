/* SafeCBT — ui.js : utilitas tampilan tanpa dependensi. */
(function () {
  const U = window.UI = { act: {}, inp: {} };
  const $ = U.$ = (s, r) => (r || document).querySelector(s);
  U.$$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = U.esc = (s) => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.ico = (n, c) => `<span class="ms ${c || ''}" aria-hidden="true">${n}</span>`;
  U.pad = (n) => String(n).padStart(2, '0');
  U.nf = (n, d) => (Number(n) || 0).toLocaleString('id-ID', { maximumFractionDigits: d === undefined ? 1 : d });
  const TZ = 'Asia/Jakarta';
  U.fmtDate = (ms) => ms ? new Date(ms).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', timeZone: TZ }) : '—';
  U.fmtTime = (ms) => ms ? new Date(ms).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: TZ }).replace(/\./g, ':') : '—';
  U.fmtHM = (ms) => ms ? new Date(ms).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ }).replace(/\./g, ':') : '—';
  U.fmtDT = (ms) => ms ? U.fmtDate(ms) + ', ' + U.fmtHM(ms) : '—';
  U.count = (ms, withH) => {
    ms = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(ms / 3600), m = Math.floor(ms % 3600 / 60), s = ms % 60;
    return (h || withH) ? `${U.pad(h)}:${U.pad(m)}:${U.pad(s)}` : `${U.pad(m)}:${U.pad(s)}`;
  };
  U.initials = (n) => String(n || '?').replace(/[,.].*$/, '').trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
  U.debounce = (fn, ms) => { let t; return function () { const a = arguments, c = this; clearTimeout(t); t = setTimeout(() => fn.apply(c, a), ms); }; };
  // datetime-local <-> epoch (zona waktu perangkat)
  U.toLocal = (ms) => { if (!ms) return ''; const d = new Date(ms); return `${d.getFullYear()}-${U.pad(d.getMonth() + 1)}-${U.pad(d.getDate())}T${U.pad(d.getHours())}:${U.pad(d.getMinutes())}`; };
  U.fromLocal = (s) => s ? new Date(s).getTime() : 0;

  // ---------- toast ----------
  U.toast = (msg, type, ms) => {
    const el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.innerHTML = `${U.ico(type === 'err' ? 'error' : type === 'ok' ? 'check_circle' : 'info')}<span>${esc(msg)}</span>`;
    $('#toasts').appendChild(el);
    setTimeout(() => el.remove(), ms || (type === 'err' ? 6000 : 3200));
  };

  // ---------- modal / drawer ----------
  U.modal = (o) => {
    const ov = document.createElement('div');
    ov.className = 'ovl';
    ov.innerHTML = `<div class="modal ${o.size || ''}" role="dialog" aria-modal="true"><header><h3>${esc(o.title || '')}</h3>${o.noClose ? '' : `<button class="btn icon ghost" data-close aria-label="Tutup">${U.ico('close')}</button>`}</header><div class="bd">${o.body || ''}</div>${o.footer ? `<footer>${o.footer}</footer>` : ''}</div>`;
    document.body.appendChild(ov);
    const h = { el: ov, $: (s) => $(s, ov), close: () => { ov.remove(); if (o.onClose) o.onClose(); } };
    ov.addEventListener('mousedown', (e) => { if (e.target === ov && !o.noClose && !o.sticky) h.close(); });
    ov.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) h.close(); });
    const f = $('input,textarea,select', ov); if (f && !o.noFocus) setTimeout(() => f.focus(), 30);
    return h;
  };
  U.drawer = (o) => {
    const ov = document.createElement('div');
    ov.className = 'ovl'; ov.style.justifyContent = 'flex-end'; ov.style.padding = '0';
    ov.innerHTML = `<div class="drawer"><header><h3>${esc(o.title || '')}</h3><button class="btn icon ghost" data-close aria-label="Tutup">${U.ico('close')}</button></header><div class="bd">${o.body || ''}</div>${o.footer ? `<footer>${o.footer}</footer>` : ''}</div>`;
    document.body.appendChild(ov);
    const h = { el: ov, $: (s) => $(s, ov), close: () => { ov.remove(); if (o.onClose) o.onClose(); } };
    ov.addEventListener('mousedown', (e) => { if (e.target === ov) h.close(); });
    ov.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) h.close(); });
    return h;
  };
  U.confirm = (o) => new Promise((res) => {
    const m = U.modal({
      title: o.title || 'Konfirmasi', body: `<p style="margin:0;font-size:15px">${o.html || esc(o.msg || '')}</p>`,
      footer: `<button class="btn" data-close>${esc(o.cancel || 'Batal')}</button><button class="btn ${o.danger ? 'dng' : 'pri'}" data-ok>${esc(o.ok || 'Ya')}</button>`,
      onClose: () => res(false), noFocus: true
    });
    m.el.querySelector('[data-ok]').onclick = () => { m.el.remove(); res(true); };
  });
  U.busy = async (btn, fn) => {
    if (btn) { btn.disabled = true; btn._t = btn.innerHTML; }
    try { return await fn(); } finally { if (btn) { btn.disabled = false; btn.innerHTML = btn._t; } }
  };

  // ---------- delegasi event ----------
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const f = U.act[t.dataset.act];
    if (f) { f(t, e); }
  });
  ['input', 'change'].forEach((ev) => document.addEventListener(ev, (e) => {
    const t = e.target.closest('[data-in]');
    if (!t) return;
    const spec = t.dataset.in.split(':');   // "input:nama" atau "nama" (change)
    const evName = spec.length > 1 ? spec[0] : 'change', name = spec.length > 1 ? spec[1] : spec[0];
    if (evName === ev && U.inp[name]) U.inp[name](t, e);
  }));

  // ---------- grafik SVG ----------
  U.COLORS = ['#7C3AED', '#16A34A', '#2563EB', '#F97316', '#BA1A1A', '#0891B2'];
  U.donut = (segs, o) => {
    o = o || {};
    const size = o.size || 170, th = o.th || 26, R = (size - th) / 2, C = 2 * Math.PI * R;
    const tot = segs.reduce((a, s) => a + s.v, 0);
    let off = 0;
    const arcs = tot ? segs.map((s) => {
      const len = s.v / tot * C, el = `<circle cx="${size / 2}" cy="${size / 2}" r="${R}" fill="none" stroke="${s.c}" stroke-width="${th}" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>`;
      off += len; return el;
    }).join('') : `<circle cx="${size / 2}" cy="${size / 2}" r="${R}" fill="none" stroke="var(--line)" stroke-width="${th}"/>`;
    return `<div class="chart-c" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}" role="img" aria-label="${esc(o.label || 'Diagram donat')}">${arcs}</svg><div class="donut-mid"><b>${o.mid || ''}</b><small>${o.sub || ''}</small></div></div>`;
  };
  const BARC = ['#2563EB', '#16A34A', '#7C3AED', '#F97316', '#0891B2'];
  U.bars = (items, max) => {
    max = max || 100;
    return `<div class="bars">${items.map((i, k) => `<div><span>${U.nf(i.v, 0)}%</span><i style="height:${Math.max(2, i.v / max * 100)}%;background:${BARC[k % 5]}"></i></div>`).join('')}</div><div class="bars-l">${items.map((i) => `<span title="${esc(i.l)}">${esc(i.l)}</span>`).join('')}</div>`;
  };
  U.spark = (arr) => {
    if (!arr || arr.length < 2) return '<span class="muted">—</span>';
    const w = 78, h = 26, mn = Math.min(...arr), mx = Math.max(...arr), rg = mx - mn || 1;
    const pts = arr.map((v, i) => `${(i / (arr.length - 1) * (w - 4) + 2).toFixed(1)},${(h - 3 - (v - mn) / rg * (h - 6)).toFixed(1)}`).join(' ');
    const up = arr[arr.length - 1] >= arr[0];
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-label="tren ${up ? 'naik' : 'turun'}"><polyline points="${pts}" fill="none" stroke="${up ? '#16A34A' : '#DC2626'}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  };

  // ---------- berkas ----------
  U.download = (name, data, mime) => {
    const b = data instanceof Blob ? data : new Blob([data], { type: mime || 'text/plain' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  };
  U.toCSV = (rows) => '\ufeff' + rows.map((r) => r.map((c) => { c = c === null || c === undefined ? '' : String(c); return /[",\n;]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(',')).join('\r\n');
  U.parseCSV = (text) => {
    text = text.replace(/^\ufeff/, '');
    const first = text.split(/\r?\n/)[0] || '';
    const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === sep) { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += c;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows.filter((r) => r.some((x) => String(x).trim() !== ''));
  };
  const scripts = {};
  U.loadScript = (src) => scripts[src] || (scripts[src] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { delete scripts[src]; rej(new Error('Gagal memuat ' + src)); }; document.head.appendChild(s); }));
  U.loadCSS = (href) => { if (document.querySelector(`link[href="${href}"]`)) return; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); };
  /** Baca CSV atau Excel → array of arrays. */
  U.readTable = async (file) => {
    if (/\.xlsx?$/i.test(file.name)) {
      await U.loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', raw: false }).filter((r) => r.some((x) => String(x).trim() !== ''));
    }
    return U.parseCSV(await file.text());
  };
  U.writeXLSX = async (name, sheetName, rows) => {
    await U.loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), sheetName.slice(0, 30));
    XLSX.writeFile(wb, name);
  };

  // ---------- LaTeX (KaTeX dimuat hanya bila diperlukan) ----------
  const KV = '0.16.9', KB = 'https://cdnjs.cloudflare.com/ajax/libs/KaTeX/' + KV;
  U.hasMath = (s) => /\$[^$]+\$/.test(String(s || ''));
  U.math = (el) => {
    if (!el || !U.hasMath(el.textContent)) return;
    if (window.renderMathInElement) { try { window.renderMathInElement(el, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }], throwOnError: false }); } catch (e) { } return; }
    U.loadCSS(KB + '/katex.min.css');
    U.loadScript(KB + '/katex.min.js').then(() => U.loadScript(KB + '/contrib/auto-render.min.js')).then(() => U.math(el)).catch(() => { });
  };
  U.warmMath = () => { U.loadCSS(KB + '/katex.min.css'); U.loadScript(KB + '/katex.min.js').then(() => U.loadScript(KB + '/contrib/auto-render.min.js')).catch(() => { }); };
  /** Teks soal aman: escape, pertahankan baris baru (render dilakukan oleh U.math). */
  U.rich = (s) => esc(s);

  // ---------- tema ----------
  U.theme = () => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  U.setTheme = (t) => { document.documentElement.dataset.theme = t; try { localStorage.setItem('scbt_theme', t); } catch (e) { } };
  U.act.theme = () => { U.setTheme(U.theme() === 'dark' ? 'light' : 'dark'); const b = $('[data-act="theme"] .ms'); if (b) b.textContent = U.theme() === 'dark' ? 'light_mode' : 'dark_mode'; };
  U.act.print = () => window.print();

  U.skel = (n) => Array.from({ length: n || 3 }, () => '<div class="skel" style="height:56px;margin-bottom:10px"></div>').join('');
  U.empty = (icon, msg) => `<div class="empty">${U.ico(icon)}<div>${esc(msg)}</div></div>`;
  U.statusBadge = (s) => {
    const m = { Aktif: 'b-ok', Berlangsung: 'b-ok', Mengerjakan: 'b-info', Selesai: 'b-mute', Terjadwal: 'b-warn', Draft: 'b-mute', Melanggar: 'b-bad', Terputus: 'b-warn', Dikunci: 'b-bad', Lulus: 'b-ok', Gagal: 'b-bad' };
    return `<span class="badge ${m[s] || 'b-mute'}">${esc(s)}</span>`;
  };
})();
