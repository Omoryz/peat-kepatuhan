// evaluate.js — mengukur seberapa akurat tiap metode imputasi (W3).
// Prinsip: nilai yang diketahui sengaja "disembunyikan", diimputasi, lalu dibandingkan
// dengan nilai aslinya. Karena jawabannya diketahui, error bisa dihitung.

import { METHODS } from './impute.js';

// Pembangkit acak dengan seed (mulberry32): seed sama -> urutan sama,
// sehingga angka di README dan di aplikasi selalu cocok.
export function mulberry32(seed) {
  let a = seed | 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pilih ~frac dari nilai yang diketahui secara acak (Fisher-Yates).
// Nilai diketahui pertama dan terakhir tidak disembunyikan, agar kedua metode
// selalu berupa interpolasi (bukan ekstrapolasi di ujung deret).
export function pickHidden(vals, frac, rand) {
  const known = [];
  vals.forEach((v, i) => v !== null && known.push(i));
  const candidates = known.slice(1, -1);
  const n = Math.round(known.length * frac);
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  return candidates.slice(0, n).sort((a, b) => a - b);
}

// RMSE = akar dari rata-rata (prediksi - aktual)^2 : satuan sama dengan data.
// MAPE = rata-rata |prediksi - aktual| / |aktual| x 100% : tidak punya satuan,
//        tetapi tidak terdefinisi bila ada nilai aktual = 0 (mis. hari tanpa hujan).
export function scores(actual, pred) {
  let se = 0;
  let ape = 0;
  let zeros = 0;
  actual.forEach((a, i) => {
    se += (pred[i] - a) ** 2;
    if (Math.abs(a) < 1e-9) zeros++;
    else ape += Math.abs((pred[i] - a) / a);
  });
  return {
    rmse: Math.sqrt(se / actual.length),
    mape: zeros > 0 ? null : (ape / actual.length) * 100,
  };
}

// Satu kali percobaan: sembunyikan, imputasi dengan tiap metode, hitung skor.
export function evaluateOnce(vals, { frac = 0.1, seed = 42, window = 2 } = {}) {
  const hidden = pickHidden(vals, frac, mulberry32(seed));
  const masked = vals.slice();
  hidden.forEach((i) => (masked[i] = null));
  const actual = hidden.map((i) => vals[i]);
  const result = METHODS.map((m) => {
    const filled = m.run(masked, { window });
    return { key: m.key, name: m.name, ...scores(actual, hidden.map((i) => filled[i])) };
  });
  return { hiddenCount: hidden.length, result };
}

// Ulangi banyak kali dengan seed berbeda lalu rata-ratakan RMSE,
// karena hasil satu kali pengacakan bisa kebetulan menguntungkan satu metode.
export function evaluateMany(vals, { frac = 0.1, window = 2, reps = 200, baseSeed = 1000 } = {}) {
  const sum = Object.fromEntries(METHODS.map((m) => [m.key, 0]));
  for (let r = 0; r < reps; r++) {
    for (const m of evaluateOnce(vals, { frac, seed: baseSeed + r, window }).result) sum[m.key] += m.rmse;
  }
  return METHODS.map((m) => ({ key: m.key, name: m.name, rmse: sum[m.key] / reps }));
}
