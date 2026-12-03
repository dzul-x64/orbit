import { createSignal, Match, Switch, onCleanup } from "solid-js";
import type { JSX } from "@solidjs/web";
import { AlertTriangle, ArrowLeft, Info, RotateCcw } from "@lucide/solid";
import type { Destination, PublicPath } from "./orbit";
import { cx } from "../../styled-system/css";
import { MEDIA_QUERIES } from "../styles/breakpoints";
import {
  pubAtlas,
  pubAtlasNotes,
  pubAtlasTitle,
  pubCallout,
  pubCalloutGroup,
  pubCalloutHead,
  pubCalloutNote,
  pubCalloutSubhead,
  pubCalloutSubnote,
  pubCardAction,
  pubChangeFlow,
  pubCta,
  pubDossierIndex,
  pubDossierLede,
  pubGateway,
  pubGatewayChooser,
  pubGatewayPassage,
  pubGatewayShell,
  pubIndex,
  pubInline,
  pubLifecycle,
  pubRoleAnchor,
  pubRoleBody,
  pubRoleBranches,
  pubRoleDescription,
  pubRoleDescriptions,
  pubRoleHead,
  pubRoleMap,
  pubRoleName,
  pubRouteLinks,
  pubSectionTitle,
  pubStageCard,
  pubStageHead,
  pubStageNode,
} from "../styles/public.styles";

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
  const media = typeof window !== "undefined" ? window.matchMedia(MEDIA_QUERIES.publicCompact) : null;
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
    <a class={cx("pub-inline", pubInline)} href="/" onClick={(event) => props.activate(event, "/", "context")}>
      <ArrowLeft aria-hidden="true" /> Kembali ke orbit
    </a>
  );

  const layerStage = (idx: number) => (idx + 1) as 1 | 2 | 3 | 4;

  const [selectedStage, setSelectedStage] = createSignal<1 | 2 | 3 | 4 | undefined>();
  const syncStage = (selected: 1 | 2 | 3 | 4 | undefined, preview: 1 | 2 | 3 | 4 | undefined) => {
    setSelectedStage(selected);
    props.onStageLayer?.(selected ?? preview);
  };

  return (
    <article class={cx("pub-atlas", pubAtlas)} data-destination={target.number}>
      <header class={pubAtlasTitle}>
        <p class={pubDossierIndex}><span>{target.number}</span> {target.label}</p>
        <h1 tabindex={-1} id={target.path === "/tentang-sistem" ? "pub-about-heading" : `pub-${target.path.slice(1)}-heading`}>{title}<br />{" "}<em>{emphasis}</em></h1>
        <p class={pubDossierLede}>{subtitle}</p>
      </header>
      <div class={cx("pub-atlas-notes", pubAtlasNotes)} data-wide={target.path === "/cara-kerja" ? "true" : undefined}>
        <Switch>
          <Match when={target.path === "/tentang-sistem"}>
            <dl>
              <div><dt><span aria-hidden="true">01</span> Masalah</dt><dd>Jadwal tersebar di banyak dokumen. Saat kelas berpindah, dosen, mahasiswa, dan pengelola bisa membaca versi yang berbeda atau terlambat mengetahui benturan.</dd></div>
              <div><dt><span aria-hidden="true">02</span> Solusi</dt><dd>Satu alur menyiapkan jadwal, memeriksa batasan, dan mencatat keputusan. Draf serta usulan perubahan dipisahkan dari jadwal aktif.</dd></div>
              <div><dt><span aria-hidden="true">03</span> Tujuan</dt><dd>Setiap peran bisa menemukan jadwal yang berlaku dan memahami alasan, dampak, serta status perubahan yang relevan.</dd></div>
            </dl>
            <div class={pubCalloutGroup} aria-label="Peringatan dan informasi tambahan">
              <section class={pubCallout({ kind: "warning" })} data-kind="warning" aria-label="Peringatan">
                <p class={pubCalloutHead({ kind: "warning" })}><AlertTriangle size={14} aria-hidden="true" /> Peringatan</p>
                <p>Draf serta usulan perubahan dipisahkan dari jadwal aktif; perubahan kelas belum berlaku sebelum disetujui.</p>
              </section>
              <aside class={pubCallout({ kind: "info" })} data-kind="info" aria-label="Informasi tambahan">
                <p class={pubCalloutHead({ kind: "info" })}><Info size={14} aria-hidden="true" /> Informasi tambahan</p>
                <p>Seluruh penyusunan jadwal, pemeriksaan benturan, dan riwayat keputusan tercatat di satu alur yang sama.</p>
              </aside>
            </div>
          </Match>
          <Match when={target.path === "/ekosistem"}>
            <section class={pubRoleMap} aria-label="Peran dalam jadwal akademik">
              <ul class={pubRoleBranches}>
                {roles.map(([role, action, description], i) => (
                  <li id={`pub-role-anchor-${role.toLowerCase()}`} class={pubRoleAnchor} data-role={role}>
                    <div class={pubRoleHead} data-role-head="">
                      <span class={pubIndex} data-index="" aria-hidden="true">0{i + 1}</span>
                      {mobile() ? (
                        <a class={pubRoleName} data-role-name="" href={`#pub-role-desc-${role.toLowerCase()}`}>{role}</a>
                      ) : (
                        <span class={pubRoleName} data-role-name="">{role}</span>
                      )}
                    </div>
                    <div class={pubRoleBody}>
                      <p class={pubCardAction} data-card-action="">{action}</p>
                      <p>{description}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <section class={pubRoleDescriptions}>
                {roles.map(([role, action, description]) => (
                  <div id={`pub-role-desc-${role.toLowerCase()}`} class={pubRoleDescription} aria-labelledby={`pub-role-desc-name-${role.toLowerCase()}`}>
                    <h3 id={`pub-role-desc-name-${role.toLowerCase()}`}>{role}</h3>
                    <p class={pubCardAction} data-card-action="">{action}</p>
                    <p>{description}</p>
                  </div>
                ))}
              </section>
            </section>
            <div class={pubCalloutGroup} aria-label="Peringatan dan informasi tambahan">
              <section class={pubCallout({ kind: "warning" })} data-kind="warning" aria-label="Peringatan">
                <p class={pubCalloutHead({ kind: "warning" })}><AlertTriangle size={14} aria-hidden="true" /> Peringatan</p>
                <p>Setiap peran memiliki batas wewenang masing-masing; pengajuan dan perubahan jadwal tetap memerlukan keputusan Kaprodi.</p>
              </section>
              <aside class={pubCallout({ kind: "info" })} data-kind="info" aria-label="Informasi tambahan">
                <p class={pubCalloutHead({ kind: "info" })}><Info size={14} aria-hidden="true" /> Informasi tambahan</p>
                <p>Keempat peran memakai acuan jadwal aktif yang sama agar informasi kuliah dan perubahan selalu selaras.</p>
              </aside>
            </div>
          </Match>
          <Match when={target.path === "/cara-kerja"}>
            <h2 class={pubSectionTitle}>Siklus jadwal semester</h2>
            <ol class={pubLifecycle} aria-label="Transfer orbital dari draf ke jadwal aktif">
              {steps.map(([name, description], i) => {
                const layerNum = layerStage(i);
                const isSelected = () => selectedStage() === layerNum && props.stageLayer === layerNum;
                const isActive = () => props.stageLayer === layerNum;
                return (
                  <li
                    id={`pub-stage-${name.toLowerCase().replace(/ /g, "-")}`}
                    data-stage={String(layerNum)}
                    data-active={isActive() ? "true" : undefined}
                  >
                    <button
                      type="button"
                      class={pubStageCard}
                      data-stage-card=""
                      aria-pressed={isSelected() ? "true" : "false"}
                      onPointerEnter={(event) => {
                        if (event.pointerType !== "touch") syncStage(selectedStage(), layerNum);
                      }}
                      onPointerLeave={(event) => {
                        if (event.pointerType !== "touch") syncStage(selectedStage(), undefined);
                      }}
                      onFocus={() => syncStage(selectedStage(), layerNum)}
                      onBlur={() => syncStage(selectedStage(), undefined)}
                      onClick={() => {
                        const next = selectedStage() === layerNum ? undefined : layerNum;
                        syncStage(next, next);
                      }}
                    >
                      <div class={pubStageHead} data-stage-head="">
                        <span class={pubIndex} data-index="" aria-hidden="true">0{i + 1}</span>
                        <h3>{name}</h3>
                      </div>
                      <p>{description}</p>
                    </button>
                    <span class={pubStageNode} data-stage-node="" aria-hidden="true" />
                  </li>
                );
              })}
            </ol>
            <div class={pubCalloutGroup} aria-label="Peringatan dan informasi tambahan">
              <section class={pubCallout({ kind: "warning" })} data-kind="warning" aria-label="Peringatan">
                <p class={pubCalloutHead({ kind: "warning" })}><AlertTriangle size={14} aria-hidden="true" /> Peringatan</p>
                <p id="pub-transfer-revision" class={pubCalloutNote}><RotateCcw size={15} aria-hidden="true" /><span>Jika draf dikembalikan, BAAK mengulang tahap 02.</span></p>
                <p class={pubCalloutSubnote}>Demo menyediakan penjadwalan ulang. Pertukaran jadwal belum tersedia.</p>
              </section>
              <aside class={pubCallout({ kind: "info" })} data-kind="info" aria-label="Perubahan setelah publikasi">
                <p class={pubCalloutHead({ kind: "info" })}><Info size={14} aria-hidden="true" /> Informasi tambahan</p>
                <p class={pubCalloutSubhead}>Setelah terbit — Jadwal aktif tidak berubah saat usulan masih ditinjau.</p>
                <ol class={pubChangeFlow}>
                  <li><strong>Dosen mengajukan perubahan.</strong> Pertukaran jadwal perlu persetujuan dosen terkait sebelum Kaprodi meninjau usulan.</li>
                  <li><strong>Kaprodi memutuskan.</strong> Jika validasi ulang lolos dan Kaprodi menyetujui usulan, perubahan langsung berlaku.</li>
                </ol>
                <p>Jika usulan ditolak, dibatalkan, atau kedaluwarsa, jadwal aktif tetap sama.</p>
              </aside>
            </div>
          </Match>
          <Match when={target.path === "/demo"}>
            <div class={pubGateway} id="pub-gateway">
              <div class={pubGatewayPassage} id="pub-gateway-passage">
                <div id="pub-gateway-chooser" class={pubGatewayChooser}>
                  <div class={pubGatewayShell} id="pub-gateway-shell">{props.chooser()}</div>
                </div>
              </div>
            </div>
            <div class={pubCalloutGroup} aria-label="Peringatan dan informasi tambahan">
              <section class={pubCallout({ kind: "warning" })} data-kind="warning" aria-label="Peringatan">
                <p class={pubCalloutHead({ kind: "warning" })}><AlertTriangle size={14} aria-hidden="true" /> Peringatan</p>
                <p>Akun dan jadwal simulasi bersifat sintetis. Jangan masukkan data pribadi atau kredensial asli.</p>
              </section>
              <aside class={pubCallout({ kind: "info" })} data-kind="info" aria-label="Informasi tambahan">
                <p class={pubCalloutHead({ kind: "info" })}><Info size={14} aria-hidden="true" /> Informasi tambahan</p>
                <p>Pilih akun peran tanpa kata sandi untuk mencoba ruang kerja ORBIT; data simulasi dapat dikembalikan ke awal kapan saja.</p>
              </aside>
            </div>
          </Match>
        </Switch>
        <nav class={pubRouteLinks} aria-label="Lanjutan penjelajahan">
          {back}
          {target.path !== "/demo" && <a class={cx("pub-cta", pubCta)} href={next[0]} onClick={(event) => props.activate(event, next[0], "context")}>{next[1]}</a>}
        </nav>
      </div>
    </article>
  );
}
