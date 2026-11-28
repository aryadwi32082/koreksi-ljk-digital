# Koreksi LJK Digital

Aplikasi web koreksi Lembar Jawaban Komputer (LJK) berbasis browser dengan **deteksi nomor peserta & jawaban**, **manajemen kunci jawaban (Jenjang 7, 8, 9, Mata Pelajaran, dan Tipe Soal A/B)**, **kalibrasi zona LJK kustom**, **fallback koreksi manual**, **analisis butir soal**, **ekspor CSV/JSON**, serta **sinkronisasi ke Google Sheets melalui Google Apps Script**.

---

## Fitur Utama

1. **Scan Kamera / Unggah Gambar & Kalibrasi Perspektif**
   * Mendukung pemindaian melalui kamera perangkat atau unggah foto/scan gambar LJK.
   * Penyesuaian **Ambang Batas Gelap (Threshold)** dan **Kontras Citra** secara langsung.
   * Mode **Geser 4 Sudut (`TL`, `TR`, `BR`, `BL`)** untuk menyesuaikan kemiringan atau perspektif kertas.
2. **Fallback Koreksi Manual**
   * Perbaikan cepat digit **Nomor Peserta** dan opsi jawaban per nomor soal jika ada bulatan ragu, ganda, kosong, atau kurang jelas terdeteksi.
   * Filter soal **Semua** atau **Perlu Cek** serta input cepat deretan jawaban.
3. **Kunci Jawaban Terstruktur (Jenjang 7/8/9, Mapel & Tipe A/B)**
   * Pengelolaan kunci jawaban berdasarkan **Jenjang (7, 8, 9)**, **Mata Pelajaran** (termasuk **Prakarya** dan **Bahasa Jawa** serta penambahan mapel kustom), dan **2 Tipe Soal (Tipe A & Tipe B)**.
   * Pengaturan jumlah soal, jumlah opsi (`A–D` atau `A–E`), isi massal kunci, dan bobot nilai per butir soal.
4. **Format LJK Kustom & Kalibrasi Zona**
   * Menyesuaikan jumlah digit nomor peserta, jumlah soal, jumlah kolom soal, opsi jawaban, serta koordinat relatif (`0.00–1.00`) untuk **Zona Blok Nomor Peserta** dan **Zona Blok Jawaban Soal** dengan pratinjau titik deteksi.
5. **Rekap Nilai, Analisis Butir Soal, Ekspor CSV/JSON & Google Sheets**
   * Rekap nilai otomatis (Benar, Salah, Kosong/Ragu, Nilai Akhir), statistik rata-rata/tertinggi/terendah, dan persentase kesalahan per nomor soal.
   * Ekspor rekap ke **CSV**, pencadangan/pemulihan penuh via **JSON**, dan sinkronisasi langsung dengan tab **Google Sheets**.

---

## Struktur File Repositori

* `Code.gs` — Backend Google Apps Script (`doGet`, `doPost`, `setupSheets`, serta fungsi baca/tulis `Kunci_Jawaban`, `Format_LJK`, `Data_Siswa`, dan `Rekap_Hasil`).
* `ljk-scanner.html` — Antarmuka aplikasi web lengkap (dapat dijalankan langsung di browser atau di-*serve* oleh `HtmlService` melalui Google Apps Script).
* `README.md` — Dokumentasi instalasi, konfigurasi spreadsheet, deployment, dan kalibrasi kertas LJK.

---

## Langkah Setup Google Sheets & Apps Script

1. **Buat Spreadsheet Baru:** Buka Google Sheets, buat spreadsheet kosong baru, lalu klik **Ekstensi > Apps Script**.
2. **Pasang Kode Backend & Frontend:**
   * Tempelkan isi `Code.gs` ke berkas skrip utama (`Code.gs`).
   * Buat berkas HTML baru bernama **`ljk-scanner`** (tanpa `.html`) lalu tempelkan isi `ljk-scanner.html`.
   * Tekan **Ctrl+S** (atau **Cmd+S**) untuk menyimpan.
3. **Jalankan `setupSheets()`:**
   * Pada *toolbar* editor Apps Script, pilih fungsi **`setupSheets`** lalu klik **Jalankan (Run)**.
   * Berikan izin akses (**Authorization required**) yang diminta, lalu pastikan 4 tab (`Kunci_Jawaban`, `Format_LJK`, `Data_Siswa`, `Rekap_Hasil`) muncul di spreadsheet.
4. **Deploy Web App:**
   * Klik **Deploy > New deployment** (atau **Manage deployments > Edit** saat memperbarui versi).
   * Pilih tipe **Web app**, atur **Execute as: Me** dan **Who has access: Anyone** (atau sesuai kebijakan sekolah), lalu klik **Deploy**.
   * Salin URL Web App yang berakhiran `/exec` dan pastikan URL tersebut sesuai dengan konfigurasi di `ljk-scanner.html` jika menggunakan spreadsheet/deployment milik Anda sendiri.

---

## Menyesuaikan dengan Kertas LJK Sekolah

1. Unggah contoh gambar/scan kertas LJK pada tab **1. Scan Kamera & Koreksi**.
2. Buka tab **3. Format LJK & Zona**, lalu sesuaikan:
   * **Digit Nomor Peserta**, **Jumlah Soal Format**, **Jumlah Kolom Soal**, dan **Opsi Jawaban**.
   * Koordinat **Zona Blok Nomor Peserta (`X1, Y1, X2, Y2`)** dan **Zona Blok Jawaban Soal (`X1, Y1, X2, Y2`)**.
3. Periksa posisi titik **biru** (nomor peserta) dan **hijau** (opsi jawaban) pada **Pratinjau Titik Deteksi Zona**, lalu klik **Simpan Format**.
4. Saat mengoreksi lembar jawaban, gunakan **Geser 4 Sudut**, **Ambang Batas Gelap**, dan **Fallback Koreksi Manual** sesuai kebutuhan.