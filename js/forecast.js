// forecast.js — proyeksi sederhana h langkah ke depan (W4).
// Tiga keluarga metode, semuanya menerima deret terisi penuh (tanpa null) dan mengembalikan h nilai.

// Pemulusan eksponensial sederhana: level baru = alpha*nilai + (1-alpha)*level lama.
// Proyeksinya datar di level terakhir. alpha besar = lebih percaya data terbaru.
export const ses = (alpha) => (y, h) => {
  let level = y[0];
  for (const v of y) level = alpha * v + (1 - alpha) * level;
  return Array(h).fill(level);
};

// Regresi linier kuadrat terkecil dari N titik terakhir, lalu garisnya diperpanjang.
export const linearTrend = (N) => (y, h) => {
  const s = y.slice(-N);
  const n = s.length;
  let sx = 0, sy = 0, sxy = 0, sxx = 0;
  s.forEach((v, i) => {
    sx += i; sy += v; sxy += i * v; sxx += i * i;
  });
  const b = (n * sxy - sx * sy) / (n * sxx - sx * sx);
  const a = (sy - b * sx) / n;
  return Array.from({ length: h }, (_, k) => a + b * (n - 1 + k + 1));
};

// Rata-rata N nilai terakhir, diproyeksikan datar.
export const movingAvg = (N) => (y, h) => {
  const s = y.slice(-N);
  return Array(h).fill(s.reduce((t, v) => t + v, 0) / s.length);
};

export const CANDIDATES = [
  { key: 'ses05', name: 'Pemulusan eksponensial (α = 0,5)', run: ses(0.5) },
  { key: 'ses07', name: 'Pemulusan eksponensial (α = 0,7)', run: ses(0.7) },
  { key: 'ses09', name: 'Pemulusan eksponensial (α = 0,9)', run: ses(0.9) },
  { key: 'ma3', name: 'Rata-rata bergerak 3 hari', run: movingAvg(3) },
  { key: 'ma7', name: 'Rata-rata bergerak 7 hari', run: movingAvg(7) },
  { key: 'lin7', name: 'Regresi linier 7 hari terakhir', run: linearTrend(7) },
  { key: 'lin14', name: 'Regresi linier 14 hari terakhir', run: linearTrend(14) },
];

// Uji mundur (backtest): berpura-pura berada di hari t, ramal 4 hari, bandingkan dengan kenyataan.
// Diulang untuk semua t sejak hari `start`. Semua metode diuji pada titik awal yang sama agar adil.
export function backtest(y, run, { h = 4, start = 30 } = {}) {
  const se = Array(h).fill(0);
  let n = 0;
  for (let t = start; t <= y.length - h; t++) {
    const f = run(y.slice(0, t), h);
    for (let k = 0; k < h; k++) se[k] += (f[k] - y[t + k]) ** 2;
    n++;
  }
  const perH = se.map((s) => Math.sqrt(s / n));
  const overall = Math.sqrt(se.reduce((a, b) => a + b, 0) / (h * n));
  return { perH, overall, n };
}
