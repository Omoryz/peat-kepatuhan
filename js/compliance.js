// compliance.js — inti konsep 6: kepatuhan muka air terhadap ambang (default −0,4 m, PP No. 57/2016).
// "Melanggar" = muka air LEBIH RENDAH dari ambang pada hari itu.

// Rentang hari berturut-turut (indeks) yang melanggar ambang `limit`.
export function violationRuns(wt, limit) {
  const runs = [];
  let start = null;
  wt.forEach((v, i) => {
    if (v < limit) {
      if (start === null) start = i;
    } else if (start !== null) {
      runs.push([start, i - 1]);
      start = null;
    }
  });
  if (start !== null) runs.push([start, wt.length - 1]);
  return runs;
}

// Ringkasan satu periode: durasi, kedalaman maksimum/rata-rata di bawah ambang acuan `ref` (selalu −0,4 m), dan berapa hari berasal dari imputasi.
export function describeRun(rows, wt, [i0, i1], ref) {
  let max = 0, sum = 0, imputed = 0, minIdx = i0;
  for (let i = i0; i <= i1; i++) {
    const d = ref - wt[i];
    sum += d;
    if (d > max) { max = d; minIdx = i; }
    if (rows[i].wt === null) imputed++;
  }
  const days = i1 - i0 + 1;
  return { startDay: rows[i0].day, endDay: rows[i1].day, days, maxDepth: max, maxDay: rows[minIdx].day, meanDepth: sum / days, imputed };
}
