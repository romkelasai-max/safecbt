/* SafeCBT — staff.js : cangkang konsol staf + Overview, Live Monitoring, Hasil, Koreksi Esai, Laporan. */
(function () {
  const { $, esc, ico, nf } = UI;
  const S = window.Staff = { gen: 0, cleanup: null, exams: [], kelas: [], set: {}, user: null, V: {} };
  const V = S.V;
  const ALL = ['Admin', 'Guru', 'Pengawas'], AG = ['Admin', 'Guru'];
  const MENU = [
    ['overview', 'dashboard', 'Overview', ALL], ['bank', 'library_books', 'Bank Soal', AG], ['jadwal', 'calendar_month', 'Jadwal & Token', AG],
    ['monitor', 'visibility', 'Live Monitoring', ALL], ['hasil', 'assessment', 'Hasil', AG], ['koreksi', 'edit_note', 'Koreksi Esai', AG],
    ['peserta', 'group', 'Peserta', ['Admin']], ['laporan', 'description', 'Laporan', AG], ['pengaturan', 'settings', 'Pengaturan', ['Admin']]
  ];
  S.allowed = (r) => { const m = MENU.find((x) => x[0] === r); return m && m[3].indexOf(S.user.role) > -1; };

  S.boot = (b) => { S.set = b.set || S.set; if (b.exams) S.exams = b.exams; if (b.kelas) S.kelas = b.kelas; };
  S.refreshExams = () => API.swr('exams', 'exam.list', {}, (d) => { S.exams = d.exams; }).catch(() => { });

  S.mount = (user) => {
    S.user = user;
    $('#root').innerHTML = `<div class="app"><aside class="side" id="side">
      <div class="brand"><div class="logo">${ico('shield', 'fill')}</div><div><b>SafeCBT</b><small>STAFF CONSOLE</small></div></div>
      <nav class="nav" aria-label="Menu utama">${MENU.filter((m) => m[3].indexOf(user.role) > -1).map((m) => `<a data-act="nav" data-r="${m[0]}" href="#/${m[0]}">${ico(m[1])}<span>${m[2]}</span></a>`).join('')}</nav>
      <div class="quote">${ico('emoji_events', 'fill')}<br>"Integritas ujian adalah fondasi keunggulan akademik."</div>
      <div style="padding:0 18px 8px;font-size:12px;color:#8FA0DB"><b style="color:#fff;display:block">${esc(user.nama)}</b>${esc(user.role)}</div>
      <button class="btn out" style="color:#FCA5A5;margin-bottom:14px" data-act="logout">${ico('logout')} Keluar</button></aside>
      <div class="scrim" data-act="menu"></div>
      <main class="main"><header class="top" id="top"></header><div class="page" id="view"></div></main></div>`;
  };
  UI.act.menu = () => { $('#side').classList.toggle('open'); $('.scrim').classList.toggle('open'); };
  UI.act.nav = () => { $('#side').classList.remove('open'); $('.scrim').classList.remove('open'); };

  S.head = (title, sub, tools) => {
    $('#top').innerHTML = `<button class="btn icon ghost menu-btn" data-act="menu" aria-label="Menu">${ico('menu')}</button><div><h1>${esc(title)}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>
      <div class="tools">${tools || ''}<button class="btn icon" data-act="theme" aria-label="Ganti tema">${ico(UI.theme() === 'dark' ? 'light_mode' : 'dark_mode')}</button><button class="btn icon pri" data-act="print" aria-label="Cetak">${ico('print')}</button></div>`;
  };

  S.go = (name, arg) => {
    if (S.cleanup) { try { S.cleanup(); } catch (e) { } S.cleanup = null; }
    if (!S.allowed(name)) name = 'overview';
    S.gen++;
    UI.$$('.nav a').forEach((a) => a.classList.toggle('on', a.dataset.r === name));
    const el = $('#view'); el.innerHTML = '';
    S.cur = name;
    S.cleanup = V[name](arg, el) || null;
    document.title = 'SafeCBT — ' + (MENU.find((m) => m[0] === name) || [0, 0, ''])[2];
  };
  const mine = () => S.gen;
  const stale = (g) => g !== S.gen;
  const fail = (el, e) => { el.innerHTML = `<div class="note err">${ico('error')}<div>${esc(e.message)}<br><button class="btn sm mt" data-act="reload">Coba lagi</button></div></div>`; };
  UI.act.reload = () => S.go(S.cur, S.arg);

  const examOpts = (sel, filter) => (S.exams || []).filter(filter || (() => true)).map((e) => `<option value="${e.id}" ${e.id === sel ? 'selected' : ''}>${esc(e.judul)}</option>`).join('');
  S.examOpts = examOpts;
  const pickExam = (arg, pref) => {
    if (arg && S.exams.some((e) => e.id === arg)) return arg;
    const l = S.exams.filter(pref || (() => true));
    return (l[0] || S.exams[0] || {}).id || '';
  };

  // =====================================================================
  // OVERVIEW
  // =====================================================================
  const OV = { tahun: null, periode: '*' };
  V.overview = (arg, el) => {
    const g = mine();
    if (OV.tahun === null) OV.tahun = S.set.TAHUN_AJARAN || '*';
    const th = () => {
      const t = [...new Set(S.exams.map((e) => e.tahun).filter(Boolean).concat(S.set.TAHUN_AJARAN ? [S.set.TAHUN_AJARAN] : []))].sort().reverse();
      const p = [...new Set(S.exams.map((e) => e.periode).filter(Boolean))];
      return `<select class="sel" data-in="ovTahun" aria-label="Tahun ajaran"><option value="*">Semua tahun</option>${t.map((x) => `<option ${x === OV.tahun ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
        <select class="sel" data-in="ovPeriode" aria-label="Periode"><option value="*">Semua periode</option>${p.map((x) => `<option ${x === OV.periode ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
    };
    S.head('Overview', 'Performa ujian sekilas', th());
    const key = 'ov_' + OV.tahun + '_' + OV.periode;
    if (!API.cached(key)) el.innerHTML = `<div class="stats">${'<div class="skel" style="height:96px"></div>'.repeat(5)}</div>${UI.skel(3)}`;
    API.swr(key, 'rep.overview', { tahun: OV.tahun, periode: OV.periode }, (d) => { if (!stale(g)) drawOv(el, d); }).catch((e) => { if (!stale(g)) fail(el, e); });
    return null;
  };
  UI.inp.ovTahun = (t) => { OV.tahun = t.value; S.go('overview'); };
  UI.inp.ovPeriode = (t) => { OV.periode = t.value; S.go('overview'); };

  function drawOv(el, d) {
    const k = d.kartu, C = ['#7C3AED', '#16A34A', '#2563EB', '#F97316', '#BA1A1A'];
    const card = (cls, ic, lbl, val, sub) => `<div class="stat ${cls}"><div class="ic">${ico(ic)}</div><div class="grow"><small>${lbl}</small><b>${val}</b><em>${sub}</em></div></div>`;
    if (!k.hasil) { el.innerHTML = `<div class="card">${UI.empty('insights', 'Belum ada hasil ujian pada periode ini. Hasil muncul setelah peserta mengumpulkan jawaban.')}</div>`; return; }
    el.innerHTML = `<div class="stats">
      ${card('g-blue', 'groups', 'Total Peserta', nf(k.peserta, 0), nf(k.hasil, 0) + ' hasil ujian')}
      ${card('g-green', 'school', 'Lulus', nf(k.lulus, 0), nf(k.lulusPct) + '% tingkat kelulusan')}
      ${card('g-purple', 'workspace_premium', 'Unggul', nf(k.unggul, 0), nf(k.unggulPct) + '% dari total')}
      ${card('g-orange', 'analytics', 'Rata-rata Nilai', nf(k.rata) + '%', 'dari ' + k.ujian + ' ujian')}
      ${card('g-teal', 'percent', 'Tingkat Gagal', nf(k.gagalPct) + '%', nf(k.gagal, 0) + ' di bawah KKM')}</div>
    <div class="dash">
      <section class="card"><h3>Ringkasan Hasil</h3><div class="donut-w">${UI.donut(d.dist.map((x, i) => ({ v: x.n, c: C[i] })), { mid: nf(k.hasil, 0), sub: 'TOTAL', label: 'Distribusi nilai' })}
        <div class="legend">${d.dist.map((x, i) => `<div><i style="background:${C[i]}"></i><span>${x.k} <small class="muted">(${x.label})</small></span><b>${nf(x.n, 0)} <small class="muted">(${nf(x.pct)}%)</small></b></div>`).join('')}</div></div></section>
      <section class="card"><h3>Rata-rata Nilai per Mata Pelajaran</h3>${d.mapel.length ? UI.bars(d.mapel.map((m) => ({ v: m.rata, l: m.mapel }))) : UI.empty('bar_chart', 'Belum ada data')}</section>
      <div class="col3" style="display:flex;flex-direction:column;gap:20px">
        <section class="card"><h3>${ico('emoji_events', 'fill')} Peserta Terbaik</h3><ol class="rank">${d.top.map((t, i) => `<li><span class="n">${i + 1}</span><a>${esc(t.nama)}<br><small class="muted">${esc(t.kelas)}</small></a><b>${nf(t.rata)}%</b></li>`).join('')}</ol></section>
        <section class="card"><h3>Pass Rate per Kelas</h3><div class="donut-w">${UI.donut(d.kelas.map((x, i) => ({ v: x.pass, c: UI.COLORS[[2, 1, 0, 3, 5][i % 5]] })), { size: 150, th: 22, mid: nf(d.passRata) + '%', sub: 'RATA-RATA', label: 'Pass rate per kelas' })}
        <div class="legend">${d.kelas.map((x, i) => `<div><i style="background:${UI.COLORS[[2, 1, 0, 3, 5][i % 5]]}"></i><span>${esc(x.kelas)}</span><b>${nf(x.pass)}%</b></div>`).join('')}</div></div></section>
        <section class="card tip"><h3>Pertahankan Kinerja!</h3><p class="muted" style="margin:0">Evaluasi konsisten hari ini mencetak prestasi unggul esok hari.</p></section>
      </div>
      <section class="card span2"><h3>Performa Kelas</h3><div class="tw"><table class="t"><thead><tr><th>Kelas</th><th>Total Peserta</th><th>Rata-rata</th><th>Pass Rate</th><th>Distinction</th><th>Fail Rate</th><th>Tren</th></tr></thead><tbody>
      ${d.kelas.map((x) => `<tr><td><b>${esc(x.kelas)}</b></td><td>${x.peserta}</td><td>${nf(x.rata)}%</td><td>${nf(x.pass)}%</td><td>${x.dis} <small class="muted">(${nf(x.disPct)}%)</small></td><td>${nf(x.fail)}%</td><td>${UI.spark(x.tren)}</td></tr>`).join('')}</tbody></table></div></section>
    </div><p class="muted center mt" style="font-size:12.5px">Data diperbarui pada ${UI.fmtDT(d.at)} WIB · Sistem Akademik SafeCBT</p>`;
  }

  // =====================================================================
  // LIVE MONITORING
  // =====================================================================
  const M = { q: '', kelas: '*', st: '*', pel: '*' };
  V.monitor = (arg, el) => {
    const g = mine(); S.arg = arg;
    const id = pickExam(arg, (e) => e.status === 'Aktif');
    const tools = `<select class="sel" data-in="monExam" aria-label="Pilih ujian">${examOpts(id)}</select>`;
    S.head('Live Monitoring', '', tools);
    if (!id) { el.innerHTML = `<div class="card">${UI.empty('visibility_off', 'Belum ada ujian untuk dipantau. Buat jadwal ujian terlebih dahulu.')}</div>`; return null; }
    el.innerHTML = `<div id="monCards" class="stats">${'<div class="skel" style="height:96px"></div>'.repeat(4)}</div>
      <div class="card mb"><div class="filters" style="margin:0"><div class="srch">${ico('search')}<input class="inp" id="monQ" placeholder="Cari nama atau NISN…" data-in="input:monQ" value="${esc(M.q)}"></div>
      <select class="sel" data-in="monKelas" id="monKelas"><option value="*">Semua Kelas</option></select>
      <select class="sel" data-in="monSt"><option value="*">Semua Status</option>${['Mengerjakan', 'Selesai', 'Terputus', 'Melanggar'].map((s) => `<option ${M.st === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <select class="sel" data-in="monPel"><option value="*">Semua Pelanggaran</option><option value="1" ${M.pel === '1' ? 'selected' : ''}>Ada pelanggaran</option><option value="3" ${M.pel === '3' ? 'selected' : ''}>≥ 3 pelanggaran</option></select>
      <span class="muted nowrap" style="font-size:12.5px;margin-left:auto">${ico('sync')} Terakhir diperbarui: <b id="monAt">—</b></span></div></div>
      <div class="mon"><div class="card" style="padding:0"><div class="tw" id="monBody">${UI.skel(4)}</div></div>
      <div style="display:flex;flex-direction:column;gap:16px"><div class="card"><h3 class="row">${ico('key')} Token Ujian</h3><div class="tokbox" id="monTok">——</div><p class="muted center" style="margin:8px 0 0;font-size:12.5px" id="monTokSub"></p></div>
      <div class="card feed"><h3 class="row sp"><span>${ico('notifications_active')} Live Violation Feed</span><span class="badge b-bad">Real-time</span></h3><div id="monFeed"></div></div></div></div>`;
    S.mon = { id, rows: [], feed: [], sum: null, at: 0, tok: null, ex: null };
    const load = async () => {
      try {
        const d = await API.call('mon.list', { examId: id });
        if (stale(g)) return;
        S.mon = Object.assign(S.mon, { rows: d.rows, feed: d.feed, sum: d.sum, ex: d.exam, tok: d.token, at: Date.now(), skew: d.now - Date.now() });
        drawMon(true);
      } catch (e) { if (!stale(g) && e.code !== 'NET') UI.toast(e.message, 'err'); }
    };
    load();
    const stop = API.poll(load, 10000, 30000);
    const tick = setInterval(() => { tickMon(); }, 1000);
    S.monLoad = load;
    return () => { stop(); clearInterval(tick); };
  };
  UI.inp.monExam = (t) => { location.hash = '#/monitor/' + t.value; };
  UI.inp.monQ = UI.debounce((t) => { M.q = t.value; drawMon(); }, 120);
  UI.inp.monKelas = (t) => { M.kelas = t.value; drawMon(); };
  UI.inp.monSt = (t) => { M.st = t.value; drawMon(); };
  UI.inp.monPel = (t) => { M.pel = t.value; drawMon(); };

  function drawMon(full) {
    const m = S.mon; if (!m || !m.sum) return;
    const s = m.sum, tot = m.rows.length || 1;
    const c = (cls, ic, l, v, pill) => `<div class="stat ${cls}"><div class="ic">${ico(ic)}</div><div class="grow"><small>${l}</small><b>${nf(v, 0)}</b></div><span class="pill">${pill}</span></div>`;
    $('#monCards').innerHTML = c('g-blue', 'edit_note', 'MENGERJAKAN', s.Mengerjakan, nf(s.Mengerjakan / tot * 100) + '%') + c('g-green', 'task_alt', 'SELESAI', s.Selesai, nf(s.Selesai / tot * 100) + '%')
      + c('g-orange', 'wifi_off', 'TERPUTUS', s.Terputus, nf(s.Terputus / tot * 100) + '%') + c('g-red', 'gpp_maybe', 'MELANGGAR', s.Melanggar, nf(s.Melanggar / tot * 100) + '%');
    const ks = [...new Set(m.rows.map((r) => r.kelas).filter(Boolean))].sort();
    $('#monKelas').innerHTML = '<option value="*">Semua Kelas</option>' + ks.map((k) => `<option ${M.kelas === k ? 'selected' : ''}>${esc(k)}</option>`).join('');
    $('#monAt').textContent = UI.fmtTime(m.at);
    $('#monTok').textContent = m.tok.token;
    $('#monTokSub').textContent = m.tok.intervalMenit ? `Berganti otomatis tiap ${m.tok.intervalMenit} menit` : 'Token tetap';
    $('#monFeed').innerHTML = m.feed.length ? m.feed.map((f) => {
      const hi = f.ke >= 3, icn = /fullscreen|layar penuh/i.test(f.jenis) ? 'fullscreen_exit' : /layar kedua|multi/i.test(f.jenis) ? 'desktop_windows' : /foto/i.test(f.jenis) ? 'photo_camera' : 'tab_close';
      return `<div class="it ${hi ? 'hi' : ''}"><div class="ic">${ico(icn)}</div><div class="grow"><div class="row sp"><b>${esc(f.nama)}</b><small class="muted">${UI.fmtTime(f.ts)}</small></div><div style="color:var(--bad);font-weight:600;font-size:13px">${esc(f.jenis)}</div><small class="muted">${esc(f.kelas)} • Peringatan ke-${f.ke}</small></div></div>`;
    }).join('') : UI.empty('verified_user', 'Belum ada pelanggaran');
    drawMonBody();
  }
  function drawMonBody() {
    const m = S.mon; if (!m) return;
    const q = M.q.toLowerCase();
    let rows = m.rows.filter((r) => (!q || r.nama.toLowerCase().includes(q) || String(r.nisn).includes(q)) && (M.kelas === '*' || r.kelas === M.kelas) && (M.st === '*' || r.status === M.st) && (M.pel === '*' || r.pel >= Number(M.pel)));
    const ord = { Melanggar: 0, Terputus: 1, Mengerjakan: 2, Selesai: 3 };
    rows = rows.sort((a, b) => ord[a.status] - ord[b.status] || b.pel - a.pel);
    $('#monBody').innerHTML = rows.length ? `<table class="t compact"><thead><tr><th>Peserta</th><th>Progres</th><th>Sisa Waktu</th><th>Pelanggaran</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${rows.map((r) => {
      const pct = r.total ? Math.round(r.terjawab / r.total * 100) : 0;
      return `<tr class="${r.status === 'Melanggar' ? 'vio' : ''}"><td><div class="row"><div class="av">${esc(UI.initials(r.nama))}</div><div><b>${esc(r.nama)}</b><br><small class="muted">${esc(r.nisn)} · ${esc(r.kelas)}</small></div></div></td>
      <td style="min-width:110px"><div class="row sp" style="font-size:12px"><span>${r.terjawab}/${r.total}</span><span>${pct}%</span></div><div class="prog"><i style="width:${pct}%"></i></div></td>
      <td><b data-sisa="${r.sisa}" data-fin="${r.status === 'Selesai' ? 1 : 0}">${r.status === 'Selesai' ? '00:00' : UI.count(r.sisa)}</b></td>
      <td class="center"><span class="badge ${r.pel >= 3 ? 'b-bad' : r.pel ? 'b-warn' : 'b-ok'}">${r.pel}</span></td><td>${UI.statusBadge(r.status)}${r.skor !== null ? `<br><small class="muted">Nilai ${nf(r.skor)}</small>` : ''}</td>
      <td class="nowrap">${r.status === 'Selesai' ? '' : `<button class="btn sm icon" title="Tambah waktu" data-act="monTime" data-rid="${r.rid}">${ico('more_time')}</button> <button class="btn sm icon" title="Reset sesi login" data-act="monReset" data-rid="${r.rid}">${ico('lock_reset')}</button> <button class="btn sm icon" title="Hentikan paksa" data-act="monForce" data-rid="${r.rid}">${ico('stop_circle')}</button>`}</td></tr>`;
    }).join('')}</tbody></table>` : UI.empty('groups', m.rows.length ? 'Tidak ada peserta yang cocok dengan filter.' : `Belum ada peserta yang memulai ujian${m.sum && m.sum.Belum ? ` (${m.sum.Belum} peserta terdaftar belum masuk)` : ''}.`);
  }
  function tickMon() {
    const m = S.mon; if (!m || !m.at) return;
    const el = (Date.now() - m.at);
    UI.$$('[data-sisa]').forEach((b) => { if (b.dataset.fin === '1') return; b.textContent = UI.count(Number(b.dataset.sisa) - el); });
  }
  const rowOf = (el) => S.mon.rows.find((r) => r.rid === el.dataset.rid);
  UI.act.monTime = (b) => {
    const r = rowOf(b);
    const m = UI.modal({ title: 'Tambah waktu — ' + r.nama, body: `<div class="fld"><label>Tambahan waktu (menit)</label><input class="inp" type="number" id="mtv" min="1" max="180" value="10"></div><div class="row wrap">${[5, 10, 15, 30].map((x) => `<button class="btn sm" data-set="${x}">+${x}</button>`).join('')}</div>`, footer: '<button class="btn" data-close>Batal</button><button class="btn pri" id="mtok">Tambah</button>' });
    m.el.addEventListener('click', (e) => { const s = e.target.closest('[data-set]'); if (s) m.$('#mtv').value = s.dataset.set; });
    m.$('#mtok').onclick = (e) => UI.busy(e.currentTarget, async () => { try { await API.call('mon.time', { rid: r.rid, menit: Number(m.$('#mtv').value) }, { retry: false }); m.close(); UI.toast('Waktu ditambahkan', 'ok'); S.monLoad(); } catch (er) { UI.toast(er.message, 'err'); } });
  };
  UI.act.monReset = async (b) => {
    const r = rowOf(b);
    if (!await UI.confirm({ title: 'Reset sesi login', html: `Sesi <b>${esc(r.nama)}</b> akan diputus. Peserta harus masuk lagi dan melanjutkan ujian dengan jawaban yang tersimpan.`, ok: 'Reset sesi' })) return;
    try { await API.call('mon.reset', { rid: r.rid }, { retry: false }); UI.toast('Sesi direset', 'ok'); S.monLoad(); } catch (e) { UI.toast(e.message, 'err'); }
  };
  UI.act.monForce = async (b) => {
    const r = rowOf(b);
    if (!await UI.confirm({ title: 'Hentikan paksa', html: `Ujian <b>${esc(r.nama)}</b> akan dikumpulkan sekarang dengan jawaban yang tersimpan. Tindakan ini tidak dapat dibatalkan.`, ok: 'Hentikan', danger: true })) return;
    try { await API.call('mon.force', { rid: r.rid }, { retry: false }); UI.toast('Ujian dihentikan', 'ok'); S.monLoad(); } catch (e) { UI.toast(e.message, 'err'); }
  };

  // =====================================================================
  // HASIL
  // =====================================================================
  V.hasil = (arg, el) => {
    const g = mine(); S.arg = arg;
    const id = pickExam(arg, (e) => e.status !== 'Terjadwal' && e.status !== 'Draft');
    S.head('Hasil Ujian', 'Rekap nilai per ujian', `<select class="sel" data-in="hasilExam" aria-label="Pilih ujian">${examOpts(id)}</select>
      <button class="btn" data-act="hasilXlsx">${ico('download')} Excel</button><button class="btn" data-act="hasilCsv">${ico('csv')} CSV</button>`);
    if (!id) { el.innerHTML = `<div class="card">${UI.empty('assessment', 'Belum ada ujian.')}</div>`; return null; }
    el.innerHTML = UI.skel(4);
    API.swr('hasil_' + id, 'rep.hasil', { examId: id }, (d) => { if (stale(g)) return; S.hasil = d; drawHasil(el, d); }).catch((e) => { if (!stale(g)) fail(el, e); });
    return null;
  };
  UI.inp.hasilExam = (t) => { location.hash = '#/hasil/' + t.value; };
  function drawHasil(el, d) {
    const s = d.stat, c = (cls, ic, l, v, sub) => `<div class="stat ${cls}"><div class="ic">${ico(ic)}</div><div class="grow"><small>${l}</small><b>${v}</b><em>${sub || ''}</em></div></div>`;
    el.innerHTML = `<div class="stats">${c('g-blue', 'groups', 'Peserta', s.n, s.selesai + ' selesai')}${c('g-orange', 'analytics', 'Rata-rata', nf(s.rata), 'KKM ' + d.exam.kkm)}${c('g-green', 'school', 'Lulus', s.lulus, s.selesai ? nf(s.lulus / s.selesai * 100) + '%' : '—')}${c('g-purple', 'trending_up', 'Tertinggi', nf(s.maks), 'Terendah ' + nf(s.min))}</div>
      <div class="card" style="padding:0"><div class="tw">${d.rows.length ? `<table class="t"><thead><tr><th>#</th><th>Peserta</th><th>Kelas</th><th>Nilai</th><th>Keterangan</th><th>Pelanggaran</th><th>Status</th><th>Submit</th></tr></thead><tbody>${d.rows.map((r, i) => `<tr><td>${i + 1}</td><td><b>${esc(r.nama)}</b><br><small class="muted">${esc(r.nisn)}</small></td><td>${esc(r.kelas)}</td><td><b>${r.skor === null ? '—' : nf(r.skor)}</b></td><td>${r.lulus === null ? '' : UI.statusBadge(r.lulus ? 'Lulus' : 'Gagal')}${r.perluKoreksi ? ' <span class="badge b-warn">Esai belum dikoreksi</span>' : ''}</td><td>${r.pel}</td><td>${UI.statusBadge(r.status)}</td><td>${UI.fmtDT(r.submit)}</td></tr>`).join('')}</tbody></table>` : UI.empty('inbox', 'Belum ada peserta yang mengerjakan ujian ini.')}</div></div>`;
  }
  const hasilRows = () => [['No', 'Nama', 'NISN', 'Kelas', 'Nilai', 'Keterangan', 'Pelanggaran', 'Status']].concat(S.hasil.rows.map((r, i) => [i + 1, r.nama, r.nisn, r.kelas, r.skor === null ? '' : r.skor, r.lulus === null ? '' : r.lulus ? 'Lulus' : 'Gagal', r.pel, r.status]));
  UI.act.hasilCsv = () => S.hasil && UI.download('hasil-' + S.hasil.exam.judul.replace(/\W+/g, '_') + '.csv', UI.toCSV(hasilRows()), 'text/csv');
  UI.act.hasilXlsx = async () => { if (S.hasil) { try { await UI.writeXLSX('hasil-' + S.hasil.exam.judul.replace(/\W+/g, '_') + '.xlsx', 'Hasil', hasilRows()); } catch (e) { UI.toast('Gagal membuat Excel. Coba unduh CSV.', 'err'); } } };

  // =====================================================================
  // KOREKSI ESAI
  // =====================================================================
  V.koreksi = (arg, el) => {
    const g = mine(); S.arg = arg;
    const id = pickExam(arg, (e) => e.status !== 'Terjadwal' && e.status !== 'Draft');
    S.head('Koreksi Esai', 'Beri skor jawaban esai peserta', `<select class="sel" data-in="korExam" aria-label="Pilih ujian">${examOpts(id)}</select>`);
    if (!id) { el.innerHTML = `<div class="card">${UI.empty('edit_note', 'Belum ada ujian.')}</div>`; return null; }
    el.innerHTML = UI.skel(3);
    const load = () => API.call('kor.list', { examId: id }).then((d) => {
      if (stale(g)) return;
      S.kor = { id, d, cur: null };
      if (!d.jumlahEsai) { el.innerHTML = `<div class="card">${UI.empty('check_circle', 'Ujian ini tidak memiliki soal esai.')}</div>`; return; }
      el.innerHTML = `<div class="mon" style="grid-template-columns:320px 1fr"><div class="card"><h3>Peserta <span class="badge b-warn">${d.belum} belum</span></h3><div id="korList"></div></div><div class="card" id="korPane">${UI.empty('touch_app', 'Pilih peserta di sebelah kiri untuk mulai mengoreksi.')}</div></div>`;
      drawKorList();
    }).catch((e) => { if (!stale(g)) fail(el, e); });
    load(); S.korReload = load;
    return null;
  };
  UI.inp.korExam = (t) => { location.hash = '#/koreksi/' + t.value; };
  function drawKorList() {
    const k = S.kor; $('#korList').innerHTML = k.d.siswa.length ? k.d.siswa.map((s) => `<div class="row sp" style="padding:10px;border-radius:10px;cursor:pointer;${k.cur === s.rid ? 'background:var(--info-bg)' : ''}" data-act="korOpen" data-rid="${s.rid}"><div><b>${esc(s.nama)}</b><br><small class="muted">${esc(s.kelas)}</small></div>${s.sudah ? `<span class="badge b-ok">${ico('check', '')} ${nf(s.skor)}</span>` : '<span class="badge b-warn">Belum</span>'}</div>`).join('') : UI.empty('inbox', 'Belum ada peserta yang selesai.');
  }
  UI.act.korOpen = async (b) => {
    const rid = b.dataset.rid, k = S.kor; k.cur = rid; drawKorList();
    const pane = $('#korPane'); pane.innerHTML = UI.skel(2);
    try {
      const d = await API.call('kor.list', { examId: k.id, rid });
      pane.innerHTML = `<div class="row sp mb"><div><h3 style="margin:0">${esc(d.nama)}</h3><small class="muted">${esc(d.kelas)}</small></div></div>${d.item.map((i) => `<div class="mb" style="padding-bottom:16px;border-bottom:1px solid var(--line)"><div class="sec-h" style="margin-top:0">Soal ${i.no} · bobot ${i.maks}</div><div class="qtxt" style="font-size:15px;margin:6px 0">${esc(i.teks)}</div>${i.rubrik ? `<div class="note info mb">${ico('rule')}<div><b>Rubrik:</b> ${esc(i.rubrik)}</div></div>` : ''}<div class="lbl">Jawaban peserta</div><div class="latex-pv" style="user-select:text">${i.jawab ? esc(i.jawab) : '<i class="muted">Tidak dijawab</i>'}</div><div class="row mt"><label class="lbl">Skor (0–${i.maks})</label><input class="inp" style="width:110px" type="number" step="0.5" min="0" max="${i.maks}" data-q="${i.qid}" value="${i.nilai === null ? '' : i.nilai}"></div></div>`).join('')}<div class="row" style="justify-content:flex-end"><button class="btn pri" data-act="korSave" data-rid="${rid}">${ico('save')} Simpan & berikutnya</button></div>`;
      UI.math(pane);
    } catch (e) { pane.innerHTML = `<div class="note err">${esc(e.message)}</div>`; }
  };
  UI.act.korSave = (b) => UI.busy(b, async () => {
    const nilai = {}; UI.$$('#korPane [data-q]').forEach((i) => { nilai[i.dataset.q] = i.value; });
    try {
      const r = await API.call('kor.save', { rid: b.dataset.rid, nilai }, { retry: false });
      UI.toast('Tersimpan. Nilai akhir ' + nf(r.skor), 'ok');
      API.drop('hasil_'); API.drop('ov_');
      const k = S.kor, s = k.d.siswa.find((x) => x.rid === b.dataset.rid); if (s) { s.sudah = true; s.skor = r.skor; }
      k.d.belum = k.d.siswa.filter((x) => !x.sudah).length;
      const nx = k.d.siswa.find((x) => !x.sudah);
      drawKorList();
      if (nx) { const t = document.createElement('div'); t.dataset.rid = nx.rid; UI.act.korOpen(t); } else $('#korPane').innerHTML = UI.empty('task_alt', 'Semua esai sudah dikoreksi. Kerja bagus!');
    } catch (e) { UI.toast(e.message, 'err'); }
  });

  // =====================================================================
  // LAPORAN
  // =====================================================================
  V.laporan = (arg, el) => {
    const g = mine();
    if (OV.tahun === null) OV.tahun = S.set.TAHUN_AJARAN || '*';
    S.head('Laporan', 'Rekap nilai dan analitik', `<button class="btn" data-act="lapXlsx">${ico('download')} Excel</button><button class="btn" data-act="lapPdf">${ico('picture_as_pdf')} PDF</button>`);
    el.innerHTML = UI.skel(3);
    const key = 'ov_' + OV.tahun + '_' + OV.periode;
    API.swr(key, 'rep.overview', { tahun: OV.tahun, periode: OV.periode }, (d) => {
      if (stale(g)) return; S.lap = d;
      el.innerHTML = `<div class="card mb"><h3>Ringkasan ${esc(d.filter.tahun === '*' ? 'semua tahun' : d.filter.tahun)} · ${esc(d.filter.periode === '*' ? 'semua periode' : d.filter.periode)}</h3><div class="grid3"><div class="kv"><span>Total hasil ujian</span><b>${d.kartu.hasil}</b></div><div class="kv"><span>Rata-rata nilai</span><b>${nf(d.kartu.rata)}</b></div><div class="kv"><span>Tingkat kelulusan</span><b>${nf(d.kartu.lulusPct)}%</b></div></div></div>
      <div class="card mb"><h3>Performa per Kelas</h3><div class="tw"><table class="t"><thead><tr><th>Kelas</th><th>Peserta</th><th>Rata-rata</th><th>Pass Rate</th><th>Distinction</th><th>Fail Rate</th></tr></thead><tbody>${d.kelas.map((x) => `<tr><td><b>${esc(x.kelas)}</b></td><td>${x.peserta}</td><td>${nf(x.rata)}</td><td>${nf(x.pass)}%</td><td>${x.dis}</td><td>${nf(x.fail)}%</td></tr>`).join('') || `<tr><td colspan="6">${UI.empty('insights', 'Belum ada data')}</td></tr>`}</tbody></table></div></div>
      <div class="card"><h3>Rata-rata per Mata Pelajaran</h3><div class="tw"><table class="t"><thead><tr><th>Mata Pelajaran</th><th>Jumlah Hasil</th><th>Rata-rata</th></tr></thead><tbody>${d.mapel.map((x) => `<tr><td>${esc(x.mapel)}</td><td>${x.n}</td><td>${nf(x.rata)}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="note info mt noprint">${ico('info')}<div>Untuk rekap nilai per siswa pada satu ujian, buka menu <a href="#/hasil">Hasil</a> lalu unduh Excel/CSV.</div></div>`;
    }).catch((e) => { if (!stale(g)) fail(el, e); });
    return null;
  };
  UI.act.lapPdf = () => window.print();
  UI.act.lapXlsx = async () => {
    const d = S.lap; if (!d) return;
    const rows = [['Kelas', 'Peserta', 'Rata-rata', 'Pass Rate (%)', 'Distinction', 'Fail Rate (%)']].concat(d.kelas.map((x) => [x.kelas, x.peserta, x.rata, x.pass, x.dis, x.fail]));
    try { await UI.writeXLSX('laporan-safecbt.xlsx', 'Kelas', rows); } catch (e) { UI.download('laporan-safecbt.csv', UI.toCSV(rows), 'text/csv'); }
  };
})();
