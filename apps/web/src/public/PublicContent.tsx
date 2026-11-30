import { createSignal, Match, Switch, onCleanup } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ArrowLeft, RotateCcw } from "@lucide/solid";
import type { Destination, PublicPath } from "./orbit";
import "./destinations.css";

const roles = [
  ["BAAK", "Menyiapkan draf", "BAAK menyiapkan data kelas dan ruang, lalu mengajukan draf yang lengkap dan valid."],
  ["Kaprodi", "Meninjau draf dan usulan", "Kaprodi memeriksa validasi dan dampak sebelum menyetujui atau mengembalikan draf, atau memutuskan usulan perubahan."],
  ["Dosen", "Mengajukan perubahan", "Dosen melihat jadwal mengajar dan dapat mengajukan perubahan waktu atau ruang untuk kelas yang diampu."],
  ["Mahasiswa", "Melihat jadwal sesuai KRS", "Mahasiswa melihat jadwal kuliah dan perubahan pada kelas yang diambil."],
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
  // Desktop (>=791px): role description lives inline in the card, so the role
  // name is plain text (no dead link to the hidden description block).
  // Mobile (<=790px): role name is a native link to the visible description.
  const media = typeof window !== "undefined" ? window.matchMedia("(max-width: 790px)") : null;
  const [mobile, setMobile] = createSignal(media?.matches ?? false);
  if (media) {
    const update = () => setMobile(media.matches);
    media.addEventListener("change", update);
    onCleanup(() => media.removeEventListener("change", update));
  }
  const [title, emphasis, subtitle] = headings[target.path];
  const next = target.path === "/tentang-sistem" ? ["/ekosistem", "Kenali empat peran"] as const
    : target.path === "/ekosistem" ? ["/cara-kerja", "Ikuti alur jadwal"] as const
      : ["/demo", "Coba demo"] as const;

  const back = (
    <a class="pub-inline" href="/" onClick={(event) => props.activate(event, "/", "context")}>
      <ArrowLeft aria-hidden="true" /> Kembali ke orbit
    </a>
  );

  return (
    <article class="pub-atlas" data-destination={target.number}>
      <header class="pub-atlas-title">
        <p class="pub-dossier-index"><span>{target.number}</span> {target.label}</p>
        <h1 tabindex={-1} id={target.path === "/tentang-sistem" ? "pub-about-heading" : `pub-${target.path.slice(1)}-heading`}>{title}<br />{" "}<em>{emphasis}</em></h1>
        <p class="pub-dossier-lede">{subtitle}</p>
      </header>
      <div class="pub-atlas-notes">
        <Switch>
          <Match when={target.path === "/tentang-sistem"}>
            <dl>
              <div><dt><span aria-hidden="true">01</span> Masalah</dt><dd>Jadwal tersebar di banyak dokumen. Saat kelas berpindah, dosen, mahasiswa, dan pengelola bisa membaca versi yang berbeda atau terlambat mengetahui benturan.</dd></div>
              <div><dt><span aria-hidden="true">02</span> Solusi</dt><dd>Satu alur menyiapkan jadwal, memeriksa batasan, dan mencatat keputusan. Draf serta usulan perubahan dipisahkan dari jadwal aktif.</dd></div>
              <div><dt><span aria-hidden="true">03</span> Tujuan</dt><dd>Setiap peran bisa menemukan jadwal yang berlaku dan memahami alasan, dampak, serta status perubahan yang relevan.</dd></div>
            </dl>
          </Match>
          <Match when={target.path === "/ekosistem"}>
            <section class="pub-role-map" aria-label="Hubungan peran dengan jadwal aktif">
              <div class="pub-role-hub" id="pub-role-hub">
                <h2>Jadwal aktif</h2>
                <p>Acuan setelah draf disetujui dan terbit.</p>
              </div>
              <ul class="pub-role-branches">
                {roles.map(([role, action, description], i) => (
                  <li id={`pub-role-anchor-${role.toLowerCase()}`} class="pub-role-anchor" data-role={role}>
                    <span class="pub-index" aria-hidden="true">0{i + 1}</span>
                    {mobile() ? (
                      <a class="pub-role-name" href={`#pub-role-desc-${role.toLowerCase()}`}>{role}</a>
                    ) : (
                      <span class="pub-role-name">{role}</span>
                    )}
                    <div class="pub-role-body">
                      <p class="pub-card-action">{action}</p>
                      <p>{description}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <section class="pub-role-descriptions">
                {roles.map(([role, action, description]) => (
                  <div id={`pub-role-desc-${role.toLowerCase()}`} class="pub-role-description" aria-labelledby={`pub-role-desc-name-${role.toLowerCase()}`}>
                    <h3 id={`pub-role-desc-name-${role.toLowerCase()}`}>{role}</h3>
                    <p class="pub-card-action">{action}</p>
                    <p>{description}</p>
                  </div>
                ))}
              </section>
            </section>
          </Match>
          <Match when={target.path === "/cara-kerja"}>
            <h2 class="pub-section-title">Siklus jadwal semester</h2>
            <ol class="pub-timeline pub-lifecycle" aria-label="Transfer orbital dari draf ke jadwal aktif">
              {steps.map(([name, description], i) => (
                <li id={`pub-stage-${name.toLowerCase().replace(/ /g, "-")}`} class="pub-stage" data-stage={String(i + 1)}>
                  <span class="pub-index" aria-hidden="true">0{i + 1}</span>
                  <div>
                    <h3>{name}</h3>
                    <p>{description}</p>
                    {i === 2 && (
                      <p id="pub-transfer-revision" class="pub-stage-branch"><RotateCcw aria-hidden="true" /> Jika draf dikembalikan, BAAK mengulang tahap 02.</p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
            <aside class="pub-after" aria-label="Perubahan setelah publikasi">
              <p class="pub-kicker"><span /> Setelah terbit</p>
              <h2>Jadwal aktif tidak berubah saat usulan masih ditinjau.</h2>
              <ol class="pub-change-flow">
                <li><strong>Dosen mengajukan perubahan.</strong> Pertukaran jadwal perlu persetujuan dosen terkait sebelum Kaprodi meninjau usulan.</li>
                <li><strong>Kaprodi memutuskan.</strong> Jika validasi ulang lolos dan Kaprodi menyetujui usulan, perubahan langsung berlaku.</li>
              </ol>
              <p>Jika usulan ditolak, dibatalkan, atau kedaluwarsa, jadwal aktif tetap sama.</p>
              <p class="pub-caption">Demo menyediakan penjadwalan ulang. Pertukaran jadwal belum tersedia.</p>
            </aside>
          </Match>
          <Match when={target.path === "/demo"}>
            <div class="pub-gateway" id="pub-gateway">
              <div class="pub-gateway-passage" id="pub-gateway-passage">
                <div class="pub-gateway-ring" aria-hidden="true"></div>
                <div id="pub-gateway-chooser" class="pub-gateway-chooser">
                  <div class="pub-gateway-shell" id="pub-gateway-shell">{props.chooser()}</div>
                </div>
              </div>
            </div>
          </Match>
        </Switch>
        <nav class="pub-route-links" aria-label="Lanjutan penjelajahan">
          {back}
          {target.path !== "/demo" && <a class="pub-cta" href={next[0]} onClick={(event) => props.activate(event, next[0], "context")}>{next[1]}</a>}
        </nav>
      </div>
    </article>
  );
}
