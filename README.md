# Pemantau Kepatuhan Muka Air Gambut

Proyek UAS **Sistem Informasi Kehutanan**, Program Studi Teknologi Rekayasa Perangkat Lunak, Politeknik Pertanian Negeri Samarinda.
Nama: Muhammad Fauji NIM: H243600326 (digit terakhir 6, konsep **Pemantau Kepatuhan Muka Air**).

- **URL aplikasi (Vercel):** https://peat-kepatuhan.vercel.app
- **Repositori:** https://github.com/Omoryz/peat-kepatuhan

Aplikasi web statis yang mengubah data sensor harian lahan gambut Sabangau menjadi informasi kepatuhan: seberapa sering muka air tanah di bawah ambang kritis −0,4 m (PP No. 57 Tahun 2016), kapan periodenya, seberapa dalam, dan apa tindakan yang disarankan. **Bukan alat peringatan resmi.**

## Konsep yang dipilih
**Konsep 6, Pemantau Kepatuhan Muka Air.** Pengguna sasaran: pengelola konsesi. Halaman utama menampilkan persentase hari di bawah ambang, pita harian kelas risiko, daftar periode pelanggaran, dan ringkasan laporan siap salin.

## Cakupan fitur wajib
| Kode | Fitur | Lokasi di aplikasi |
|---|---|---|
| W1 | Tabel, grafik deret waktu, penanda data hilang | Bagian "Grafik harian" dan "Data mentah" |
| W2 | Imputasi: interpolasi linier + rata-rata bergerak, asli vs imputasi di grafik | Grafik (garis putus-putus) dan "Nilai hasil imputasi" |
| W3 | Sembunyikan ±10% nilai, hitung RMSE/MAPE | "Evaluasi imputasi" |
| W4 | Proyeksi h = 4 dengan penjelasan pilihan metode | "Proyeksi 4 hari dan kelas risiko" |
| W5 | Empat kelas risiko, aturan transparan, satu tindakan per kelas | "Aturan klasifikasi risiko" |
| W6 | Metodologi dan keterbatasan (±790 kata) | `metodologi.html` |

## Menjalankan
Aplikasi statis tanpa backend, database, atau login. Karena memuat CSV dengan `fetch`, jalankan lewat server lokal (membuka `index.html` langsung tidak bisa):

```bash
python3 -m http.server 8000
# buka http://localhost:8000
```

Tidak ada langkah instalasi atau build. Struktur:

```
index.html          halaman utama
metodologi.html     halaman Metodologi dan Keterbatasan
css/style.css
data/sabangau.csv   192 pengamatan harian dari dosen
js/data.js          parser CSV (koma desimal), utilitas
js/impute.js        interpolasi linier, rata-rata bergerak
js/evaluate.js      masking acak, RMSE, MAPE
js/forecast.js      metode proyeksi dan uji mundur
js/risk.js          aturan kelas risiko
js/compliance.js    periode pelanggaran
js/chart.js         grafik SVG buatan sendiri
js/main.js          menghubungkan semuanya
js/metodologi.js    angka kunci halaman metodologi
```

## Tangkapan layar
| Ponsel: kepatuhan | Ponsel: grafik + imputasi |
|---|---|
| ![](screenshots/mobile-kepatuhan.png) | ![](screenshots/mobile-imputasi.png) |

Desktop:

![](screenshots/desktop-kepatuhan.png)

![](screenshots/desktop-proyeksi-risiko.png)

## Ringkasan satu halaman

### Metode imputasi terbaik
Evaluasi menyembunyikan ±10% (19 nilai) per variabel. Kolom seed 42 berisi RMSE / MAPE; kolom kanan adalah rata-rata RMSE dari 200 pengacakan. Jendela rata-rata bergerak ±2 hari.

| Variabel | Linier (seed 42) | Rata² bergerak (seed 42) | Linier (rata-rata 200x) | Rata² bergerak (rata-rata 200x) |
|---|---|---|---|---|
| **Muka air tanah (m)** | **0,0190 / 1,91%** | 0,0213 / 2,23% | **0,0273** | 0,0335 |
| Kelembapan tanah | 2,68 / 3,11% | 2,45 / 3,05% | **1,72** | 1,80 |
| Curah hujan | 0,0217 / n/a | 0,0194 / n/a | 0,0157 | **0,0136** |
| Suhu (°C) | 1,60 / 3,98% | 1,38 / 3,29% | 1,32 | 1,32 (seri) |

**Kesimpulan:** untuk muka air tanah (variabel inti) **interpolasi linier terbaik** pada seed 42 maupun rata-rata 200 ulangan. Untuk variabel lain hasilnya berbeda antara satu seed dan rata-rata, sehingga selisihnya kecil. MAPE curah hujan tidak dihitung karena banyak hari bernilai 0.

### Proyeksi 4 hari
Tujuh metode diuji mundur (159 percobaan sejak hari 30). Terbaik: **pemulusan eksponensial α = 0,7**, RMSE rata-rata 0,067 m, dibanding regresi linier 14 hari 0,082 m. Proyeksi hari 193–196: sekitar −1,044 m (datar).

### Aturan klasifikasi risiko
Kedalaman *d* = (−0,4) − muka air (m).

| Kelas | Aturan | Tindakan |
|---|---|---|
| Rendah | d ≤ 0,1 (muka air ≥ −0,5 m) | Pantau rutin, periksa sekat kanal berkala |
| Sedang | 0,1 < d ≤ 0,3 | Pantau harian, cek sekat dan titik pembasahan |
| Tinggi | 0,3 < d ≤ 0,5 | Siaga: siapkan regu patroli, alat dan air pemadam |
| Ekstrem | d > 0,5 (muka air < −0,9 m) | Tanggap: patroli penuh, koordinasi instansi, cegah pembakaran |

Kelas naik satu tingkat bila rata-rata kelembapan tanah 3 hari < persentil ke-25 data (47,5) dan hujan 7 hari ≤ 0,01.

### Hasil kepatuhan
Seluruh 192 hari (100%) di bawah −0,4 m, satu periode (hari 1–192), terdalam 0,649 m di hari 169. Kelas hari terakhir (192): **Ekstrem**.

### Keterbatasan
Satu lokasi dan 192 hari; evaluasi imputasi menguji kekosongan tunggal sedangkan kekosongan asli 3 hari berturut-turut (hari 114–116); semua hari melanggar ambang sehingga persentase kepatuhan kurang membedakan; proyeksi pendek dan datar; kelas risiko buatan sendiri dan tidak divalidasi terhadap kejadian kebakaran; satuan kelembapan tanah dan curah hujan tidak tertulis di CSV. Selengkapnya di halaman Metodologi.

## Sumber dan pustaka
- Mahdiyasa et al. (2025). *Ecological Informatics*, doi:10.1016/j.ecoinf.2025.103532.
- Taufik et al. (2022). *Agricultural and Forest Meteorology*.
- Paket R peatfr, github.com/mellygsln/peatfr (hanya dipelajari sebagai gambaran alur).
- Syam'ani (2025). *Pemrosesan Citra Penginderaan Jauh Berbasis Python dan Google Earth Engine, Vol. 1: Fundamentals*. ULM Press.
- Peraturan Pemerintah No. 57 Tahun 2016.
- Data: 192 pengamatan harian lahan gambut Sabangau, Kalimantan Tengah, dari dosen pengampu.
- Pustaka pihak ketiga: **tidak ada**. Grafik SVG, parser CSV, dan seluruh perhitungan ditulis sendiri.

## Keaslian dan alat bantu
Kode peatfr-web maupun pfrsim **tidak di-fork, di-clone, atau disalin**; algoritma dan antarmuka ditulis sendiri. Pengerjaan dibantu asisten AI (Claude, Anthropic) sebagaimana diizinkan pada ketentuan ujian; penulis bertanggung jawab atas isi dan mampu menjelaskan kodenya. Repositori tidak memuat kunci API atau data pribadi.
