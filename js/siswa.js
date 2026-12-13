/* SafeCBT — siswa.js : lobi, ruang ujian (exam player) dengan kontrol anti-nyontek berlapis, dan hasil. */
(function () {
  const { $, esc, ico, nf } = UI;
  const St = window.Siswa = { gen: 0, cleanup: null, user: null, lobi: null };
  const stale = (g) => g !== St.gen;

  St.mount = (user) => {
    St.user = user;
    $('#root').innerHTML = `<div class="stu-top"><div class="logo">${ico('shield', 'fill')}</div><b>SafeCBT</b><span class="grow"></span><span class="conn" id="conn"><i></i><span>Online</span></span>
      <button class="btn icon ghost" data-act="theme" aria-label="Tema">${ico(UI.theme() === 'dark' ? 'light_mode' : 'dark_mode')}</button><button class="btn icon ghost" data-act="logout" aria-label="Keluar">${ico('logout')}</button></div><div class="stu" id="sview"></div>`;
    setConn(API.online);
  };
  function setConn(on) { const c = $('#conn'); if (!c) return; c.classList.toggle('off', !on); c.querySelector('span').textContent = on ? 'Online' : 'Offline'; const p = $('#pConn'); if (p) { p.classList.toggle('off', !on); p.querySelector('span').textContent = on ? 'Online' : 'Offline'; } }
  API.onStatus = setConn;

  St.go = (name, arg) => {
    if (St.cleanup) { try { St.cleanup(); } catch (e) { } St.cleanup = null; }
    St.gen++;
    if (!document.querySelector('#sview') && name !== 'ujian') St.mount(St.user);
    St.cleanup = (St['v_' + name] || St.v_lobi)(arg) || null;
  };

  // =====================================================================
  // LOBI
  // =====================================================================
  St.v_lobi = () => {
    const g = St.gen, el = $('#sview');
    const draw = (d) => { if (stale(g)) return; St.lobi = d; St.off = (d.now || Date.now()) - Date.now(); paint(); };
    if (St.lobi) paint(); else el.innerHTML = UI.skel(3);
    API.swr('lobi', 'lobi', {}, draw).catch((e) => { if (!stale(g)) el.innerHTML = `<div class="note err mt">${ico('error')}<div>${esc(e.message)}</div></div>`; });
    const stop = API.poll(async () => { const d = await API.call('lobi'); API.store('lobi', d); draw(d); }, 30000, 60000);
    const tk = setInterval(tickLobi, 1000);
    return () => { stop(); clearInterval(tk); };
  };
  function srvNow() { return Date.now() + (St.off || 0); }
  function paint() {
    const el = $('#sview'); if (!el || !St.lobi) return;
    const u = St.user, ex = St.lobi.exams;
    const prio = { Aktif: 0, Terjadwal: 1, Selesai: 2 };
    const list = ex.slice().sort((a, b) => (prio[a.status] - prio[b.status]) || (a.status === 'Selesai' ? b.mulai - a.mulai : a.mulai - b.mulai));
    el.innerHTML = `<div class="welcome"><small>Selamat datang,</small><h2>${esc(u.nama)}</h2><div class="meta"><span>${ico('badge')} NISN ${esc(u.username)}</span><span>${ico('school')} ${esc(u.kelas || '—')}</span></div></div>
      <h3 class="mb" style="font-size:17px">Jadwal Ujian</h3>${list.length ? list.map(card).join('') : `<div class="card">${UI.empty('event_available', 'Belum ada ujian untuk kelas Anda.')}</div>`}
      <div class="note info mt">${ico('info')}<div>Pastikan baterai dan koneksi stabil. Selama ujian berlangsung, berpindah tab/aplikasi atau keluar dari layar penuh akan tercatat sebagai pelanggaran.</div></div>`;
  }
  function card(e) {
    const r = e.resp, live = e.status === 'Aktif', soon = e.status === 'Terjadwal';
    let act = '', badge = UI.statusBadge(live ? 'Berlangsung' : e.status);
    if (r && r.st === 'Selesai') { badge = '<span class="badge b-ok">Sudah dikerjakan</span>'; act = r.tampil ? `<a class="btn" href="#/hasil/${e.id}">${ico('fact_check')} Lihat Hasil${r.skor !== null ? ' · ' + nf(r.skor) : ''}</a>` : '<span class="muted">Hasil belum dibuka guru</span>'; }
    else if (r && r.st === 'Dikunci') { badge = '<span class="badge b-bad">Dikunci</span>'; act = '<span class="muted">Hubungi pengawas untuk membuka sesi.</span>'; }
    else if (r && r.st === 'Mengerjakan') { badge = '<span class="badge b-info">Sedang dikerjakan</span>'; act = `<button class="btn pri" data-act="resume" data-id="${e.id}">${ico('play_arrow')} Lanjutkan Ujian</button>`; }
    else if (live) act = `<button class="btn pri lg" data-act="startEx" data-id="${e.id}" style="width:100%">${ico('login')} Mulai Ujian</button>`;
    else if (soon) act = `<span class="timer-chip" data-until="${e.mulai}">${ico('schedule')} …</span>`;
    else act = '<span class="muted">Waktu ujian telah berakhir</span>';
    return `<div class="card ex ${live ? 'live' : soon ? 'soon' : ''}"><div class="row sp">${badge}<span class="muted" style="font-size:12.5px">${UI.fmtDate(e.mulai)}</span></div><h3>${esc(e.judul)}</h3>
      <div class="meta row wrap"><span>${ico('menu_book')} ${esc(e.mapel || '—')}</span><span>${ico('quiz')} ${e.jumlahSoal} soal</span><span>${ico('timer')} ${e.durasi} menit</span><span>${ico('event')} ${UI.fmtHM(e.mulai)}–${UI.fmtHM(e.selesai)}</span></div>
      ${e.pembuat ? `<div class="meta mt" style="margin-top:6px">${ico('person')} ${esc(e.pembuat)}</div>` : ''}<div class="mt" style="margin-top:14px">${act}</div></div>`;
  }
  function tickLobi() {
    const n = srvNow(), need = [];
    UI.$$('[data-until]').forEach((s) => { const ms = Number(s.dataset.until) - n; s.innerHTML = ico('schedule') + (ms > 0 ? ' Mulai dalam ' + UI.count(ms, ms >= 3600e3) : ' Segera dibuka…'); if (ms <= 0) need.push(1); });
    if (need.length && !St._refr) { St._refr = true; setTimeout(() => { St._refr = false; API.call('lobi').then((d) => { API.store('lobi', d); St.lobi = d; St.off = d.now - Date.now(); paint(); }).catch(() => { }); }, 1500); }
  }
  UI.act.toLobi = () => { history.replaceState(null, '', '#/lobi'); St.lobi = null; St.go('lobi'); };
  UI.act.resume = (b) => { Player.begin(b.dataset.id, ''); };

  UI.act.startEx = (b) => {
    const e = St.lobi.exams.find((x) => x.id === b.dataset.id); if (!e) return;
    const needCam = St.lobi.kamera, needSeb = St.lobi.seb, fsOk = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
    const m = UI.modal({
      title: 'Masuk Ruang Ujian', sticky: true,
      body: `<h3 style="font-size:17px;margin-bottom:4px">${esc(e.judul)}</h3><p class="muted" style="margin:0 0 14px">${e.jumlahSoal} soal · ${e.durasi} menit</p>
        <div class="fld"><label>Token ujian (dari pengawas)</label><input class="inp token-in" id="stTok" maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="••••••"></div>
        <div class="sec-h">Pemeriksaan pra-ujian</div>
        <div class="check wait" id="ckNet">${ico('network_check')}<div class="grow"><b>Koneksi internet</b><br><small class="muted" id="ckNetT">Memeriksa…</small></div></div>
        <div class="check ${fsOk || !e.fullscreen ? '' : 'wait'}">${ico(fsOk || !e.fullscreen ? 'check_circle' : 'info')}<div class="grow"><b>Mode layar penuh</b><br><small class="muted">${!e.fullscreen ? 'Tidak diwajibkan untuk ujian ini' : fsOk ? 'Didukung perangkat ini' : 'Perangkat ini tidak mendukung layar penuh; pengawasan tab tetap aktif'}</small></div></div>
        ${needSeb ? `<div class="check ${/SEB/i.test(navigator.userAgent) ? '' : 'bad'}">${ico(/SEB/i.test(navigator.userAgent) ? 'check_circle' : 'cancel')}<div><b>Safe Exam Browser</b><br><small class="muted">${/SEB/i.test(navigator.userAgent) ? 'Terdeteksi' : 'Wajib memakai Safe Exam Browser untuk ujian ini'}</small></div></div>` : ''}
        ${needCam ? `<div class="check wait" id="ckCam">${ico('photo_camera')}<div class="grow"><b>Izin kamera pengawas</b><br><small class="muted">Foto bukti diambil hanya saat terjadi pelanggaran, disimpan terbatas dan hanya dapat dilihat Admin.</small></div></div><label class="chk"><input type="checkbox" id="stCam"> Saya menyetujui pengambilan foto bukti saat pelanggaran.</label>` : ''}
        <label class="chk"><input type="checkbox" id="stAgree"> Saya telah membaca tata tertib: dilarang berpindah tab/aplikasi, menyalin soal, atau keluar dari layar penuh.</label><div id="stErr"></div>`,
      footer: '<button class="btn" data-close>Batal</button><button class="btn pri" id="stGo" disabled>Masuk Ruang Ujian</button>'
    });
    const t0 = performance.now();
    API.call('ping').then(() => { const ms = Math.round(performance.now() - t0); const c = m.$('#ckNet'); if (c) { c.className = 'check'; c.querySelector('.ms').textContent = 'check_circle'; m.$('#ckNetT').textContent = `Terhubung · ${ms} ms${ms > 2500 ? ' (lambat — gunakan koneksi lebih stabil)' : ''}`; } }).catch(() => { const c = m.$('#ckNet'); if (c) { c.className = 'check bad'; c.querySelector('.ms').textContent = 'cancel'; m.$('#ckNetT').textContent = 'Tidak terhubung ke server'; } });
    const upd = () => { m.$('#stGo').disabled = !(m.$('#stTok').value.trim().length === 6 && m.$('#stAgree').checked && (!needCam || m.$('#stCam').checked) && (!needSeb || /SEB/i.test(navigator.userAgent))); };
    m.el.addEventListener('input', upd); m.el.addEventListener('change', upd);
    m.$('#stTok').addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && !m.$('#stGo').disabled) m.$('#stGo').click(); });
    m.$('#stGo').onclick = async (ev) => {
      const btn = ev.currentTarget; btn.disabled = true; btn.textContent = 'Memeriksa…';
      m.$('#stErr').innerHTML = '';
      try {
        if (needCam) await Player.camera();                 // harus di dalam gestur klik
        if (e.fullscreen) await Player.enterFs();           // idem
        await Player.begin(e.id, m.$('#stTok').value.trim(), m);
      } catch (er) { m.$('#stErr').innerHTML = `<div class="note err mt">${ico('error')}<div>${esc(er.message)}</div></div>`; btn.disabled = false; btn.textContent = 'Masuk Ruang Ujian'; Player.exitFs(); }
    };
  };

  // =====================================================================
  // PLAYER
  // =====================================================================
  const Player = St.Player = window.Player = {
    s: null, cam: null,
    camera: async () => {
      try { Player.cam = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 }, audio: false }); const c = $('#ckCam'); if (c) { c.className = 'check'; c.querySelector('.ms').textContent = 'check_circle'; } }
      catch (e) { throw new Error('Izin kamera ditolak. Aktifkan kamera pada pengaturan browser untuk melanjutkan.'); }
    },
    enterFs: async () => { const d = document.documentElement; try { if (!document.fullscreenElement && d.requestFullscreen) await d.requestFullscreen(); else if (d.webkitRequestFullscreen && !document.webkitFullscreenElement) d.webkitRequestFullscreen(); } catch (e) { /* tidak didukung: lanjut */ } },
    exitFs: () => { try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { } },
    begin: async (examId, token, modal) => {
      const key = 'scbt_ex_' + examId;
      let d;
      try { d = await API.call('play.start', { examId, token }, { retry: false, timeout: 40000 }); }
      catch (e) {
        if (e.code === 'NET' && API.LS.get(key)) d = null;   // offline: lanjutkan dari salinan lokal
        else throw e;
      }
      let local = null; try { local = JSON.parse(API.LS.get(key) || 'null'); } catch (e) { }
      if (!d && !local) throw new Error('Tidak dapat terhubung ke server.');
      const base = d || local;
      const s = Player.s = {
        examId, rid: base.rid, judul: base.judul, soal: base.soal, deadline: base.deadline, offset: d ? d.now - Date.now() : (local.offset || 0), pola: base.pola, pel: d ? d.pelanggaran : (local.pel || 0),
        jawab: Object.assign({}, d ? d.jawab : {}, local && local.rid === base.rid ? local.jawab : {}), ragu: Object.assign({}, d ? d.ragu : {}, local && local.rid === base.rid ? local.ragu : {}),
        idx: local && local.rid === base.rid ? Math.min(local.idx || 0, base.soal.length - 1) : 0, ev: local && local.rid === base.rid ? (local.ev || []) : [], dirty: true, inflight: false, done: false, key, timers: [], snaps: 0, lastVio: {}, mulai: base.mulai
      };
      if (modal) modal.el.remove();
      Player.persist();
      location.hash = '#/ujian/' + examId;
      Player.mount();
    },
    persist: () => { const s = Player.s; if (!s) return; API.LS.set(s.key, JSON.stringify({ rid: s.rid, judul: s.judul, soal: s.soal, deadline: s.deadline, offset: s.offset, pola: s.pola, pel: s.pel, jawab: s.jawab, ragu: s.ragu, idx: s.idx, ev: s.ev, mulai: s.mulai })); },
    srv: () => Date.now() + Player.s.offset,
    mount: () => {
      const s = Player.s;
      UI.warmMath();
      $('#root').innerHTML = `<div class="player" id="player"><div class="p-head"><div class="t1"><div class="grow"><small>SafeCBT • ${esc(St.user.nama.split(' ')[0])}</small><div class="ttl">${esc(s.judul)}</div></div><div class="timer" id="pTimer">${ico('timer')}<span class="tt">--:--</span></div></div>
        <div class="t2"><span class="conn" id="pConn"><i></i><span>Online</span></span><span class="muted" id="pSave" style="font-weight:600;font-size:13px">${ico('cloud_done')} Tersimpan</span><button class="btn sm ghost icon" data-act="theme" aria-label="Tema">${ico(UI.theme() === 'dark' ? 'light_mode' : 'dark_mode')}</button></div></div>
        <div class="p-body" id="pBody"></div>
        <div class="p-bar"><div><button class="btn flag" id="pFlag" data-act="pFlag" aria-label="Tandai ragu-ragu">${ico('flag')}</button><button class="btn nv" data-act="pNavOpen">${ico('grid_view')} <span id="pPos"></span></button><button class="btn" id="pPrev" data-act="pPrev">${ico('chevron_left')} Sebelumnya</button><button class="btn pri" id="pNext" data-act="pNext">Berikutnya ${ico('chevron_right')}</button></div></div></div>`;
      setConn(API.online);
      Player.attach(); Player.render(); Player.loop();
      if (s.pola.fullscreen && !Player.isFs() && Player.fsSupported()) Player.fsGate(false);
    },
    fsSupported: () => !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen),
    isFs: () => !!(document.fullscreenElement || document.webkitFullscreenElement),

    // ---------- render ----------
    render: () => {
      const s = Player.s, q = s.soal[s.idx], L = 'ABCDE';
      const ans = s.jawab[q.id];
      const tipeLbl = { PG: 'Pilihan Ganda', PGK: 'Pilihan Ganda Kompleks', ESAI: 'Esai', ISIAN: 'Isian Singkat', JODOH: 'Menjodohkan' }[q.n];
      let inner = '';
      if (q.n === 'PG') inner = q.o.map((o, i) => `<div class="opt ${ans === o.i ? 'on' : ''}" role="radio" aria-checked="${ans === o.i}" tabindex="0" data-act="pOpt" data-v="${o.i}"><span class="k">${L[i]}</span><span class="tx">${esc(o.t)}</span><span class="r"></span></div>`).join('');
      else if (q.n === 'PGK') inner = `<p class="muted" style="margin:0 0 10px">Pilih semua jawaban yang benar.</p>` + q.o.map((o, i) => `<div class="opt chkbox ${(ans || []).includes(o.i) ? 'on' : ''}" role="checkbox" aria-checked="${(ans || []).includes(o.i)}" tabindex="0" data-act="pOpt" data-v="${o.i}"><span class="k">${L[i]}</span><span class="tx">${esc(o.t)}</span><span class="r"></span></div>`).join('');
      else if (q.n === 'ISIAN') inner = `<input class="inp" style="font-size:17px;min-height:52px" data-in="input:pText" placeholder="Ketik jawaban Anda" autocomplete="off" value="${esc(ans || '')}">`;
      else if (q.n === 'ESAI') inner = `<textarea class="txt essay" data-in="input:pText" placeholder="Tulis jawaban Anda di sini…">${esc(ans || '')}</textarea>`;
      else if (q.n === 'JODOH') inner = q.l.map((x, i) => `<div class="jodoh"><div class="l">${esc(x)}</div><select class="sel" data-in="pJodoh" data-i="${i}"><option value="-1">Pilih pasangan…</option>${q.o.map((o) => `<option value="${o.i}" ${(ans || [])[i] === o.i ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select></div>`).join('');
      $('#pBody').innerHTML = `<div class="qcard"><div class="row sp"><span class="qtag">Soal ${s.idx + 1} dari ${s.soal.length}</span><span class="muted" style="font-weight:600;font-size:13px">${tipeLbl}</span></div>
        <div class="qtxt" id="pQ">${esc(q.t)}</div>${q.m ? mediaTag(q.m) : ''}${inner}</div>`;
      UI.math($('#pQ')); if (q.n === 'PG' || q.n === 'PGK') UI.math($('#pBody'));
      $('#pPos').textContent = `${s.idx + 1}/${s.soal.length}`;
      $('#pFlag').classList.toggle('on', !!s.ragu[q.id]);
      $('#pPrev').disabled = s.idx === 0;
      const last = s.idx === s.soal.length - 1;
      $('#pNext').innerHTML = last ? `${ico('flag_circle')} Selesai` : `Berikutnya ${ico('chevron_right')}`;
      window.scrollTo(0, 0);
    },
    save: () => { const s = Player.s; s.dirty = true; s.ver = (s.ver || 0) + 1; Player.persist(); const p = $('#pSave'); if (p) p.innerHTML = `${ico('cloud_sync')} Menyimpan…`; },
    go: (i) => { const s = Player.s; s.idx = Math.max(0, Math.min(s.soal.length - 1, i)); Player.persist(); Player.render(); },

    // ---------- sinkronisasi ----------
    loop: () => {
      const s = Player.s;
      const tick = () => {
        if (s.done) return;
        const sisa = s.deadline - Player.srv();
        const t = $('#pTimer'); if (t) { t.querySelector('.tt').textContent = UI.count(sisa, sisa >= 3600e3); t.classList.toggle('low', sisa < 300000); }
        if (sisa <= 0 && !s.timeUp) { s.timeUp = true; Player.finish('waktu'); }
      };
      tick(); s.timers.push(setInterval(tick, 500));
      const sched = () => {
        if (s.done) return;
        const base = (s.dirty ? s.pola.syncDetik : s.pola.hbDetik) * 1000;
        s.syncT = setTimeout(async () => { await Player.sync(); sched(); }, base * (0.9 + Math.random() * 0.2));
      };
      sched();
      s.timers.push({ clear: () => clearTimeout(s.syncT) });
      const onOn = () => { setTimeout(() => Player.sync(), 300); };
      addEventListener('online', onOn); s.off = () => removeEventListener('online', onOn);
    },
    sync: async (now) => {
      const s = Player.s; if (!s || s.done || s.inflight) return;
      s.inflight = true;
      const sent = s.ev.slice(0, 10), v0 = s.ver || 0;
      try {
        const r = await API.call('play.sync', { rid: s.rid, a: s.jawab, f: s.ragu, ev: sent }, { retry: false, timeout: 25000 });
        s.ev = s.ev.slice(sent.length);
        if ((s.ver || 0) === v0 && !s.ev.length) s.dirty = false;
        if (r.now) s.offset = r.now - Date.now();
        if (r.selesai) { s.inflight = false; return Player.complete(r.ringkas, r.alasan); }
        if (r.dikunci) { s.inflight = false; return Player.lock(); }
        if (r.deadline) s.deadline = r.deadline;
        if (typeof r.pelanggaran === 'number') s.pel = Math.max(s.pel, r.pelanggaran);
        Player.persist();
        const p = $('#pSave'); if (p) p.innerHTML = `${ico('cloud_done')} Tersimpan`;
      } catch (e) {
        s.dirty = true;
        const p = $('#pSave'); if (p) p.innerHTML = `${ico('cloud_off')} Tersimpan di perangkat`;
        if (e.code === 'SESI' || e.code === 'AUTH') Player.sessionLost(e.message);
      } finally { s.inflight = false; }
    },

    // ---------- selesai ----------
    finish: async (alasan) => {
      const s = Player.s; if (!s || s.done || s.submitting) return;
      s.submitting = true;
      const ov = document.createElement('div'); ov.className = 'block'; ov.id = 'pSubmit';
      ov.innerHTML = `<span class="ms" style="font-size:48px">cloud_upload</span><h2>Mengirim jawaban…</h2><p id="pSubMsg">Jangan tutup halaman ini.</p>`;
      document.body.appendChild(ov);
      let tries = 0;
      for (;;) {
        try {
          const r = await API.call('play.submit', { rid: s.rid, a: s.jawab, f: s.ragu }, { retry: false, timeout: 40000 });
          ov.remove(); return Player.complete(r.ringkas, alasan);
        } catch (e) {
          if (e.code === 'SESI' || e.code === 'AUTH') { ov.remove(); s.submitting = false; return Player.sessionLost(e.message); }
          tries++;
          $('#pSubMsg').textContent = e.code === 'NET' ? 'Menunggu koneksi internet… Jawaban Anda aman tersimpan di perangkat dan akan dikirim otomatis.' : 'Mencoba lagi… (' + e.message + ')';
          await new Promise((r) => setTimeout(r, Math.min(8000, 1500 * tries)));
        }
      }
    },
    complete: (ringkas, alasan) => {
      const s = Player.s; if (!s) return;
      Player.teardown();
      API.LS.del(s.key); API.drop('lobi'); St.lobi = null;
      const why = { waktu: 'Waktu ujian telah habis.', pelanggaran: 'Ujian dikumpulkan otomatis karena batas pelanggaran terlewati.', pengawas: 'Ujian dihentikan oleh pengawas.' }[alasan] || '';
      $('#root').innerHTML = `<div class="stu-top"><div class="logo">${ico('shield', 'fill')}</div><b>SafeCBT</b></div><div class="stu"><div class="score-card"><span class="ms" style="font-size:56px;color:var(--green)">task_alt</span><h2 style="margin:8px 0">Jawaban Anda telah terkirim</h2>${why ? `<p class="muted">${why}</p>` : ''}
        ${ringkas && ringkas.skor !== null && ringkas.skor !== undefined ? `<div class="ring" style="background:conic-gradient(var(--primary) ${ringkas.skor * 3.6}deg,var(--surface2) 0)"><div><b>${nf(ringkas.skor, 0)}</b><small>Nilai sementara</small></div></div>${ringkas.perluKoreksi ? '<p class="muted">Soal esai akan dikoreksi guru; nilai akhir dapat berubah.</p>' : ''}` : '<p class="muted">Nilai akan diumumkan oleh guru.</p>'}
        <button class="btn pri lg mt" data-act="toLobi">Kembali ke Beranda</button></div></div>`;
      if (location.hash.indexOf('#/ujian') === 0) history.replaceState(null, '', '#/lobi');
    },
    lock: () => { Player.teardown(true); const b = document.createElement('div'); b.className = 'block'; b.innerHTML = `<span class="ms" style="font-size:56px;color:#FDBA74">lock</span><h2>Sesi ujian dikunci</h2><p>Batas pelanggaran terlewati. Jawaban Anda aman. Hubungi pengawas untuk membuka kunci, lalu masuk kembali.</p><button class="btn pri lg" data-act="logout">Keluar</button>`; document.body.appendChild(b); },
    sessionLost: (msg) => {
      const s = Player.s; if (s) { s.done = true; Player.teardown(true); }
      const b = document.createElement('div'); b.className = 'block'; b.innerHTML = `<span class="ms" style="font-size:56px;color:#FDBA74">key_off</span><h2>Sesi Anda berakhir</h2><p>${esc(msg || 'Sesi direset oleh pengawas atau akun masuk di perangkat lain.')} Jawaban Anda aman. Masuk kembali untuk melanjutkan ujian.</p><button class="btn pri lg" id="pRelog">Masuk kembali</button>`;
      document.body.appendChild(b); b.querySelector('#pRelog').onclick = () => { b.remove(); API.clearSession(); App.showLogin('Silakan masuk kembali untuk melanjutkan ujian.'); };
    },
    teardown: (keepData) => {
      const s = Player.s; if (!s) return;
      s.done = true; s.timers.forEach((t) => (t.clear ? t.clear() : clearInterval(t))); clearTimeout(s.syncT); if (s.off) s.off();
      Player.detach(); Player.exitFs();
      if (Player.cam) { Player.cam.getTracks().forEach((t) => t.stop()); Player.cam = null; }
      UI.$$('.block,.warnbar,.nav-sheet,.ovl').forEach((x) => x.remove());
      if (!keepData) Player.s = null;
    }
  };
  API.onPlayerActive = () => !!(Player.s && !Player.s.done);

  UI.act.pOpt = (b) => {
    const s = Player.s, q = s.soal[s.idx], v = Number(b.dataset.v);
    if (q.n === 'PG') s.jawab[q.id] = v;
    else { const a = (s.jawab[q.id] || []).slice(); const k = a.indexOf(v); k > -1 ? a.splice(k, 1) : a.push(v); s.jawab[q.id] = a.sort(); }
    Player.save(); const sc = scrollY; Player.render(); scrollTo(0, sc);
  };
  UI.inp.pText = (t) => { const s = Player.s; s.jawab[s.soal[s.idx].id] = t.value; Player.save(); };
  UI.inp.pJodoh = (t) => { const s = Player.s, q = s.soal[s.idx]; const a = (s.jawab[q.id] || q.l.map(() => -1)).slice(); a[Number(t.dataset.i)] = Number(t.value); s.jawab[q.id] = a; Player.save(); };
  UI.act.pFlag = () => { const s = Player.s, id = s.soal[s.idx].id; if (s.ragu[id]) delete s.ragu[id]; else s.ragu[id] = 1; Player.save(); $('#pFlag').classList.toggle('on', !!s.ragu[id]); };
  UI.act.pPrev = () => Player.go(Player.s.idx - 1);
  UI.act.pNext = () => { const s = Player.s; if (s.idx >= s.soal.length - 1) Player.confirmFinish(); else Player.go(s.idx + 1); };
  const answered = (s, q) => { const a = s.jawab[q.id]; return !(a === undefined || a === null || a === '' || (Array.isArray(a) && (!a.length || a.every((x) => x === -1)))); };
  UI.act.pNavOpen = () => {
    const s = Player.s, ans = s.soal.filter((q) => answered(s, q)).length, flg = s.soal.filter((q) => s.ragu[q.id]).length;
    const sh = document.createElement('div'); sh.className = 'nav-sheet'; sh.id = 'navSheet';
    sh.innerHTML = `<div class="grab"></div><div class="row sp"><div><h3>Navigasi Soal</h3><small class="muted">Ketuk nomor untuk melompat ke soal</small></div><button class="btn icon" data-act="pNavClose" aria-label="Tutup">${ico('close')}</button></div>
      <div class="qgrid">${s.soal.map((q, i) => `<button class="qn ${s.ragu[q.id] ? 'flag' : answered(s, q) ? 'ans' : ''} ${i === s.idx ? 'cur' : ''}" data-act="pJump" data-i="${i}">${i + 1}</button>`).join('')}</div>
      <div class="leg"><span><i style="background:var(--primary);border-color:var(--primary)"></i>Dijawab (${ans})</span><span><i style="background:var(--orange);border-color:var(--orange)"></i>Ragu-ragu (${flg})</span><span><i></i>Belum (${s.soal.length - ans})</span></div>
      <button class="btn pri lg mt" style="width:100%" data-act="pConfirm">${ico('send')} Kumpulkan Jawaban</button>`;
    document.body.appendChild(sh);
  };
  UI.act.pNavClose = () => { const n = $('#navSheet'); if (n) n.remove(); };
  UI.act.pJump = (b) => { UI.act.pNavClose(); Player.go(Number(b.dataset.i)); };
  UI.act.pConfirm = () => { UI.act.pNavClose(); Player.confirmFinish(); };
  Player.confirmFinish = () => {
    const s = Player.s, ans = s.soal.filter((q) => answered(s, q)).length, flg = s.soal.filter((q) => s.ragu[q.id]).length, kos = s.soal.length - ans;
    const m = UI.modal({ title: 'Kumpulkan jawaban?', sticky: true, body: `<div class="pill-stat"><div style="background:var(--ok-bg);color:var(--ok)"><b>${ans}</b>Dijawab</div><div style="background:var(--bad-bg);color:var(--bad)"><b>${kos}</b>Belum</div><div style="background:var(--warn-bg);color:var(--warn)"><b>${flg}</b>Ragu-ragu</div></div>${kos ? `<div class="note warn">${ico('warning')}<div>Masih ada ${kos} soal yang belum dijawab.</div></div>` : '<p class="muted" style="margin:0">Setelah dikumpulkan, jawaban tidak dapat diubah.</p>'}`, footer: '<button class="btn" data-close>Periksa lagi</button><button class="btn pri" id="pOk">Ya, kumpulkan</button>' });
    m.$('#pOk').onclick = () => { m.el.remove(); Player.finish('peserta'); };
  };

  // ---------- anti-nyontek ----------
  Player.vio = (jenis, uniq) => {
    const s = Player.s; if (!s || s.done || s.submitting) return;
    const now = Date.now();
    if (s.lastVio[uniq || jenis] && now - s.lastVio[uniq || jenis] < 2000) return;   // cegah ganda (visibility + blur)
    s.lastVio[uniq || jenis] = now;
    s.pel++; s.ev.push({ j: jenis + ' (#' + s.pel + ')', ts: Player.srv() }); s.dirty = true; s.ver = (s.ver || 0) + 1; Player.persist();
    const batas = s.pola.batas;
    UI.$$('.warnbar').forEach((x) => x.remove());
    const w = document.createElement('div'); w.className = 'warnbar';
    w.textContent = `⚠ Pelanggaran tercatat: ${jenis}. Peringatan ${Math.min(s.pel, batas)} dari ${batas}.${s.pel >= batas ? ' Ujian akan dikumpulkan otomatis.' : ''}`;
    document.body.appendChild(w); setTimeout(() => w.remove(), 6000);
    Player.snap(jenis);
    clearTimeout(s.vioT); s.vioT = setTimeout(() => Player.sync(), 400);
  };
  Player.snap = (jenis) => {
    const s = Player.s;
    if (!Player.cam || s.snaps >= 5) return; s.snaps++;
    try {
      const v = document.createElement('video'); v.srcObject = Player.cam; v.muted = true; v.playsInline = true;
      v.play().then(() => setTimeout(() => {
        const c = document.createElement('canvas'); c.width = 320; c.height = 240; c.getContext('2d').drawImage(v, 0, 0, 320, 240);
        const b64 = c.toDataURL('image/jpeg', 0.6).split(',')[1]; v.srcObject = null;
        API.call('play.evidence', { rid: s.rid, jenis, b64 }, { retry: false }).catch(() => { });
      }, 350)).catch(() => { });
    } catch (e) { }
  };
  Player.fsGate = (isViolation) => {
    const s = Player.s; if (!s || s.done || $('#fsGate')) return;
    const b = document.createElement('div'); b.className = 'block'; b.id = 'fsGate';
    let left = 10;
    b.innerHTML = `<span class="ms" style="font-size:52px;color:#FDBA74">fullscreen</span><h2>${isViolation ? 'Anda keluar dari layar penuh' : 'Ujian berlangsung dalam layar penuh'}</h2><p>${isViolation ? 'Kembali ke layar penuh sebelum hitung mundur habis agar tidak dihitung sebagai pelanggaran.' : 'Ketuk tombol di bawah untuk melanjutkan ujian.'}</p>${isViolation ? '<div class="big" id="fsCd">10</div>' : ''}<button class="btn pri lg" id="fsBack">Kembali ke layar penuh</button>`;
    document.body.appendChild(b);
    const done = () => { clearInterval(iv); b.remove(); };
    const iv = isViolation ? setInterval(() => { left--; const c = $('#fsCd'); if (c) c.textContent = left; if (left <= 0) { Player.vio('Keluar mode layar penuh', 'fs'); left = 10; if (c) c.textContent = left; } }, 1000) : null;
    b.querySelector('#fsBack').onclick = async () => { await Player.enterFs(); if (Player.isFs() || !Player.fsSupported()) done(); };
    b._done = done;
  };
  const onFs = () => { const s = Player.s; if (!s || s.done || !s.pola.fullscreen) return; const g = $('#fsGate'); if (Player.isFs()) { if (g && g._done) g._done(); } else if (!s.submitting) Player.fsGate(true); };
  const onVis = () => { if (document.visibilityState === 'hidden') Player.vio('Pindah tab/aplikasi', 'blur'); };
  const onBlur = () => { setTimeout(() => { if (document.visibilityState === 'visible' && !document.hasFocus()) Player.vio('Jendela kehilangan fokus', 'blur'); }, 450); };
  const stop = (e) => { if (e.target.closest && e.target.closest('input,textarea')) return; e.preventDefault(); };
  const onKey = (e) => {
    const k = (e.key || '').toLowerCase(), c = e.ctrlKey || e.metaKey;
    const bad = k === 'f12' || (c && e.shiftKey && ['i', 'j', 'c', 'k'].includes(k)) || (c && ['u', 's', 'p'].includes(k)) || k === 'printscreen' || (c && !e.target.closest('input,textarea') && ['c', 'x', 'a'].includes(k));
    if (bad) { e.preventDefault(); if (k === 'printscreen') { try { navigator.clipboard.writeText(''); } catch (er) { } } UI.toast('Tindakan ini dinonaktifkan selama ujian.'); }
  };
  const onCtx = (e) => { e.preventDefault(); };
  const onPaste = (e) => { e.preventDefault(); UI.toast('Menempel teks dinonaktifkan selama ujian.'); };
  const onUnload = (e) => { if (Player.s && !Player.s.done) { e.preventDefault(); e.returnValue = ''; } };
  Player.attach = () => {
    document.addEventListener('visibilitychange', onVis); addEventListener('blur', onBlur);
    document.addEventListener('fullscreenchange', onFs); document.addEventListener('webkitfullscreenchange', onFs);
    document.addEventListener('contextmenu', onCtx); document.addEventListener('copy', stop); document.addEventListener('cut', stop); document.addEventListener('paste', onPaste);
    document.addEventListener('dragstart', stop); document.addEventListener('selectstart', stop); document.addEventListener('keydown', onKey, true); addEventListener('beforeunload', onUnload);
    const s = Player.s;
    if (s.pola.multilayar && 'isExtended' in screen) {
      let was = !!screen.isExtended; if (was) setTimeout(() => Player.vio('Terdeteksi layar kedua (monitor tambahan)', 'screen'), 1500);
      s.timers.push(setInterval(() => { const now = !!screen.isExtended; if (now && !was) Player.vio('Terdeteksi layar kedua (monitor tambahan)', 'screen'); was = now; }, 4000));
    }
  };
  Player.detach = () => {
    document.removeEventListener('visibilitychange', onVis); removeEventListener('blur', onBlur);
    document.removeEventListener('fullscreenchange', onFs); document.removeEventListener('webkitfullscreenchange', onFs);
    document.removeEventListener('contextmenu', onCtx); document.removeEventListener('copy', stop); document.removeEventListener('cut', stop); document.removeEventListener('paste', onPaste);
    document.removeEventListener('dragstart', stop); document.removeEventListener('selectstart', stop); document.removeEventListener('keydown', onKey, true); removeEventListener('beforeunload', onUnload);
  };
  function mediaTag(u) {
    const e = esc(u);
    if (/audio|\.mp3|\.wav|\.ogg|export=download/i.test(u) && !/thumbnail/.test(u)) return `<audio class="qmedia" controls controlsList="nodownload" src="${e}" style="width:100%"></audio>`;
    return `<img class="qmedia" src="${e}" alt="Gambar soal" draggable="false">`;
  }

  // ujian route: dipulihkan setelah refresh halaman
  St.v_ujian = async (id) => {
    if (Player.s && !Player.s.done && Player.s.examId === id) { if (!$('#player')) Player.mount(); return; }
    $('#root').innerHTML = `<div style="display:grid;place-items:center;height:100vh;color:var(--muted)">Memulihkan ujian…</div>`;
    try { await Player.begin(id, ''); }
    catch (e) { UI.toast(e.message, 'err'); St.mount(St.user); location.hash = '#/lobi'; }
  };

  // =====================================================================
  // HASIL
  // =====================================================================
  St.v_hasil = (id) => {
    const g = St.gen, el = $('#sview');
    el.innerHTML = UI.skel(3);
    API.call('play.result', { examId: id }).then((d) => {
      if (stale(g)) return;
      const clr = d.lulus ? 'var(--green)' : 'var(--bad)';
      const stLbl = { benar: ['Benar', 'b-ok'], salah: ['Salah', 'b-bad'], kosong: ['Kosong', 'b-mute'], manual: ['Menunggu koreksi', 'b-warn'], sebagian: ['Sebagian benar', 'b-warn'] };
      el.innerHTML = `<a href="#/lobi" class="row mt" style="gap:4px">${ico('arrow_back')} Kembali</a><div class="score-card"><small class="muted">${esc(d.mapel)}</small><h2 style="margin:2px 0">${esc(d.judul)}</h2>
        <div class="ring" style="background:conic-gradient(${clr} ${d.skor * 3.6}deg,var(--surface2) 0)"><div><b style="color:${clr}">${nf(d.skor, 0)}</b><small>dari 100</small></div></div>
        <span class="badge ${d.lulus ? 'b-ok' : 'b-bad'}" style="font-size:14px;padding:6px 16px">${d.lulus ? 'LULUS' : 'BELUM TUNTAS'} · KKM ${d.kkm}</span>
        <div class="pill-stat"><div style="background:var(--ok-bg);color:var(--ok)"><b>${d.benar}</b>Benar</div><div style="background:var(--bad-bg);color:var(--bad)"><b>${d.salah}</b>Salah</div><div style="background:var(--surface2);color:var(--muted)"><b>${d.kosong}</b>Kosong</div></div><small class="muted">Waktu pengerjaan ${d.durasi} menit</small></div>
        <h3 class="mb">Tinjauan Jawaban</h3>${d.review.map((r) => `<details class="rv"><summary><span class="badge ${stLbl[r.st][1]}">${r.no}</span><span class="grow" style="font-weight:600">${esc(r.teks.length > 80 ? r.teks.slice(0, 80) + '…' : r.teks)}</span><span class="badge ${stLbl[r.st][1]}">${stLbl[r.st][0]}</span></summary><div class="bd"><div class="qtxt" style="font-size:15px;margin:4px 0 10px">${esc(r.teks)}</div><p><b>Jawaban Anda:</b> ${esc(r.jawab)}</p><p><b>Kunci:</b> ${esc(r.kunci)}</p>${r.pembahasan ? `<div class="note info mt">${ico('lightbulb')}<div>${esc(r.pembahasan)}</div></div>` : ''}</div></details>`).join('')}`;
      UI.math(el);
    }).catch((e) => { if (!stale(g)) el.innerHTML = `<div class="note err mt">${ico('error')}<div>${esc(e.message)}</div></div><a class="btn mt" href="#/lobi">Kembali</a>`; });
  };
})();
