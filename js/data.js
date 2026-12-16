// data.js — memuat dan merapikan CSV Sabangau.
// CSV memakai koma sebagai pemisah desimal ("-0,4335"), sehingga angka diberi tanda kutip.
// Karena itu pemisah kolom tidak bisa dipecah dengan split(",") biasa.

export const THRESHOLD_WT = -0.4; // m, ambang kritis (PP No. 57 Tahun 2016)

// Satuan sengaja dikosongkan bila tidak tertulis di CSV; isi setelah dicek ke dosen.
export const VARS = [
  { key: 'wt', col: 'Water Table', label: 'Muka air tanah', unit: 'm', digits: 3 },
  { key: 'sm', col: 'Soil Moisture', label: 'Kelembapan tanah', unit: '', digits: 1 },
  { key: 'rf', col: 'Rainfall', label: 'Curah hujan', unit: '', digits: 3 },
  { key: 'temp', col: 'Temperature', label: 'Suhu', unit: '°C', digits: 1 },
];

// Memecah satu baris CSV dengan memperhatikan tanda kutip.
function splitLine(line) {
  const out = [];
  let cur = '';
  let inQuote = false;
  for (const ch of line) {
    if (ch === '"') inQuote = !inQuote;
    else if (ch === ',' && !inQuote) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

// "-0,43" -> -0.43 ; sel kosong / NA -> null (artinya data hilang).
function toNumber(raw) {
  const t = (raw ?? '').trim().replace(',', '.');
  if (t === '' || /^(na|nan)$/i.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export function parseCsv(text) {
  // File dari Excel kadang berakhir \r\r\n; ubah semua \r menjadi pemisah baris lalu buang baris kosong.
  const lines = text
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const header = splitLine(lines[0]).map((h) => h.trim());
  const idx = Object.fromEntries(header.map((h, i) => [h, i]));
  return lines.slice(1).map((line) => {
    const f = splitLine(line);
    const row = { day: toNumber(f[0]) };
    for (const v of VARS) row[v.key] = toNumber(f[idx[v.col]]);
    return row;
  });
}

// Daftar rentang hari berurutan yang kosong, misalnya [{start:114,end:116}].
export function gapRuns(rows, key) {
  const runs = [];
  let cur = null;
  for (const r of rows) {
    if (r[key] === null) {
      if (!cur) cur = { start: r.day, end: r.day };
      else cur.end = r.day;
    } else if (cur) {
      runs.push(cur);
      cur = null;
    }
  }
  if (cur) runs.push(cur);
  return runs;
}

export function countMissing(rows, key) {
  return rows.filter((r) => r[key] === null).length;
}

// Format angka gaya Indonesia: koma desimal.
export function fmt(n, digits = 2) {
  if (n === null || n === undefined) return '—';
  return n.toLocaleString('id-ID', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}
