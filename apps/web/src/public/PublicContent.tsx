import { Match, Switch } from "solid-js";
import type { JSX } from "@solidjs/web";
import { SatelliteMark, Starfield } from "./OrbitalScene";
import { type Destination, type PublicPath } from "./orbit";

const roles = [
  ["BAAK", "Menyiapkan jadwal", "Siapkan data akademik, alokasikan kelas dan ruang, lalu ajukan draf lengkap yang lolos validasi."],
  ["Kaprodi", "Menentukan keputusan", "Tinjau draf dan usulan perubahan berdasarkan hasil validasi, perbandingan jadwal, dan dampaknya."],
  ["Dosen", "Mengelola jadwal mengajar", "Lihat jadwal terbit dan ajukan perubahan waktu atau ruang untuk kelas yang diampu."],
  ["Mahasiswa", "Mengikuti agenda kuliah", "Lihat jadwal aktif sesuai KRS dan perubahan yang berdampak pada kelas yang diambil."],
] as const;

const steps = [
  ["Persiapan data", "BAAK menyiapkan data mata kuliah, kelas, dosen, ruang, dan batasan waktu perkuliahan."],
  ["Penyusunan dan validasi", "BAAK melengkapi sesi yang belum teralokasi dan menyelesaikan konflik. Hanya draf lengkap dan valid yang bisa diajukan."],
  ["Peninjauan Kaprodi", "Kaprodi meninjau draf. Jika dikembalikan, BAAK memperbaikinya berdasarkan catatan lalu memvalidasi dan mengajukan ulang."],
  ["Publikasi jadwal", "Setelah validasi ulang dan persetujuan Kaprodi, jadwal langsung terbit. Dosen dan mahasiswa melihat jadwal sesuai kelas masing-masing."],
] as const;

const headings: Record<Destination["path"], readonly [string, string, string]> = {
  "/tentang-sistem": ["Jadwal berubah.", "Koordinasi tetap utuh.", "ORBIT menyatukan penyusunan jadwal dan perubahan selama semester, tanpa mencampur usulan dengan jadwal yang sudah berlaku."],
  "/ekosistem": ["Empat peran.", "Satu jadwal aktif.", "Setiap peran punya tugas dan tampilan berbeda, tetapi memakai acuan jadwal yang sama."],
  "/cara-kerja": ["Dari draf", "ke jadwal aktif.", "Ikuti jejak keputusan sejak jadwal disusun hingga perubahan kelas diterapkan."],
  "/demo": ["Masuk ke", "Workspace.", "Pilih akun simulasi untuk mencoba alur kerja ORBIT. Jangan masukkan data atau kredensial asli."],
};

export function PublicContent(props: { target: Destination; activate: (event: MouseEvent, path: PublicPath, intent: "context") => void; chooser: () => JSX.Element }): JSX.Element {
  const target = props.target;
  const [title, emphasis, subtitle] = headings[target.path];
  const next = target.path === "/tentang-sistem" ? ["/ekosistem", "Kenali empat peran"] as const
    : target.path === "/ekosistem" ? ["/cara-kerja", "Ikuti alur jadwal"] as const
      : ["/demo", "Coba demo"] as const;

  return (
    <div class="pub-destination" data-destination={target.number}>
      <section class="pub-route-hero">
        <Starfield />
        <div class="pub-route-art" aria-hidden="true"><SatelliteMark number={target.number} /></div>
        <div class="pub-shell">
          <p class="pub-kicker"><span /> {target.number} / {target.label}</p>
          <h1 tabindex={-1}>{title}<br />{" "}<em>{emphasis}</em></h1>
          <p class="pub-route-lede">{subtitle}</p>
        </div>
      </section>
      <div class="pub-route-body pub-shell">
        <Switch>
          <Match when={target.path === "/tentang-sistem"}>
            <dl class="pub-mission-grid">
              <div><dt><span aria-hidden="true">01</span> Masalah</dt><dd>Jadwal tersebar di banyak dokumen. Saat kelas berpindah, dosen, mahasiswa, dan pengelola bisa membaca versi yang berbeda atau terlambat mengetahui benturan.</dd></div>
              <div><dt><span aria-hidden="true">02</span> Solusi</dt><dd>Satu alur menyiapkan jadwal, memeriksa batasan, dan mencatat keputusan. Draf serta usulan perubahan dipisahkan dari jadwal aktif.</dd></div>
              <div><dt><span aria-hidden="true">03</span> Tujuan</dt><dd>Setiap peran bisa menemukan jadwal yang berlaku dan memahami alasan, dampak, serta status perubahan yang relevan.</dd></div>
            </dl>
          </Match>
          <Match when={target.path === "/ekosistem"}>
            <h2 class="pub-section-title">Siapa melakukan apa?</h2>
            <ol class="pub-role-grid">
              {roles.map(([role, action, description], i) => (
                <li><span class="pub-index" aria-hidden="true">0{i + 1}</span><h3>{role}</h3><p class="pub-card-action">{action}</p><p>{description}</p></li>
              ))}
            </ol>
          </Match>
          <Match when={target.path === "/cara-kerja"}>
            <h2 class="pub-section-title">Siklus jadwal semester</h2>
            <ol class="pub-timeline">
              {steps.map(([name, description], i) => (
                <li><span class="pub-index" aria-hidden="true">0{i + 1}</span><div><h3>{name}</h3><p>{description}</p>{i === 2 && <p class="pub-branch"><span aria-hidden="true">↶</span> Jalur revisi: kembali ke penyusunan dan validasi.</p>}</div></li>
              ))}
            </ol>
            <aside class="pub-after" aria-label="Perubahan setelah publikasi">
              <p class="pub-kicker"><span /> Setelah terbit</p>
              <h2>Jadwal aktif tidak berubah saat usulan masih ditinjau.</h2>
              <p>Dosen mengajukan penjadwalan ulang; pertukaran jadwal memerlukan persetujuan dosen terkait sebelum peninjauan Kaprodi. Bila usulan lolos validasi ulang dan disetujui, perubahan langsung berlaku. Bila ditolak, dibatalkan, atau kedaluwarsa, jadwal aktif tetap sama.</p>
              <p class="pub-caption">Demo berfokus pada penjadwalan ulang, bukan pertukaran jadwal.</p>
            </aside>
          </Match>
          <Match when={target.path === "/demo"}>
            <div class="pub-chooser">{props.chooser()}</div>
          </Match>
        </Switch>
        <nav class="pub-route-links" aria-label="Lanjutan penjelajahan">
          <a class="pub-inline" href="/" onClick={(event) => props.activate(event, "/", "context")}><span aria-hidden="true">←</span> Kembali ke orbit</a>
          {target.path !== "/demo" && <a class="pub-cta" href={next[0]} onClick={(event) => props.activate(event, next[0], "context")}>{next[1]} <span aria-hidden="true">↗</span></a>}
        </nav>
      </div>
    </div>
  );
}
