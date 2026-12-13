/* SafeCBT — app.js : login, router hash, boot cepat dari cache, logout. */
(function () {
  const { $, esc, ico } = UI;
  const App = window.App = {};
  const isStaff = (u) => u && u.role !== 'Siswa';

  App.showLogin = (msg, tipe) => {
    if (window.Player && Player.s) { try { Player.teardown(); } catch (e) { } }
    UI.$$('.block,.ovl').forEach((x) => x.remove());
    location.hash = '';
    $('#root').innerHTML = `<div class="login"><section class="hero"><div><div class="row"><div class="logo">${ico('shield', 'fill')}</div><b style="font:800 22px var(--f-head)">SafeCBT</b></div>
      <h2>Ujian daring yang jujur, cepat, dan terpantau.</h2><p>Pengacakan soal per peserta, token dinamis, deteksi pelanggaran, dan pemantauan langsung — semuanya di atas Google Workspace.</p></div>
      <div class="chip">${ico('verified_user')} Pertahanan berlapis · bukan satu kontrol tunggal</div></section>
      <section class="form"><div class="box"><div class="mini-brand"><div class="logo">${ico('shield', 'fill')}</div><b style="font:800 20px var(--f-head)">SafeCBT</b></div>
      <h2>Masuk</h2><p class="muted mb">Gunakan NISN/username dan kata sandi dari sekolah Anda.</p>
      <div id="lgMsg">${msg ? `<div class="note ${tipe || 'warn'} mb">${ico(tipe === 'err' ? 'error' : 'info')}<div>${esc(msg)}</div></div>` : ''}</div>
      <form id="lgForm" autocomplete="on"><div class="fld"><label for="lgU">NISN / Username</label><input class="inp" id="lgU" name="username" autocomplete="username" inputmode="text" autocapitalize="off" required></div>
      <div class="fld"><label for="lgP">Kata sandi</label><div class="pw"><input class="inp" id="lgP" name="password" type="password" autocomplete="current-password" required><button type="button" data-act="lgEye" aria-label="Tampilkan sandi">${ico('visibility')}</button></div></div>
      <button class="btn pri lg" style="width:100%" id="lgGo" type="submit">Masuk</button></form>
      <p class="center muted mt" style="font-size:13px"><a href="#" data-act="lgForgot">Lupa kata sandi?</a></p></div></section></div>`;
    $('#lgU').focus();
    $('#lgForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const b = $('#lgGo'); b.disabled = true; b.textContent = 'Memeriksa…'; $('#lgMsg').innerHTML = '';
      try {
        const r = await API.login($('#lgU').value, $('#lgP').value);
        API.setSession(r.token, r.user); API.store('boot', r.boot);
        App.enter(r.user, r.boot);
      } catch (er) {
        $('#lgMsg').innerHTML = `<div class="note err mb">${ico('error')}<div>${esc(er.code === 'SESI_AKTIF' ? 'Akun sedang aktif di perangkat lain. Minta pengawas mereset sesi Anda, atau tunggu beberapa menit.' : er.message)}</div></div>`;
        b.disabled = false; b.textContent = 'Masuk'; $('#lgP').select();
      }
    });
  };
  UI.act.lgEye = (b) => { const i = $('#lgP'); i.type = i.type === 'password' ? 'text' : 'password'; b.querySelector('.ms').textContent = i.type === 'password' ? 'visibility' : 'visibility_off'; };
  UI.act.lgForgot = (b, e) => { e.preventDefault(); UI.modal({ title: 'Lupa kata sandi', body: '<p style="margin:0">Kata sandi hanya dapat direset oleh <b>Admin</b> atau pengawas sekolah Anda. Hubungi mereka dengan menyebutkan NISN/username Anda.</p>', footer: '<button class="btn pri" data-close>Mengerti</button>' }); };

  App.enter = (user, boot) => {
    if (isStaff(user)) { Staff.boot(boot || {}); Staff.mount(user); } else { Siswa.mount(user); Siswa.lobi = null; }
    App.route();
    // prefetch ringan agar pindah menu terasa instan
    if (isStaff(user)) setTimeout(() => { API.read('exam.list', {}).then((d) => { Staff.exams = d.exams; API.store('exams', d); }).catch(() => { }); }, 1200);
  };

  App.route = () => {
    const u = API.user; if (!u) return;
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    const name = parts[0] || '', arg = parts[1];
    if (isStaff(u)) {
      if (!$('#view')) Staff.mount(u);
      if (!Staff.allowed(name)) { location.hash = '#/overview'; return; }
      Staff.go(name, arg);
    } else {
      if (window.Player && Player.s && !Player.s.done && name !== 'ujian') { location.hash = '#/ujian/' + Player.s.examId; return; }
      const n = ['lobi', 'ujian', 'hasil'].includes(name) ? name : 'lobi';
      if (n !== 'ujian' && !$('#sview')) Siswa.mount(u);
      Siswa.go(n, arg);
    }
  };
  addEventListener('hashchange', () => { if (API.user) App.route(); });

  App.logout = async (msg) => {
    try { if (API.token) await Promise.race([API.call('auth.logout', {}, { retry: false }), new Promise((r) => setTimeout(r, 1500))]); } catch (e) { }
    API.clearSession(); App.showLogin(msg, msg ? 'info' : undefined);
  };
  UI.act.logout = async () => {
    if (window.Player && Player.s && !Player.s.done) return UI.toast('Selesaikan atau kumpulkan ujian terlebih dahulu.', 'err');
    if (await UI.confirm({ title: 'Keluar', msg: 'Keluar dari akun ini?', ok: 'Keluar' })) App.logout();
  };

  API.onAuthFail = (code, msg) => {
    if (API.onPlayerActive && API.onPlayerActive()) return;   // exam player menangani sendiri
    if (!API.token) return;
    API.clearSession(); App.showLogin(msg || 'Sesi Anda berakhir. Silakan masuk kembali.', 'warn');
  };

  // bila font ikon gagal dimuat (jaringan sekolah membatasi), sembunyikan teks ligatur agar tidak berantakan
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { try { const t = document.createElement('span'); t.className = 'ms'; t.style.cssText = 'position:absolute;visibility:hidden;font-size:20px'; t.textContent = 'dashboard'; document.body.appendChild(t); const w = t.offsetWidth; t.remove(); if (w > 40) document.documentElement.classList.add('no-icons'); } catch (e) { } });

  // ---------- start ----------
  (async function start() {
    if (!(window.APP_CONFIG || {}).GAS_URL) {
      $('#root').innerHTML = `<div style="max-width:560px;margin:12vh auto;padding:24px"><div class="card"><h2 class="mb">Satu langkah lagi</h2><p>Alamat server belum diisi. Buka berkas <code>js/config.js</code> lalu isi <code>GAS_URL</code> dengan URL Web App Google Apps Script Anda (berakhiran <code>/exec</code>).</p><p class="muted">Panduan lengkap ada di berkas PANDUAN.md.</p></div></div>`;
      return;
    }
    const u = API.user;
    if (!u || !API.token) return App.showLogin();
    // render instan dari cache, lalu verifikasi ke server di latar belakang
    const cachedBoot = API.cached('boot');
    App.enter(u, cachedBoot || {});
    try {
      const b = await API.call('boot');
      API.store('boot', b); API.setSession(API.token, b.user);
      if (isStaff(b.user)) { Staff.boot(b); if (Staff.cur) Staff.go(Staff.cur, Staff.arg); }
      else if (b.lobi) { API.store('lobi', b.lobi); Siswa.lobi = b.lobi; Siswa.off = b.lobi.now - Date.now(); if (location.hash.indexOf('#/ujian') !== 0 && $('#sview') && /lobi|^$/.test(location.hash.replace('#/', ''))) Siswa.go('lobi'); }
    } catch (e) { /* onAuthFail menangani; galat jaringan: tetap tampil dari cache */ }
  })();
})();
