// risk.js — aturan klasifikasi risiko buatan sendiri (W5), berbasis ambang muka air −0,4 m.
// Kedalaman pelanggaran d = (−0,4) − muka_air, dalam meter. d > 0 berarti di bawah ambang.

import { THRESHOLD_WT } from './data.js';

export const DEPTH_CUTS = [0.1, 0.3, 0.5]; // batas d antar kelas (m)

export const CLASSES = [
  { name: 'Rendah', color: '#3b8f5a', rule: 'd ≤ 0,1 m (muka air ≥ −0,5 m)', action: 'Pantau rutin. Pertahankan tinggi muka air dan periksa sekat kanal secara berkala.' },
  { name: 'Sedang', color: '#d9a21b', rule: '0,1 m < d ≤ 0,3 m (−0,7 m ≤ muka air < −0,5 m)', action: 'Pantau tiap hari. Cek sekat kanal dan titik pembasahan, serta laporkan tren ke pengelola.' },
  { name: 'Tinggi', color: '#d9692b', rule: '0,3 m < d ≤ 0,5 m (−0,9 m ≤ muka air < −0,7 m)', action: 'Siaga. Siapkan regu patroli, peralatan dan sumber air pemadam; lakukan pembasahan lahan.' },
  { name: 'Ekstrem', color: '#b3261e', rule: 'd > 0,5 m (muka air < −0,9 m)', action: 'Tanggap. Aktifkan patroli penuh, koordinasi dengan BPBD/instansi pemadam, dan cegah semua pembakaran lahan.' },
];

export const depthBelow = (wt) => THRESHOLD_WT - wt;

export function baseClass(wt) {
  const d = depthBelow(wt);
  return d <= DEPTH_CUTS[0] ? 0 : d <= DEPTH_CUTS[1] ? 1 : d <= DEPTH_CUTS[2] ? 2 : 3;
}

// Faktor pengering: kelembapan tanah (rata-rata 3 hari) di bawah persentil ke-25 data
// DAN total curah hujan 7 hari terakhir praktis nol. Bila terpenuhi, kelas naik satu tingkat.
export const RAIN7_MAX = 0.01;

export function classify(wt, dry) {
  const base = baseClass(wt);
  const cls = Math.min(3, base + (dry ? 1 : 0));
  return { cls, base, upgraded: cls > base };
}

export function percentile(arr, p) {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(p * (s.length - 1))];
}
