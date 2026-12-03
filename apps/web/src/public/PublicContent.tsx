import { createSignal, Match, Switch, onCleanup } from "solid-js";
import type { JSX } from "@solidjs/web";
import { AlertTriangle, ArrowLeft, Info, RotateCcw } from "@lucide/solid";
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

export function PublicContent(props: {
  target: Destination;
  activate: (event: MouseEvent, path: PublicPath, intent: "context") => void;
  chooser: () => JSX.Element;
  stageLayer?: 1 | 2 | 3 | 4 | undefined;
  onStageLayer?: (layer: 1 | 2 | 3 | 4 | undefined) => void;
}): JSX.Element {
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

  const layerStage = (idx: number) => (idx + 1) as 1 | 2 | 3 | 4;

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
            <div class="pub-callout-group" aria-label="Peringatan dan informasi tambahan">
              <section class="pub-callout" data-kind="warning" aria-label="Peringatan">
                <p class="pub-callout-head"><AlertTriangle size={14} aria-hidden="true" /> Peringatan</p>
                <p>Draf serta usulan perubahan dipisahkan dari jadwal aktif; perubahan kelas belum berlaku sebelum disetujui.</p>
              </section>
              <aside class="pub-callout" data-kind="info" aria-label="Informasi tambahan">
                <p class="pub-callout-head"><Info size={14} aria-hidden="true" /> Informasi tambahan</p>
                <p>Seluruh penyusunan jadwal, pemeriksaan benturan, dan riwayat keputusan tercatat di satu alur yang sama.</p>
              </aside>
            </div>
          </Match>
          <Match when={target.path === "/ekosistem"}>
            <section class="pub-role-map" aria-label="Peran dalam jadwal akademik">
              <ul class="pub-role-branches">
                {roles.map(([role, action, description], i) => (
                  <li id={`pub-role-anchor-${role.toLowerCase()}`} class="pub-role-anchor" data-role={role}>
                    <div class="pub-role-head">
                      <span class="pub-index" aria-hidden="true">0{i + 1}</span>
                      {mobile() ? (
                        <a class="pub-role-name" href={`#pub-role-desc-${role.toLowerCase()}`}>{role}</a>
                      ) : (
                        <span class="pub-role-name">{role}</span>
                      )}
                    </div>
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
            <div class="pub-callout-group" aria-label="Peringatan dan informasi tambahan">
              <section class="pub-callout" data-kind="warning" aria-label="Peringatan">
                <p class="pub-callout-head"><AlertTriangle size={14} aria-hidden="true" /> Peringatan</p>
                <p>Setiap peran memiliki batas wewenang masing-masing; pengajuan dan perubahan jadwal tetap memerlukan keputusan Kaprodi.</p>
              </section>
              <aside class="pub-callout" data-kind="info" aria-label="Informasi tambahan">
                <p class="pub-callout-head"><Info size={14} aria-hidden="true" /> Informasi tambahan</p>
                <p>Keempat peran memakai acuan jadwal aktif yang sama agar informasi kuliah dan perubahan selalu selaras.</p>
              </aside>
            </div>
          </Match>
          <Match when={target.path === "/cara-kerja"}>
            <h2 class="pub-section-title">Siklus jadwal semester</h2>
            <ol class="pub-timeline pub-lifecycle" aria-label="Transfer orbital dari draf ke jadwal aktif">
              {steps.map(([name, description], i) => {
                const layerNum = layerStage(i);
                const isActive = () => props.stageLayer === layerNum;
                return (
                  <li
                    id={`pub-stage-${name.toLowerCase().replace(/ /g, "-")}`}
                    class="pub-stage"
                    data-stage={String(layerNum)}
                    data-active={isActive() ? "true" : undefined}
                    tabindex={0}
                    onPointerEnter={(event) => { if (event.pointerType !== "touch") props.onStageLayer?.(layerNum); }}
                    onPointerLeave={(event) => { if (event.pointerType !== "touch") props.onStageLayer?.(undefined); }}
                    onFocus={() => props.onStageLayer?.(layerNum)}
                    onBlur={() => props.onStageLayer?.(undefined)}
                    onClick={() => props.onStageLayer?.(props.stageLayer === layerNum ? undefined : layerNum)}
                  >
                    <div class="pub-stage-card">
                      <div class="pub-stage-head">
                        <span class="pub-index" aria-hidden="true">0{i + 1}</span>
                        <h3>{name}</h3>
                      </div>
                      <p>{description}</p>
                    </div>
                    <span class="pub-stage-node" aria-hidden="true" />
                  </li>
                );
              })}
            </ol>
            <div class="pub-callout-group" aria-label="Peringatan dan informasi tambahan">
              <section class="pub-callout" data-kind="warning" aria-label="Peringatan">
                <p class="pub-callout-head"><AlertTriangle size={14} aria-hidden="true" /> Peringatan</p>
                <p id="pub-transfer-revision" class="pub-callout-note"><RotateCcw size={15} aria-hidden="true" /><span>Jika draf dikembalikan, BAAK mengulang tahap 02.</span></p>
                <p class="pub-callout-subnote">Demo menyediakan penjadwalan ulang. Pertukaran jadwal belum tersedia.</p>
              </section>
              <aside class="pub-callout pub-after" data-kind="info" aria-label="Perubahan setelah publikasi">
                <p class="pub-callout-head"><Info size={14} aria-hidden="true" /> Informasi tambahan</p>
                <p class="pub-callout-subhead">Setelah terbit — Jadwal aktif tidak berubah saat usulan masih ditinjau.</p>
                <ol class="pub-change-flow">
                  <li><strong>Dosen mengajukan perubahan.</strong> Pertukaran jadwal perlu persetujuan dosen terkait sebelum Kaprodi meninjau usulan.</li>
                  <li><strong>Kaprodi memutuskan.</strong> Jika validasi ulang lolos dan Kaprodi menyetujui usulan, perubahan langsung berlaku.</li>
                </ol>
                <p>Jika usulan ditolak, dibatalkan, atau kedaluwarsa, jadwal aktif tetap sama.</p>
              </aside>
            </div>
          </Match>
          <Match when={target.path === "/demo"}>
            <div class="pub-gateway" id="pub-gateway">
              <div class="pub-gateway-passage" id="pub-gateway-passage">
                <div id="pub-gateway-chooser" class="pub-gateway-chooser">
                  <div class="pub-gateway-shell" id="pub-gateway-shell">{props.chooser()}</div>
                </div>
              </div>
            </div>
            <div class="pub-callout-group" aria-label="Peringatan dan informasi tambahan">
              <section class="pub-callout" data-kind="warning" aria-label="Peringatan">
                <p class="pub-callout-head"><AlertTriangle size={14} aria-hidden="true" /> Peringatan</p>
                <p>Akun dan jadwal simulasi bersifat sintetis. Jangan masukkan data pribadi atau kredensial asli.</p>
              </section>
              <aside class="pub-callout" data-kind="info" aria-label="Informasi tambahan">
                <p class="pub-callout-head"><Info size={14} aria-hidden="true" /> Informasi tambahan</p>
                <p>Pilih akun peran tanpa kata sandi untuk mencoba ruang kerja ORBIT; data simulasi dapat dikembalikan ke awal kapan saja.</p>
              </aside>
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
