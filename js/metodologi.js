// metodologi.js — mengisi angka kunci pada halaman Metodologi langsung dari data dan modul yang sama
// dengan aplikasi utama, sehingga angka di sini tidak pernah berbeda dari yang tampil di halaman utama.

import { VARS, THRESHOLD_WT, parseCsv, countMissing, fmt } from './data.js';
import { imputeLinear } from './impute.js';
import { evaluateOnce, evaluateMany } from './evaluate.js';
import { CANDIDATES, backtest } from './forecast.js';

const $ = (s) => document.querySelector(s);

try {
  const res = await fetch('data/sabangau.csv');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const rows = parseCsv(await res.text());
  const missing = VARS.reduce((n, v) => n + countMissing(rows, v.key), 0);
  const wtRaw = rows.map((r) => r.wt);
  const wt = imputeLinear(wtRaw);
  const below = wt.filter((v) => v < THRESHOLD_WT).length;

  $('#facts').innerHTML = `
    <div><dt>Pengamatan harian</dt><dd>${rows.length}</dd></div>
    <div><dt>Sel data kosong</dt><dd>${missing}</dd></div>
    <div><dt>Hari kosong muka air</dt><dd>${countMissing(rows, 'wt')}</dd></div>
    <div><dt>Hari di bawah −0,4 m</dt><dd>${below}</dd></div>`;

  const one = evaluateOnce(wtRaw, { seed: 42, window: 2 }).result;
  const many = evaluateMany(wtRaw, { window: 2 });
  const bt = CANDIDATES.map((c) => ({ ...c, ...backtest(wt, c.run) }));
  const best = bt.reduce((a, b) => (b.overall < a.overall ? b : a));
  const lin14 = bt.find((c) => c.key === 'lin14');
  $('#results').textContent =
    `Hasil pada data ini (muka air tanah): RMSE interpolasi linier ${fmt(one[0].rmse, 4)} m dan rata-rata bergerak ±2 hari ${fmt(one[1].rmse, 4)} m pada seed 42; ` +
    `rata-rata 200 ulangan ${fmt(many[0].rmse, 4)} m dan ${fmt(many[1].rmse, 4)} m, sehingga interpolasi linier dipakai untuk muka air. ` +
    `Pada uji mundur proyeksi, ${best.name.toLowerCase()} terbaik dengan RMSE ${fmt(best.overall, 3)} m, dibanding regresi linier 14 hari ${fmt(lin14.overall, 3)} m.`;
} catch (err) {
  $('#results').textContent = `Angka kunci gagal dimuat (${err.message}). Jalankan lewat server lokal.`;
}
