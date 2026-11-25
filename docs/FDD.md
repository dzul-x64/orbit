# FRONTEND DESIGN DOCUMENT (FDD)
## ORBIT — Operational Rescheduling & Batch Instruction Timetabling

| Atribut | Nilai |
|---|---|
| Kode dokumen | `GL01-ORBIT-FDD-v1.0` |
| Status | DESIGN BASELINE — keputusan eksplorasi disepakati; sinkronisasi teknis dan validasi empiris belum selesai |
| Acuan | `PRD.md` v1.0; `TDD.md` v1.0; `tech stack.md` v1.0-PROD; keputusan eksplorasi frontend 01–08 |
| Scope | MVP: Teknik Informatika, 10 ruangan; perluasan kampus mengikuti PRD |
| Bahasa UI | Bahasa Indonesia baku, waktu WIB |

## 0. Kontrak dokumen

FDD merupakan sumber utama spesifikasi pengalaman dan presentasi frontend. PRD memiliki otoritas aturan bisnis; TDD memiliki otoritas implementasi dan kontrak teknis; `tech stack.md` memiliki otoritas teknologi. Keputusan eksplorasi yang mengubah baseline PRD/TDD dicatat pada §11 dan **tidak dianggap sudah diimplementasikan**. Jika terdapat konflik, rekonsiliasi sebelum coding; jangan diam-diam mengubah aturan bisnis.

- **BASELINE**: keputusan desain yang disepakati.
- **CANDIDATE**: nilai token/target numerik yang disetujui sebagai rancangan awal, tetapi belum divalidasi.
- **DEPENDENCY**: kontrak backend atau keputusan teknis yang diperlukan; keberadaannya pada kode belum diverifikasi.
- **OUT OF SCOPE**: sengaja dikecualikan dari MVP.

Seluruh spesifikasi berikut BASELINE kecuali dinyatakan lain. Contoh tampilan dan data bersifat ilustratif. Dokumen ini tidak mengklaim audit WCAG, usability, performa, atau integrasi telah lulus. Penamaan ID FDD dan struktur seksi adalah konvensi dokumentasi baru untuk memudahkan penelusuran, bukan persyaratan arsitektur tambahan.

## 1. Human Design

### FDD-01 — Goal-oriented Hybrid Interface

| Role | Tujuan | Entry point |
|---|---|---|
| `BAAK` | Mengelola siklus penjadwalan | Beranda operasional |
| `KAPRODI` | Meninjau dan mengambil keputusan | Pusat persetujuan |
| `DOSEN` | Melihat dan mengatur jadwal mengajar | Kalender mengajar |
| `MAHASISWA` | Memahami jadwal personal berdasarkan KRS | Kalender perkuliahan |

Satu shared application shell, satu desain dasar komponen, dan komposisi workspace yang sesuai tujuan role. Setiap akun memiliki tepat satu role; role dideteksi otomatis dari akun. Tidak ada role switcher atau role picker. Autentikasi dan otorisasi akhir tetap berada pada server.

### FDD-02 — Mobile First, Immersive

Desain dimulai dari layar kecil untuk semua role, kemudian memperluas komposisi untuk tablet/desktop. Tidak sekadar mengecilkan desktop. Seluruh aktivitas esensial tersedia tanpa mouse atau drag-and-drop. Identitas Persona 5 × Orbit Planet bersifat immersive tetapi adaptif terhadap aktivitas: ekspresif pada landing/login/dashboard/navigasi, terkendali pada kalender, minimal pada formulir dan keputusan kritis. Dark mode only.

## 2. Information Architecture

### FDD-03 — Sitemap dan navigasi

| Role | Navigasi utama (mobile) | Subfitur |
|---|---|---|
| BAAK | Beranda | Lifecycle, kesiapan, pekerjaan tertunda |
| | Data | Entitas master, impor, blackout |
| | Jadwal | Generator, editor, UNASSIGNED, pengajuan, kalender |
| | Lainnya | Override darurat, audit log, profil |
| Kaprodi | Persetujuan | Jadwal master, reschedule, swap |
| | Jadwal | Kalender inspeksi dan filter |
| | Statistik | Keterisian ruangan, beban mengajar, distribusi |
| | Lainnya | Riwayat keputusan, profil |
| Dosen | Jadwal | Kalender mengajar, aksi kontekstual |
| | Pengajuan | Aktif, masuk, riwayat |
| | Preferensi | Ketidaktersediaan mengajar |
| | Lainnya | Ekspor kontekstual, profil |
| Mahasiswa | Jadwal | Kalender personal dan agenda |
| | Perubahan | Riwayat perubahan jadwal |
| | Lainnya | Ekspor kontekstual, profil |

Shared shell: header (identitas, konteks halaman), notification center, profile, connectivity indicator, navigasi dan main workspace. Mobile menggunakan bottom bar untuk aktivitas primer dan drawer/menu Lainnya untuk sekunder; layar besar beradaptasi menjadi sidebar. Header dapat menyusut ketika scroll; bottom bar tetap terlihat dalam aktivitas normal dan boleh disembunyikan pada mode fokus. Kontrol kembali/selesai dan fokus keyboard tetap tersedia.

Semester aktif ditampilkan pada konteks administratif yang membutuhkannya; minggu kalender merupakan konteks lokal. Landing page publik menjadi entry point untuk pengguna yang belum terautentikasi; pengguna terautentikasi dapat langsung menuju workspace. Deep link wajib melalui pemeriksaan sesi dan izin.

### FDD-04 — Progressive Disclosure

Informasi primer selalu tampak, sekunder muncul sesuai konteks, detail melalui Adaptive Panel (bottom sheet di mobile, side panel di layar besar). Full page untuk pekerjaan kompleks; dialog untuk keputusan singkat atau kritis. Density adaptif: compact, default, expanded. Tidak semua fitur membutuhkan halaman mandiri.

CourseCard ringkas: nama mata kuliah, waktu, ruangan, kelas. Detail dapat menambahkan kode MK, SKS, jenis, pertemuan, dosen, status dan aksi sesuai role. Informasi pribadi peserta tidak diberikan kepada role yang tidak berwenang.

### FDD-05 — State persistence

| State | Penyimpanan/perilaku |
|---|---|
| Notifikasi dan read state | Database, lintas sesi |
| Mode kalender, density, motion, ambience | Database, preferensi akun lintas perangkat |
| Minggu/hari dan filter kalender | Session persistence |
| Input belum dikirim, perubahan editor lokal | Pertahankan selama sesi, secara aman dan terisolasi per akun |
| Hover, focus, drag position, loading, panel | Reactive state |
| Jadwal, tiket, hak akses | Server sebagai sumber kebenaran; sinkronisasi ulang |

Jangan mencampur state lokal dengan hasil commit. Jika sesi berakhir, data privat tidak boleh terlihat oleh akun lain; mekanisme aman mempertahankan input saat reautentikasi perlu ditentukan TDD. System reduced-motion mengalahkan preferensi animasi akun.

## 3. Activity Design

### FDD-06 — Hybrid Interaction dan Adaptive Workflow

| Aktivitas | Interaksi mobile | Interaksi layar besar | Workflow |
|---|---|---|---|
| Penempatan kelas | Pilih kelas → pilih slot → tinjau | Drag-drop + guided | Guided/progressive |
| Preferensi | Pilih hari dan rentang waktu | Drag selection + range picker | Form sederhana |
| Reschedule | Guided slot picker | Guided list/calendar | Progressive |
| Direct swap | Guided selection/comparison | Guided selection/comparison | Progressive |
| Approval | Action buttons | Action buttons | Review → keputusan |
| Impor | Pilih berkas, validasi, tinjau | Sama | Sequential jika prasyarat ketat |

Single-page form untuk aktivitas sederhana; progressive disclosure untuk langkah saling bergantung; wizard jika prasyarat wajib berurutan. Perubahan langkah sebelumnya membatalkan hasil turunan yang sudah tidak valid.

### FDD-07 — Context-dependent Commit

| Aktivitas | Model |
|---|---|
| Filter/navigasi, pengaturan tampilan | Immediate |
| Preferensi dosen, pengajuan, approval | Explicit |
| Penyuntingan banyak sesi BAAK | Staged, batch commit atomik |
| Emergency override dan publikasi | Explicit + konfirmasi konsekuensi |

Editor memiliki command history lokal untuk undo/redo perubahan belum tersimpan. Setelah commit, perubahan bukan lagi undo lokal; tindakan koreksi adalah transaksi baru yang divalidasi. Saat meninggalkan pekerjaan dengan state dirty, berikan pilihan kembali, buang perubahan, atau simpan jika valid. Hindari dialog konfirmasi untuk tindakan rutin tanpa dampak.

### FDD-08 — Productivity and Error Prevention

- Contextual actions: mulai reschedule/swap dari sesi, akses detail konflik langsung dari slot, ekspor dari kalender.
- Intelligent defaults: minggu/hari aktif saat masuk (kecuali konteks sesi tersimpan); sesi terpilih; durasi asli terkunci; rekomendasi valid terdekat kronologis; semester aktif pada ekspor.
- Search/filter/sort per workspace, bukan global search. Filter sesuai entitas dan hak akses; kosongkan filter secara eksplisit.
- Batch untuk impor, edit penempatan, rentang blackout dan preferensi. Approval serta override ditinjau individual pada MVP.
- Validasi tiga lapisan: pembatasan opsi yang tidak valid → validasi kontekstual lokal → validasi server saat commit. Opsi invalid yang tetap relevan ditampilkan nonaktif dengan alasan; daftar rekomendasi hanya memuat kandidat valid.
- Tindakan risiko rendah langsung, draf dapat undo, pengajuan/approval memakai ringkasan, publikasi/override memakai konfirmasi eksplisit. Hindari confirmation fatigue.

## 4. System Design

### FDD-09 — Feedback Protocol

| Kategori | Contoh | Representasi |
|---|---|---|
| Informational | Jadwal diperbarui | Info, label, toast |
| Processing | Mencari slot | Spinner/progress + teks |
| Success | Pengajuan terkirim | Konfirmasi singkat |
| Warning | 3 sesi belum dialokasikan | Banner/indikator kontekstual |
| Error | Slot bentrok | Pesan sebab, konsekuensi, pemulihan |

Adaptive Feedback Granularity: L0 simbol familier dengan nama aksesibel; L1 label; L2 kalimat; L3 sebab dan konsekuensi; L4 laporan terstruktur. Pilih kedalaman berdasarkan kompleksitas dan dampak, detail tambahan melalui progressive disclosure. Tiga kanal notifikasi saling melengkapi: transient toast, persistent Notification Center, contextual marker pada objek. Jangan menggunakan toast sebagai satu-satunya sumber kesalahan penting.

### FDD-10 — Responsiveness Protocol

CANDIDATE — target respons awal ≤100 ms; pada 100–1.000 ms gunakan micro-feedback bila perlu, 1–10 detik indikator loading, >10 detik status pekerjaan atau progres. Ambang bukan jaminan performa.

Spinner untuk pekerjaan singkat; skeleton untuk struktur halaman; indeterminate ketika progres tidak diketahui; determinate hanya jika progres nyata dapat dihitung; background task untuk pekerjaan panjang yang tidak perlu memblokir workspace. Solver dapat memakai orbital loading dan tahapan aktual bila telemetry tersedia; jangan mengarang persentase atau status. Selama commit, cegah double-submission, tetapi jaga navigasi/pemulihan yang aman.

### FDD-11 — Predictability and Recoverability

Behavioral Consistency, State Visibility, Consequence Preview, Temporal Transparency. Seluruh tanggal/waktu ditampilkan dalam WIB, preview menjelaskan before/after, cakupan minggu, dampak, status jadwal lama dan deadline yang relevan. Sisa waktu berdasarkan deadline server, bukan jam klien sebagai otoritas.

Recovery: Detect → Preserve → Explain → Recover → Verify.

| Kondisi | Expected behavior |
|---|---|
| Validasi input | Pertahankan input; tunjukkan field dan penyebab |
| HTTP 409 (version conflict) | Ambil data terbaru, pertahankan intent, tinjau perbedaan, validasi ulang, konfirmasi |
| HTTP 409 (idempotency mismatch) | Jangan retry payload berbeda dengan key lama; jelaskan konflik dan rekonsiliasi |
| HTTP 401 | Refresh atau autentikasi ulang; pulihkan draf secara aman |
| HTTP 403 | Jelaskan batas akses/status, blokir aksi |
| HTTP 500 / timeout | Jika hasil commit tidak pasti, verifikasi dahulu; retry operasi yang sama dengan idempotency key yang sama dan payload identik sesuai kontrak |
| SSE putus | Data terakhir dapat dibaca dengan penanda stale; reconnect lalu snapshot terbaru sebelum status synced |
| SSE duplikat/terlambat | Dedup/version checking; jangan mundurkan snapshot |
| Impor gagal | Laporkan sheet/baris/kolom dan 0 data baru tersimpan |
| Solver parsial | Tampilkan UNASSIGNED, bukan pesan solver gagal total |
| Tiket kedaluwarsa saat review | Sinkronisasi, blokir approval, tampilkan hasil aktual |
| Preferensi terkunci saat edit | Pertahankan input sementara, blokir commit |
| Ekspor bersamaan dengan perubahan | Snapshot server konsisten |

Mutasi memerlukan server aktual, validasi otorisasi, versi dan constraint. Tidak ada offline mutation queue. Status koneksi SSE berbeda dari status keberhasilan request HTTP.

## 5. Visual Design System

### FDD-12 — Visual language

Dual Visual Language: angular untuk aktivitas, instruksi, navigasi dan kontrol; orbital untuk waktu, ruang, progres dan atmosfer. Gunakan inspirasi visual, bukan menyalin aset Persona 5. Mixed Geometry: button utama, navigasi dan dashboard card angular; input dan event kalender rectangular; avatar dan progress circular/orbital; panel angular ringan; status circular. Adaptive Composition: asimetris untuk landing, login dan dashboard, terstruktur untuk kalender, data, form dan approval. Layered + Atmospheric depth; flat untuk data padat.

Atmospheric Layering:

```text
L4  Interactive content   Informasi dan kontrol
L3  Functional surface    Panel, card, table
L2  Orbital elements       Planet, rings, glow
L1  Starfield             Tekstur
L0  Deep space            Latar
```

Lapisan dekoratif tidak menangkap pointer/focus dan tersembunyi dari teknologi asistif. Glow/parallax tidak boleh menutupi teks, menggeser tata letak, atau mengurangi performa; dekorasi berkelanjutan dapat dihentikan.

### FDD-13 — Color tokens

Brand tetap sesuai TDD §1 dan tech stack §11:

| Token | HEX | Makna |
|---|---|---|
| `orbit.gold` | `#C0A146` | Primary brand |
| `orbit.ink` | `#1F1A17` | Foundation |
| `orbit.red` | `#DA251C` | Accent brand |

Semantic aliases terpisah (CANDIDATE untuk nilai tambahan; uji kontras seluruh pasangan foreground/background sebelum release):

| Token | Nilai awal | Makna |
|---|---|---|
| `brand.primary` | orbit.gold | Aksi/identitas |
| `brand.secondary` | orbit.ink | Dasar |
| `brand.accent` | orbit.red | Aksen dekoratif |
| `feedback.success` | `#34D399` | Berhasil |
| `feedback.warning` | `#FBBF24` | Perhatian |
| `feedback.danger` | `#F87171` | Kesalahan |
| `feedback.info` | `#60A5FA` | Informasi |
| `calendar.available` | `#34D399` | Slot tersedia (mode pemilihan) |
| `calendar.occupied` | orbit.gold | Terjadwal |
| `calendar.softLocked` | `#FBBF24` | Terkunci oleh tiket |
| `calendar.blackout` | `#78716C` | Tidak dapat digunakan |
| `calendar.clashDanger` | `#F87171` | Constraint dilanggar |

Surface tokens: `surface.background`, `surface.elevated`, `surface.overlay`; prototipe menggunakan #171411/#1F1A17/#302922 sebagai contoh, bukan nilai final semua layer. Gunakan teks gelap di atas gold bila diperlukan kontras; jangan otomatis menggunakan putih seperti contoh recipe lama. Gold dan amber harus dapat dibedakan melalui label/ikon/pola; red brand tidak otomatis berarti error. Kalender, focus, disabled, hover, pressed dan selected membutuhkan verifikasi kontras. Nilai token tambahan dan pasangan warna belum tersertifikasi WCAG.

### FDD-14 — Spacing dan layout

CANDIDATE: skala 4px-based semantic spacing.

| Token | px | Fungsi |
|---|---:|---|
| 2XS | 4 | Hubungan erat |
| XS | 8 | Ikon–label |
| SM | 12 | Elemen internal |
| MD | 16 | Padding standar |
| LG | 24 | Antarkomponen |
| XL | 32 | Antarkelompok |
| 2XL | 48 | Antarseksi |
| 3XL | 64 | Area utama |

| Breakpoint | Minimum | Grid |
|---|---:|---:|
| Base | 0 | 4 |
| Small | 480px | 4 |
| Medium | 768px | 8 |
| Large | 1024px | 12 |
| XL | 1440px | 12 |

Responsive Grid + Container Queries: media query mengatur shell; container query mengatur komposisi internal. Tidak perlu memaksakan grid pada tiap komponen. Gunakan ruang yang tersedia dan dukung orientasi/reflow.

### FDD-15 — Functional Typography

Oxanium self-hosted untuk identitas, heading/label terstruktur dan angka; Inter self-hosted untuk body, teks panjang Indonesia dan label fungsional yang membutuhkan keterbacaan. WOFF2/subset jika memungkinkan; heading fluid, body stabil dan mendukung pembesaran.

| Peran | Ukuran awal (px) | Weight |
|---|---:|---:|
| Display | 40 | 700 |
| H1 | 32 | 700 |
| H2 | 24 | 600 |
| H3 | 20 | 600 |
| Body | 16 | 400 |
| Label | 14 | 500 |
| Caption | 12 | 400 |

CANDIDATE: skala awal; gunakan satuan relatif dalam implementasi agar zoom/text scaling berfungsi. Kapital penuh terbatas pada heading pendek/identitas, tidak pada paragraf. Hierarki visual tidak menggantikan heading HTML semantik.

### FDD-16 — Iconography & motion

Hybrid Iconography: Lucide/outline untuk navigasi dan aksi, filled atau highlighted outline untuk aktif, simbol semantik standar untuk feedback, custom angular/orbital hanya untuk identitas. Library harus kompatibel SolidJS; seleksi final belum diaudit.

| Motion token (CANDIDATE) | Durasi | Pemakaian |
|---|---:|---|
| Instant | 0ms | Presisi |
| Fast | 100ms | Press |
| Normal | 200ms | Focus/selection/hover |
| Moderate | 300ms | Panel/dialog/drawer |
| Slow | 450ms | Transisi halaman |
| Ambient | 2–30 detik | Atmosfer nonblokir |

Semantic Motion + Adaptive Motion Intensity: directional slide untuk navigasi; highlight/scale ringan untuk selection; orbital rotation untuk processing; brief emphasis untuk success; static emphasis untuk error; position tracking untuk drag; subtle transition untuk data update. Animasi CSS transform/opacity; reduced-motion wajib; gerak dekoratif dapat dimatikan. Jangan menghambat interaksi hingga animasi selesai.

## 6. Component System

### FDD-17 — Architecture and anatomy

Headless primitives + custom domain components. Primitives native/headless untuk dialog, select, dropdown, keyboard navigation dan focus management. Styling Panda CSS type-safe `cva`. Jangan membangun ulang perilaku standar tanpa kebutuhan. Pemilihan library headless belum ditetapkan.

Shared core, specialized composition: `TimeGrid`, `CourseCard`, `SlotPicker`, `ScheduleComparison`, `TicketCard`, `ConflictReport`, `DataTable`, `AdaptivePanel` digunakan ulang sesuai akses. Hindari duplikasi empat kalender maupun satu mega-component yang dipenuhi percabangan role.

Composable Anatomy: temporal context, primary identity, metadata, location, domain state, contextual actions. Hanya bagian yang dibutuhkan ditampilkan. Dimensi varian independen (density, size, intent, state, domain); jangan menambahkan kombinasi yang tidak digunakan.

| State dimension | Contoh |
|---|---|
| Interaction | hover, focus, pressed, selected |
| Operational | idle, loading, disabled, error |
| Domain | available, occupied, softLocked, blackout, clashDanger |
| Synchronization | synced, dirty, stale, conflict |

Orthogonal State Model: state dapat hidup bersamaan; contoh occupied + selected + dirty. Gunakan indikator berbeda, bukan satu enum gabungan. Izin dan validity tidak diturunkan hanya dari warna atau visual state.

| Kategori | Inventory awal |
|---|---|
| Input | Button, TextField, Select, Checkbox, DatePicker, FileUpload |
| Navigation | AppHeader, BottomBar, Sidebar, Drawer, Tabs |
| Information | Card, DataTable, Badge, Tooltip, Statistic |
| Overlay | Dialog, BottomSheet, SidePanel, Popover, AdaptivePanel |
| Feedback | Toast, Banner, Skeleton, Progress, EmptyState, ErrorState |
| Domain | TimeGrid, CourseCard, SlotPicker, UnassignedTray, TicketCard, ConflictReport, SemesterNavigator, ScheduleComparison |

Inventory requirement-driven, bukan target jumlah komponen. Folder existing mengacu pada tech stack §5, §8: `domain/`, `services/`, `infrastructure/`, `presentation/`. FDD tidak mengganti clean architecture 4-ring. Domain dan service matematika independen UI; API/SSE/storage pada infrastructure; views, components dan recipes pada presentation.

## 7. Calendar and Domain Interaction

### FDD-18 — TimeGrid contract

PRD §3: Senin–Jumat, 07.00–18.00 WIB; resolusi 5 menit (132 tick per hari, 660 per minggu); 1 SKS teori 50 menit, 1 SKS praktikum 170 menit; buffer ruang 15 menit (bukan buffer mahasiswa/dosen); blackout Senin–Kamis 12.00–13.00, Jumat 11.30–13.30 serta blackout GKU; split dan sibling mengikuti PRD; seluruh constraint harus terpenuhi.

| Layer | Resolusi |
|---|---|
| Computational | 5 menit, bitmask |
| Visual | Garis per jam sebagai default |
| Interaction | Snap 5 menit; input alternatif waktu presisi |
| Information | Label jam awal–akhir aktual |

Gunakan CSS Grid/time-coordinate math; tinggi event mengikuti durasi, bukan 44px per tick. Tap target ≥44×44 CSS px pada kontrol interaktif; event kecil harus dapat diakses melalui alternatif yang memadai tanpa mendistorsi data waktu. Render event dan garis, bukan semua tick sebagai DOM interaktif. Mobile default harian, tablet/desktop mingguan; Agenda alternatif semua perangkat. Navigasi 16 minggu untuk kalender terbit; draf master merupakan pola mingguan, bukan perubahan satu instance. Filter admin/Kaprodi mencakup ruangan, dosen, semester, kelas. Untuk penempatan yang melibatkan ruang, konteks ruang target harus eksplisit.

Client clash sensor mengevaluasi slot tanpa round-trip jaringan. Warna hijau/merah disertai alasan dan simbol; drop invalid diblokir. Server memvalidasi ulang saat penyimpanan, termasuk perubahan batch dan seluruh hard constraint. Data stale tidak boleh dianggap terverifikasi. Identitas NIM yang diperlukan untuk laporan konflik hanya diungkap sesuai kewenangan dan kebutuhan; jangan mendistribusikan KRS individu secara berlebihan.

### FDD-19 — Domain lifecycle dan gates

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

Diagram adalah baseline desain untuk rekonsiliasi PRD, bukan bukti state machine telah diubah. Jadwal wajib **valid dan lengkap** untuk submit dan publish (`isValid && isComplete`); tidak ada jalur dari UNASSIGNED_PENDING ke publikasi. Preferensi dikunci saat generate dan tetap terkunci saat revisi kecuali dibuka eksplisit oleh BAAK. Reopening harus menentukan invalidasi dan regenerasi draf; perilaku teknis final belum ditetapkan. Tidak mengubah preferensi jadwal PUBLISHED secara implisit.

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

`SOFT_LOCK` muncul ketika submit berhasil, bukan saat memilih rekomendasi. Untuk swap, kedua slot dikunci; untuk perubahan permanen, cakupan target yang terkena harus dilindungi sesuai kontrak backend. Lock bertahan sepanjang status waiting hingga keputusan, pembatalan, atau SLA; hapus TTL 15 menit untuk tiket waiting. Saat approval, jadwal berubah dan lock dilepas secara atomik; pada reject/cancel/expire, lock dilepas tanpa perubahan jadwal. Jadwal lama tetap berlaku hingga approval/override sukses. Cutoff adalah 00.00 WIB pada tanggal paling awal antara sesi asli dan tujuan, bukan 24 jam sebelum jam kuliah; UI tidak membolehkan approval setelah cutoff walaupun cron belum memperbarui status. Override khusus BAAK melewati prosedur persetujuan normal, bukan constraint.

## 8. Screen Design

Setiap screen menggunakan shared shell dan protokol §2–6, kecuali halaman publik. Tabel berikut menyatakan tujuan, informasi, aksi dan gate, bukan layout pixel-perfect. Seluruh screen menangani loading, empty, error, restricted dan stale bila relevan.

### FDD-20 — Public and Global

| Screen | Informasi | Aksi / perilaku |
|---|---|---|
| Landing | Hero, problem, solution, capabilities per role, how it works, entry, footer | CTA masuk; identitas immersive; tidak mengklaim statistik penggunaan/performa yang belum diuji |
| Login | Identitas pengguna (NIM mahasiswa atau username), kata sandi | Show/hide password, submit, recovery guidance; otomatis redirect berdasarkan role |
| Shared shell | ORBIT, konteks lokal, notifikasi, koneksi, profil | Navigasi adaptif, indikator focus, safe return |
| Access denied / session expired | Sebab dan batas akses | Login ulang atau kembali ke halaman yang diizinkan |

### FDD-21 — Mahasiswa Workspace

| Screen | Informasi utama | Perilaku |
|---|---|---|
| Jadwal Saya | Minggu/hari, kalender personal dari KRS, sesi berikutnya, waktu/ruang/kelas | Daily/weekly/agenda, navigasi 16 minggu, detail Adaptive Panel |
| Detail sesi | Waktu aktual, lokasi, metadata, perubahan jika ada | Read-only, sebelum/sesudah pada detail jika berubah |
| Perubahan | Riwayat perubahan jadwal personal | Urut waktu publikasi terbaru, filter minggu/MK/tipe |

Temporal awareness B+C: sesi telah lewat, berlangsung menurut waktu, berikutnya, countdown sesi berikutnya. Jangan menyimpulkan presensi atau pelaksanaan kuliah nyata. Change-aware calendar menampilkan hanya jadwal terbaru yang berlaku; indikator perubahan pada kartu dan history menampilkan before/after. Contextual empty states membedakan hari tanpa sesi, belum terbit, semester selesai, belum ada semester aktif, dan tidak tersinkronisasi. Tidak mengungkap jadwal mahasiswa lain.

### FDD-22 — Dosen Workspace

**Action-oriented Calendar:** kalender mengajar personal, sesi berikutnya, ringkasan tiket aktif dan permintaan respons; aksi ubah/tukar jadwal pada kartu yang memenuhi gate (PUBLISHED, akses, deadline). Detail kelas dapat menampilkan jumlah mahasiswa.

**Range-based Preference Editor:** pilihan hari, jam mulai/akhir (snap 5 menit), matriks dan blackout, edit rentang; desktop drag selection, mobile range picker, explicit save. Read-only saat terkunci dengan alasan. Pembukaan kembali hanya oleh BAAK sesuai §7.

**Reschedule (progressive):**

1. Pilih sesi milik dosen pada jadwal PUBLISHED.
2. Pilih insidental (satu pertemuan) atau permanen (minggu terpilih hingga 16).
3. Pilih rekomendasi waktu/ruang bebas bentrok; hybrid picker (list default mobile, calendar alternatif). Urut kronologis; validasi semua minggu terdampak jika permanen.
4. Tinjau before/after, jumlah/cakupan pertemuan, deadline dan status jadwal lama.
5. Explicit submit; validasi server + lock atomik; tampilkan tiket dan timeline.

**Direct Swap (comparative):** pilih sesi asal, cakupan, kandidat sesi mitra dengan durasi identik dan hard constraint terpenuhi; bandingkan kedua sesi sebelum/sesudah, ruang, kapasitas, dosen, KRS, cakupan; submit menuju WAITING_PEER_CONSENT. Dosen mitra melihat perbandingan yang sama dan memilih setuju/tolak. Hanya setelah consent tiket masuk antrean Kaprodi. Semua minggu terdampak diperiksa untuk perubahan permanen.

**Action-oriented Ticket Center:** tab Aktif (pengajuan sendiri), Masuk (permintaan mitra), Riwayat (terminal); tampilkan status, tipe, deadline, timeline sesuai state machine, alasan keputusan, jadwal lama tetap berlaku saat waiting. Pengaju dapat membatalkan tiket sendiri selama waiting; aksi cancel atomik, release lock dan notifikasi pihak terkait. Tidak boleh cancel tiket yang telah disetujui atau terminal.

### FDD-23 — Kaprodi Workspace

**Decision-oriented Approval Center:** ringkasan antrean, jumlah menunggu dan mendekati SLA; jadwal master kelompok terpisah. Hybrid queue: tiket perubahan deadline terdekat dahulu, waktu pengajuan sebagai tie-break; opsi urut terlama dan filter tipe/status. Tidak ada scoring urgensi kompleks atau batch approval.

**Evidence-based Master Review:** kelengkapan alokasi, jumlah pelanggaran, matriks dan filter, statistik distribusi kelas/hari, beban dosen, keterisian ruang. Tinjau kelengkapan dan validity sebelum approve. Distribusi tidak ideal dapat menjadi alasan revisi meski bebas bentrok. Kaprodi tidak mengedit slot. Minta revisi dengan catatan wajib; approval dengan konfirmasi publikasi dan catatan opsional.

**Purpose-driven Statistics:** heatmap keterisian ruangan terhadap waktu, bar chart distribusi sesi/hari, horizontal bar chart beban dosen, progress untuk kelengkapan, DataTable untuk angka presisi dan alternatif grafik. Definisi denominator keterisian, periode agregasi, dan data kontrak belum ditentukan; blackout dan buffer tidak boleh dicampur sebagai jam mengajar tanpa definisi. Semua grafik memiliki label dan alternatif nilai.

**Impact-oriented Ticket Review:** before/after, insidental/permanen, minggu efektif, jumlah peserta terdampak, waktu/ruang, status consent untuk swap, deadline, hasil validasi terbaru. Backend revalidasi pada keputusan. Approve dengan catatan opsional; reject dengan alasan wajib. Tidak mengubah pengajuan sepihak. Decision history mencatat siapa, kapan, keputusan, dan catatan (Accountable Decision Protocol).

### FDD-24 — BAAK Workspace

**Lifecycle-aware Dashboard:**

| Status | Fokus | Tindakan utama |
|---|---|---|
| DRAFT | Kesiapan master, semester, preferensi | Lengkapi data / generate |
| GENERATING | Proses nyata | Pantau pekerjaan |
| UNASSIGNED_PENDING | Assigned/total, jumlah belum teralokasi, bentrok | Buka editor |
| DRAFT_READY | Kelengkapan dan validitas | Tinjau / ajukan |
| REVIEW_KAPRODI | Status persetujuan | Pantau |
| DRAFT_REVISION | Catatan revisi | Revisi draf |
| PUBLISHED | Operasional kalender aktif | Pantau / override bila darurat |

**Entity-oriented Master Data:** ruang, dosen, mata kuliah, kelas, KRS, periode semester dan blackout GKU sesuai PRD; mobile Card List, desktop DataTable, shared data dan aksi. Search/filter/sort lokal; Adaptive Panel menampilkan hubungan relevan (misalnya ruang → kapasitas, tipe, blackout, jadwal). Jangan memperluas akses pengisian/perwalian KRS mahasiswa. CRUD harus mengikuti constraint, izin dan relasi backend.

**Atomic Import — Preview → Validate → Commit:** pilih `.xlsx`, periksa empat sheet `Ruangan`, `Dosen`, `Matakuliah_Kelas`, `KRS_Mahasiswa` sesuai PRD §7; tampilkan jumlah baris, hasil struktur, relasi, duplikasi, kapasitas. Satu kesalahan membatalkan keseluruhan impor; laporan sheet/baris/kolom dan sebab; 0 baris baru tersimpan. Preview bukan commit, dan hasil validasi preview bukan jaminan transaksi berhasil; server revalidasi versi/dataset saat commit. Perlu kontrak preview/commit backend; tidak ada import parsial.

**Readiness-gated Generator:** checklist dataset, relasi KRS, ruangan, preferensi, periode semester; seed dapat diisi atau dibuat sistem dan ditampilkan; jelaskan preferensi terkunci. Tidak membuka parameter internal solver (MRV, degree, maxBacktracks) sebagai setting MVP. Loading sesuai telemetry nyata; hasil menampilkan assigned/total, unassigned, violation count, seed. Input, seed dan konfigurasi solver yang sama menghasilkan output deterministik sesuai PRD.

**Adaptive Editing Workspace:**

```text
Mobile:  [Kalender / Filter] → [UNASSIGNED bottom sheet]
         → Pilih sesi → Pilih slot valid → Tinjau → Stage
         [Toolbar: Undo | Redo | Perubahan | Simpan]

Desktop: [Filter ruangan / dosen / kelas / semester]
         [UNASSIGNED side panel] [TimeGrid] [Detail kontekstual]
         [Toolbar: Undo | Redo | Perubahan | Simpan]
```

Editor mendukung kelas belum teralokasi dan reposisi kelas yang sudah ditempatkan, local clash sensor, guided slot picker, validasi alasan konflik, staged changes dan command history. Validasi lokal terhadap draf gabungan (bukan snapshot awal saja). Tinjau diff sebelum commit atomik; kegagalan tidak menghapus pekerjaan lokal. Semua aksi menyertakan identitas versi; publikasi/submit tetap diblokir bila dirty, belum lengkap, atau invalid. Alasan konflik meliputi KRS, dosen, preferensi, ruang/kapasitas/buffer, blackout, sibling sesuai PRD. Rekomendasi kandidat manual memerlukan endpoint yang sesuai atau logika lokal yang diberi data aman; keputusan teknis belum final.

**Submission:** ringkasan completeness, validity, hasil terbaru; ajukan kepada Kaprodi hanya jika valid, lengkap dan tersimpan; tampilkan status review dan catatan revisi ketika ditolak.

**Emergency Override:** akses BAAK pada hari pelaksanaan, pilih tiket AUTO_EXPIRED atau sesi yang harus dipindahkan, pilih target valid, tampilkan before/after dan dampak, wajib alasan ≥15 karakter, konfirmasi eksplisit, validasi semua hard constraint, audit permanen dan notifikasi. Tidak ada batch override; tidak menggunakan dekorasi yang mengganggu keputusan.

**Traceable Activity History:** audit read-only, filter pelaku, tindakan, periode, objek; detail siapa, apa, kapan, sebelum, sesudah, alasan jika ada. Hak akses mengikuti backend. Jangan mengganti audit log dengan riwayat UI lokal.

### FDD-25 — Shared Workspace

| Screen / surface | Kontrak |
|---|---|
| Notification Center | Database + SSE, kelompok tanggal, terbaru dahulu, filter Semua/Belum dibaca/Perlu tindakan, deep link yang diotorisasi; read state independen dari action state; action state mengikuti objek aktual |
| Profil | Identitas dan satu role aktif, informasi akun, keamanan, pengaturan, logout; tidak ada switcher |
| Keamanan akun | Ubah kata sandi, panduan administrative recovery, logout; tanpa self-service email/SSO pada MVP |
| Export Adaptive Panel | Format PDF/Excel, cakupan minggu terpilih atau semester aktif, filter administratif yang sudah ada; preview cakupan dan status hasil |
| Pengaturan | Mode harian/mingguan/agenda; density adaptive/compact/expanded; motion penuh/dikurangi/minimal; ambience on/off; simpan lintas perangkat di database; dark mode only |

**Role-scoped Export:** Mahasiswa/Dosen hanya jadwal personal berdasarkan izin; BAAK/Kaprodi jadwal resmi dan filter administratif. Mingguan serta 16 minggu tersedia untuk semua role yang berhak; ekspor menggunakan snapshot jadwal berlaku, mencakup perubahan yang telah disahkan, bukan draf lokal. PDF ramah cetak dengan identitas ORBIT dan palet MVP (branding ITERA ditunda sesuai PRD NFR-10); Excel terstruktur untuk pengolahan. Custom report builder tidak termasuk MVP.

**Administrative Recovery:** petugas berwenang memverifikasi identitas sebelum reset; sandi lama tidak dapat dilihat; audit reset dan pencabutan sesi lama. Peran petugas, prosedur verifikasi, mekanisme penyampaian kredensial sementara dan reautentikasi perlu kontrak backend/operasional. Jangan menganggap semua BAAK otomatis memiliki hak reset tanpa amandemen RBAC.

## 9. Validation and Acceptance

### FDD-26 — Accessibility acceptance

- [ ] Kontras teks normal ≥4.5:1, teks besar ≥3:1; kontrol dan indikator esensial ≥3:1 sesuai ketentuan WCAG AA yang relevan.
- [ ] Tap target minimum ORBIT 44×44 CSS px; tersedia alternatif yang memadai untuk event kecil.
- [ ] Semua fungsi esensial dapat digunakan melalui keyboard; fokus terlihat, urutan logis, dialog mengelola dan mengembalikan fokus.
- [ ] Semua status penting memiliki teks/ikon/pola, bukan warna saja; ikon memiliki nama aksesibel.
- [ ] Drag-drop memiliki alternatif guided; feedback konflik dapat diakses tanpa hover.
- [ ] Screen reader memahami struktur, field, kesalahan, status, dan perubahan penting tanpa spam.
- [ ] `prefers-reduced-motion` dihormati; animasi dekoratif berkelanjutan dapat dihentikan.
- [ ] Zoom, reflow, pembesaran teks, orientasi layar tidak memotong informasi/kontrol; kalender memiliki agenda alternatif.
- [ ] Grafik menyediakan label/nilai dan tabel yang dapat diakses.

Checklist ini adalah target penerimaan, belum hasil pengujian. Uji manual keyboard/touch dan screen reader selain automated checks.

### FDD-27 — Performance budget

| Metrik | Target | Status |
|---|---|---|
| LCP | ≤2,5 s | CANDIDATE |
| INP | ≤200 ms | CANDIDATE |
| CLS | ≤0,1 | CANDIDATE |
| Frame budget 60 FPS | ≈16,7 ms | CANDIDATE |
| Feedback awal | ≤100 ms | CANDIDATE |
| SSE kalender | ≤1 s | PRD FR-SCHED-06 |
| Rekomendasi reschedule | ≤2 s | PRD NFR-06 |
| Kueri personal | ≤150 ms p95 pada ≤500 pengguna konkuren | PRD NFR-06; skala enterprise |
| Solver | ≤60 s untuk ≤300 kelas | PRD NFR-06; skala enterprise |

Gunakan fine-grained SolidJS signals, isolasi reactive state drag, kalkulasi posisi murni, pagination dataset besar, lazy loading per workspace, self-hosted font, satu SSE per instance aplikasi, CSS transform/opacity, pengurangan ambience berdasarkan kebutuhan. Virtualization, Web Worker, Canvas, WebGL hanya setelah profiling menunjukkan kebutuhan. Tidak mengklaim latensi komputasi 0 ms; target sensor lokal adalah **0 ms latensi jaringan**. Ukur pada perangkat mobile representatif dan dataset sesuai scope; metodologi dan kondisi jaringan harus dicatat sebelum menyatakan target lulus.

### FDD-28 — Functional acceptance scenarios

| ID | Given / When | Then |
|---|---|---|
| AC-01 | Akun login | Tepat satu workspace sesuai role, akses ilegal ditolak server |
| AC-02 | Layar kecil, operator tanpa drag | Penempatan valid dapat diselesaikan melalui guided picker |
| AC-03 | Solver menghasilkan 297/300 | Tiga unassigned terlihat, submit/publish diblokir |
| AC-04 | Drop melanggar constraint | Ditolak lokal dengan alasan; API juga menolak |
| AC-05 | Batch editor gagal versi/constraint | Tidak ada commit parsial; intent dipertahankan |
| AC-06 | Impor satu baris cacat | Seluruh transaksi gagal, lokasi kesalahan dan 0 baris baru ditampilkan |
| AC-07 | Preferensi terkunci ketika edit | Input dipertahankan sementara, commit ditolak |
| AC-08 | Tiket reschedule masih waiting | Slot target tidak tersedia bagi tiket lain, jadwal lama tetap berlaku |
| AC-09 | Swap tanpa consent mitra | Tidak masuk antrean Kaprodi |
| AC-10 | Permanen minggu 5–16 | 12 pertemuan terdampak; semua minggu diperiksa |
| AC-11 | Cancel/reject/expire sebelum approval | Lock dilepas atomik; status dan notifikasi konsisten |
| AC-12 | Approval di cutoff atau sesudah | Ditolak; hanya override yang memenuhi syarat dapat berjalan |
| AC-13 | Override dengan alasan kurang dari 15 karakter atau bentrok | Ditolak, tanpa perubahan jadwal |
| AC-14 | SSE putus lalu reconnect | Penanda stale sampai snapshot baru; event lama tidak menimpa data baru |
| AC-15 | Mutasi timeout setelah server mungkin commit | Hasil diverifikasi; tidak membuat tiket ganda |
| AC-16 | Kalender mahasiswa berubah | Kartu aktif berpindah, notifikasi relevan, before/after pada history |
| AC-17 | Ekspor saat data berubah | Snapshot konsisten, hanya data yang diotorisasi |
| AC-18 | Pengguna membaca permintaan swap | Read state berubah, persetujuan tidak berubah |
| AC-19 | Login perangkat berbeda | Preferensi akun tersedia, reduced-motion perangkat diutamakan |
| AC-20 | Reset sandi admin | Identitas terverifikasi, audit, sesi lama dicabut sesuai kontrak |
| AC-21 | Pengguna meninggalkan draf dirty | Pilihan pemulihan tanpa kehilangan data secara diam-diam |
| AC-22 | Hari tanpa kuliah vs jadwal belum terbit vs data stale | Empty state berbeda dan tidak menyesatkan |
| AC-23 | Publikasi jadwal valid dan lengkap | Status PUBLISHED setelah validasi server; seluruh role mendapat data sesuai izin |

Skenario ini untuk acceptance testing frontend/integrasi, bukan pengganti unit/integration test TDD. Tidak ada skenario yang dinyatakan lulus tanpa eksekusi.

## 10. Traceability

| PRD | FDD terkait | Screen / workflow |
|---|---|---|
| FR-SCHED-01 | 07, 08, 18, 19, 22, 24 | Master data, blackout, preference editor |
| FR-SCHED-02 | 06, 09, 11, 24 | Atomic import |
| FR-SCHED-03 | 10, 19, 24 | Generator, operational dashboard |
| FR-SCHED-04 | 06–08, 17–19, 24 | Schedule editor, UNASSIGNED |
| FR-SCHED-05 | 07, 11, 19, 23, 24 | Submission, master review |
| FR-SCHED-06 | 03–05, 09–11, 18, 21–25 | Calendar, notifications, export |
| FR-SCHED-07 | 06–11, 18–19, 22–23 | Reschedule, ticket review |
| FR-SCHED-08 | 06–11, 18–19, 22–23 | Direct swap, mutual consent |
| FR-SCHED-09 | 11, 19, 22–25 | SLA, ticket status, notifications |
| FR-SCHED-10 | 07–11, 19, 24 | Emergency override, audit |
| NFR-02/03/04 | 02, 06–08, 13–18, 26 | Validity, ergonomics, responsiveness |
| NFR-06/08 | 05, 10–11, 19, 25, 27–28 | Performance, consistency, security |
| NFR-09/10 | 01, 11–16, 20–25 | Indonesian UI, WIB, branding MVP |

Nomor pada kolom FDD merujuk ke ID `FDD-xx`. NFR-01, NFR-05 tetap menjadi tanggung jawab sistem/benchmark backend; NFR-07 tidak menambah fitur frontend. TDD §1.5 dan §2 Sprint 4 menjadi titik awal penelusuran implementasi, tidak digantikan dokumen ini.

## 11. Reconciliation register (belum diterapkan ke dokumen sumber)

Perubahan berikut disepakati selama eksplorasi, tetapi perubahan file dan implementasi memerlukan review terpisah. Nama endpoint/tabel baru sengaja tidak dipaksakan sebelum TDD direkonsiliasi.

| ID | Keputusan / kebutuhan | Sumber yang perlu diselaraskan | Acceptance / pertanyaan teknis tersisa |
|---|---|---|---|
| R-01 | SOFT_LOCK lifecycle, tanpa TTL 15 menit | TDD `@design:SOFT-LOCK`, T3.1; tech stack §4; PRD FR-07/08/09 | Atomic acquire/release, reservasi semua slot terkait, expiry/cancel/approval race |
| R-02 | Submit/publish hanya jika lengkap dan valid | PRD §5.1, FR-04/05; TDD T2.8/T5.1 | Gate server dan transisi UNASSIGNED_PENDING → DRAFT_READY |
| R-03 | Reopen preferensi oleh BAAK secara eksplisit | PRD FR-01, §5.1; TDD | State transition, invalidasi draft dan regenerasi; larangan membuka jadwal terbit tanpa kebijakan eksplisit |
| R-04 | CANCELLED_BY_REQUESTER | PRD §5.2, FR-07/08/09; TDD | Otorisasi pengaju, atomic release, notifikasi, audit |
| R-05 | Staged editor batch | TDD FR-04/T4.4; tech stack §5 | Atomic batch, optimistic version, idempotency, diff dan validation report |
| R-06 | Preview/validate/commit impor | PRD FR-02; TDD T1.9/T1.10 | Preview tanpa write, validasi ulang saat commit, konsistensi versi |
| R-07 | Solver telemetry/background task | TDD T2.7/T2.8/T4; tech stack | Status pekerjaan nyata, pemulihan setelah navigasi, cara polling/SSE; indeterminate bila telemetry tidak ada |
| R-08 | Guided placement/slot picker | TDD FR-04/07/08 | Data kandidat yang aman, validasi draf gabungan dan seluruh minggu permanen |
| R-09 | Notifikasi database | PRD FR-06/07/08/09/10; TDD T4.6/T5.5 | Persistensi, read state, action state, scope, dedup, reconnect, deep link |
| R-10 | Preferensi UI database | PRD tambahan; TDD | CRUD per akun, default perangkat, reduced-motion precedence |
| R-11 | Tepat satu role per akun | PRD §2; TDD auth | Server enforcement dan role detection; tidak ada switcher |
| R-12 | Administrative password recovery | PRD §2/NFR-08; TDD auth | Petugas berwenang, verifikasi identitas, reset aman, audit, session revocation |
| R-13 | Role-scoped export | PRD FR-06; TDD T5.6 | Minggu/semester, filter administratif, snapshot, policy draf vs resmi |
| R-14 | Change history, decision history dan audit details | PRD FR-05–10/NFR-08; TDD | Before/after, waktu, pelaku, cakupan, visibility per role |
| R-15 | Alasan penolakan tiket wajib | PRD FR-07/08 dan §5.2; TDD | Field validation dan publikasi alasan sesuai akses; lingkup alasan peer rejection perlu dipertegas |
| R-16 | Statistik dan impact preview | PRD FR-05/07/08; TDD | Definisi agregasi, denominators, hitungan peserta unik, data historis |
| R-17 | SSE authentication/transport | TDD `@design:SSE-AUTH`; tech stack §5/10 | Native EventSource tidak menerima arbitrary Authorization header; tentukan cookie/token transport yang tidak bocor atau fetch-stream adapter sebelum implementasi |
| R-18 | UI token/recipe dan tests | TDD `@design:THEME`, T4.1/T4.5; tech stack §5/11 | Kontras, 44px pada kontrol bukan tick, visual vs domain states, frontend CI coverage |
| R-19 | Landing page, shared shell, role-specific views | TDD T4.8; tech stack §5/8 | Route contracts, auth guards, navigation, public/private data |

R-17 adalah temuan teknis tambahan dari pembacaan kontrak lama, bukan pemilihan metode autentikasi baru. Pilihan library headless, implementasi storage sesi aman, definisi statistik, detil UI tokens, kontrak API, dan strategi testing browser tetap perlu dipastikan. Tidak ada perubahan langsung pada `PRD.md`, `TDD.md`, atau `tech stack.md` dalam konsolidasi ini.

## 12. Scope and anti-overengineering

- Tidak ada multi-role, role switching, global search, custom report builder, theme builder, light mode, email recovery/SSO pada MVP, reservasi sebelum submit, offline mutation queue, full event sourcing, batch approval, batch emergency override, konfigurasi heuristik solver oleh pengguna, atau custom icon library penuh.
- Tidak ada pengisian/perwalian/perubahan KRS oleh mahasiswa, presensi, berita acara pengajaran, UKT, IPK/KHS (PRD §8).
- Jangan menggandakan shell/kalender per role atau per breakpoint. Buat abstraksi ketika kebutuhan konkret muncul; gunakan kembali solusi yang setara; manfaat harus melebihi kompleksitas.
- Database + audit log + SSE cukup sebagai rancangan dasar. Optimasi dan library tambahan berdasarkan pengukuran, bukan spekulasi.

## 13. Definition of Done

1. Rekonsiliasi perubahan PRD/TDD/Tech Stack dan kontrak API yang tercatat di §11.
2. Pilih headless primitives yang kompatibel, tetapkan token yang memenuhi kontras, implementasikan shared shell dan komponen inti.
3. Implementasikan workflow berdasarkan traceability §10; jalankan test gate dari TDD serta acceptance scenarios §9.
4. Uji responsivitas, usability per role, aksesibilitas keyboard/touch/screen reader, concurrency, recovery dan performa pada perangkat representatif.
5. Catat bukti pengujian, deviasi, dan keputusan revisi. Klaim kelulusan hanya setelah diverifikasi.

**Status akhir:** eksplorasi 01–08 dan keputusan desain selesai. FDD terkonsolidasi sebagai baseline konseptual; rekonsiliasi dokumen, verifikasi source code, implementasi tambahan, serta validasi empiris belum dilakukan. TDD menyatakan 38 task selesai dan `task ci` EXIT 0; klaim tersebut berasal dari dokumen sumber dan tidak diverifikasi ulang di sini.
