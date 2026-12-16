// impute.js — dua metode imputasi untuk deret harian dengan nilai null.
// Kedua fungsi murni: menerima array angka/null, mengembalikan array baru tanpa null.
// (Murni = mudah diuji, dan Tahap 3 bisa memakainya ulang untuk evaluasi RMSE/MAPE.)

// 1) Interpolasi linier (setara numpy.interp / SciPy interp1d kind='linear').
//    Hari kosong ditarik lurus di antara nilai diketahui terdekat di kiri dan kanan.
//    Kekosongan di ujung deret (tidak ada tetangga di salah satu sisi) diisi nilai terdekat.
export function imputeLinear(vals) {
  const out = vals.slice();
  const n = vals.length;
  for (let i = 0; i < n; i++) {
    if (vals[i] !== null) continue;
    let l = i - 1;
    while (l >= 0 && vals[l] === null) l--;
    let r = i + 1;
    while (r < n && vals[r] === null) r++;
    if (l < 0 && r >= n) throw new Error('Tidak ada data sama sekali');
    if (l < 0) out[i] = vals[r];
    else if (r >= n) out[i] = vals[l];
    else out[i] = vals[l] + ((vals[r] - vals[l]) * (i - l)) / (r - l);
  }
  return out;
}

// 2) Rata-rata bergerak terpusat.
//    Hari kosong diisi rata-rata nilai ASLI (bukan hasil imputasi) dalam jendela ±w hari.
//    Bila nilai asli di jendela kurang dari 2 (kekosongan panjang), jendela dilebarkan.
export function imputeMovingAverage(vals, w = 2) {
  const out = vals.slice();
  const n = vals.length;
  for (let i = 0; i < n; i++) {
    if (vals[i] !== null) continue;
    for (let k = w; k <= n; k++) {
      const lo = Math.max(0, i - k);
      const hi = Math.min(n - 1, i + k);
      let sum = 0;
      let cnt = 0;
      for (let j = lo; j <= hi; j++) {
        if (vals[j] !== null) {
          sum += vals[j];
          cnt++;
        }
      }
      if (cnt >= 2) {
        out[i] = sum / cnt;
        break;
      }
    }
  }
  return out;
}

export const METHODS = [
  { key: 'linear', name: 'Interpolasi linier', color: '#a23b72', run: (v) => imputeLinear(v) },
  { key: 'ma', name: 'Rata-rata bergerak', color: '#2f8f5b', run: (v, opt = {}) => imputeMovingAverage(v, opt.window ?? 2) },
];
