// chart.js — grafik deret waktu SVG buatan sendiri (tanpa pustaka).
// Ide utama: skala X/Y dihitung manual, garis diputus di data hilang,
// rentang kosong diberi pita warna, dan zona di bawah ambang diberi rona merah.

import { gapRuns, fmt } from './data.js';

const NS = 'http://www.w3.org/2000/svg';

// overlays: [{ name, color, values }] — values sejajar dengan rows (tanpa null), dipakai untuk menggambar hasil imputasi.
export function renderChart(host, rows, v, { threshold = null, overlays = [], forecast = [], bands = [] } = {}) {
  const W = Math.max(host.clientWidth, 280);
  const H = Math.round(Math.max(250, Math.min(380, W * 0.5)));
  const m = { t: 14, r: 14, b: 32, l: W < 480 ? 50 : 60 };

  const x0 = rows[0].day;
  const lastRow = rows[rows.length - 1];
  const x1 = forecast.length ? forecast[forecast.length - 1].day : lastRow.day;
  const known = rows.map((r) => r[v.key]).filter((n) => n !== null);
  let lo = Math.min(...known);
  let hi = Math.max(...known);
  if (threshold !== null) {
    lo = Math.min(lo, threshold);
    hi = Math.max(hi, threshold);
  }
  for (const f of forecast) {
    lo = Math.min(lo, f.value);
    hi = Math.max(hi, f.value);
  }
  for (const o of overlays) {
    for (const val of o.values) {
      lo = Math.min(lo, val);
      hi = Math.max(hi, val);
    }
  }
  const pad = (hi - lo) * 0.08 || 1;
  lo -= pad;
  hi += pad;

  const X = (d) => m.l + ((d - x0) / (x1 - x0)) * (W - m.l - m.r);
  const Y = (val) => m.t + ((hi - val) / (hi - lo)) * (H - m.t - m.b);
  const plotBottom = H - m.b;

  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Grafik ${v.label} per hari, data hilang ditandai pita kuning">`;

  // Zona di bawah ambang (hanya untuk muka air tanah)
  // Pita kelas risiko (dipotong ke area grafik)
  for (const b of bands) {
    const yTop = Math.max(m.t, Y(Math.min(b.hi, hi)));
    const yBot = Math.min(plotBottom, Y(Math.max(b.lo, lo)));
    if (yBot > yTop) s += `<rect x="${m.l}" y="${yTop}" width="${W - m.l - m.r}" height="${yBot - yTop}" fill="${b.color}" opacity="0.13"><title>${b.name}</title></rect>`;
  }
  if (threshold !== null && !bands.length) {
    s += `<rect class="zone-breach" x="${m.l}" y="${Y(threshold)}" width="${W - m.l - m.r}" height="${plotBottom - Y(threshold)}"/>`;
  }

  // Garis bantu & sumbu Y
  for (let i = 0; i <= 4; i++) {
    const val = lo + ((hi - lo) * i) / 4;
    const y = Y(val);
    s += `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${y}" y2="${y}"/>`;
    s += `<text class="tick" x="${m.l - 8}" y="${y + 4}" text-anchor="end">${fmt(val, v.digits > 2 ? 2 : v.digits)}</text>`;
  }

  // Sumbu X: tiap 30 hari (atau 10 hari bila rentang pendek)
  const step = x1 - x0 > 90 ? 30 : 10;
  const xt = [x0];
  for (let d = Math.ceil(x0 / step) * step; d <= x1; d += step) if (d - x0 >= step / 2) xt.push(d);
  for (const d of xt) {
    s += `<text class="tick" x="${X(d)}" y="${H - 10}" text-anchor="middle">${d}</text>`;
  }

  // Pita data hilang
  for (const g of gapRuns(rows, v.key)) {
    const xa = X(g.start - 0.5);
    const xb = X(g.end + 0.5);
    s += `<rect class="gap" x="${xa}" y="${m.t}" width="${Math.max(xb - xa, 3)}" height="${plotBottom - m.t}"><title>Data kosong hari ${g.start}${g.end > g.start ? '–' + g.end : ''}</title></rect>`;
  }

  // Garis ambang
  if (threshold !== null) {
    const y = Y(threshold);
    s += `<line class="threshold" x1="${m.l}" x2="${W - m.r}" y1="${y}" y2="${y}"/>`;
    s += `<text class="threshold-label" x="${W - m.r - 4}" y="${y - 6}" text-anchor="end">Ambang ${fmt(threshold, 1)} m</text>`;
  }

  // Garis data: putus setiap bertemu null
  let d = '';
  let pen = false;
  for (const r of rows) {
    const val = r[v.key];
    if (val === null) {
      pen = false;
      continue;
    }
    d += `${pen ? 'L' : 'M'}${X(r.day).toFixed(1)},${Y(val).toFixed(1)}`;
    pen = true;
  }
  s += `<path class="series" d="${d}"/>`;

  // Hasil imputasi: garis putus-putus dari titik asli terakhir, lewat hari kosong, ke titik asli berikutnya
  const runs = gapRuns(rows, v.key);
  for (const o of overlays) {
    for (const g of runs) {
      const i0 = rows.findIndex((r) => r.day === g.start);
      const i1 = rows.findIndex((r) => r.day === g.end);
      const from = Math.max(0, i0 - 1);
      const to = Math.min(rows.length - 1, i1 + 1);
      let p = '';
      for (let i = from; i <= to; i++) p += `${i === from ? 'M' : 'L'}${X(rows[i].day).toFixed(1)},${Y(o.values[i]).toFixed(1)}`;
      s += `<path class="imputed" stroke="${o.color}" d="${p}"/>`;
      for (let i = i0; i <= i1; i++) s += `<circle cx="${X(rows[i].day)}" cy="${Y(o.values[i])}" r="3" fill="${o.color}" stroke="#fff" stroke-width="1"/>`;
    }
  }

  // Proyeksi: garis putus-putus dari titik asli terakhir ke hari-hari berikutnya
  if (forecast.length) {
    let p = `M${X(lastRow.day).toFixed(1)},${Y(lastRow[v.key]).toFixed(1)}`;
    for (const f of forecast) p += `L${X(f.day).toFixed(1)},${Y(f.value).toFixed(1)}`;
    s += `<path class="forecast" d="${p}"/>`;
    for (const f of forecast) s += `<circle cx="${X(f.day)}" cy="${Y(f.value)}" r="3.5" fill="#fff" stroke="var(--peat)" stroke-width="2"/>`;
  }

  // Titik tunggal yang terjepit dua data kosong tidak terlihat sebagai garis; beri titik.
  rows.forEach((r, i) => {
    const prev = rows[i - 1]?.[v.key] ?? null;
    const next = rows[i + 1]?.[v.key] ?? null;
    if (r[v.key] !== null && prev === null && next === null) {
      s += `<circle class="dot" cx="${X(r.day)}" cy="${Y(r[v.key])}" r="2.5"/>`;
    }
  });

  s += `<line class="cursor" id="cursor" x1="0" x2="0" y1="${m.t}" y2="${plotBottom}" visibility="hidden"/>`;
  s += `</svg><div class="tip" id="tip" hidden></div>`;
  host.innerHTML = s;

  // Tooltip: cari hari terdekat dari posisi penunjuk
  const svg = host.querySelector('svg');
  const cursor = host.querySelector('#cursor');
  const tip = host.querySelector('#tip');
  const hide = () => {
    cursor.setAttribute('visibility', 'hidden');
    tip.hidden = true;
  };
  svg.addEventListener('pointermove', (e) => {
    const box = svg.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    const day = Math.round(x0 + ((px - m.l) / (W - m.l - m.r)) * (x1 - x0));
    const row = rows.find((r) => r.day === day);
    const fc = forecast.find((f) => f.day === day);
    if (!row && !fc) return hide();
    if (fc) {
      cursor.setAttribute('x1', X(day));
      cursor.setAttribute('x2', X(day));
      cursor.setAttribute('visibility', 'visible');
      tip.innerHTML = `<strong>Hari ${day} (proyeksi)</strong><br>${fmt(fc.value, v.digits)} ${v.unit}`;
      tip.hidden = false;
      const lf = (X(day) / W) * box.width;
      tip.style.left = `${Math.min(Math.max(lf, 50), box.width - 50)}px`;
      return;
    }
    cursor.setAttribute('x1', X(day));
    cursor.setAttribute('x2', X(day));
    cursor.setAttribute('visibility', 'visible');
    const val = row[v.key];
    const idx = rows.indexOf(row);
    const imp = val === null ? overlays.map((o) => `<br>${o.name}: ${fmt(o.values[idx], v.digits)}`).join('') : '';
    tip.innerHTML = `<strong>Hari ${day}</strong><br>${val === null ? 'data kosong' : fmt(val, v.digits) + (v.unit ? ' ' + v.unit : '')}${imp}`;
    tip.hidden = false;
    const left = (X(day) / W) * box.width;
    tip.style.left = `${Math.min(Math.max(left, 50), box.width - 50)}px`;
  });
  svg.addEventListener('pointerleave', hide);
}
