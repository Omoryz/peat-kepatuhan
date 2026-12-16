// main.js — menghubungkan data, ringkasan, grafik, dan tabel (Tahap 1 / W1).

import { VARS, THRESHOLD_WT, parseCsv, countMissing, gapRuns, fmt } from './data.js';
import { renderChart } from './chart.js';
import { METHODS, imputeLinear, imputeMovingAverage } from './impute.js';
import { CANDIDATES, backtest } from './forecast.js';
import { violationRuns, describeRun } from './compliance.js';
import { CLASSES, DEPTH_CUTS, RAIN7_MAX, classify, depthBelow, percentile } from './risk.js';
import { evaluateOnce, evaluateMany } from './evaluate.js';

const $ = (sel) => document.querySelector(sel);

let rows = [];
let seed = 42; // seed awal tetap agar angka di README sama dengan di aplikasi
let current = VARS[0];
let analysis = null; // deret terisi (imputasi) + hasil uji mundur, dipakai Tahap 4
let fcKey = null; // mulai dari muka air tanah, inti konsep kepatuhan

function renderSummary() {
  const totalMissing = VARS.reduce((n, v) => n + countMissing(rows, v.key), 0);
  const wtGaps = gapRuns(rows, 'wt');
  $('#summary').innerHTML = `
    <div><dt>Pengamatan harian</dt><dd>${rows.length}</dd></div>
    <div><dt>Sel data kosong</dt><dd>${totalMissing}</dd></div>
    <div><dt>Hari kosong muka air</dt><dd>${countMissing(rows, 'wt')}${
      wtGaps.length ? ` <small>(hari ${wtGaps.map((g) => (g.end > g.start ? g.start + '–' + g.end : g.start)).join(', ')})</small>` : ''
    }</dd></div>`;
}

function renderTabs() {
  $('#tabs').innerHTML = VARS.map(
    (v) =>
      `<button type="button" data-key="${v.key}" aria-pressed="${v.key === current.key}">${v.label}</button>`,
  ).join('');
}

// Menghitung hasil tiap metode untuk variabel yang sedang dipilih
function imputations() {
  const vals = rows.map((r) => r[current.key]);
  const opt = { window: Number($('#ma-window').value) };
  return METHODS.map((m) => ({ name: m.name, color: m.color, values: m.run(vals, opt) }));
}

function drawChart() {
  const host = $('#chart');
  const missing = countMissing(rows, current.key);
  const overlays = missing && $('#show-imp').checked ? imputations() : [];
  renderChart(host, rows, current, { threshold: current.key === 'wt' ? THRESHOLD_WT : null, overlays });
  $('#legend').innerHTML =
    `<li><i style="border-color:var(--water)"></i>Data asli</li>` +
    overlays.map((o) => `<li><i class="dash" style="border-color:${o.color}"></i>${o.name}</li>`).join('');
  renderImputeTable();
  $('#chart-note').textContent =
    `${current.label}: ${missing} dari ${rows.length} hari kosong` +
    (current.key === 'wt' ? '. Rona merah menandai muka air di bawah ambang −0,4 m.' : '.') +
    (missing ? ' Pita kuning menandai hari tanpa data; garis putus-putus berwarna adalah hasil imputasi.' : '');
}

function renderImputeTable() {
  const missingRows = rows.map((r, i) => ({ r, i })).filter(({ r }) => r[current.key] === null);
  if (!missingRows.length) {
    $('#imp-explain').textContent = `${current.label} tidak punya hari kosong, sehingga tidak ada yang diimputasi.`;
    $('#imp-table').innerHTML = '';
    return;
  }
  const w = Number($('#ma-window').value);
  $('#imp-explain').textContent =
    `Interpolasi linier menarik garis lurus antara nilai asli sebelum dan sesudah kekosongan. ` +
    `Rata-rata bergerak mengisi dengan rata-rata nilai asli dalam ±${w} hari. Kedua metode ditampilkan agar bisa dibandingkan.`;
  const res = imputations();
  $('#imp-table').innerHTML =
    `<thead><tr><th scope="col">Hari</th>${res.map((o) => `<th scope="col">${o.name}</th>`).join('')}</tr></thead><tbody>` +
    missingRows
      .map(({ r, i }) => `<tr><th scope="row">${r.day}</th>${res.map((o) => `<td>${fmt(o.values[i], current.digits)}</td>`).join('')}</tr>`)
      .join('') +
    `</tbody>`;
}

function renderEval() {
  const w = Number($('#ma-window').value);
  $('#seed-val').textContent = seed;
  $('#eval-explain').textContent =
    `Untuk tiap variabel, sekitar 10% nilai yang diketahui disembunyikan secara acak, lalu diimputasi (rata-rata bergerak ±${w} hari), ` +
    `dan hasilnya dibandingkan dengan nilai aslinya. RMSE memakai satuan data; MAPE dalam persen.`;

  const best = (a, b) => (a < b ? 0 : 1); // indeks metode dengan RMSE lebih kecil
  const single = VARS.map((v) => ({ v, ...evaluateOnce(rows.map((r) => r[v.key]), { seed, window: w }) }));
  const maxRmse = (e) => Math.max(...e.result.map((r) => r.rmse));
  const mapeCell = (x, cls) => (x === null ? `<td class="muted" title="MAPE tidak terdefinisi bila ada nilai aktual 0">n/a</td>` : `<td class="${cls}">${fmt(x, 2)}%</td>`);

  $('#eval-table').innerHTML =
    `<thead><tr><th scope="col">Variabel</th><th scope="col">Linier RMSE</th><th scope="col">Linier MAPE</th><th scope="col">Rata² bergerak RMSE</th><th scope="col">Rata² bergerak MAPE</th><th scope="col">Terbaik (RMSE)</th></tr></thead><tbody>` +
    single
      .map((e) => {
        const [a, b] = e.result;
        const bi = best(a.rmse, b.rmse);
        const mx = maxRmse(e);
        const rm = (r, i) =>
          `<td class="${bi === i ? 'best' : ''}">${fmt(r.rmse, e.v.digits + 1)}<span class="bar" style="width:${(r.rmse / mx) * 100}%;background:${METHODS[i].color}"></span></td>`;
        return `<tr><th scope="row">${e.v.label}</th>${rm(a, 0)}${mapeCell(a.mape, '')}${rm(b, 1)}${mapeCell(b.mape, '')}<td>${e.result[bi].name}</td></tr>`;
      })
      .join('') +
    `</tbody>`;
  const wtE = single[0];
  $('#eval-verdict').textContent =
    `${wtE.hiddenCount} nilai disembunyikan per variabel. MAPE untuk curah hujan tidak dihitung karena banyak hari bernilai 0 (pembagi nol); gunakan RMSE.`;

  const many = VARS.map((v) => ({ v, res: evaluateMany(rows.map((r) => r[v.key]), { window: w }) }));
  $('#eval-many').innerHTML =
    `<thead><tr><th scope="col">Variabel</th><th scope="col">Linier</th><th scope="col">Rata² bergerak</th><th scope="col">Terbaik</th></tr></thead><tbody>` +
    many
      .map(({ v, res }) => {
        const bi = best(res[0].rmse, res[1].rmse);
        return `<tr><th scope="row">${v.label}</th>${res.map((r, i) => `<td class="${bi === i ? 'best' : ''}">${fmt(r.rmse, v.digits + 1)}</td>`).join('')}<td>${res[bi].name}</td></tr>`;
      })
      .join('') +
    `</tbody>`;
  $('#eval-many-note').textContent =
    `RMSE rata-rata dari 200 pengacakan (seed 1000–1199). Satu kali pengacakan bisa kebetulan menguntungkan satu metode, jadi rata-rata ini lebih dapat dipercaya untuk memilih metode terbaik.`;
}

// Deret yang dipakai analisis risiko: muka air & kelembapan tanah (linier), curah hujan (rata-rata bergerak ±2),
// sesuai metode terbaik pada evaluasi Tahap 3.
function prepareAnalysis() {
  const wt = imputeLinear(rows.map((r) => r.wt));
  const sm = imputeLinear(rows.map((r) => r.sm));
  const rf = imputeMovingAverage(rows.map((r) => r.rf), 2);
  const bt = CANDIDATES.map((c) => ({ ...c, ...backtest(wt, c.run) }));
  const best = bt.reduce((a, b) => (b.overall < a.overall ? b : a));
  analysis = { wt, sm, rf, bt, best, smLimit: percentile(sm, 0.25) };
  fcKey = best.key;
}

// Faktor pengering pada indeks i: kelembapan tanah (rata-rata 3 hari) rendah DAN hujan 7 hari ≈ 0
function isDry(i) {
  const smWin = analysis.sm.slice(Math.max(0, i - 2), i + 1);
  const sm3 = smWin.reduce((a, b) => a + b, 0) / smWin.length;
  const rain7 = analysis.rf.slice(Math.max(0, i - 6), i + 1).reduce((a, b) => a + b, 0);
  return { dry: sm3 < analysis.smLimit && rain7 <= RAIN7_MAX, sm3, rain7 };
}

const badge = (c) => `<span class="badge" style="background:${CLASSES[c].color}">${CLASSES[c].name}</span>`;

function renderRisk() {
  const last = rows.length - 1;
  const lastDay = rows[last].day;
  const wtNow = analysis.wt[last];
  const dryInfo = isDry(last);
  const now = classify(wtNow, dryInfo.dry);
  const d = depthBelow(wtNow);

  $('#status').style.borderLeftColor = CLASSES[now.cls].color;
  $('#status').innerHTML =
    `<p class="big">Hari ${lastDay}: risiko ${badge(now.cls)}</p>` +
    `<p>Muka air tanah ${fmt(wtNow, 3)} m, ${d > 0 ? `${fmt(d, 3)} m di bawah` : `${fmt(-d, 3)} m di atas`} ambang −0,4 m.` +
    (now.upgraded ? ' Kelas dinaikkan satu tingkat karena tanah kering dan tanpa hujan.' : '') + `</p>` +
    `<p><strong>Tindakan:</strong> ${CLASSES[now.cls].action}</p>`;

  // Proyeksi
  const cand = analysis.bt.find((c) => c.key === fcKey);
  const fc = cand.run(analysis.wt, 4).map((value, k) => ({ day: lastDay + k + 1, value }));
  const recent = rows.map((r, i) => ({ ...r, wt: analysis.wt[i] })).slice(-45);
  const bands = [
    { name: 'Rendah', lo: -0.5, hi: 10, color: CLASSES[0].color },
    { name: 'Sedang', lo: -0.7, hi: -0.5, color: CLASSES[1].color },
    { name: 'Tinggi', lo: -0.9, hi: -0.7, color: CLASSES[2].color },
    { name: 'Ekstrem', lo: -10, hi: -0.9, color: CLASSES[3].color },
  ];
  renderChart($('#fc-chart'), recent, VARS[0], { threshold: THRESHOLD_WT, forecast: fc, bands });
  $('#fc-note').textContent =
    `Garis penuh: 45 hari terakhir. Lingkaran putus-putus: proyeksi ${cand.name.toLowerCase()}. Warna latar menunjukkan kelas risiko menurut kedalaman muka air.`;

  $('#fc-table').innerHTML =
    `<thead><tr><th scope="col">Hari</th><th scope="col">Muka air (m)</th><th scope="col">Di bawah ambang (m)</th><th scope="col">Kelas</th></tr></thead><tbody>` +
    fc
      .map((f) => {
        const c = classify(f.value, dryInfo.dry);
        return `<tr><th scope="row">${f.day}</th><td>${fmt(f.value, 3)}</td><td>${fmt(depthBelow(f.value), 3)}</td><td>${badge(c.cls)}</td></tr>`;
      })
      .join('') +
    `</tbody>`;

  // Metode proyeksi + uji mundur
  $('#fc-method').innerHTML = analysis.bt
    .map((c) => `<option value="${c.key}" ${c.key === fcKey ? 'selected' : ''}>${c.name}${c.key === analysis.best.key ? ' (terbaik)' : ''}</option>`)
    .join('');
  const lin14 = analysis.bt.find((c) => c.key === 'lin14');
  $('#fc-why').textContent =
    `Setiap metode diuji mundur: berpura-pura berada di hari ke-t, meramal 4 hari, lalu membandingkan dengan kenyataan, untuk semua t sejak hari 30 (${analysis.best.n} percobaan). ` +
    `${analysis.best.name} paling akurat (RMSE rata-rata ${fmt(analysis.best.overall, 3)} m) dan mengalahkan regresi linier 14 hari (${fmt(lin14.overall, 3)} m). ` +
    `Muka air di data ini punya lonjakan sesaat, sehingga garis tren mudah salah arah, sedangkan metode yang bertumpu pada nilai terbaru lebih stabil. Akibatnya proyeksinya datar.`;
  $('#bt-table').innerHTML =
    `<thead><tr><th scope="col" class="wrap">Metode</th><th scope="col">RMSE h=1</th><th scope="col">RMSE h=4</th><th scope="col">Rata-rata</th></tr></thead><tbody>` +
    analysis.bt
      .map((c) => `<tr class="${c.key === fcKey ? 'sel' : ''}"><th scope="row" class="wrap">${c.name}</th><td>${fmt(c.perH[0], 3)}</td><td>${fmt(c.perH[3], 3)}</td><td class="${c.key === analysis.best.key ? 'best' : ''}">${fmt(c.overall, 3)}</td></tr>`)
      .join('') +
    `</tbody>`;

  // Aturan
  $('#rules').innerHTML =
    `<thead><tr><th scope="col">Kelas</th><th scope="col" class="wrap">Aturan (d = kedalaman di bawah −0,4 m)</th><th scope="col" class="wrap">Tindakan</th></tr></thead><tbody>` +
    CLASSES.map((c, i) => `<tr><th scope="row">${badge(i)}</th><td class="wrap">${c.rule}</td><td class="wrap">${c.action}</td></tr>`).join('') +
    `</tbody>`;
  $('#rules-note').textContent =
    `Kelas dasar ditentukan dari muka air tanah (batas d: ${DEPTH_CUTS.map((x) => fmt(x, 1)).join(' / ')} m). ` +
    `Faktor pengering menaikkan kelas satu tingkat (maksimum Ekstrem) bila rata-rata kelembapan tanah 3 hari < ${fmt(analysis.smLimit, 1)} (persentil ke-25 data) dan total curah hujan 7 hari ≤ ${fmt(RAIN7_MAX, 2)}. ` +
    `Proyeksi mengasumsikan faktor pengering sama seperti hari terakhir. Batas kelas adalah aturan buatan sendiri untuk tugas ini, bukan standar resmi.`;
}

let kepLimit = THRESHOLD_WT;

// Kelas risiko tiap hari (dengan faktor pengering), dipakai pita dan laporan
function dailyClasses() {
  return rows.map((_, i) => classify(analysis.wt[i], isDry(i).dry).cls);
}

function reportText(cls, now, fc) {
  const n = rows.length;
  const below = analysis.wt.filter((v) => v < THRESHOLD_WT).length;
  const measured = rows.filter((r) => r.wt !== null).length;
  const belowMeasured = rows.filter((r) => r.wt !== null && r.wt < THRESHOLD_WT).length;
  const runs = violationRuns(analysis.wt, THRESHOLD_WT).map((r) => describeRun(rows, analysis.wt, r, THRESHOLD_WT));
  const longest = runs.reduce((a, b) => (b.days > a.days ? b : a), runs[0] || { days: 0 });
  const maxD = Math.max(...analysis.wt.map((v) => depthBelow(v)));
  const counts = CLASSES.map((c, k) => `${c.name} ${cls.filter((x) => x === k).length} hari`).join(', ');
  return [
    'LAPORAN KEPATUHAN MUKA AIR TANAH',
    `Lokasi data: lahan gambut Sabangau, Kalimantan Tengah (hari ${rows[0].day}–${rows[n - 1].day}, ${n} pengamatan harian)`,
    `Ambang acuan: muka air −0,4 m (PP No. 57 Tahun 2016)`,
    '',
    `Kepatuhan: muka air di bawah ambang pada ${below} dari ${n} hari (${fmt((below / n) * 100, 1)}%). ` +
      `Dari ${measured} hari yang terukur, ${belowMeasured} di bawah ambang (${fmt((belowMeasured / measured) * 100, 1)}%); sisanya ${n - measured} hari berasal dari imputasi.`,
    `Periode pelanggaran: ${runs.length}${runs.length ? `; terpanjang hari ${longest.startDay}–${longest.endDay} (${longest.days} hari)` : ''}.`,
    `Kedalaman pelanggaran maksimum: ${fmt(maxD, 3)} m di bawah ambang.`,
    `Sebaran kelas risiko: ${counts}.`,
    '',
    `Status hari ${rows[n - 1].day}: risiko ${CLASSES[now.cls].name}. Tindakan: ${CLASSES[now.cls].action}`,
    `Proyeksi 4 hari (${analysis.bt.find((c) => c.key === fcKey).name}): ${fc.map((f) => `hari ${f.day} ${fmt(f.value, 3)} m`).join('; ')}.`,
    '',
    'Catatan: aplikasi ini adalah proyek belajar dan bukan alat peringatan resmi. Data hilang diisi dengan imputasi; aturan kelas risiko dibuat sendiri.',
  ].join('\n');
}

function renderCompliance() {
  const n = rows.length;
  const cls = dailyClasses();
  const last = n - 1;
  const now = classify(analysis.wt[last], isDry(last).dry);
  const cand = analysis.bt.find((c) => c.key === fcKey);
  const fc = cand.run(analysis.wt, 4).map((value, k) => ({ day: rows[last].day + k + 1, value }));

  const below = analysis.wt.filter((v) => v < THRESHOLD_WT).length;
  const runs = violationRuns(analysis.wt, THRESHOLD_WT).map((r) => describeRun(rows, analysis.wt, r, THRESHOLD_WT));
  const maxD = Math.max(...analysis.wt.map((v) => depthBelow(v)));
  const longest = runs.reduce((a, b) => (b.days > a.days ? b : a), { days: 0 });
  $('#kep-stats').innerHTML = `
    <div><dt>Hari di bawah ambang</dt><dd>${below} <small>dari ${n} (${fmt((below / n) * 100, 1)}%)</small></dd></div>
    <div><dt>Periode pelanggaran</dt><dd>${runs.length}</dd></div>
    <div><dt>Periode terpanjang</dt><dd>${longest.days} <small>hari</small></dd></div>
    <div><dt>Pelanggaran terdalam</dt><dd>${fmt(maxD, 3)} <small>m di bawah</small></dd></div>`;

  // Pita harian: satu kotak per hari; bergaris = hasil imputasi
  $('#strip').innerHTML = rows
    .map((r, i) => `<i class="${r.wt === null ? 'imp' : ''}" style="background-color:${CLASSES[cls[i]].color}" title="Hari ${r.day}: ${CLASSES[cls[i]].name}, muka air ${fmt(analysis.wt[i], 3)} m${r.wt === null ? ' (imputasi)' : ''}"></i>`)
    .join('');
  $('#strip-legend').innerHTML =
    CLASSES.map((c, k) => `<li><i class="sq" style="background:${c.color}"></i>${c.name} (${cls.filter((x) => x === k).length} hari)</li>`).join('') +
    `<li>Kotak bergaris = hari hasil imputasi</li>`;

  // Tabel periode untuk batas yang dipilih
  const lim = kepLimit;
  const list = violationRuns(analysis.wt, lim).map((r) => describeRun(rows, analysis.wt, r, THRESHOLD_WT));
  $('#kep-table').innerHTML = list.length
    ? `<thead><tr><th scope="col">Periode</th><th scope="col">Hari</th><th scope="col">Durasi</th><th scope="col">Terdalam (m di bawah −0,4)</th><th scope="col">Hari imputasi</th></tr></thead><tbody>` +
      list
        .map((d, k) => `<tr><th scope="row">${k + 1}</th><td>${d.startDay === d.endDay ? d.startDay : `${d.startDay}–${d.endDay}`}</td><td>${d.days} hari</td><td>${fmt(d.maxDepth, 3)} (hari ${d.maxDay})</td><td>${d.imputed}</td></tr>`)
        .join('') +
      `</tbody>`
    : '';
  $('#kep-note').textContent = list.length
    ? `${list.length} periode saat muka air di bawah ${fmt(lim, 1)} m, total ${list.reduce((a, d) => a + d.days, 0)} hari. Kedalaman selalu diukur terhadap ambang regulasi −0,4 m.`
    : `Tidak ada periode di bawah ${fmt(lim, 1)} m.`;

  $('#report').textContent = reportText(cls, now, fc);
}

function renderTable() {
  const onlyGaps = $('#only-gaps').checked;
  const list = onlyGaps ? rows.filter((r) => VARS.some((v) => r[v.key] === null)) : rows;
  const head = `<tr><th scope="col">Hari</th>${VARS.map((v) => `<th scope="col">${v.label}${v.unit ? ` (${v.unit})` : ''}</th>`).join('')}</tr>`;
  const body = list
    .map(
      (r) =>
        `<tr><th scope="row">${r.day}</th>${VARS.map((v) =>
          r[v.key] === null ? `<td class="na">kosong</td>` : `<td>${fmt(r[v.key], v.digits)}</td>`,
        ).join('')}</tr>`,
    )
    .join('');
  $('#table').innerHTML = `<thead>${head}</thead><tbody>${body}</tbody>`;
  $('#table-count').textContent = `${list.length} baris`;
}

async function init() {
  try {
    const res = await fetch('data/sabangau.csv');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    rows = parseCsv(await res.text());
  } catch (err) {
    $('#chart').innerHTML = `<p class="error">Data gagal dimuat (${err.message}). Jalankan lewat server lokal, bukan membuka file langsung. Lihat README.</p>`;
    return;
  }
  renderSummary();
  renderTabs();
  drawChart();
  renderTable();
  renderEval();
  prepareAnalysis();
  renderRisk();
  renderCompliance();

  $('#kep-limit').addEventListener('change', (e) => {
    kepLimit = Number(e.target.value);
    renderCompliance();
  });
  $('#copy-report').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('#report').textContent);
      $('#copy-status').textContent = 'Laporan disalin.';
    } catch {
      $('#copy-status').textContent = 'Gagal menyalin otomatis; blok teks laporan lalu salin manual.';
    }
  });

  $('#tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-key]');
    if (!btn) return;
    current = VARS.find((v) => v.key === btn.dataset.key);
    renderTabs();
    drawChart();
  });
  $('#only-gaps').addEventListener('change', renderTable);
  $('#show-imp').addEventListener('change', drawChart);
  $('#ma-window').addEventListener('change', () => {
    drawChart();
    renderEval();
  });
  $('#fc-method').addEventListener('change', (e) => {
    fcKey = e.target.value;
    renderRisk();
    renderCompliance();
  });
  $('#reseed').addEventListener('click', () => {
    seed = Math.floor(Math.random() * 100000);
    renderEval();
  });

  // Gambar ulang grafik saat lebar layar berubah (rotasi ponsel, resize jendela)
  let w = $('#chart').clientWidth;
  new ResizeObserver(() => {
    const nw = $('#chart').clientWidth;
    if (nw !== w) {
      w = nw;
      drawChart();
      renderRisk();
    }
  }).observe($('#chart'));
}

init();
