/* SafeCBT — staff2.js : Bank Soal (editor + import), Jadwal & Token, Peserta, Pengaturan. */
(function () {
  const { $, esc, ico, nf } = UI;
  const S = window.Staff, V = S.V;
  const stale = (g) => g !== S.gen;
  const fail = (el, e) => { el.innerHTML = `<div class="note err">${ico('error')}<div>${esc(e.message)}</div></div>`; };
  const TIPE = { PG: 'PG Tunggal', PGK: 'PG Kompleks', ESAI: 'Esai', JODOH: 'Menjodohkan', ISIAN: 'Isian Singkat' };

  // =====================================================================
  // BANK SOAL
  // =====================================================================
  const B = { id: '', soal: [], q: '' };
  V.bank = (arg, el) => {
    const g = S.gen; S.arg = arg;
    B.id = (arg && S.exams.some((e) => e.id === arg)) ? arg : (B.id && S.exams.some((e) => e.id === B.id) ? B.id : ((S.exams.find((e) => e.status === 'Aktif') || S.exams[0]) || {}).id || '');
    S.head('Bank Soal', 'Kelola paket dan butir soal', `<button class="btn" data-act="bankExport">${ico('download')} Ekspor</button><button class="btn" data-act="bankImport">${ico('upload_file')} Import CSV/Excel</button><button class="btn pri" data-act="soalNew">${ico('add')} Tambah Soal</button>`);
    if (!S.exams.length) { el.innerHTML = `<div class="card">${UI.empty('library_books', 'Belum ada paket ujian. Buat dulu di menu Jadwal & Token, lalu tambahkan soalnya di sini.')}<div class="center"><a class="btn pri" href="#/jadwal">Buat jadwal ujian</a></div></div>`; return null; }
    el.innerHTML = `<div class="card mb"><div class="row sp mb"><h3 style="margin:0">Paket Ujian <span class="badge b-info">${S.exams.length} paket</span></h3></div><div class="row wrap" id="bkPaket"></div></div>
      <div class="card"><div class="filters"><div class="srch">${ico('search')}<input class="inp" placeholder="Cari teks soal…" data-in="input:bankQ" value="${esc(B.q)}"></div></div><div id="bkBody">${UI.skel(4)}</div></div>`;
    drawPaket();
    loadSoal(g);
    return null;
  };
  function drawPaket() {
    const el = $('#bkPaket'); if (!el) return;
    el.innerHTML = S.exams.map((e) => `<button class="card" style="padding:12px 16px;cursor:pointer;text-align:left;border:2px solid ${e.id === B.id ? 'var(--primary)' : 'var(--line)'};box-shadow:none;background:${e.id === B.id ? 'var(--info-bg)' : 'var(--surface)'}" data-act="bankPick" data-id="${e.id}"><b>${esc(e.kode || e.judul)}</b> <span class="badge b-mute">${e.jumlahSoal === undefined ? '' : e.jumlahSoal + ' Soal'}</span><br><small class="muted">${esc(e.mapel || e.judul)}</small></button>`).join('');
  }
  UI.act.bankPick = (b) => { B.id = b.dataset.id; location.hash = '#/bank/' + B.id; };
  function loadSoal(g) {
    API.swr('soal_' + B.id, 'soal.list', { examId: B.id }, (d) => { if (stale(g)) return; B.soal = d.soal; drawSoal(); }).catch((e) => { if (!stale(g)) fail($('#bkBody'), e); });
  }
  UI.inp.bankQ = UI.debounce((t) => { B.q = t.value; drawSoal(); }, 120);
  function snippet(q) { return esc((q.teks || '').replace(/\s+/g, ' ').slice(0, 110)) + ((q.teks || '').length > 110 ? '…' : ''); }
  function drawSoal() {
    const el = $('#bkBody'); if (!el) return;
    const q = B.q.toLowerCase(), list = B.soal.filter((s) => !q || s.teks.toLowerCase().includes(q));
    el.innerHTML = list.length ? `<div class="tw"><table class="t"><thead><tr><th>No</th><th>Cuplikan Soal</th><th>Tipe</th><th>Media</th><th>Bobot</th><th>Aksi</th></tr></thead><tbody>${list.map((s) => `<tr><td><b>${s.nomor}</b></td><td style="max-width:480px">${snippet(s)}</td><td><span class="badge b-info">${TIPE[s.tipe]}</span></td><td>${s.media ? ico(/audio|download/.test(s.media) ? 'volume_up' : 'image') : '—'}</td><td>${nf(s.bobot)}</td>
      <td class="nowrap"><button class="btn sm icon" title="Edit" data-act="soalEdit" data-id="${s.id}">${ico('edit')}</button> <button class="btn sm icon" title="Duplikat" data-act="soalDup" data-id="${s.id}">${ico('content_copy')}</button> <button class="btn sm icon" title="Hapus" data-act="soalDel" data-id="${s.id}">${ico('delete')}</button></td></tr>`).join('')}</tbody></table></div>` : UI.empty('quiz', B.soal.length ? 'Tidak ada soal yang cocok.' : 'Paket ini belum punya soal. Klik "Tambah Soal" atau import dari Excel.');
    UI.math(el);
  }
  const exName = () => (S.exams.find((e) => e.id === B.id) || {}).judul || '';
  const setSoal = (d) => { B.soal = d.soal; API.store('soal_' + B.id, d); API.drop('exams'); S.refreshExams().then(drawPaket); drawSoal(); };

  UI.act.soalDup = async (b) => { try { setSoal(await API.call('soal.dup', { examId: B.id, id: b.dataset.id }, { retry: false })); UI.toast('Soal diduplikasi', 'ok'); } catch (e) { UI.toast(e.message, 'err'); } };
  UI.act.soalDel = async (b) => {
    if (!await UI.confirm({ title: 'Hapus soal', msg: 'Soal akan dihapus permanen dan nomor soal dirapikan ulang.', ok: 'Hapus', danger: true })) return;
    try { setSoal(await API.call('soal.delete', { examId: B.id, id: b.dataset.id }, { retry: false })); UI.toast('Soal dihapus', 'ok'); } catch (e) { UI.toast(e.message, 'err'); }
  };
  UI.act.soalNew = () => editor(null);
  UI.act.soalEdit = (b) => editor(B.soal.find((s) => s.id === b.dataset.id));

  function editor(s) {
    if (!B.id) return UI.toast('Pilih paket ujian dulu.', 'err');
    const st = s ? JSON.parse(JSON.stringify(s)) : { tipe: 'PG', teks: '', media: '', bobot: 1, pembahasan: '', opsi: ['', '', '', '', ''], kunci: '', kiri: ['', '', ''], kanan: ['', '', ''] };
    if (st.tipe === 'PGK' && !Array.isArray(st.kunci)) st.kunci = [];
    if (st.tipe === 'PG' && typeof st.kunci !== 'string') st.kunci = '';
    const d = UI.drawer({
      title: (s ? 'Edit Soal #' + s.nomor : 'Soal Baru') + ' — ' + exName(),
      body: '<div id="edBody"></div>',
      footer: '<button class="btn" data-close>Batal</button><button class="btn pri" id="edSave">Simpan Soal</button>'
    });
    const body = d.$('#edBody');
    const draw = () => {
      const t = st.tipe, L = 'ABCDE';
      body.innerHTML = `<div class="grid2"><div class="fld"><label>Tipe soal</label><select class="sel" id="edTipe">${Object.keys(TIPE).map((k) => `<option value="${k}" ${k === t ? 'selected' : ''}>${TIPE[k]}</option>`).join('')}</select></div>
        <div class="fld"><label>Bobot nilai</label><input class="inp" id="edBobot" type="number" min="0.5" step="0.5" value="${st.bobot}"></div></div>
        <div class="fld"><label>Pertanyaan (mendukung LaTeX: tulis rumus di antara $…$)</label><textarea class="txt" id="edTeks" rows="4">${esc(st.teks)}</textarea><div class="latex-pv" id="edPv"></div></div>
        <div class="fld"><label>Media (opsional) — tempel tautan Drive/gambar atau unggah</label><div class="row"><input class="inp" id="edMedia" placeholder="https://…" value="${esc(st.media)}"><button class="btn" id="edUp" type="button">${ico('upload')} Unggah</button><input type="file" id="edFile" hidden accept="image/*,audio/*,application/pdf"></div><small class="muted" id="edUpS"></small></div>
        ${t === 'PG' || t === 'PGK' ? `<div class="lbl mb">Pilihan jawaban — tandai ${t === 'PG' ? 'satu' : 'semua'} yang benar</div>${L.split('').map((k, i) => `<div class="edit-row"><button type="button" class="kk ${(t === 'PG' ? st.kunci === k : st.kunci.includes(k)) ? 'on' : ''}" data-k="${k}" title="Tandai sebagai kunci">${k}</button><input class="inp" data-o="${i}" value="${esc(st.opsi[i] || '')}" placeholder="Pilihan ${k}${i < 2 ? '' : ' (opsional)'}"></div>`).join('')}` : ''}
        ${t === 'JODOH' ? `<div class="lbl mb">Pasangan (kiri ↔ kanan). Urutan di sini adalah kunci; peserta melihat sisi kanan diacak.</div>${st.kiri.map((x, i) => `<div class="edit-row"><input class="inp" data-l="${i}" value="${esc(x)}" placeholder="Pernyataan ${i + 1}"><span>${ico('arrow_forward')}</span><input class="inp" data-r="${i}" value="${esc(st.kanan[i] || '')}" placeholder="Pasangan ${i + 1}"></div>`).join('')}<button class="btn sm" type="button" id="edAddP">${ico('add')} Tambah pasangan</button>` : ''}
        ${t === 'ISIAN' ? `<div class="fld"><label>Kunci jawaban (pisahkan alternatif dengan tanda |)</label><input class="inp" id="edKunci" value="${esc(st.kunci)}" placeholder="mis. 6|enam"></div>` : ''}
        ${t === 'ESAI' ? `<div class="fld"><label>Rubrik / catatan koreksi (hanya terlihat guru)</label><textarea class="txt" id="edKunci" rows="3">${esc(st.kunci)}</textarea></div>` : ''}
        <div class="fld"><label>Pembahasan (ditampilkan ke peserta di halaman hasil)</label><textarea class="txt" id="edPem" rows="3">${esc(st.pembahasan)}</textarea></div>`;
      pv();
    };
    const pv = () => { const p = body.querySelector('#edPv'); if (!p) return; p.textContent = st.teks || 'Pratinjau tampil di sini…'; UI.math(p); };
    // sinkron nilai form → st
    const read = () => {
      const g = (id) => body.querySelector(id);
      st.teks = g('#edTeks').value; st.bobot = Number(g('#edBobot').value); st.media = g('#edMedia').value.trim(); st.pembahasan = g('#edPem').value;
      if (st.tipe === 'PG' || st.tipe === 'PGK') body.querySelectorAll('[data-o]').forEach((i) => { st.opsi[Number(i.dataset.o)] = i.value; });
      if (st.tipe === 'JODOH') { body.querySelectorAll('[data-l]').forEach((i) => { st.kiri[Number(i.dataset.l)] = i.value; }); body.querySelectorAll('[data-r]').forEach((i) => { st.kanan[Number(i.dataset.r)] = i.value; }); }
      if (st.tipe === 'ISIAN' || st.tipe === 'ESAI') st.kunci = g('#edKunci').value;
    };
    draw();
    body.addEventListener('input', UI.debounce((e) => { if (e.target.id === 'edTeks') { st.teks = e.target.value; pv(); } }, 150));
    body.addEventListener('change', (e) => {
      if (e.target.id === 'edTipe') {
        read(); const t = e.target.value; st.tipe = t;
        st.kunci = t === 'PGK' ? [] : (t === 'JODOH' ? [] : ''); if (t === 'ISIAN' || t === 'ESAI') st.kunci = '';
        draw();
      }
      if (e.target.id === 'edFile') upload(e.target.files[0]);
    });
    body.addEventListener('click', (e) => {
      const k = e.target.closest('[data-k]');
      if (k) { read(); const v = k.dataset.k; if (st.tipe === 'PG') st.kunci = v; else st.kunci = st.kunci.includes(v) ? st.kunci.filter((x) => x !== v) : st.kunci.concat(v); draw(); }
      if (e.target.closest('#edAddP')) { read(); st.kiri.push(''); st.kanan.push(''); draw(); }
      if (e.target.closest('#edUp')) body.querySelector('#edFile').click();
    });
    async function upload(f) {
      if (!f) return;
      const s = body.querySelector('#edUpS');
      if (!s) return;
      s.textContent = 'Mengunggah…';
      try {
        let blob = f, mime = f.type;
        if (/^image\//.test(f.type) && f.size > 700000) { blob = await shrink(f); mime = 'image/jpeg'; }
        if (blob.size > 6 * 1024 * 1024) throw new Error('Ukuran berkas maksimal 6 MB.');
        const b64 = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
        const r = await API.call('media.upload', { examId: B.id, name: f.name, mime, b64 }, { retry: false, timeout: 90000 });
        body.querySelector('#edMedia').value = r.url; st.media = r.url; s.textContent = 'Berhasil diunggah ke folder Drive ujian.';
      } catch (er) { s.textContent = ''; UI.toast(er.message, 'err'); }
    }
    d.$('#edSave').onclick = (ev) => UI.busy(ev.currentTarget, async () => {
      read();
      try {
        const payload = { tipe: st.tipe, teks: st.teks, media: st.media, bobot: st.bobot, pembahasan: st.pembahasan, id: s ? s.id : undefined };
        if (st.tipe === 'PG' || st.tipe === 'PGK') { payload.opsi = st.opsi; payload.kunci = st.kunci; }
        else if (st.tipe === 'JODOH') { const idx = st.kiri.map((x, i) => i).filter((i) => st.kiri[i].trim() && (st.kanan[i] || '').trim()); payload.kiri = idx.map((i) => st.kiri[i]); payload.kanan = idx.map((i) => st.kanan[i]); payload.kunci = idx.map((x, i) => i); }
        else payload.kunci = st.kunci;
        setSoal(await API.call('soal.save', { examId: B.id, soal: payload }, { retry: false }));
        d.close(); UI.toast('Soal disimpan', 'ok');
      } catch (er) { UI.toast(er.message, 'err'); }
    });
  }
  function shrink(file) {
    return new Promise((res, rej) => {
      const img = new Image(); img.onload = () => {
        const sc = Math.min(1, 1400 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        c.toBlob((b) => b ? res(b) : rej(new Error('Gagal memampatkan gambar')), 'image/jpeg', 0.82);
      }; img.onerror = () => rej(new Error('Gambar tidak dapat dibaca')); img.src = URL.createObjectURL(file);
    });
  }

  // ---- ekspor / import soal ----
  const HEAD = ['tipe', 'soal', 'a', 'b', 'c', 'd', 'e', 'kunci', 'bobot', 'pembahasan', 'media'];
  UI.act.bankExport = async () => {
    if (!B.soal.length) return UI.toast('Belum ada soal untuk diekspor.', 'err');
    const rows = [HEAD].concat(B.soal.map((s) => {
      if (s.tipe === 'JODOH') return [s.tipe, s.teks].concat([0, 1, 2, 3, 4].map((i) => s.kiri[i] !== undefined ? s.kiri[i] + ' => ' + s.kanan[s.kunci[i]] : '')).concat(['', s.bobot, s.pembahasan, s.media]);
      return [s.tipe, s.teks].concat(s.opsi, [Array.isArray(s.kunci) ? s.kunci.join(',') : s.kunci, s.bobot, s.pembahasan, s.media]);
    }));
    const nm = 'bank-soal-' + exName().replace(/\W+/g, '_');
    try { await UI.writeXLSX(nm + '.xlsx', 'Soal', rows); } catch (e) { UI.download(nm + '.csv', UI.toCSV(rows), 'text/csv'); }
  };
  UI.act.bankImport = () => {
    if (!B.id) return;
    const m = UI.modal({
      title: 'Import soal — ' + exName(), size: 'lg',
      body: `<div class="note info mb">${ico('info')}<div>Unggah CSV atau Excel dengan kolom: <code>tipe, soal, a, b, c, d, e, kunci, bobot, pembahasan, media</code>. Tipe: PG, PGK, ESAI, ISIAN, JODOH (untuk JODOH tulis pasangan di kolom a–e sebagai <code>kiri => kanan</code>). Tiap baris divalidasi dulu sebelum disimpan.</div></div>
      <div class="row wrap mb"><button class="btn" id="imTpl">${ico('description')} Unduh template</button><input type="file" id="imFile" accept=".csv,.xlsx,.xls" class="inp" style="max-width:340px"></div><div id="imRes"></div>`,
      footer: '<button class="btn" data-close>Tutup</button><button class="btn pri" id="imGo" disabled>Simpan soal valid</button>'
    });
    let rows = [];
    m.$('#imTpl').onclick = () => UI.download('template-soal.csv', UI.toCSV([HEAD, ['PG', 'Ibu kota Indonesia adalah...', 'Bandung', 'Jakarta', 'Surabaya', 'Medan', '', 'B', '2', 'Jakarta adalah ibu kota.', ''], ['PGK', 'Pilih bilangan prima', '2', '4', '7', '9', '', 'A,C', '3', '', ''], ['ISIAN', 'Hasil $3 \\times 4$ = ?', '', '', '', '', '', '12|dua belas', '2', '', ''], ['JODOH', 'Pasangkan negara dan ibu kotanya', 'Jepang => Tokyo', 'Prancis => Paris', 'Italia => Roma', '', '', '', '3', '', ''], ['ESAI', 'Jelaskan proses fotosintesis.', '', '', '', '', '', 'Rubrik: klorofil, cahaya, glukosa', '10', '', '']]), 'text/csv');
    m.$('#imFile').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const out = m.$('#imRes'); out.innerHTML = UI.skel(1);
      try {
        const t = await UI.readTable(f);
        const h = t[0].map((x) => String(x).trim().toLowerCase());
        if (!h.includes('soal') || !h.includes('tipe')) throw new Error('Baris pertama harus berisi judul kolom, minimal "tipe" dan "soal".');
        rows = t.slice(1).map((r, i) => { const o = { _baris: i + 2 }; h.forEach((k, c) => { o[k] = r[c] === undefined ? '' : r[c]; }); return o; });
        const r = await API.call('soal.import', { examId: B.id, rows, dryRun: true });
        out.innerHTML = `<div class="note ${r.gagal.length ? 'warn' : 'ok'}">${ico(r.gagal.length ? 'warning' : 'check_circle')}<div><b>${r.berhasil}</b> baris valid, <b>${r.gagal.length}</b> baris bermasalah dari ${rows.length} baris.</div></div>${r.gagal.length ? `<div class="tw mt"><table class="t"><thead><tr><th>Baris</th><th>Masalah</th></tr></thead><tbody>${r.gagal.slice(0, 50).map((g) => `<tr><td>${g.baris}</td><td>${esc(g.alasan)}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
        m.$('#imGo').disabled = !r.berhasil;
        m.$('#imGo').textContent = r.gagal.length ? `Simpan ${r.berhasil} soal valid (lewati yang gagal)` : `Simpan ${r.berhasil} soal`;
      } catch (er) { out.innerHTML = `<div class="note err">${ico('error')}<div>${esc(er.message)}</div></div>`; m.$('#imGo').disabled = true; }
    };
    m.$('#imGo').onclick = (e) => UI.busy(e.currentTarget, async () => {
      try {
        let ok = 0, last;
        for (let i = 0; i < rows.length; i += 150) { const r = await API.call('soal.import', { examId: B.id, rows: rows.slice(i, i + 150) }, { retry: false, timeout: 60000 }); ok += r.berhasil; }
        last = await API.call('soal.list', { examId: B.id }); setSoal(last); m.close(); UI.toast(ok + ' soal berhasil diimpor', 'ok');
      } catch (er) { UI.toast(er.message, 'err'); }
    });
  };

  // =====================================================================
  // JADWAL & TOKEN
  // =====================================================================
  const J = { id: null, tab: '*', draft: null, tok: null, tokAt: 0, timer: null };
  const blank = () => ({ id: '', judul: '', kode: '', mapel: '', kelas: '', tahun: S.set.TAHUN_AJARAN || '', periode: S.set.PERIODE || '', mulai: Date.now() + 3600e3, selesai: Date.now() + 5 * 3600e3, durasi: 60, aktif: true, batas: 3, acakSoal: true, acakOpsi: true, fullscreen: true, multilayar: false, kkm: Number(S.set.KKM_DEFAULT) || 75, tampilHasil: true, tokenInterval: null });
  V.jadwal = (arg, el) => {
    const g = S.gen; S.arg = arg;
    S.head('Jadwal & Token', 'Manajemen sesi ujian & token akses', `<button class="btn pri" data-act="jdNew">${ico('add')} Buat Jadwal Baru</button>`);
    el.innerHTML = `<div class="tabs" id="jdTabs"></div><div class="mon" style="grid-template-columns:minmax(0,1fr) 420px"><div id="jdList"></div><div id="jdSide"></div></div>`;
    if (!J.id && S.exams[0]) J.id = (S.exams.find((e) => e.status === 'Aktif') || S.exams[0]).id;
    if (arg === 'baru') { J.id = null; J.draft = blank(); }
    drawJd();
    S.refreshExams().then(() => { if (!stale(g)) drawJd(); });
    return () => { clearInterval(J.timer); };
  };
  function drawJd() {
    if (!$('#jdList')) return;
    const cnt = (s) => S.exams.filter((e) => s === '*' || e.status === s).length;
    $('#jdTabs').innerHTML = ['*', 'Aktif', 'Terjadwal', 'Selesai', 'Draft'].map((s) => `<button class="${J.tab === s ? 'on' : ''}" data-act="jdTab" data-t="${s}">${s === '*' ? 'Semua' : s} (${cnt(s)})</button>`).join('');
    const list = S.exams.filter((e) => J.tab === '*' || e.status === J.tab);
    $('#jdList').innerHTML = list.length ? list.map((e) => `<div class="card mb" style="cursor:pointer;border:2px solid ${e.id === J.id ? 'var(--primary)' : 'transparent'}" data-act="jdPick" data-id="${e.id}"><div class="row sp wrap"><div class="grow"><h3 style="margin:0 0 4px">${esc(e.judul)}</h3><div class="muted" style="font-size:13px">${esc(e.mapel || '—')} · ${esc(e.kelas || 'Semua kelas')} · ${e.jumlahSoal || 0} soal</div></div>${UI.statusBadge(e.status)}</div><div class="row wrap mt muted" style="font-size:13px"><span>${ico('event')} ${UI.fmtDT(e.mulai)} – ${UI.fmtHM(e.selesai)}</span><span>${ico('timer')} ${e.durasi} menit</span></div></div>`).join('') : `<div class="card">${UI.empty('event_busy', 'Tidak ada jadwal pada tab ini.')}</div>`;
    drawJdSide();
  }
  UI.act.jdTab = (b) => { J.tab = b.dataset.t; drawJd(); };
  UI.act.jdPick = (b) => { J.id = b.dataset.id; J.draft = null; drawJd(); };
  UI.act.jdNew = () => { J.id = null; J.draft = blank(); drawJd(); };
  function drawJdSide() {
    clearInterval(J.timer);
    const side = $('#jdSide'); if (!side) return;
    const e = J.draft || S.exams.find((x) => x.id === J.id);
    if (!e) { side.innerHTML = `<div class="card">${UI.empty('touch_app', 'Pilih jadwal atau buat jadwal baru.')}</div>`; return; }
    J.cur = JSON.parse(JSON.stringify(e));
    const klsChips = (S.kelas || []).map((k) => `<label class="badge b-info" style="cursor:pointer;gap:6px"><input type="checkbox" data-kls="${esc(k)}" ${(e.kelas || '').split(/[,;]/).map((x) => x.trim()).includes(k) ? 'checked' : ''}> ${esc(k)}</label>`).join(' ');
    side.innerHTML = `${e.id ? `<div class="card mb"><h3 class="row">${ico('key')} Token Sesi Aktif</h3><div class="tokbox" id="jdTok">······</div><div class="row sp mt"><span class="muted" id="jdTokSub">Memuat…</span><span class="badge b-warn" id="jdCd"></span></div><div class="row mt"><button class="btn grow" data-act="jdCopy">${ico('content_copy')} Salin Token</button><button class="btn grow" data-act="jdRefresh">${ico('refresh')} Perbarui Sekarang</button></div></div>` : ''}
      <div class="card"><h3>${e.id ? 'Pengaturan Sesi Ujian' : 'Jadwal Baru'} ${e.id ? `<small class="muted">ID: ${esc(e.id)}</small>` : ''}</h3>
      <div class="fld"><label>Judul ujian</label><input class="inp" id="fJudul" value="${esc(e.judul)}"></div>
      <div class="grid2"><div class="fld"><label>Kode paket</label><input class="inp" id="fKode" value="${esc(e.kode)}"></div><div class="fld"><label>Mata pelajaran</label><input class="inp" id="fMapel" value="${esc(e.mapel)}"></div></div>
      <div class="fld"><label>Kelas peserta (kosong = semua kelas)</label><input class="inp" id="fKelas" value="${esc(e.kelas)}" placeholder="XII IPA 1, XII IPA 2"><div class="row wrap mt" style="gap:6px">${klsChips}</div></div>
      <div class="grid2"><div class="fld"><label>Tahun ajaran</label><input class="inp" id="fTahun" value="${esc(e.tahun)}"></div><div class="fld"><label>Periode</label><input class="inp" id="fPeriode" value="${esc(e.periode)}"></div></div>
      <div class="grid2"><div class="fld"><label>Waktu mulai</label><input class="inp" type="datetime-local" id="fMulai" value="${UI.toLocal(e.mulai)}"></div><div class="fld"><label>Waktu selesai</label><input class="inp" type="datetime-local" id="fSelesai" value="${UI.toLocal(e.selesai)}"></div></div>
      <div class="grid3"><div class="fld"><label>Durasi (menit)</label><input class="inp" type="number" id="fDurasi" min="1" value="${e.durasi}"></div><div class="fld"><label>Batas peringatan</label><input class="inp" type="number" id="fBatas" min="1" max="20" value="${e.batas}"></div><div class="fld"><label>KKM</label><input class="inp" type="number" id="fKkm" min="0" max="100" value="${e.kkm}"></div></div>
      <div class="fld"><label>Token berganti tiap (menit, 0 = tetap, kosong = ikut pengaturan)</label><input class="inp" type="number" id="fTI" min="0" value="${e.tokenInterval === null || e.tokenInterval === undefined ? '' : e.tokenInterval}"></div>
      ${[['fAcakS', 'Acak urutan soal', e.acakSoal], ['fAcakO', 'Acak opsi jawaban', e.acakOpsi], ['fFs', 'Wajib layar penuh (fullscreen)', e.fullscreen], ['fMl', 'Deteksi multi-layar (Chromium)', e.multilayar], ['fHasil', 'Tampilkan nilai & pembahasan ke peserta', e.tampilHasil], ['fAktif', 'Jadwal aktif (nonaktif = draft)', e.aktif]].map(([id, l, v]) => `<div class="row sp" style="padding:8px 0;border-bottom:1px solid var(--line)"><span>${l}</span><label class="sw"><input type="checkbox" id="${id}" ${v ? 'checked' : ''}><i></i></label></div>`).join('')}
      <div class="row mt">${e.id ? `<button class="btn dng" data-act="jdDel">${ico('delete')}</button><a class="btn" href="#/bank/${e.id}">${ico('library_books')} Soal</a>` : ''}<button class="btn pri grow" data-act="jdSave">${ico('save')} Simpan Pengaturan</button></div></div>`;
    side.querySelectorAll('[data-kls]').forEach((c) => c.addEventListener('change', () => { $('#fKelas').value = UI.$$('[data-kls]', side).filter((x) => x.checked).map((x) => x.dataset.kls).join(', '); }));
    if (e.id) { loadTok(); J.timer = setInterval(tickTok, 1000); }
  }
  async function loadTok() {
    try { const d = await API.call('token.get', { id: J.cur.id }); J.tok = d; J.tokAt = Date.now(); paintTok(); } catch (e) { const s = $('#jdTokSub'); if (s) s.textContent = e.message; }
  }
  function paintTok() { const t = J.tok; if (!t || !$('#jdTok')) return; $('#jdTok').textContent = t.token; $('#jdTokSub').textContent = t.intervalMenit ? `Refresh otomatis tiap ${t.intervalMenit} menit` : 'Token tetap (tidak berganti otomatis)'; tickTok(); }
  function tickTok() {
    const t = J.tok, cd = $('#jdCd'); if (!t || !cd) return;
    if (!t.intervalMenit) { cd.textContent = '∞'; return; }
    const sisa = t.sisaDetik - Math.floor((Date.now() - J.tokAt) / 1000);
    cd.textContent = sisa > 0 ? UI.count(sisa * 1000) : '00:00';
    if (sisa <= -1 && Date.now() - J.tokAt > 2000) loadTok();
  }
  UI.act.jdCopy = async () => { try { await navigator.clipboard.writeText(J.tok.token); UI.toast('Token disalin', 'ok'); } catch (e) { UI.toast('Salin manual: ' + J.tok.token); } };
  UI.act.jdRefresh = async (b) => {
    if (!await UI.confirm({ title: 'Perbarui token sekarang?', msg: 'Token lama langsung tidak berlaku. Peserta yang sedang mengerjakan tidak terpengaruh.', ok: 'Perbarui' })) return;
    UI.busy(b, async () => { try { J.tok = await API.call('token.refresh', { id: J.cur.id }, { retry: false }); J.tokAt = Date.now(); paintTok(); UI.toast('Token diperbarui', 'ok'); } catch (e) { UI.toast(e.message, 'err'); } });
  };
  UI.act.jdSave = (b) => UI.busy(b, async () => {
    const v = (id) => $('#' + id).value, c = (id) => $('#' + id).checked, ti = v('fTI');
    const exam = { id: J.cur.id || undefined, judul: v('fJudul'), kode: v('fKode'), mapel: v('fMapel'), kelas: v('fKelas'), tahun: v('fTahun'), periode: v('fPeriode'), mulai: UI.fromLocal(v('fMulai')), selesai: UI.fromLocal(v('fSelesai')), durasi: Number(v('fDurasi')), batas: Number(v('fBatas')), kkm: Number(v('fKkm')), tokenInterval: ti === '' ? null : Number(ti), acakSoal: c('fAcakS'), acakOpsi: c('fAcakO'), fullscreen: c('fFs'), multilayar: c('fMl'), tampilHasil: c('fHasil'), aktif: c('fAktif') };
    try {
      const r = await API.call('exam.save', { exam }, { retry: false });
      S.exams = r.exams; API.store('exams', { exams: r.exams }); J.id = r.id; J.draft = null; drawJd(); UI.toast('Jadwal tersimpan', 'ok');
    } catch (e) { UI.toast(e.message, 'err'); }
  });
  UI.act.jdDel = async () => {
    if (!await UI.confirm({ title: 'Hapus jadwal', html: `Hapus <b>${esc(J.cur.judul)}</b> beserta seluruh soalnya? Jika sudah ada jawaban peserta, Anda akan diminta konfirmasi tambahan.`, ok: 'Hapus', danger: true })) return;
    const go = async (paksa) => {
      try { const r = await API.call('exam.delete', { id: J.cur.id, paksa }, { retry: false }); S.exams = r.exams; API.store('exams', { exams: r.exams }); J.id = (S.exams[0] || {}).id; drawJd(); UI.toast('Jadwal dihapus', 'ok'); }
      catch (e) { if (e.code === 'KONFIRMASI' && await UI.confirm({ title: 'Hapus beserta jawaban peserta?', msg: e.message, ok: 'Hapus semuanya', danger: true })) go(true); else if (e.code !== 'KONFIRMASI') UI.toast(e.message, 'err'); }
    };
    go(false);
  };

  // =====================================================================
  // PESERTA / PENGGUNA
  // =====================================================================
  const U1 = { q: '', role: '*', kelas: '*', page: 1, size: 10, fixed: null, total: 0, rows: [] };
  function usersView(el, fixedRole) {
    const g = S.gen; U1.fixed = fixedRole; if (fixedRole) U1.role = fixedRole;
    const kelasOpts = (S.kelas || []).map((k) => `<option ${U1.kelas === k ? 'selected' : ''}>${esc(k)}</option>`).join('');
    el.innerHTML = `<div class="card"><div class="row sp wrap mb"><div><h3 style="margin:0">Daftar Pengguna <span class="badge b-info" id="usTot">…</span></h3><small class="muted">Kelola akun beserta status sesi aktif.</small></div><div class="row wrap"><button class="btn" data-act="usImport">${ico('upload_file')} Import CSV</button><button class="btn pri" data-act="usNew">${ico('person_add')} Tambah Pengguna</button></div></div>
      <div class="filters"><div class="srch">${ico('search')}<input class="inp" placeholder="Cari nama atau NISN/username…" data-in="input:usQ" value="${esc(U1.q)}"></div>
      ${fixedRole ? '' : `<select class="sel" data-in="usRole"><option value="*">Semua Peran</option>${['Admin', 'Guru', 'Pengawas', 'Siswa'].map((r) => `<option ${U1.role === r ? 'selected' : ''}>${r}</option>`).join('')}</select>`}
      <select class="sel" data-in="usKelas"><option value="*">Semua Kelas</option>${kelasOpts}</select></div><div id="usBody">${UI.skel(4)}</div></div>`;
    loadUsers(g);
  }
  async function loadUsers(g) {
    try {
      const d = await API.call('users.list', { q: U1.q, role: U1.role, kelas: U1.kelas, page: U1.page, size: U1.size });
      if (g !== undefined && stale(g)) return;
      U1.total = d.total; U1.rows = d.rows; drawUsers();
    } catch (e) { const b = $('#usBody'); if (b) fail(b, e); }
  }
  UI.inp.usQ = UI.debounce((t) => { U1.q = t.value; U1.page = 1; loadUsers(); }, 250);
  UI.inp.usRole = (t) => { U1.role = t.value; U1.page = 1; loadUsers(); };
  UI.inp.usKelas = (t) => { U1.kelas = t.value; U1.page = 1; loadUsers(); };
  function drawUsers() {
    const el = $('#usBody'); if (!el) return;
    $('#usTot').textContent = nf(U1.total, 0) + ' akun';
    const pages = Math.max(1, Math.ceil(U1.total / U1.size));
    const sesi = { online: '<span class="badge b-ok">Aktif</span>', idle: '<span class="badge b-warn">Sesi tersimpan</span>', off: '<span class="badge b-mute">Tidak aktif</span>' };
    el.innerHTML = U1.rows.length ? `<div class="tw"><table class="t"><thead><tr><th>Pengguna</th><th>Peran</th><th>Kelas</th><th>Sesi</th><th>Aksi</th></tr></thead><tbody>${U1.rows.map((u) => `<tr><td><div class="row"><div class="av">${esc(UI.initials(u.nama))}</div><div><b>${esc(u.nama)}</b>${u.aktif ? '' : ' <span class="badge b-bad">Nonaktif</span>'}<br><small class="muted">${esc(u.username)}</small></div></div></td><td><span class="badge b-info">${u.role}</span></td><td>${esc(u.kelas || '—')}</td><td>${sesi[u.sesi]}</td>
      <td class="nowrap"><button class="btn sm icon" title="Edit" data-act="usEdit" data-id="${u.id}">${ico('edit')}</button> <button class="btn sm icon" title="Reset kata sandi" data-act="usPw" data-id="${u.id}">${ico('key')}</button> <button class="btn sm icon" title="Reset sesi login" data-act="usSes" data-id="${u.id}">${ico('sync_lock')}</button> <button class="btn sm icon" title="Hapus" data-act="usDel" data-id="${u.id}">${ico('person_off')}</button></td></tr>`).join('')}</tbody></table></div>
      <div class="pager"><span>Menampilkan ${(U1.page - 1) * U1.size + 1}–${Math.min(U1.page * U1.size, U1.total)} dari ${nf(U1.total, 0)} pengguna</span><div class="row" style="gap:4px"><button class="btn sm" data-act="usPg" data-p="${U1.page - 1}" ${U1.page <= 1 ? 'disabled' : ''}>Sebelumnya</button>${pageBtns(U1.page, pages)}<button class="btn sm" data-act="usPg" data-p="${U1.page + 1}" ${U1.page >= pages ? 'disabled' : ''}>Berikutnya</button></div></div>` : UI.empty('person_search', 'Tidak ada pengguna yang cocok.');
  }
  function pageBtns(p, n) { const s = new Set([1, n, p - 1, p, p + 1]); return [...s].filter((x) => x >= 1 && x <= n).sort((a, b) => a - b).map((x) => `<button class="btn sm ${x === p ? 'on' : ''}" data-act="usPg" data-p="${x}">${x}</button>`).join(''); }
  UI.act.usPg = (b) => { U1.page = Number(b.dataset.p); loadUsers(); };
  const urow = (id) => U1.rows.find((u) => u.id === id);
  function userForm(u) {
    const m = UI.modal({
      title: u ? 'Edit Pengguna' : 'Tambah Pengguna',
      body: `<div class="fld"><label>Nama lengkap</label><input class="inp" id="uNama" value="${esc(u ? u.nama : '')}"></div><div class="grid2"><div class="fld"><label>Username / NISN</label><input class="inp" id="uUser" value="${esc(u ? u.username : '')}" autocomplete="off"></div>
      <div class="fld"><label>Peran</label><select class="sel" id="uRole">${['Siswa', 'Guru', 'Pengawas', 'Admin'].map((r) => `<option ${u && u.role === r ? 'selected' : ''}>${r}</option>`).join('')}</select></div></div>
      <div class="grid2"><div class="fld"><label>Kelas (untuk siswa)</label><input class="inp" id="uKelas" value="${esc(u ? u.kelas : '')}" list="uKl"><datalist id="uKl">${(S.kelas || []).map((k) => `<option value="${esc(k)}">`).join('')}</datalist></div>
      <div class="fld"><label>Kata sandi ${u ? '(kosongkan jika tidak diubah)' : '(kosong = NISN untuk siswa, acak untuk staf)'}</label><input class="inp" id="uPw" type="text" autocomplete="new-password"></div></div>
      <label class="row" style="gap:10px"><span class="sw"><input type="checkbox" id="uAktif" ${!u || u.aktif ? 'checked' : ''}><i></i></span> Akun aktif</label>`,
      footer: '<button class="btn" data-close>Batal</button><button class="btn pri" id="uSave">Simpan</button>'
    });
    m.$('#uSave').onclick = (e) => UI.busy(e.currentTarget, async () => {
      try {
        const r = await API.call('users.save', { user: { id: u ? u.id : undefined, nama: m.$('#uNama').value, username: m.$('#uUser').value, role: m.$('#uRole').value, kelas: m.$('#uKelas').value, password: m.$('#uPw').value, aktif: m.$('#uAktif').checked } }, { retry: false });
        m.close(); loadUsers(); API.call('kelas.list').then((k) => { S.kelas = k.kelas; }).catch(() => { });
        if (r.sandi) sandiBox('Akun dibuat', r.sandi); else UI.toast('Pengguna disimpan', 'ok');
      } catch (er) { UI.toast(er.message, 'err'); }
    });
  }
  function sandiBox(title, sandi) {
    UI.modal({ title, body: `<p>Kata sandi awal (catat atau berikan ke pengguna — tidak akan ditampilkan lagi):</p><div class="tokbox" style="font-size:22px;letter-spacing:.05em;user-select:all">${esc(sandi)}</div>`, footer: '<button class="btn pri" data-close>Selesai</button>' });
  }
  UI.act.usNew = () => userForm(null);
  UI.act.usEdit = (b) => userForm(urow(b.dataset.id));
  UI.act.usPw = async (b) => {
    const u = urow(b.dataset.id);
    if (!await UI.confirm({ title: 'Reset kata sandi', html: `Buat kata sandi baru untuk <b>${esc(u.nama)}</b>? Sesi login yang aktif akan diputus.`, ok: 'Reset' })) return;
    try { const r = await API.call('users.resetSandi', { id: u.id }, { retry: false }); sandiBox('Kata sandi baru', r.sandi); loadUsers(); } catch (e) { UI.toast(e.message, 'err'); }
  };
  UI.act.usSes = async (b) => { try { await API.call('users.resetSesi', { id: b.dataset.id }, { retry: false }); UI.toast('Sesi login direset', 'ok'); loadUsers(); } catch (e) { UI.toast(e.message, 'err'); } };
  UI.act.usDel = async (b) => {
    const u = urow(b.dataset.id);
    if (!await UI.confirm({ title: 'Hapus pengguna', html: `Hapus akun <b>${esc(u.nama)}</b>? Riwayat jawaban yang sudah tersimpan tidak ikut terhapus.`, ok: 'Hapus', danger: true })) return;
    try { await API.call('users.delete', { id: u.id }, { retry: false }); UI.toast('Pengguna dihapus', 'ok'); loadUsers(); } catch (e) { UI.toast(e.message, 'err'); }
  };
  UI.act.usImport = () => {
    const m = UI.modal({
      title: 'Import pengguna', size: 'lg',
      body: `<div class="note info mb">${ico('info')}<div>Kolom: <code>username, nama, kelas, role, password</code>. Role kosong = Siswa; password kosong = NISN (siswa) atau acak. Akun yang sudah ada diperbarui (nama, kelas, peran). Diproses bertahap 40 akun per langkah.</div></div>
      <div class="row wrap mb"><button class="btn" id="ipTpl">${ico('description')} Unduh template</button><input type="file" id="ipFile" accept=".csv,.xlsx,.xls" class="inp" style="max-width:340px"></div><div id="ipRes"></div>`,
      footer: '<button class="btn" data-close>Tutup</button><button class="btn pri" id="ipGo" disabled>Import</button>'
    });
    let rows = [];
    m.$('#ipTpl').onclick = () => UI.download('template-pengguna.csv', UI.toCSV([['username', 'nama', 'kelas', 'role', 'password'], ['0064829201', 'Contoh Siswa', 'XII IPA 1', 'Siswa', ''], ['guru.baru', 'Contoh Guru', '', 'Guru', 'Rahasia123']]), 'text/csv');
    m.$('#ipFile').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const t = await UI.readTable(f); const h = t[0].map((x) => String(x).trim().toLowerCase());
        if (!h.includes('username') || !h.includes('nama')) throw new Error('Kolom "username" dan "nama" wajib ada di baris pertama.');
        rows = t.slice(1).map((r, i) => { const o = { _baris: i + 2 }; h.forEach((k, c) => { o[k] = r[c] === undefined ? '' : String(r[c]).trim(); }); return o; });
        m.$('#ipRes').innerHTML = `<div class="note ok">${ico('check_circle')}<div><b>${rows.length}</b> baris terbaca. Klik Import untuk memproses.</div></div>`;
        m.$('#ipGo').disabled = !rows.length;
      } catch (er) { m.$('#ipRes').innerHTML = `<div class="note err">${esc(er.message)}</div>`; }
    };
    m.$('#ipGo').onclick = (e) => UI.busy(e.currentTarget, async () => {
      const out = m.$('#ipRes'); let tambah = 0, ubah = 0; const gagal = [];
      try {
        for (let i = 0; i < rows.length; i += 40) {
          out.innerHTML = `<div class="note info">${ico('hourglass_top')}<div>Memproses ${Math.min(i + 40, rows.length)} / ${rows.length}…</div></div><div class="prog mt"><i style="width:${Math.round(i / rows.length * 100)}%"></i></div>`;
          const r = await API.call('users.import', { rows: rows.slice(i, i + 40) }, { retry: false, timeout: 90000 });
          tambah += r.tambah; ubah += r.ubah; gagal.push(...r.gagal);
        }
        out.innerHTML = `<div class="note ${gagal.length ? 'warn' : 'ok'}">${ico('task_alt')}<div>Selesai: <b>${tambah}</b> ditambahkan, <b>${ubah}</b> diperbarui, <b>${gagal.length}</b> gagal.${gagal.length ? '<br>' + gagal.slice(0, 15).map((g) => `Baris ${g.baris}: ${esc(g.alasan)}`).join('<br>') : ''}</div></div>`;
        m.$('#ipGo').disabled = true; loadUsers(); API.call('kelas.list').then((k) => { S.kelas = k.kelas; }).catch(() => { });
      } catch (er) { out.innerHTML = `<div class="note err">${esc(er.message)}</div>`; }
    });
  };
  V.peserta = (arg, el) => { S.arg = arg; S.head('Peserta', 'Akun siswa dan status sesi', ''); U1.page = 1; U1.role = 'Siswa'; usersView(el, 'Siswa'); return null; };

  // =====================================================================
  // PENGATURAN
  // =====================================================================
  const P = { tab: 'pengguna' };
  V.pengaturan = (arg, el) => {
    const g = S.gen; S.arg = arg;
    S.head('Pengaturan & Manajemen Pengguna', 'Hak akses, kebijakan keamanan ujian, AI proctoring, dan penyimpanan', '');
    el.innerHTML = `<div class="tabs" id="pgTabs"></div><div id="pgBody"></div>`;
    drawPg(g);
    return null;
  };
  UI.act.pgTab = (b) => { P.tab = b.dataset.t; drawPg(S.gen); };
  function drawPg(g) {
    $('#pgTabs').innerHTML = [['pengguna', 'Pengguna', 'group'], ['keamanan', 'Keamanan', 'security'], ['umum', 'Umum', 'tune'], ['sistem', 'Penyimpanan & Sistem', 'storage']].map((t) => `<button class="${P.tab === t[0] ? 'on' : ''}" data-act="pgTab" data-t="${t[0]}">${ico(t[2])} ${t[1]}</button>`).join('');
    const body = $('#pgBody');
    if (P.tab === 'pengguna') { U1.page = 1; U1.role = '*'; usersView(body, null); return; }
    body.innerHTML = UI.skel(3);
    API.swr('set', 'set.get', {}, (d) => { if (!stale(g) && P.tab !== 'pengguna') formPg(body, d); }).catch((e) => { if (!stale(g)) fail(body, e); });
  }
  function formPg(body, d) {
    const v = d.set, t = P.tab;
    const num = (k, l, min, max) => `<div class="fld"><label>${l}</label><input class="inp" type="number" data-set="${k}" min="${min}" max="${max}" value="${esc(v[k])}"><small class="muted">${esc(d.ket[k] || '')}</small></div>`;
    const sw = (k, l, note) => `<div style="padding:10px 0;border-bottom:1px solid var(--line)"><div class="row sp"><span><b>${l}</b><br><small class="muted">${note}</small></span><label class="sw"><input type="checkbox" data-setb="${k}" ${v[k] === 'true' ? 'checked' : ''}><i></i></label></div></div>`;
    if (t === 'keamanan') body.innerHTML = `<div class="card"><h3>${ico('security')} Keamanan Ujian</h3><div class="grid2">${num('BATAS_PERINGATAN', 'Batas peringatan pelanggaran (bawaan)', 1, 20)}<div class="fld"><label>Tindakan saat batas terlewati</label><select class="sel" data-set="AKSI_BATAS"><option value="submit" ${v.AKSI_BATAS === 'submit' ? 'selected' : ''}>Kumpulkan otomatis (auto-submit)</option><option value="kunci" ${v.AKSI_BATAS === 'kunci' ? 'selected' : ''}>Kunci sesi (perlu dibuka pengawas)</option></select></div>
      ${num('TOKEN_INTERVAL_MENIT', 'Token dinamis berganti tiap (menit, 0 = tetap)', 0, 120)}${num('SYNC_DETIK', 'Sinkronisasi jawaban tiap (detik)', 20, 600)}${num('HEARTBEAT_DETIK', 'Denyut koneksi saat diam (detik)', 30, 900)}${num('LOGIN_GAGAL_MAKS', 'Maks. login gagal sebelum dikunci', 3, 20)}${num('LOGIN_KUNCI_MENIT', 'Lama penguncian login (menit)', 1, 120)}${num('RETENSI_BUKTI_HARI', 'Retensi foto bukti (hari)', 1, 365)}</div>
      ${sw('AI_PROCTORING', 'Foto bukti dari kamera saat pelanggaran', 'Data wajah adalah data pribadi: wajib persetujuan eksplisit peserta, retensi singkat, akses terbatas Admin, dan kajian UU PDP.')}${sw('SEB_WAJIB', 'Wajibkan Safe Exam Browser', 'Hanya untuk ujian berisiko tinggi (peserta harus memakai SEB).')}
      <div class="note warn mt">${ico('info')}<div>Pencegahan kecurangan di browser bersifat mengurangi risiko, bukan menghilangkannya. Sistem ini adalah pertahanan berlapis, bukan satu kontrol tunggal.</div></div><div class="row mt" style="justify-content:flex-end"><button class="btn pri" data-act="pgSave">${ico('save')} Simpan Perubahan</button></div></div>`;
    if (t === 'umum') body.innerHTML = `<div class="card"><h3>${ico('tune')} Pengaturan Umum</h3><div class="grid2"><div class="fld"><label>Nama lembaga</label><input class="inp" data-set="NAMA_SEKOLAH" value="${esc(v.NAMA_SEKOLAH)}"></div><div class="fld"><label>Tahun ajaran aktif</label><input class="inp" data-set="TAHUN_AJARAN" value="${esc(v.TAHUN_AJARAN)}"></div><div class="fld"><label>Periode aktif</label><input class="inp" data-set="PERIODE" value="${esc(v.PERIODE)}"></div>${num('KKM_DEFAULT', 'KKM bawaan', 0, 100)}</div><div class="row mt" style="justify-content:flex-end"><button class="btn pri" data-act="pgSave">${ico('save')} Simpan Perubahan</button></div></div>`;
    if (t === 'sistem') body.innerHTML = `<div class="card"><h3>${ico('storage')} Penyimpanan & Sistem</h3>
      <div class="kv"><span>Versi aplikasi</span><b>${esc(d.info.versi)}</b></div><div class="kv"><span>Database (Google Sheets)</span>${d.info.spreadsheet ? `<a href="${esc(d.info.spreadsheet)}" target="_blank" rel="noopener">Buka spreadsheet</a>` : '—'}</div>
      <div class="kv"><span>Folder Drive utama</span>${d.info.folder ? `<a href="${esc(d.info.folder)}" target="_blank" rel="noopener">Buka folder</a>` : '—'}</div><div class="kv"><span>Rahasia sesi (tersamar)</span><code>${esc(d.info.rahasiaSesi)}</code></div>
      <div class="kv"><span>Waktu respons server terakhir</span><b>${API.lastMs} ms</b></div>
      <div class="note info mt">${ico('lock')}<div>Rahasia (kunci sesi, sandi darurat) tersimpan di Script Properties dan tidak pernah dikirim ke browser. Folder <b>Proctoring</b> tidak dibagikan: hanya pemilik Drive (Admin) yang dapat membukanya.</div></div></div>`;
  }
  UI.act.pgSave = (b) => UI.busy(b, async () => {
    const set = {};
    UI.$$('#pgBody [data-set]').forEach((i) => { set[i.dataset.set] = i.value; });
    UI.$$('#pgBody [data-setb]').forEach((i) => { set[i.dataset.setb] = i.checked ? 'true' : 'false'; });
    try { const d = await API.call('set.save', { set }, { retry: false }); API.store('set', d); Object.assign(S.set, set); UI.toast('Pengaturan disimpan', 'ok'); } catch (e) { UI.toast(e.message, 'err'); }
  });
})();
