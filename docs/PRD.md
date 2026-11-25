# MASTER PRODUCT REQUIREMENTS DOCUMENT (PRD)
## ORBIT: Operational Rescheduling & Batch Instruction Timetabling

| Atribut Dokumen | Detail Spesifikasi |
| :--- | :--- |
| **Kode Dokumen** | `GL01-ORBIT-PRD-v1.0` |
| **Status** | **LOCKED / BASELINE** |
| **Konteks Terpadu** | 1. Tugas Besar Rekayasa Perangkat Lunak (Teknik Informatika - ITERA)<br>2. GDGOC ITB Stack 2026 (*Case 1: Smarter Campus and Learning*) |
| **Metodologi SDLC** | Hybrid Scrum / Extreme Programming (XP) |
| **Tech Stack Resmi** | Bun v1.4+, TypeScript Strict, ElysiaJS v1.4+, TypeBox, Drizzle ORM v0.45+, MariaDB 13.x (InnoDB), SolidJS v1.9+, Panda CSS v2.x, Vite v6.x, Biome v2.x |

---

## 1. Ringkasan Eksekutif & Visi Produk

### 1.1 Pernyataan Masalah (*Problem Statement*)
Penyusunan dan pengelolaan jadwal perkuliahan di lingkungan perguruan tinggi (khususnya Institut Teknologi Sumatera / ITERA) masih terfragmentasi di berbagai tautan Google Spreadsheet terpisah antara tingkat Tahap Persiapan Bersama (TPB), Mata Kuliah Umum (MKU), Fakultas, dan Program Studi. Ketidakterhubungan ini memicu tiga masalah kritis:
1. **Bentrok Jadwal Tak Terdeteksi:** Suntingan manual pada satu *spreadsheet* tidak memvalidasi jadwal mahasiswa lintas tingkat atau mahasiswa yang mengulang mata kuliah prasyarat (*retaking courses*).
2. **Ketidakpatuhan Aturan Akademik Diskrit:** Kesalahan alokasi durasi SKS (50 menit teori vs. 170 menit praktikum), pengabaian waktu jeda perpindahan ruangan (15 menit), serta pelanggaran waktu ibadah/istirahat (*blackout window*).
3. **Kekacauan *Reschedule* di Tengah Semester:** Pengajuan jadwal pengganti atau tukar menukar jadwal antar-dosen dilakukan secara informal melalui pesan singkat, memakan waktu berhari-hari untuk diverifikasi, dan sering berujung pada perebutan ruangan (*double-booking*) atau perubahan mendadak di hari-H.

### 1.2 Visi & Solusi Produk
**ORBIT** adalah platform web penjadwalan perkuliahan terpusat yang menggabungkan **komputasi optimasi penjadwalan deterministik berbasis kendala matematis diskrit** dengan **orkestrasi perubahan jadwal dinamis (*reschedule* & *direct swap*) di tengah semester berjalan**. ORBIT menjamin **0% toleransi bentrok (*Hard Constraint*)** hingga ke tingkat Nomor Induk Mahasiswa (NIM) individu dan memangkas waktu persetujuan perubahan jadwal dari hitungan hari menjadi hitungan jam dengan pembatalan otomatis H-1.

### 1.3 Strategi Cakupan Rilis (*Release Scope Strategy*)
Dokumen ini memayungi dua skala target:
* **Cakupan MVP (*Initial Release / GDGOC Stack 2026*):** Dibatasi secara terukur pada **1 Program Studi (Teknik Informatika)** dan **10 Ruangan Fisik (Lab & Kelas/GKU)** dengan siklus penuh dari impor atomik hingga *worker* H-1.
* **Cakupan Penuh (*Enterprise Campus Scale / SKPL ITERA*):** Mendukung multi-program studi, manajemen kuota *blackout* Gedung Kuliah Umum (GKU) lintas unit, hingga kapasitas $\le 300$ kelas per eksekusi solver ($\le 60$ detik) dan $\le 500$ pengguna konkuren.

---

## 2. Karakteristik Pengguna & Matriks Otorisasi (RBAC)

Seluruh pengguna mengakses sistem melalui autentikasi **Dual JWT (12-jam Access Token & 3-hari Refresh Token)** dengan kata sandi yang di-*hash* menggunakan **Native Bun Argon2id**.

| Peran (*Role Code*) | Deskripsi Aktor | Hak Akses Utama |
| :--- | :--- | :--- |
| **Admin BAAK / Operator** (`BAAK`) | Staf administrasi akademik pengelola jadwal induk dan ruang bersama. | - Mengelola data master & kuota *blackout* ruang GKU.<br>- Mengunggah berkas `.xlsx` terpadu secara atomik.<br>- Menjalankan solver deterministik dengan *Fixed Random Seed*.<br>- Menyesuaikan kelas `UNASSIGNED` via *drag-and-drop*.<br>- Mengeksekusi *Emergency Override (Force Approve)* pada hari-H. |
| **Ketua Program Studi** (`KAPRODI`) | Otorisator tertinggi kebijakan jadwal akademik di tingkat prodi. | - Meninjau distribusi beban dan mengesahkan/menolak draf jadwal master.<br>- Menyetujui atau menolak tiket *Reschedule* dan *Direct Swap* sebelum batas H-1. |
| **Dosen Pengampu** (`DOSEN`) | Tenaga pendidik pengampu mata kuliah teori maupun praktikum. | - Mengisi form waktu ketidaktersediaan/preferensi sebelum dikunci.<br>- Melihat kalender mengajar pribadi (16 minggu).<br>- Mengajukan *Reschedule* (Insidental/Permanen) dengan fitur rekomendasi slot.<br>- Mengajukan *Direct Swap* dan memberikan persetujuan timbal balik (*Mutual Consent*). |
| **Mahasiswa** (`MAHASISWA`) | Mahasiswa aktif semester 1 (TPB/Rombel) maupun semester atas (Reguler/Mengulang). | - Login wajib menggunakan kredensial NIM.<br>- Melihat jadwal perkuliahan personal 16 minggu berdasarkan KRS.<br>- Menerima notifikasi *real-time* (SSE) atas perubahan jadwal kelas yang diikuti. |

---

## 3. Invarian Domain & Aturan Matematis Mutlak (*The Iron Rules*)

Seluruh modul di dalam ORBIT wajib mematuhi 8 invarian bisnis berikut tanpa pengecualian:

1. **Grid Waktu Diskrit 5 Menit (660-Bit Weekly Mask):**
   * Hari operasional: **Senin s.d. Jumat**, pukul **07.00 – 18.00 WIB** (11 jam = 660 menit/hari).
   * Resolusi waktu terkecil (*tick*): **5 menit** $\to 132\text{ tick/hari} \to \mathbf{660\text{ tick/minggu}}$ (direpresentasikan sebagai `BigInt` 660-bit).
2. **Konversi Beban SKS Diskrit ITERA:**
   * **1 SKS Perkuliahan Teori** = **50 menit** ($10\text{ ticks}$).
   * **1 SKS Praktikum / Laboratorium** = **170 menit** ($34\text{ ticks}$).
3. **Buffer Transisi Ruangan Fisik (15 Menit):**
   * Setiap alokasi sesi pada suatu ruangan fisik otomatis mengunci tambahan waktu **15 menit ($3\text{ ticks}$)** tepat setelah sesi berakhir pada bitmask ruangan tersebut. Dosen dan mahasiswa tidak dibebani *buffer* ini, namun ruangan dilarang dipakai kelas lain selama masa *buffer*.
4. **Jendela *Blackout* Mutlak (Ibadah & Istirahat):**
   * **Senin – Kamis:** Pukul **12.00 – 13.00 WIB** ($12\text{ ticks}$) untuk Istirahat & Sholat Dzuhur.
   * **Jumat:** Pukul **11.30 – 13.30 WIB** ($24\text{ ticks}$) untuk Sholat Jumat & Istirahat.
   * Ditambah slot *Blackout* kuota ruangan GKU yang ditetapkan oleh Admin BAAK.
5. **Aturan Pemecahan SKS Otomatis (> 3 SKS Teori):**
   * Mata kuliah Praktikum tidak dipecah.
   * Mata kuliah Teori $\le 3$ SKS dilaksanakan dalam 1 sesi utuh.
   * **4 SKS Teori** $\to$ Dipecah menjadi **2 SKS + 2 SKS** pada **dua hari berbeda**.
   * **5 SKS Teori** $\to$ Dipecah menjadi **3 SKS + 2 SKS** pada **dua hari berbeda**.
   * **Ganjil $N \ge 5$ SKS Teori** $\to$ Dipecah menjadi **SKS ganjil terbesar dan sisanya genap** pada **dua hari berbeda**.
6. **Toleransi Bentrok 0% (*Hard Constraints*):**
   Penempatan jadwal dinyatakan **TIDAK VALID** apabila melanggar salah satu dari:
   * Bentrok ruangan fisik (termasuk *buffer* 15 menit dan kapasitas kursi ruangan $<$ jumlah peserta kelas).
   * Bentrok jadwal mengajar aktif dosen yang sama.
   * **Pelanggaran Preferensi / Ketidaktersediaan Waktu Dosen** (berlaku sebagai *Hard Constraint*).
   * **Bentrok KRS Individu Mahasiswa (Berbasis NIM)**: Baik mahasiswa semester atas maupun mahasiswa semester 1 (TPB) diperiksa menggunakan bitmask per NIM. Tidak boleh ada satu pun NIM yang memiliki dua kelas di waktu yang beririsan.
7. **Reproduktifitas Deterministik (*Fixed Random Seed*):**
   * Solver menggunakan *Pseudo-Random Number Generator* (PRNG) **Mulberry32** dengan kunci numerik (`randomSeed: number`). Input dataset dan *seed* yang sama dijamin menghasilkan output jadwal yang **100% identik bit-per-bit**.
8. **Proyeksi Kalender 16 Minggu Perkuliahan Riil:**
   * Jadwal Master memiliki parameter `tanggalMulaiSemester` (Senin Minggu ke-1) dan berlangsung selama **16 minggu perkuliahan**.
   * Perubahan jadwal tipe **Insidental** hanya memodifikasi *instance* sesi pada tanggal dan minggu spesifik yang dipilih.
   * Perubahan jadwal tipe **Permanen** memodifikasi pola mingguan mulai dari tanggal efektif pengajuan hingga Minggu ke-16.

---

## 4. Spesifikasi Kebutuhan Fungsional (*Functional Requirements*)

<!-- [@req:FR-SCHED-01:MUST] [@criticality:high] -->
### `FR-SCHED-01`: Pengelolaan Master Data, Blackout GKU, & Preferensi Dosen
* **Aktor:** Admin BAAK, Dosen
* **Prioritas:** Tinggi (MVP Core)
* **Deskripsi & Aturan Bisnis:**
  1. Admin BAAK dapat mengelola data ruangan (kode ruang, kapasitas, tipe `TEORI` / `LAB`, kepemilikan `PRODI` / `GKU`), data dosen, mata kuliah, kelas, serta mengatur rentang tanggal semester aktif (16 minggu).
  2. Admin BAAK dapat menetapkan slot *blackout* khusus pada ruangan bertipe `GKU` (menandai jam di mana ruang GKU dipakai oleh prodi lain).
  3. Dosen dapat menandai slot waktu ketidaktersediaan/preferensi mengajar pada matriks mingguan selama status jadwal master masih `DRAFT`.
  4. **Invarian Penguncian Form:** Begitu Admin BAAK memicu proses *Generate Jadwal* (status beralih ke `GENERATING` atau `REVIEW_KAPRODI`), seluruh form preferensi dosen otomatis terkunci mutlak (`is_locked = true` / *read-only*).
* **Kriteria Penerimaan (*Acceptance Criteria*):**
  * *Given* status jadwal adalah `DRAFT`, *When* Dosen menandai hari Senin pukul 07.00–10.00 sebagai tidak bersedia, *Then* bitmask ketidaktersediaan dosen disimpan dan akan diperlakukan sebagai *Hard Constraint* oleh solver.
  * *Given* status jadwal berubah menjadi `GENERATING` atau `REVIEW_KAPRODI`, *When* Dosen mencoba mengubah preferensi waktu, *Then* sistem menolak perubahan dengan kode HTTP `403 Forbidden`.

---

<!-- [@req:FR-SCHED-02:MUST] [@criticality:high] -->
### `FR-SCHED-02`: Impor Data Batch Atomik Terpadu (Single Multi-Sheet `.xlsx`)
* **Aktor:** Admin BAAK
* **Prioritas:** Tinggi (MVP Core)
* **Deskripsi & Aturan Bisnis:**
  1. Admin BAAK mengunggah **satu berkas `.xlsx` terpadu** yang wajib memuat 4 *sheet* baku:
     * Sheet 1 (`Ruangan`): Kode Ruang, Nama, Kapasitas, Tipe (`TEORI`/`LAB`), Kategori (`PRODI`/`GKU`).
     * Sheet 2 (`Dosen`): NIP/NIDN, Nama Lengkap, Email, Username.
     * Sheet 3 (`Matakuliah_Kelas`): Kode MK, Nama MK, SKS, Tipe (`TEORI`/`LAB`),Semester, Nama Kelas (misal: `RA`, `RB`), NIP Dosen Pengampu.
     * Sheet 4 (`KRS_Mahasiswa`): NIM, Nama Mahasiswa, Semester, Kode MK, Nama Kelas, Status Mengulang (`TRUE`/`FALSE`). *(Mahasiswa semester 1 tetap didaftarkan per NIM dengan paket kelas rombel yang seragam).*
  2. **Prinsip *Strict Atomic All-or-Nothing*:** Sistem memvalidasi struktur keempat *sheet* menggunakan skema TypeBox dan memverifikasi keutuhan relasi (*foreign keys*) di dalam memori sebelum menulis ke basis data.
  3. Apabila ditemukan **minimal 1 baris data cacat, duplikat tidak sah, atau referensi tidak ditemukan** pada *sheet* mana pun, seluruh transaksi basis data dibatalkan total (`ROLLBACK` 100%) dan sistem mengembalikan daftar laporan kesalahan beserta nomor *sheet*, baris, dan kolom yang bermasalah.
* **Kriteria Penerimaan (*Acceptance Criteria*):**
  * *Given* berkas `.xlsx` berisi 2.000 baris KRS valid namun baris ke-1.999 merujuk pada `Kode MK` yang tidak ada di Sheet `Matakuliah_Kelas`, *When* Admin BAAK mengunggah berkas tersebut, *Then* **0 baris** tersimpan ke MariaDB dan sistem menampilkan pesan error spesifik menunjuk ke Sheet `KRS_Mahasiswa` baris 1.999.

---

<!-- [@req:FR-SCHED-03:MUST] [@criticality:high] -->
### `FR-SCHED-03`: Generator Jadwal Master Otomatis Deterministik
* **Aktor:** Admin BAAK
* **Prioritas:** Tinggi (MVP Core)
* **Deskripsi & Aturan Bisnis:**
  1. Admin BAAK memasukkan angka `fixedRandomSeed` (atau menggunakan *seed* yang digenerasi dan ditampilkan sistem) lalu memicu eksekusi solver.
  2. Solver memecah mata kuliah $> 3$ SKS sesuai aturan invarian, membangun *Static Conflict Graph* berdasarkan irisan dosen dan KRS NIM mahasiswa, serta mengeksekusi algoritma *Backtracking CSP* dengan heuristik *Minimum Remaining Values* (MRV) dan *Degree Heuristic*.
  3. Seluruh aturan *Hard Constraint* (Ruang + Buffer 15m, Dosen Aktif, Preferensi Ketidaktersediaan Dosen, KRS NIM Mahasiswa, Jendela *Blackout*, serta larangan hari yang sama untuk pecahan SKS *sibling*) wajib dipenuhi 100%.
* **Kriteria Penerimaan (*Acceptance Criteria*):**
  * *Given* dataset kurikulum dan KRS yang identik serta `randomSeed = 20261018`, *When* solver dijalankan berulang kali, *Then* hasil penempatan jadwal dan daftar kelas `UNASSIGNED` yang dihasilkan 100% identik.
  * *Given* hasil alokasi jadwal dari solver, *When* diuji menggunakan validator invarian, *Then* terdapat tepat **0 bentrok** ruang, dosen, preferensi dosen, blackout, maupun KRS mahasiswa.

---

<!-- [@req:FR-SCHED-04:MUST] [@criticality:high] -->
### `FR-SCHED-04`: Alokasi Parsial (`UNASSIGNED`) & Penyesuaian Semi-Otomatis
* **Aktor:** Admin BAAK
* **Prioritas:** Tinggi (MVP Core)
* **Deskripsi & Aturan Bisnis:**
  1. Jika kondisi *overconstrained* terjadi (jumlah ruang/waktu tidak cukup menampung seluruh kelas tanpa melanggar *Hard Constraint* setelah mencapai batas `maxBacktracks`), sistem tidak boleh gagal/macet, melainkan menyimpan kelas yang berhasil dijadwalkan dan memasukkan sisanya ke laci **`UNASSIGNED`**.
  2. Admin BAAK dapat menarik (*drag-and-drop*) kartu kelas dari laci `UNASSIGNED` (maupun menggeser kelas yang sudah terplot) ke dalam matriks kalender.
  3. **Sensor Bentrok Visual Instan ($0\text{ ms}$ Client-Side):** Saat kartu sedang di-*drag*, antarmuka langsung menghitung bitmask secara lokal dan memberi warna slot kalender:
     * **Hijau (`AVAILABLE`):** Slot aman, bebas bentrok, kapasitas ruang mencukupi.
     * **Merah (`CLASH_DANGER`):** Slot melanggar *Hard Constraint* (disertai *tooltip* alasan spesifik: bentrok NIM mahasiswa X, dosen tidak bersedia, menabrak *buffer* 15 menit, atau ruang kurang besar).
  4. Sistem menolak penyimpanan (*drop*) pada slot berwarna merah.
* **Kriteria Penerimaan (*Acceptance Criteria*):**
  * *Given* terdapat 3 kelas di dalam daftar `UNASSIGNED`, *When* Admin BAAK men-*drag* salah satu kelas ke slot yang bentrok dengan KRS 1 orang mahasiswa mengulang, *Then* slot menyala merah dan sistem memblokir aksi *drop* pada slot tersebut.

---

<!-- [@req:FR-SCHED-05:MUST] [@criticality:high] -->
### `FR-SCHED-05`: Alur Verifikasi & Approval Jadwal Master oleh Kaprodi
* **Aktor:** Admin BAAK, Kaprodi
* **Prioritas:** Tinggi (MVP Core)
* **Deskripsi & Aturan Bisnis:**
  1. Setelah draf jadwal siap, Admin BAAK mengajukan jadwal ke Kaprodi (status jadwal beralih ke `REVIEW_KAPRODI`).
  2. Kaprodi meninjau matriks jadwal master, statistik keterisian ruang, dan beban mengajar dosen.
  3. Kaprodi dapat memilih:
     * **Setujui (`APPROVE`):** Status jadwal beralih ke `PUBLISHED`, proyeksi kalender 16 minggu dibentuk, dan notifikasi SSE dikirimkan ke seluruh dosen dan mahasiswa.
     * **Tolak / Revisi (`REJECT`):** Kaprodi wajib mengisi catatan revisi, status jadwal kembali ke `DRAFT_REVISION`, dan notifikasi dikirim ke Admin BAAK.
* **Kriteria Penerimaan (*Acceptance Criteria*):**
  * *Given* jadwal berstatus `REVIEW_KAPRODI`, *When* Kaprodi menekan tombol Setujui, *Then* jadwal berubah menjadi `PUBLISHED` dengan *Optimistic Locking* (`version + 1`) dan dapat dilihat oleh mahasiswa.

---

<!-- [@req:FR-SCHED-06:MUST] [@criticality:high] -->
### `FR-SCHED-06`: Proyeksi Kalender 16 Minggu, Notifikasi SSE, & Ekspor Jadwal Resmi
* **Aktor:** Mahasiswa, Dosen, Kaprodi, Admin BAAK
* **Prioritas:** Tinggi (MVP Core)
* **Deskripsi & Aturan Bisnis:**
  1. Seluruh pengguna yang telah login dapat melihat jadwal perkuliahan dalam tampilan matriks waktu (*time-grid*) yang dapat dinavigasi per minggu (**Minggu ke-1 s.d. Minggu ke-16**).
  2. Mahasiswa hanya melihat jadwal kelas yang dikontrak pada KRS-nya; Dosen melihat jadwal mengajar pribadinya; Admin BAAK & Kaprodi dapat memfilter per ruangan, dosen, semester, atau kelas.
  3. **Real-Time SSE Stream:** Ketika terjadi pengesahan jadwal baru, persetujuan *reschedule*, atau *direct swap*, server mengirimkan event melalui *Server-Sent Events* (`/api/events/stream`) sehingga kalender di layar pengguna langsung diperbarui tanpa memuat ulang halaman (*page refresh*).
  4. Pengguna dapat mengekspor jadwal resmi ke dalam format **PDF** (lengkap dengan kop surat dan identitas visual resmi ITERA) dan **Excel (`.xlsx`)**.
* **Kriteria Penerimaan (*Acceptance Criteria*):**
  * *Given* Mahasiswa sedang membuka halaman kalender Minggu ke-4, *When* Kaprodi menyetujui tiket *reschedule* untuk salah satu kelas mahasiswa tersebut di Minggu ke-4, *Then* kartu jadwal pada layar mahasiswa berpindah ke slot baru secara *real-time* dalam $\le 1$ detik disertai *toast notification*.

---

<!-- [@req:FR-SCHED-07:MUST] [@criticality:high] -->
### `FR-SCHED-07`: Reschedule Perkuliahan Dinamis + Rekomendasi Slot & Soft Lock
* **Aktor:** Dosen, Kaprodi
* **Prioritas:** Tinggi (MVP Core)
* **Deskripsi & Aturan Bisnis:**
  1. Pada jadwal berstatus `PUBLISHED`, Dosen dapat memilih salah satu sesi mengajarnya untuk diajukan perubahan jadwal dengan memilih tipe:
     * **Insidental (`INCIDENTAL`):** Hanya mengubah 1 pertemuan pada minggu/tanggal spesifik.
     * **Permanen (`PERMANENT`):** Mengubah jadwal sesi tersebut mulai dari minggu terpilih hingga Minggu ke-16.
  2. **Validasi Batas Pengajuan H-1:** Pengajuan wajib dilakukan minimal H-1 sebelum tanggal pelaksanaan sesi asli maupun sesi target (sebelum pukul 00.00 WIB hari pelaksanaan).
  3. **Mesin Rekomendasi Slot Kosong ($\le 2.0$ detik):** Sistem melakukan operasi bitwise OR terhadap jadwal seluruh mahasiswa (NIM) di kelas tersebut, jadwal dosen pengampu, jendela *blackout*, dan jadwal ruangan pada minggu terkait untuk menyajikan daftar slot waktu & ruangan kosong yang 100% bebas bentrok.
  4. **Mekanisme `SOFT_LOCK`:** Saat dosen mengirimkan pengajuan pada slot rekomendasi terpilih, sistem memasang status `SOFT_LOCK` pada slot & ruangan target agar tidak dapat dipilih oleh pengajuan dosen lain selama tiket masih berstatus `WAITING_KAPRODI_APPROVAL`.
  5. Tiket diteruskan ke dasbor Kaprodi untuk disetujui atau ditolak.
* **Kriteria Penerimaan (*Acceptance Criteria*):**
  * *Given* Dosen mengajukan *Reschedule Insidental* untuk pertemuan Minggu ke-5, *When* sistem memindai slot kosong, *Then* dalam waktu $\le 2.0$ detik sistem hanya menampilkan slot dan ruangan yang bebas dari bentrok KRS seluruh mahasiswa kelas tersebut, *buffer* 15 menit terpenuhi, dan di luar jam *blackout*.
  * *Given* Slot X di Ruang GK1-101 telah diajukan oleh Dosen A (berstatus `SOFT_LOCK`), *When* Dosen B mencari rekomendasi slot di waktu yang sama, *Then* Ruang GK1-101 pada Slot X tidak muncul sebagai tersedia.

---

<!-- [@req:FR-SCHED-08:MUST] [@criticality:high] -->
### `FR-SCHED-08`: Pertukaran Jadwal Langsung (*Direct Swap*) dengan *Mutual Consent*
* **Aktor:** Dosen Pengaju (Dosen A), Dosen Mitra (Dosen B), Kaprodi
* **Prioritas:** Tinggi (MVP Core)
* **Deskripsi & Aturan Bisnis:**
  1. Dosen A dapat mengajukan pertukaran jadwal dan ruangan dengan sesi milik Dosen B dengan syarat mutlak:
     * **Durasi / Bobot SKS Sesi Wajib Identik:** Sesi yang dipertukarkan harus memiliki durasi waktu yang sama persis (misal: sesi 2 SKS Teori [100 menit] hanya dapat ditukar dengan sesi 2 SKS Teori [100 menit]).
     * **Tipe Pertukaran:** Dapat dipilih **Insidental** (1 pertemuan pada minggu spesifik) atau **Permanen** (sisa semester).
     * **Validasi Silang KRS & Kapasitas 0% Bentrok:** Sistem memvalidasi bahwa:
       * Seluruh mahasiswa Kelas A tidak mengalami bentrok KRS jika dipindahkan ke slot waktu Dosen B, dan kapasitas Ruang B $\ge$ jumlah mahasiswa Kelas A.
       * Seluruh mahasiswa Kelas B tidak mengalami bentrok KRS jika dipindahkan ke slot waktu Dosen A, dan kapasitas Ruang A $\ge$ jumlah mahasiswa Kelas B.
       * Dosen A dan Dosen B sama-sama tidak bentrok di slot tujuan dan tidak melanggar preferensi *Hard Constraint*.
  2. **Protokol Persetujuan Timbal Balik (*Mutual Consent*):**
     * Saat diajukan Dosen A, tiket berstatus `WAITING_PEER_CONSENT` dan kedua slot dipasang `SOFT_LOCK`.
     * Dosen B menerima notifikasi dan dapat memilih **Setuju** atau **Tolak**.
     * Jika Dosen B **Menolak**, tiket menjadi `REJECTED_BY_PEER` dan `SOFT_LOCK` dilepas.
     * Jika Dosen B **Menyetujui**, status tiket beralih menjadi `WAITING_KAPRODI_APPROVAL` dan baru masuk ke antrean verifikasi Kaprodi.
* **Kriteria Penerimaan (*Acceptance Criteria*):**
  * *Given* Dosen A (sesi 2 SKS) mencoba mengajukan *Direct Swap* dengan sesi Dosen B (3 SKS), *Then* sistem langsung menolak pengajuan karena durasi sesi tidak identik.
  * *Given* Dosen A mengajukan *Direct Swap* yang valid ke Dosen B, *When* Dosen B belum menyetujui tiket tersebut, *Then* tiket tersebut **tidak muncul** di daftar persetujuan Kaprodi.

---

<!-- [@req:FR-SCHED-09:MUST] [@criticality:high] -->
### `FR-SCHED-09`: Manajemen Kedaluwarsa Otomatis & SLA Timeout H-1 (`AUTO_EXPIRED`)
* **Aktor:** Background Worker (System Cron)
* **Prioritas:** Tinggi (MVP Core)
* **Deskripsi & Aturan Bisnis:**
  1. Pekerja latar belakang (*Background Cron Worker*) berjalan setiap menit untuk memeriksa seluruh tiket *Reschedule* dan *Direct Swap* yang masih menggantung (`WAITING_PEER_CONSENT` atau `WAITING_KAPRODI_APPROVAL`).
  2. Apabila waktu server telah melewati **pukul 00.00 WIB pada hari pelaksanaan sesi kuliah terkait (H-0)**—baik tanggal sesi awal maupun tanggal sesi tujuan mana yang lebih dulu tiba—dan tiket belum berstatus `APPROVED`:
     * Sistem secara atomik mengubah status tiket menjadi **`AUTO_EXPIRED`**.
     * Seluruh `SOFT_LOCK` pada slot terkait segera dilepaskan.
     * Sistem mengirimkan notifikasi SSE kepada dosen pengaju (dan dosen mitra) bahwa permohonan telah kedaluwarsa otomatis karena melewati batas SLA H-1.
* **Kriteria Penerimaan (*Acceptance Criteria*):**
  * *Given* sebuah tiket *Reschedule* untuk hari Rabu tanggal 21 Oktober 2026 masih berstatus `WAITING_KAPRODI_APPROVAL` pada Selasa malam pukul 23.59 WIB, *When* jam server menyentuh pukul 00.00.00 WIB tanggal 21 Oktober 2026, *Then* status tiket berubah otomatis menjadi `AUTO_EXPIRED` dan `SOFT_LOCK` dihapus.

---

<!-- [@req:FR-SCHED-10:MUST] [@criticality:high] -->
### `FR-SCHED-10`: Eksekusi *Administrative Emergency Override (Force Approve)*
* **Aktor:** Admin BAAK
* **Prioritas:** Menengah-Tinggi (MVP Core)
* **Deskripsi & Aturan Bisnis:**
  1. Dalam kondisi kahar/darurat pada hari pelaksanaan (H-0)—misalnya listrik laboratorium padam mendadak atau dosen mengalami darurat medis sehingga tiket terlanjur `AUTO_EXPIRED` atau perubahan harus dilakukan pada hari-H—Admin BAAK memiliki wewenang mengeksekusi **Emergency Override (*Force Approve*)**.
  2. Admin BAAK dapat mengaktifkan kembali tiket `AUTO_EXPIRED` atau memindahkan sesi kuliah pada hari-H dengan syarat:
     * **Wajib Mengisi Alasan Justifikasi Darurat (*Mandatory Audit Reason*):** Minimal 15 karakter.
     * **Tetap Melewati Validator Hard Constraint Real-Time:** Sistem tetap menjalankan pengecekan bitmask untuk memastikan perpindahan darurat tersebut **tidak menabrak** ruangan yang sedang dipakai maupun jadwal KRS mahasiswa. Jika bentrok, *override* tetap ditolak.
  3. Transaksi disimpan ke tabel `audit_logs` permanen dengan penanda `EMERGENCY_OVERRIDE` dan langsung menyiarkan notifikasi darurat via SSE ke dosen dan mahasiswa terkait.
* **Kriteria Penerimaan (*Acceptance Criteria*):**
  * *Given* sebuah tiket berstatus `AUTO_EXPIRED` pada hari-H, *When* Admin BAAK mengeksekusi *Force Approve* dengan mengisi alasan darurat dan slot target masih bebas bentrok, *Then* status tiket menjadi `OVERRIDE_APPROVED`, jadwal diperbarui, audit log tercatat, dan notifikasi SSE terkirim.

---

## 5. Siklus Status (*State Machines*)

### 5.1 Siklus Status Jadwal Master (`master_schedules.status`)
```
[ DRAFT ] ──(Admin Trigger Solver)──► [ GENERATING ]
    ▲                                       │
    │                                       ▼
    │                        [ DRAFT_READY / UNASSIGNED_PENDING ]
    │                                       │
    │                             (Admin Submit ke Kaprodi)
    │                                       ▼
[ DRAFT_REVISION ] ◄──(Kaprodi Tolak)── [ REVIEW_KAPRODI ]
                                             │
                                    (Kaprodi Setujui)
                                             ▼
                                      [ PUBLISHED ] (Form Preferensi Dosen Terkunci Permanen)
```

### 5.2 Siklus Status Tiket Reschedule & Direct Swap (`tickets.status`)
```
(Khusus Direct Swap)
[ WAITING_PEER_CONSENT ] ──(Dosen Mitra Tolak)──► [ REJECTED_BY_PEER ]
            │
   (Dosen Mitra Setuju)
            ▼
[ WAITING_KAPRODI_APPROVAL ] ──(Kaprodi Tolak)──────► [ REJECTED_BY_KAPRODI ]
            │                 ──(Kaprodi Setuju)─────► [ APPROVED ]
            │
   (Melewati Pukul 00.00 WIB H-0)
            ▼
     [ AUTO_EXPIRED ] ──(Admin BAAK Force Override + Audit Reason)──► [ OVERRIDE_APPROVED ]
```

---

## 6. Spesifikasi Kebutuhan Non-Fungsional (*Non-Functional Requirements*)

| ID | Parameter | Spesifikasi Target & Metrik Pengujian (Testable Metric) |
| :--- | :--- | :--- |
| **NFR-01** | **Availability** | Ketersediaan sistem minimum **99.5%** selama masa aktif semester perkuliahan. |
| **NFR-02** | **Reliability & Zero-Clash** | Toleransi pelanggaran *Hard Constraint* (bentrok ruang, buffer 15m, dosen aktif, preferensi dosen, KRS NIM mahasiswa, jendela blackout, SKS sibling) adalah **TEPAT 0% (Nol)**. Transaksi impor dan mutasi wajib bersifat **ACID Atomik**. |
| **NFR-03** | **Ergonomy & Visual UI** | Antarmuka kalender matriks (*time-grid*) menggunakan **SolidJS (Zero Virtual DOM)** dan **Panda CSS** dengan sensor warna visual instan ($0\text{ ms}$ latensi jaringan saat *drag-and-drop*) serta ukuran *tap target* minimum **44px** untuk aksesibilitas. |
| **NFR-04** | **Portability** | Berbasis standar web modern (HTML5/CSS Layers/ES2024) yang responsif di desktop, laptop, tablet, dan ponsel pintar lintas OS. |
| **NFR-05** | **Memory Budget** | Konsumsi *heap memory* runtime Bun selama komputasi solver berjalan dibatasi maksimal **$\le 512\text{ MB}$** dengan **0 memory leak**. |
| **NFR-06** | **Response Time** | - Eksekusi solver otomatis jadwal master selesai dalam **$\le 60\text{ detik}$** untuk beban $\le 300$ kelas.<br>- Pencarian rekomendasi slot kosong *reschedule* selesai dalam **$\le 2.0\text{ detik}$**.<br>- Kueri jadwal personal mahasiswa selesai dalam **$\le 150\text{ ms}$ (p95)** di bawah beban $\le 500$ pengguna konkuren. |
| **NFR-07** | **Safety** | *Not Applicable (N/A)* — Sistem informasi murni tanpa kendali instrumen perangkat keras berbahaya. |
| **NFR-08** | **Security, Concurrency & Audit** | - Kata sandi di-*hash* dengan **Native Bun Argon2id**.<br>- Autentikasi **Dual JWT** + otorisasi **Elysia RBAC Macro**.<br>- Proteksi *race condition* menggunakan **Optimistic Locking (`version`)** dan **Idempotency-Key (SHA-256, 24h TTL)**.<br>- Proteksi SQL Injection via **Drizzle ORM** dan relasi **`ON DELETE RESTRICT`**.<br>- Pencatatan `audit_logs` permanen untuk setiap perubahan jadwal. |
| **NFR-09** | **Language** | Seluruh label UI, format penanggalan/waktu (WIB), pesan kesalahan, dan dokumen ekspor menggunakan **Bahasa Indonesia baku**. |
| **NFR-10** | **Branding Compliance** | Tema antarmuka (token warna Panda CSS) dan dokumen PDF hasil ekspor wajib memuat identitas visual resmi, kop surat, dan logo **Institut Teknologi Sumatera (ITERA)**. *(Scope note MVP/hackathon: identitas visual ITERA ditunda ke rilis enterprise; MVP memakai tema Persona 5 + Orbit Planet dengan palet gold/ink/red. Amandemen ini dicatat di tech stack.md §11.)* |

---

## 7. Kontrak Struktur Berkas Impor Atomik (`.xlsx`)

Untuk memenuhi `FR-SCHED-02`, berkas spreadsheet yang diunggah ke endpoint `POST /api/import/batch` wajib memiliki tepat 4 *sheet* dengan nama dan kolom berikut:

### Sheet 1: `Ruangan`
| Kolom | Tipe Data | Contoh | Aturan Validasi TypeBox |
| :--- | :--- | :--- | :--- |
| `kode_ruang` | String (PK) | `GK1-302` | Wajib unik, panjang 3–20 karakter, alfanumerik & tanda hubung. |
| `nama_ruang` | String | `Ruang Kelas GKU 1 Lt. 3` | Wajib diisi, maks 100 karakter. |
| `kapasitas` | Integer | `60` | Bilangan bulat positif $\ge 10$ dan $\le 500$. |
| `tipe_ruang` | Enum | `TEORI` | Wajib bernilai `TEORI` atau `LAB`. |
| `kategori` | Enum | `GKU` | Wajib bernilai `PRODI` atau `GKU`. |

### Sheet 2: `Dosen`
| Kolom | Tipe Data | Contoh | Aturan Validasi TypeBox |
| :--- | :--- | :--- | :--- |
| `nip` | String (PK) | `199008152019031012` | Wajib unik, angka/alfanumerik 5–30 karakter. |
| `nama_dosen` | String | `Dr. Budi Santoso, S.Kom., M.T.` | Wajib diisi, maks 120 karakter. |
| `email` | String | `budi.santoso@if.itera.ac.id` | Format email valid dan unik. |

### Sheet 3: `Matakuliah_Kelas`
| Kolom | Tipe Data | Contoh | Aturan Validasi TypeBox |
| :--- | :--- | :--- | :--- |
| `kode_mk` | String | `IF2104` | Kode mata kuliah, 4–15 karakter. |
| `nama_mk` | String | `Dasar Rekayasa Perangkat Lunak` | Wajib diisi, maks 120 karakter. |
| `sks` | Integer | `3` | Bilangan bulat antara `1` s.d. `6`. |
| `tipe_mk` | Enum | `TEORI` | Wajib bernilai `TEORI` atau `LAB`. |
| `semester_mk`| Integer | `3` | Semester kurikulum antara `1` s.d. `8`. |
| `nama_kelas` | String | `RA` | Kode paralel kelas (kombinasi `kode_mk` + `nama_kelas` wajib unik). |
| `nip_dosen` | String (FK) | `199008152019031012` | Wajib merujuk pada `nip` yang ada di Sheet `Dosen`. |

### Sheet 4: `KRS_Mahasiswa`
| Kolom | Tipe Data | Contoh | Aturan Validasi TypeBox |
| :--- | :--- | :--- | :--- |
| `nim` | String | `125140075` | NIM mahasiswa (8–15 digit). |
| `nama_mhs` | String | `Dzulkifli Anwar` | Wajib diisi, maks 120 karakter. |
| `semester_mhs`| Integer | `3` | Semester aktif mahasiswa (`1` s.d. `14`). |
| `kode_mk` | String (FK) | `IF2104` | Wajib merujuk pada kombinasi `kode_mk` + `nama_kelas` di Sheet 3. |
| `nama_kelas` | String (FK) | `RA` | Wajib merujuk pada kombinasi `kode_mk` + `nama_kelas` di Sheet 3. |
| `mengulang` | Boolean | `FALSE` | Bernilai `TRUE` atau `FALSE` (atau `1`/`0`). |

*(Catatan Validasi Tambahan: Saat memproses Sheet 4, sistem menghitung total mahasiswa per kelas. Jika jumlah mahasiswa di suatu kelas melebihi kapasitas ruangan terbesar yang bertipe sesuai di Sheet 1, transaksi langsung ditolak saat validasi awal).*

---

## 8. Batasan Ruang Lingkup (*Out of Scope*)

Untuk menjaga fokus rekayasa sistem, ORBIT secara tegas **TIDAK mencakup**:
1. Transaksi pengisian, perwalian, atau perubahan Kartu Rencana Studi (KRS) oleh mahasiswa (ORBIT menerima hasil akhir KRS melalui impor atomik).
2. Pencatatan daftar hadir / presensi harian perkuliahan mahasiswa dan berita acara pengajaran harian.
3. Manajemen pembayaran Uang Kuliah Tunggal (UKT) atau penilaian indeks prestasi akademik (IPK/KHS).

---

## 9. Matriks Kerunutan (*Traceability Matrix*)

| ID Kebutuhan | Nama Kebutuhan | Artefak Desain (SKPL) | Target Sprint (SDLC) | Test Gate (XP TDD) |
| :--- | :--- | :--- | :--- | :--- |
| **FR-SCHED-01** | Master Data, Blackout GKU, & Kunci Preferensi | UC-1, AD-1, CD-1 | Sprint 1 | `tests/unit/preferences.test.ts` |
| **FR-SCHED-02** | Impor Batch Atomik (`.xlsx` 4-Sheet) | UC-1, AD-1, SD-1 | Sprint 1 | `tests/integration/atomic-import.test.ts` |
| **FR-SCHED-03** | Generator Jadwal Deterministik (Fixed Seed) | UC-1, AD-1, SD-2 | Sprint 2 | `tests/unit/csp-solver.test.ts` |
| **FR-SCHED-04** | Alokasi Parsial (`UNASSIGNED`) & Drag-Drop | UC-1, AD-1, SD-2 | Sprint 2 & 4 | `tests/unit/clash-sensor.test.ts` |
| **FR-SCHED-05** | Alur Verifikasi & Approval Kaprodi | UC-1, AD-1, SD-3 | Sprint 5 | `tests/integration/approval.test.ts` |
| **FR-SCHED-06** | Kalender 16 Minggu, SSE, & Ekspor PDF/Excel | UC-1, AD-1, SD-6 | Sprint 4 | `tests/integration/sse-export.test.ts` |
| **FR-SCHED-07** | Reschedule Dinamis + Rekomendasi & Soft Lock | UC-1, AD-3, SD-4 | Sprint 3 | `tests/unit/reschedule-slots.test.ts` |
| **FR-SCHED-08** | Direct Swap Setara SKS + Mutual Consent | UC-1, AD-2, SD-5 | Sprint 3 | `tests/integration/direct-swap.test.ts` |
| **FR-SCHED-09** | Manajemen Kedaluwarsa & SLA Timeout H-1 | UC-1, AD-3, AD-4 | Sprint 5 | `tests/unit/sla-worker.test.ts` |
| **FR-SCHED-10** | Administrative Emergency Override BAAK | UC-1, AD-4 | Sprint 5 | `tests/integration/override.test.ts` |

---

## 10. Addendum A — Port Penuh Prototipe ORBIT v1.2 ke Frontend (Opsi A)

| Atribut | Detail |
| :--- | :--- |
| **Sumber** | `orbit-v1.2.zip` → `index.html`, `README.md`, `WCAG-AUDIT.md`, `WCAG-MATRIX.md`, `audit-results.json` |
| **Keputusan Pengguna** | **Opsi A — port penuh perilaku simulasi** (UI + alur demo dipindah apa adanya; data mock/`localStorage`; tanpa backend) |
| **Status** | DIAJUKAN — menunggu persetujuan. Baseline §1–§9 tidak diubah. |

<!-- [@req:PORT-01:MUST] [@criticality:high] -->
### `@req:PORT-01:MUST` — Port penuh, berjalan tanpa backend
Aplikasi di `apps/web` harus membuka **landing** dengan headline `SETIAP JADWAL. SATU ORBIT.`, empat kartu peran (MAHASISWA, DOSEN, KAPRODI, BAAK), tombol `MASUK ↗` menuju layar login, dan login akun demo (mis. `baak`) menuju workspace peran tersebut. **Tidak boleh ada satu pun `fetch`, XHR, atau `EventSource` ke `apps/api`**; seluruh state berasal dari data simulasi lokal dan `localStorage`.
- *Kriteria teramati:* setelah klik `MASUK ↗` dan mengetik `baak`, halaman menampilkan sidebar BAAK (Beranda/Data/Jadwal/Lainnya) tanpa permintaan jaringan; tombol `↗ Keluar demo` kembali ke landing.

<!-- [@req:PORT-02:MUST] [@criticality:high] -->
### `@req:PORT-02:MUST` — Empat workspace dan navigasi sesuai prototipe
Setiap peran harus memiliki nav persis: MAHASISWA `[Jadwal, Perubahan, Lainnya]`, DOSEN `[Jadwal, Pengajuan, Preferensi, Lainnya]`, KAPRODI `[Persetujuan, Jadwal, Statistik, Lainnya]`, BAAK `[Beranda, Data, Jadwal, Lainnya]`. Tombol aktif ditandai `aria-current="page"` dan senyawa visual gold.
- *Kriteria teramati:* berpindah nav mengganti konten `main` dan tidak mengubah peran; keluar demo mengembalikan landing.

<!-- [@req:PORT-03:MUST] [@criticality:high] -->
### `@req:PORT-03:MUST` — Kalender 16 minggu, tiga mode, dan blackout
Kalender harus menampilkan Minggu `01`–`16` (default `05`), mode `Harian`/`Mingguan`/`Agenda`, hari Senin–Jumat 07.00–18.00, 7 course contoh, dan blackout Senin–Kamis 12.00–13.00 serta Jumat 11.30–13.30. Klik event membuka sheet detail.
- *Kriteria teramati:* tombol `‹` di minggu 1 disabled, `›` di minggu 16 disabled; mode mingguan menampilkan 5 kolom hari + label blackout; klik event `Basis Data` membuka dialog berisi `IF201 / RA` dan jam `07.00–08.40`.

<!-- [@req:PORT-04:MUST] [@criticality:high] -->
### `@req:PORT-04:MUST` — Alur simulasi dosen, kaprodi, dan preferensi
Harus tersedia: pengajuan reschedule/swap dengan cakupan `Insidental`/`Permanen`, tinjau pengajuan, daftar tiket, keputusan setuju/tolak (penolakan **wajib** alasan), pembatalan oleh pengaju, notifikasi `Tandai dibaca`, profil, pengaturan gerak/atmosfer yang tersimpan di `localStorage`, dan preferensi waktu dengan validasi 07.00–18.00 interval 5 menit.
- *Kriteria teramati:* menolak tiket tanpa alasan menampilkan error inline `Isi alasan penolakan sebelum menolak pengajuan.`; rentang `08:33–10:00` ditolak dengan error `Rentang harus valid: 07.00–18.00, interval 5 menit, dan mulai sebelum selesai.` (catatan koreksi: `08:30` adalah tick 5 menit yang valid menurut prototype, sehingga bukan contoh invalid).

<!-- [@req:PORT-05:MUST] [@criticality:high] -->
### `@req:PORT-05:MUST` — Alur simulasi BAAK dan Kaprodi
Generator simulasi harus menetapkan `allocated = 297` setelah ±2,2 detik; editor BAAK harus menyediakan penempatan sesi `UNASSIGNED`, undo/redo, simpan draf (commit lokal), dan tombol `Ajukan ke Kaprodi` yang aktif hanya jika `allocated === 300` dan tanpa staged. Kaprodi harus bisa `Terbitkan demo` / `Minta revisi demo`. Impor atomik dan ekspor CSV harus tersedia sebagai simulasi.
- *Kriteria teramati:* sebelum generator, Beranda menampilkan `297/300`; setelah generator + 3 kali `stage` + `commitDraft`, Beranda menampilkan `300/300` dan tombol `Ajukan ke Kaprodi` tidak disabled; `Unduh CSV contoh` menghasilkan `orbit-demo.csv`.

<!-- [@req:PORT-06:MUST] [@criticality:medium] -->
### `@req:PORT-06:MUST` — Paritas visual dan motion via Panda CSS
Warna harus memakai token Panda: `orbit.gold #C0A146`, `orbit.ink #1F1A17`, `orbit.red #DA251C`, `paper #F3EAD6`, `muted #B5A99A`, `line #51483B`, `surface #29231E`, `green #34D399`, `warn #FBBF24`, `danger #F87171`, `info #60A5FA`. Tipografi Oxanium (display) + Inter (body), dark mode, `clip-path` angular, animasi orbit/slam/wipe/slide, target ≥44px, dan `prefers-reduced-motion: reduce` mematikan animasi.
- *Kriteria teramati:* `bun x panda codegen` menghasilkan token di `apps/web/styled-system/tokens`; tidak ada blok `<style>` inline baru di komponen; tombol `Jeda gerak` menambah/hapus kelas `no-motion` pada `body` dan bertahan setelah reload.

<!-- [@req:PORT-07:MUST] [@criticality:high] -->
### `@req:PORT-07:MUST` — Aksesibilitas setara prototipe
Harus ada skip-link `Lewati ke konten utama`, satu `<main id="main">`, label terhubung pada semua input/select/textarea, `aria-pressed` pada toggle, dialog dengan background `inert`, focus trap + Escape + pengembalian fokus ke pemicu, toast `role="status" aria-live="polite"`, dan error inline `role="alert"`.
- *Kriteria teramati:* Tab dari skip-link menuju `main`; Escape menutup sheet dan mengembalikan fokus ke tombol pemicu; semua kontrol yang terlihat berukuran ≥44px.

<!-- [@req:PORT-08:MUST] [@criticality:medium] -->
### `@req:PORT-08:MUST` — Implementasi SolidJS + Panda CSS dan gate hijau
Port harus ditulis dengan SolidJS signals/store dan Panda CSS (`css`/`cva`/tokens), bukan string class tak bertipe. Modul presentasi lama yang tersubstitusi (`views/*.tsx`, `TimeGrid.tsx`, `slot.recipe.ts`, `AuthContext.tsx`) harus dihapus agar tidak ada dead code; layanan domain lama yang diuji (`clash-sensor`, `grid-calculator`) tetap dipertahankan.
- *Kriteria teramati:* `cd apps/web && bun x tsc --noEmit` EXIT 0; `bun run build` EXIT 0; `task ci` EXIT 0.

---

## 11. Addendum B — Migrasi Skema & Traceability FR-SCHED-11/12/13 (Kebijakan A)

| Atribut | Detail |
| :--- | :--- |
| **Sumber** | `docs/PRD revisi.md` FR-SCHED-11/12/13, `docs/TDD revisi.md` R-09/R-10/R-11/R-12/R-14/R-17 |
| **Keputusan Pengguna** | **A** — kebijakan reset administratif ditetapkan di addendum ini: hanya BAAK dengan verifikator BAAK lain, alasan wajib ≥15 karakter, audit tanpa password/token, dan cabut seluruh sesi. |
| **Status** | DIAJUKAN — menunggu persetujuan. Addendum A (Opsi A frontend) tidak diubah. |

<!-- [@req:DB-01:MUST] [@criticality:high] -->
### `@req:DB-01:MUST` — Paritas skema database
Seluruh 16 tabel yang didefinisikan di `apps/api/src/db/schema/*.ts` harus tersedia di MariaDB `orbit`, termasuk `users`, `sse_events`, `audit_logs`, `krs_entries`, dan `soft_locks` yang saat ini belum ada. Proses sinkronisasi harus dapat diulang (`idempotent`) tanpa menghapus data.
- *Kriteria teramati:* `SHOW TABLES` menampilkan 16 tabel; tes `soft_locks`, `atomic-import`, `approval`, `events`, `preferences` tidak lagi gagal karena `ER_NO_SUCH_TABLE`.

<!-- [@req:NOTIF-01:MUST] [@criticality:medium] -->
### `@req:NOTIF-01:MUST` — Notification center & riwayat terotorisasi (FR-SCHED-11)
Notifikasi persisten tersimpan per akun dengan status read/unread, filter `unread`/`action`, dan penandaan dibaca hanya untuk milik sendiri. Riwayat perubahan menampilkan before/after dari `audit_logs`; audit hanya dapat dibaca BAAK dan bersifat read-only. Membaca notifikasi **tidak** mengubah status objek/tiket.
- *Kriteria teramati:* `GET /api/me/notifications` mengembalikan notifikasi akun yang login; `POST /api/me/notifications/:id/read` menolak notifikasi akun lain (403/404); `GET /api/admin/audit` ditolak untuk DOSEN (403); setelah mark-read status tiket tetap tidak berubah.

<!-- [@req:PREF-01:MUST] [@criticality:medium] -->
### `@req:PREF-01:MUST` — Preferensi pengalaman per akun (FR-SCHED-12)
`GET`/`PATCH /api/me/preferences` menyimpan `calendarMode`, `density`, `motion`, `ambience` per user di tabel `user_preferences` (satu baris per user). Nilai enum divalidasi; akun tidak dapat membaca/mengubah preferensi akun lain; dark mode only; `prefers-reduced-motion` perangkat tetap mengalahkan preferensi `motion` tersimpan di sisi klien.
- *Kriteria teramati:* PATCH sebagai user A lalu GET dari perangkat/sesi lain dengan user A mengembalikan nilai sama; GET dengan user B tidak mengembalikan data user A; PATCH `calendarMode: "invalid"` ditolak 400.

<!-- [@req:SEC-01:MUST] [@criticality:high] -->
### `@req:SEC-01:MUST` — Keamanan akun & administrative recovery (FR-SCHED-13, Kebijakan A)
Login menolak akun tanpa role tepat satu dari `BAAK|KAPRODI|DOSEN|MAHASISWA`. `POST /api/me/change-password` memverifikasi password saat ini. `POST /api/admin/users/:id/reset-password` hanya untuk BAAK, wajib menyertakan `verifierId` yang merupakan akun BAAK **lain** yang aktif, `verificationProof`, dan `reason` ≥15 karakter; password lama tidak diperlukan. Reset menaikkan `users.authVersion`, mencabut seluruh `refresh_tokens`, menulis `audit_logs` tanpa password/token, dan membuat seluruh access token lama (bersama SSE privat) ditolak dengan 401.
- *Kriteria teramati:* permintaan reset oleh DOSEN ditolak 403; reset tanpa verifikator BAAK lain atau alasan <15 karakter ditolak 400; setelah reset berhasil, access token lama menghasilkan 401 pada endpoint terlindungi dan SSE; entri audit berisi actor/verifier/reason tetapi tidak berisi password atau token.

---

## 12. Addendum C — Gate Hijau (Anti-Slop & Determinismus Tes)

<!-- [@req:QUAL-01:MUST] [@criticality:medium] -->
### `@req:QUAL-01:MUST` — Nol pelanggaran anti-slop pada `asep check --rigor T2`
Seluruh file sumber harus bebas dari `else`, `if` bertingkat >1, dan komentar banner dekoratif sesuai aturan XP/SDLC. Refaktor wajib **tanpa mengubah perilaku**: tes yang ada tetap lolos.
- *Kriteria teramati:* `asep check --rigor T2` melaporkan `anti_slop_violations = 0` dan `passed = true`.

<!-- [@req:TEST-01:MUST] [@criticality:medium] -->
### `@req:TEST-01:MUST` — Tes integrasi deterministik
Tes `preferences-route` harus lolos dalam suite penuh tanpa bergantung pada urutan file atau sisa baris `master_schedules` dari tes lain.
- *Kriteria teramati:* `bun test` (seluruh suite)EXIT 0 dengan 0 fail.
