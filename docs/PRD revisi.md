# MASTER PRODUCT REQUIREMENTS DOCUMENT (PRD)
## ORBIT: Operational Rescheduling & Batch Instruction Timetabling

| Atribut Dokumen | Detail Spesifikasi |
| :--- | :--- |
| **Kode Dokumen** | `GL01-ORBIT-PRD-v1.1` |
| **Status** | REVISED BASELINE — keputusan FDD disepakati; rekonsiliasi dokumen untuk review, belum diverifikasi terhadap implementasi |
| **Konteks Terpadu** | 1. Tugas Besar Rekayasa Perangkat Lunak (Teknik Informatika - ITERA)<br>2. GDGOC ITB Stack 2026 (*Case 1: Smarter Campus and Learning*) |
| **Metodologi SDLC** | Hybrid Scrum / Extreme Programming (XP) |
| **Tech Stack Resmi** | Bun v1.4+, TypeScript Strict, ElysiaJS v1.4+, TypeBox, Drizzle ORM v0.45+, MariaDB 13.x (InnoDB), SolidJS v1.9+, Panda CSS v2.x, Vite v6.x, Biome v2.x |

---

## 0. Riwayat revisi dan otoritas

v1.1 merekonsiliasi PRD v1.0 dengan FDD v1.0 §11 (R-01–R-19). ID lama dipertahankan; FR-SCHED-11–13 ditambahkan untuk kebutuhan lintas role. PRD adalah sumber aturan bisnis, FDD sumber pengalaman pengguna, TDD sumber kontrak teknis. Ketentuan bisnis yang tidak direvisi tetap berlaku. Rincian teknis baru dalam TDD masih memerlukan review; tidak ada klaim fitur telah diimplementasikan. Jika tech stack v1.0 masih menyebut TTL SOFT_LOCK 15 menit, ketentuan tersebut tidak berlaku bagi tiket waiting.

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

**Kebijakan akun:** tepat satu role dari empat kode di atas per akun; role ditentukan server, tidak ada pemilihan atau perpindahan role. Akses diperiksa per resource dan cakupan data, bukan hanya menu. Pemulihan kredensial mengikuti FR-SCHED-13; tidak seluruh BAAK otomatis berwenang mereset sandi.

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
  5. Preferensi tetap terkunci setelah generate, termasuk saat `DRAFT_REVISION`. BAAK dapat membuka kembali pengumpulan preferensi secara eksplisit sebelum publikasi; draf terdahulu menjadi tidak layak diajukan hingga diregenerasi. Jadwal `PUBLISHED` tidak dapat dibuka kembali melalui fungsi ini.
* **Kriteria Penerimaan (*Acceptance Criteria*):**
  * *Given* status jadwal adalah `DRAFT`, *When* Dosen menandai hari Senin pukul 07.00–10.00 sebagai tidak bersedia, *Then* bitmask ketidaktersediaan dosen disimpan dan akan diperlakukan sebagai *Hard Constraint* oleh solver.
  * *Given* status jadwal berubah menjadi `GENERATING` atau `REVIEW_KAPRODI`, *When* Dosen mencoba mengubah preferensi waktu, *Then* sistem menolak perubahan dengan kode HTTP `403 Forbidden`.
  * *Given* draf telah dihasilkan tetapi belum diterbitkan, *When* BAAK membuka pengumpulan preferensi, *Then* draf lama tidak dapat diajukan dan perubahan preferensi memerlukan generate ulang.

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
  4. Alur impor adalah Preview → Validate → Commit. Preview/validasi tidak menyimpan master data; commit membutuhkan konfirmasi dan validasi ulang terhadap data aktual. Hasil validasi yang usang tidak boleh digunakan untuk menimpa perubahan lain.
* **Kriteria Penerimaan (*Acceptance Criteria*):**
  * *Given* berkas `.xlsx` berisi 2.000 baris KRS valid namun baris ke-1.999 merujuk pada `Kode MK` yang tidak ada di Sheet `Matakuliah_Kelas`, *When* Admin BAAK mengunggah berkas tersebut, *Then* **0 baris** tersimpan ke MariaDB dan sistem menampilkan pesan error spesifik menunjuk ke Sheet `KRS_Mahasiswa` baris 1.999.
  * *Given* preview valid, *When* data berubah atau berkas berbeda sebelum commit, *Then* sistem meminta validasi ulang; tidak ada commit parsial.

---

<!-- [@req:FR-SCHED-03:MUST] [@criticality:high] -->
### `FR-SCHED-03`: Generator Jadwal Master Otomatis Deterministik
* **Aktor:** Admin BAAK
* **Prioritas:** Tinggi (MVP Core)
* **Deskripsi & Aturan Bisnis:**
  1. Admin BAAK memasukkan angka `fixedRandomSeed` (atau menggunakan *seed* yang digenerasi dan ditampilkan sistem) lalu memicu eksekusi solver.
  2. Solver memecah mata kuliah $> 3$ SKS sesuai aturan invarian, membangun *Static Conflict Graph* berdasarkan irisan dosen dan KRS NIM mahasiswa, serta mengeksekusi algoritma *Backtracking CSP* dengan heuristik *Minimum Remaining Values* (MRV) dan *Degree Heuristic*.
  3. Seluruh aturan *Hard Constraint* (Ruang + Buffer 15m, Dosen Aktif, Preferensi Ketidaktersediaan Dosen, KRS NIM Mahasiswa, Jendela *Blackout*, serta larangan hari yang sama untuk pecahan SKS *sibling*) wajib dipenuhi 100%.
  4. Generate hanya tersedia ketika data master, periode semester, dan konfigurasi wajib siap. Pengguna dapat memantau status pekerjaan aktual setelah berpindah halaman; progres tidak boleh direkayasa. Hasil parsial bukan kegagalan total.
* **Kriteria Penerimaan (*Acceptance Criteria*):**
  * *Given* dataset kurikulum dan KRS yang identik serta `randomSeed = 20261018`, *When* solver dijalankan berulang kali, *Then* hasil penempatan jadwal dan daftar kelas `UNASSIGNED` yang dihasilkan 100% identik.
  * *Given* hasil alokasi jadwal dari solver, *When* diuji menggunakan validator invarian, *Then* terdapat tepat **0 bentrok** ruang, dosen, preferensi dosen, blackout, maupun KRS mahasiswa.
  * *Given* solver selesai dengan sesi belum teralokasi, *Then* status menjadi `UNASSIGNED_PENDING`; hasil lengkap dan valid menjadi `DRAFT_READY`.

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
  5. Penempatan juga dapat dilakukan tanpa drag-and-drop melalui pemilihan sesi dan slot valid. Perubahan editor ditampung sebagai draf lokal dengan undo/redo sebelum commit; server memvalidasi keseluruhan batch secara atomik dengan versi dan idempotensi.
  6. Jadwal valid tetapi belum lengkap tetap `UNASSIGNED_PENDING`; pengajuan dan publikasi hanya boleh jika semua sesi wajib teralokasi dan seluruh hard constraint terpenuhi.
* **Kriteria Penerimaan (*Acceptance Criteria*):**
  * *Given* terdapat 3 kelas di dalam daftar `UNASSIGNED`, *When* Admin BAAK men-*drag* salah satu kelas ke slot yang bentrok dengan KRS 1 orang mahasiswa mengulang, *Then* slot menyala merah dan sistem memblokir aksi *drop* pada slot tersebut.
  * *Given* satu penempatan batch tidak valid atau versi usang, *Then* tidak ada perubahan yang tersimpan; jika masih ada UNASSIGNED, submit/publish ditolak server.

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
  4. Server memvalidasi ulang kelengkapan, hard constraint, status dan versi saat submit maupun approve. Kaprodi tidak mengedit isi draf secara sepihak. Review menyertakan distribusi sesi per hari, keterisian ruang dan beban dosen; keputusan dicatat beserta pelaku, waktu dan catatan (wajib untuk revisi, opsional untuk approval).
* **Kriteria Penerimaan (*Acceptance Criteria*):**
  * *Given* jadwal berstatus `REVIEW_KAPRODI`, *When* Kaprodi menekan tombol Setujui, *Then* jadwal berubah menjadi `PUBLISHED` dengan *Optimistic Locking* (`version + 1`) dan dapat dilihat oleh mahasiswa.
  * *Given* terdapat sesi belum teralokasi atau constraint dilanggar, *When* submit/approve diminta, *Then* transisi ditolak tanpa publikasi.

---

<!-- [@req:FR-SCHED-06:MUST] [@criticality:high] -->
### `FR-SCHED-06`: Proyeksi Kalender 16 Minggu, Notifikasi SSE, & Ekspor Jadwal Resmi
* **Aktor:** Mahasiswa, Dosen, Kaprodi, Admin BAAK
* **Prioritas:** Tinggi (MVP Core)
* **Deskripsi & Aturan Bisnis:**
  1. Seluruh pengguna yang telah login dapat melihat jadwal perkuliahan dalam tampilan matriks waktu (*time-grid*) yang dapat dinavigasi per minggu (**Minggu ke-1 s.d. Minggu ke-16**).
  2. Mahasiswa hanya melihat jadwal kelas yang dikontrak pada KRS-nya; Dosen melihat jadwal mengajar pribadinya; Admin BAAK & Kaprodi dapat memfilter per ruangan, dosen, semester, atau kelas.
  3. **Real-Time SSE Stream:** Ketika terjadi pengesahan jadwal baru, persetujuan *reschedule*, atau *direct swap*, server mengirimkan event melalui *Server-Sent Events* (`/api/events/stream`) sehingga kalender di layar pengguna langsung diperbarui tanpa memuat ulang halaman (*page refresh*).
  4. Pengguna dapat mengekspor jadwal resmi ke dalam format **PDF** (identitas ORBIT pada MVP; kop surat dan identitas ITERA pada enterprise sesuai NFR-10) dan **Excel (`.xlsx`)**.
  5. Notifikasi relevan disimpan di database dan didistribusikan lewat SSE; status dibaca independen dari kebutuhan tindakan. Pengguna hanya melihat notifikasi dan riwayat yang diotorisasi. Riwayat perubahan menyimpan before/after dan waktu publikasi.
  6. Ekspor PDF/Excel mendukung minggu terpilih atau seluruh semester aktif. Mahasiswa/Dosen hanya jadwal personal; BAAK/Kaprodi jadwal resmi dengan filter administratif yang tersedia. Ekspor resmi berasal dari snapshot `PUBLISHED` konsisten, termasuk perubahan sah, bukan draf lokal.
* **Kriteria Penerimaan (*Acceptance Criteria*):**
  * *Given* Mahasiswa sedang membuka halaman kalender Minggu ke-4, *When* Kaprodi menyetujui tiket *reschedule* untuk salah satu kelas mahasiswa tersebut di Minggu ke-4, *Then* kartu jadwal pada layar mahasiswa berpindah ke slot baru secara *real-time* dalam $\le 1$ detik disertai *toast notification*.
  * *Given* koneksi SSE terputus, *When* pengguna kembali online, *Then* notifikasi yang relevan tetap tersedia dan kalender disinkronkan; ekspor tidak mencampur dua versi data.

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
  6. Pemilihan rekomendasi tidak mengunci slot; submit memvalidasi ulang dan mengambil lock atomik. Lock tidak memiliki TTL 15 menit: bertahan sampai keputusan, cancel atau SLA; jadwal asal tetap berlaku selama waiting. Perubahan permanen memeriksa dan melindungi seluruh minggu terdampak.
  7. Pengaju dapat membatalkan tiket sendiri selama waiting (`CANCELLED_BY_REQUESTER`). Penolakan Kaprodi membutuhkan alasan; review menampilkan before/after, cakupan, jumlah peserta terdampak, deadline dan hasil validasi.
* **Kriteria Penerimaan (*Acceptance Criteria*):**
  * *Given* Dosen mengajukan *Reschedule Insidental* untuk pertemuan Minggu ke-5, *When* sistem memindai slot kosong, *Then* dalam waktu $\le 2.0$ detik sistem hanya menampilkan slot dan ruangan yang bebas dari bentrok KRS seluruh mahasiswa kelas tersebut, *buffer* 15 menit terpenuhi, dan di luar jam *blackout*.
  * *Given* Slot X di Ruang GK1-101 telah diajukan oleh Dosen A (berstatus `SOFT_LOCK`), *When* Dosen B mencari rekomendasi slot di waktu yang sama, *Then* Ruang GK1-101 pada Slot X tidak muncul sebagai tersedia.
  * *Given* pengaju membatalkan tiket waiting, *Then* lock dilepas atomik, jadwal lama tetap berlaku, audit dan notifikasi tercatat.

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
  3. Kandidat swap hanya memuat sesi valid; cakupan permanen diperiksa pada seluruh minggu terdampak. Kedua slot dan seluruh instance terkait dilindungi sepanjang waiting, tanpa TTL 15 menit. Pengaju dapat cancel sebelum approval; seluruh keputusan dan pelepasan lock mengikuti §5.2. Penolakan Kaprodi wajib disertai alasan; kewajiban alasan penolakan mitra masih perlu keputusan (lihat §10).
* **Kriteria Penerimaan (*Acceptance Criteria*):**
  * *Given* Dosen A (sesi 2 SKS) mencoba mengajukan *Direct Swap* dengan sesi Dosen B (3 SKS), *Then* sistem langsung menolak pengajuan karena durasi sesi tidak identik.
  * *Given* Dosen A mengajukan *Direct Swap* yang valid ke Dosen B, *When* Dosen B belum menyetujui tiket tersebut, *Then* tiket tersebut **tidak muncul** di daftar persetujuan Kaprodi.
  * *Given* satu minggu dalam swap permanen tidak valid, *Then* kandidat ditolak; cancel/reject/expire tidak mengubah jadwal aktif.

---

<!-- [@req:FR-SCHED-09:MUST] [@criticality:high] -->
### `FR-SCHED-09`: Manajemen Kedaluwarsa Otomatis & SLA Timeout H-1 (`AUTO_EXPIRED`)
* **Aktor:** Background Worker (System Cron)
* **Prioritas:** Tinggi (MVP Core)
* **Deskripsi & Aturan Bisnis:**
  1. Pekerja latar belakang (*Background Cron Worker*) berjalan setiap menit untuk memeriksa seluruh tiket *Reschedule* dan *Direct Swap* yang masih menggantung (`WAITING_PEER_CONSENT` atau `WAITING_KAPRODI_APPROVAL`).
  2. Apabila waktu server telah mencapai atau melewati **pukul 00.00 WIB pada hari pelaksanaan sesi kuliah terkait (H-0)**—baik tanggal sesi awal maupun tanggal sesi tujuan mana yang lebih dulu tiba—dan tiket belum berstatus `APPROVED`:
     * Sistem secara atomik mengubah status tiket menjadi **`AUTO_EXPIRED`**.
     * Seluruh `SOFT_LOCK` pada slot terkait segera dilepaskan.
     * Sistem mengirimkan notifikasi SSE kepada dosen pengaju (dan dosen mitra) bahwa permohonan telah kedaluwarsa otomatis karena melewati batas SLA H-1.
  3. Cutoff dihitung dari tanggal paling awal sesi asli atau tujuan (termasuk kedua sesi swap). Server menolak approval normal pada atau setelah cutoff meskipun cron belum berjalan. Transisi status, pelepasan lock, audit dan persistensi notifikasi harus konsisten.
* **Kriteria Penerimaan (*Acceptance Criteria*):**
  * *Given* sebuah tiket *Reschedule* untuk hari Rabu tanggal 21 Oktober 2026 masih berstatus `WAITING_KAPRODI_APPROVAL` pada Selasa malam pukul 23.59 WIB, *When* jam server mencapai pukul 00.00.00 WIB tanggal 21 Oktober 2026, *Then* persetujuan normal langsung ditolak; worker pada siklus berikutnya mengubah status menjadi `AUTO_EXPIRED` dan melepas lock atomik.
  * *Given* approval dan expiry bersaing, *Then* hanya satu transisi sah yang berhasil; tidak ada publikasi setelah cutoff melalui approval normal.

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
  4. Override tidak mengecualikan satu pun hard constraint §3. Tinjauan menampilkan perubahan, dampak, dan konfirmasi eksplisit; audit menyimpan before/after, pelaku, waktu serta alasan.
* **Kriteria Penerimaan (*Acceptance Criteria*):**
  * *Given* sebuah tiket berstatus `AUTO_EXPIRED` pada hari-H, *When* Admin BAAK mengeksekusi *Force Approve* dengan mengisi alasan darurat dan slot target masih bebas bentrok, *Then* status tiket menjadi `OVERRIDE_APPROVED`, jadwal diperbarui, audit log tercatat, dan notifikasi SSE terkirim.
  * *Given* alasan kurang dari 15 karakter atau salah satu hard constraint gagal, *Then* override ditolak tanpa mutasi jadwal.

---

<!-- [@req:FR-SCHED-11:MUST] [@criticality:medium] -->
### `FR-SCHED-11`: Notification Center & Riwayat Terotorisasi
* **Aktor:** seluruh role.
* Notifikasi persisten, status read/unread, filter perlu tindakan, deep link yang diperiksa izinnya. Kebutuhan tindakan mengikuti status objek aktual; membaca bukan menyetujui.
* Mahasiswa/Dosen melihat perubahan jadwal yang relevan; Kaprodi melihat riwayat keputusan; BAAK melihat audit perubahan sesuai izin. Audit menyimpan pelaku, aksi, waktu, before/after, alasan bila relevan dan bersifat read-only.
* **Acceptance:** notifikasi yang terjadi saat pengguna offline tersedia setelah login; membaca tiket tidak mengubah keputusan; pengguna tidak dapat membaca objek di luar izin.

---

<!-- [@req:FR-SCHED-12:MUST] [@criticality:medium] -->
### `FR-SCHED-12`: Preferensi Pengalaman Pengguna
* **Aktor:** seluruh role.
* Mode kalender, density, intensitas motion dan ambience disimpan per akun di database dan tersedia lintas sesi/perangkat. Dark mode only; reduced-motion perangkat mengalahkan preferensi akun. Default perangkat digunakan bila preferensi belum disimpan.
* **Acceptance:** login perangkat lain memulihkan preferensi akun; reduced-motion tetap dihormati; akun tidak dapat mengakses preferensi akun lain.

---

<!-- [@req:FR-SCHED-13:MUST] [@criticality:high] -->
### `FR-SCHED-13`: Keamanan Akun & Administrative Recovery
* **Aktor:** seluruh pengguna; petugas administratif yang secara khusus berwenang (penetapan kewenangan masih terbuka, lihat §10).
* Login mendeteksi tepat satu role. Pengguna dapat mengganti sandi setelah verifikasi kredensial, logout, dan membaca prosedur pemulihan. Reset administratif hanya setelah verifikasi identitas, tanpa akses ke sandi lama; audit dan cabut seluruh sesi lama termasuk akses yang belum kedaluwarsa. Tidak ada self-service email atau SSO pada MVP.
* **Acceptance:** reset oleh pihak tidak berwenang ditolak; setelah reset sesi lama tidak dapat melakukan request terotorisasi atau menerima SSE privat.

---


## 5. Siklus Status (*State Machines*)

### 5.1 Siklus Status Jadwal Master (`master_schedules.status`)
```mermaid
flowchart TD
  D[DRAFT] --> G[GENERATING]
  G -->|Parsial| U[UNASSIGNED_PENDING]
  G -->|Lengkap dan valid| R[DRAFT_READY]
  U -->|Semua sesi teralokasi dan valid| R
  R -->|Submit| K[REVIEW_KAPRODI]
  K -->|Reject dengan catatan| V[DRAFT_REVISION]
  V -->|Revisi valid dan lengkap| R
  K -->|Approve setelah validasi ulang| P[PUBLISHED]
```

DRAFT_REVISION dapat kembali ke UNASSIGNED_PENDING jika revisi menyisakan sesi. Reopen eksplisit oleh BAAK sebelum publikasi mengembalikan proses ke DRAFT, menginvalidasi draf sebelumnya; mekanisme penyimpanan/retensi revisi ditentukan TDD. Saat GENERATING atau REVIEW_KAPRODI, reopen tidak boleh mengubah pekerjaan/review aktif secara diam-diam; perlu prosedur transisi aman sebelum diizinkan. PUBLISHED tetap terkunci.

### 5.2 Siklus Status Tiket Reschedule & Direct Swap (`tickets.status`)
```mermaid
flowchart TD
  RS[Reschedule submit] --> K[WAITING_KAPRODI_APPROVAL]
  SW[Swap submit] --> P[WAITING_PEER_CONSENT]
  P -->|Consent| K
  P -->|Reject| RP[REJECTED_BY_PEER]
  K -->|Reject| RK[REJECTED_BY_KAPRODI]
  K -->|Approve| A[APPROVED]
  P -->|Deadline| E[AUTO_EXPIRED]
  K -->|Deadline| E
  P -->|Requester cancel| C[CANCELLED_BY_REQUESTER]
  K -->|Requester cancel| C
  E -->|BAAK override valid| O[OVERRIDE_APPROVED]
```

Semua transisi waiting memerlukan otorisasi, versi aktual dan pemeriksaan cutoff. Approval/override memvalidasi ulang seluruh hard constraint. Release lock atomik pada terminal; approval mengubah jadwal, reject/cancel/expiry tidak. Override H-0 juga dapat dimulai dari sesi aktif tanpa tiket expired sesuai FR-SCHED-10. Tidak ada TTL 15 menit pada tiket waiting.

---

## 6. Spesifikasi Kebutuhan Non-Fungsional (*Non-Functional Requirements*)

| ID | Parameter | Spesifikasi Target & Metrik Pengujian (Testable Metric) |
| :--- | :--- | :--- |
| **NFR-01** | **Availability** | Ketersediaan sistem minimum **99.5%** selama masa aktif semester perkuliahan. |
| **NFR-02** | **Reliability & Zero-Clash** | Toleransi pelanggaran *Hard Constraint* (bentrok ruang, buffer 15m, dosen aktif, preferensi dosen, KRS NIM mahasiswa, jendela blackout, SKS sibling) adalah **TEPAT 0% (Nol)**. Transaksi impor dan mutasi wajib bersifat **ACID Atomik**. |
| **NFR-03** | **Ergonomy & Visual UI** | Antarmuka kalender matriks (*time-grid*) menggunakan **SolidJS (Zero Virtual DOM)** dan **Panda CSS** dengan sensor warna visual instan ($0\text{ ms}$ latensi jaringan saat *drag-and-drop*) serta *tap target* minimum **44 × 44 CSS px** pada kontrol, bukan setiap tick. Mobile first, akses keyboard, alternatif drag-and-drop, WCAG AA, status tidak hanya bergantung warna; detail FDD-26. |
| **NFR-04** | **Portability** | Berbasis standar web modern (HTML5/CSS Layers/ES2024) yang responsif mobile first pada ponsel, tablet, laptop dan desktop lintas OS. |
| **NFR-05** | **Memory Budget** | Konsumsi *heap memory* runtime Bun selama komputasi solver berjalan dibatasi maksimal **$\le 512\text{ MB}$** dengan **0 memory leak**. |
| **NFR-06** | **Response Time** | - Eksekusi solver otomatis jadwal master selesai dalam **$\le 60\text{ detik}$** untuk beban $\le 300$ kelas.<br>- Pencarian rekomendasi slot kosong *reschedule* selesai dalam **$\le 2.0\text{ detik}$**.<br>- Kueri jadwal personal mahasiswa selesai dalam **$\le 150\text{ ms}$ (p95)** di bawah beban $\le 500$ pengguna konkuren. |
| **NFR-07** | **Safety** | *Not Applicable (N/A)* — Sistem informasi murni tanpa kendali instrumen perangkat keras berbahaya. |
| **NFR-08** | **Security, Concurrency & Audit** | - Kata sandi di-*hash* dengan **Native Bun Argon2id**.<br>- Autentikasi **Dual JWT** + otorisasi **Elysia RBAC Macro**.<br>- Proteksi *race condition* menggunakan **Optimistic Locking (`version`)** dan **Idempotency-Key (SHA-256, 24h TTL)**.<br>- Proteksi SQL Injection via **Drizzle ORM** dan relasi **`ON DELETE RESTRICT`**.<br>- Pencatatan `audit_logs` permanen untuk setiap perubahan jadwal dan reset administratif; otorisasi satu role per akun, isolasi data dan pencabutan sesi lama saat reset. |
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
| **FR-SCHED-11** | Notification Center & History | FDD-09/21–25 | Rekonsiliasi | TDD R-09/R-14 |
| **FR-SCHED-12** | Preferensi pengalaman | FDD-05/25 | Rekonsiliasi | TDD R-10 |
| **FR-SCHED-13** | Keamanan akun & recovery | FDD-01/20/25 | Rekonsiliasi | TDD R-11/R-12 |

## 10. Batasan revisi dan keputusan terbuka

- Kewenangan khusus petugas reset, prosedur verifikasi identitas, dan penyampaian kredensial sementara belum dipilih; jangan aktifkan reset sampai kebijakan ini disetujui.
- Kewajiban alasan penolakan oleh dosen mitra belum dipertegas; alasan Kaprodi wajib. Definisi statistik, kebijakan retensi draf/riwayat dan detail reopen saat proses aktif perlu review TDD.
- Tidak ada perluasan ke presensi, pengisian KRS, global search, custom report builder, multi-role, SSO atau offline mutation queue. FDD mengatur rincian visual; design token kandidat dan target performa tambahan belum merupakan hasil pengujian.
- Kontrak teknis tambahan pada TDD v1.1 merupakan rancangan; implementasi dan acceptance test belum diverifikasi.
