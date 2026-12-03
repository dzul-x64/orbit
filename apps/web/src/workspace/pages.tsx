import { createMemo, createSignal, For, Match, Show, Switch } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { ChangeRequest, OrbitView, Role, ScheduleEntry } from '../demo/index.ts';
import { workspacePath } from './routes.ts';
import {
  wsActions,
  wsButton,
  wsCalendarFilters,
  wsCard,
  wsCourse,
  wsDecisionCard,
  wsDecisionMuted,
  wsDetails,
  wsEmpty,
  wsHome,
  wsList,
  wsMetricsGrid,
  wsMuted,
  wsNextTime,
  wsQueue,
  wsResourceGrid,
  wsSegment,
  wsStripList,
  wsWorkflow,
} from '../styles/workspace.styles.ts';
import { Agenda, aria, Badge, Comparison, Course, currentWeek, dateLabel, days, Icon, isWaiting, Metric, ordered, PageHead, roomLabel, slotEnd, slotStart, stamp, Status, timeRange, wibDate } from './shared.tsx';

type PagesProps = { role: Role; slug: string; view: OrbitView; navigate: (path: string) => void; openEntry: (entry: ScheduleEntry) => void; openTicket: (ticket: ChangeRequest) => void; history: () => void; calendar: JSX.Element; expire: () => void; expiring: boolean; expiryUncertain: boolean };

function ActionLink(props: { href: string; navigate: (path: string) => void; children: JSX.Element }) {
  return <a class={wsButton({ tone: 'primary' })} href={props.href} onClick={event => { if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return; event.preventDefault(); props.navigate(props.href); }}>{props.children}<Icon name="arrow" /></a>;
}

export function Pages(props: PagesProps) {
  const route = (slug: string) => workspacePath(props.role, slug);
  const waiting = createMemo(() => props.view.tickets.filter(isWaiting));
  const earliest = createMemo(() => sortTickets(waiting(), 'deadline')[0]);
  const baakStage = () => props.view.semester.status === 'PUBLISHED' ? 3 : 0;
  const mine = () => props.role === 'MAHASISWA' ? 'Jadwal kuliah' : 'Jadwal mengajar';
  const calendarText = () => props.role === 'MAHASISWA' ? 'Jadwal efektif kelas yang tercatat pada KRS akun ini.' : 'Jadwal kelas yang Anda ampu. Buka sesi terpublikasi untuk mengajukan perubahan.';
  return <Switch>
    <Match when={props.slug === 'beranda' && props.role === 'BAAK'}>
      <PageHead eyebrow="01 / Pusat operasi" title="Kendali akademik" description="Pantau semester aktif, jadwal induk, dan perubahan yang sudah berlaku." />
      <section class={wsHome}>
        <div>
          <h2 id="ws-baak-lifecycle">Siklus jadwal induk</h2>
          <ol class={wsStripList} aria-labelledby="ws-baak-lifecycle">
            <For each={['Draf', 'Validasi', 'Review Kaprodi', 'Terpublikasi']}>{(label, index) => <li aria-current={baakStage() === index() ? 'step' : undefined}>{label}</li>}</For>
          </ol>
          <div>
            <Status value={props.view.semester.status} />
            <p>Semester {props.view.semester.name} · {props.view.semester.weeks} minggu. Pengawasan perubahan melalui Pengajuan; jadwal aktif berlaku sampai keputusan diterima.</p>
          </div>
        </div>
        <div>
          <h2>{props.view.semester.name}</h2>
          <p>Jadwal induk telah valid dan berlaku sebagai jadwal aktif. Tidak ada solver aktif pada demo ini.</p>
          <ActionLink href={route('penjadwalan')} navigate={props.navigate}>Buka penjadwalan</ActionLink>
        </div>
      </section>
      <div class={wsMetricsGrid}><Metric label="Ruangan" value={props.view.rooms.length} /><Metric label="Permintaan menunggu" value={waiting().length} /><Metric label="Revisi jadwal" value={props.view.version} /></div>
    </Match>
    <Match when={props.slug === 'data-akademik' && props.role === 'BAAK'}>
      <PageHead eyebrow="02 / Master" title="Data Akademik" description="Referensi ruang, kelas, dosen, dan batas waktu operasional semester aktif." />
      <MasterData view={props.view} />
    </Match>
    <Match when={props.slug === 'penjadwalan' && props.role === 'BAAK'}>
      <PageHead eyebrow="03 / Jadwal induk" title="Penjadwalan" description={`${props.view.semester.name} · Jadwal efektif hasil seed demo, bukan hasil generator yang dijalankan dari halaman ini.`}><Status value={props.view.semester.status} /></PageHead>
      {props.calendar}
      <p class={wsMuted}>Penyuntingan draf, solver, penempatan UNASSIGNED, dan ekspor belum tersedia pada demo ini.</p>
    </Match>
    <Match when={props.slug === 'pengajuan' && props.role === 'BAAK'}>
      <PageHead eyebrow="04 / Pemantauan" title="Pengajuan" description="Pantau pengajuan perubahan jadwal, kunci sementara, dan catatan keputusan sintetis." />
      <div class={wsMetricsGrid}><Metric label="Tiket menunggu" value={waiting().length} /><Metric label="Slot terkunci" value={props.view.locks.length} /><Metric label="Catatan aktivitas demo" value={props.view.audit.length} /></div>
      <TicketList tickets={props.view.tickets} open={props.openTicket} empty="Belum ada pengajuan dalam semester ini." />
      <details class={wsDetails}><summary>Worker kedaluwarsa simulasi</summary><p>Periksa tenggat pada jam tetap demo dan lepaskan kunci tiket yang kedaluwarsa.</p><button class={wsButton()} type="button" disabled={props.expiring} onClick={props.expire}>{props.expiryUncertain ? 'Periksa hasil operasi' : 'Jalankan pemeriksaan tenggat'}</button></details>
      <section class={wsCard}><h2>Aktivitas simulasi</h2><ul class={wsList}><For each={[...props.view.audit].reverse()} fallback={<li>Belum ada aktivitas perubahan.</li>}>{entry => <li><strong>{entry.ticketId}</strong> · {entry.actorId} · {stamp(entry.at)} <Status value={entry.after} /><Show when={entry.reason}><p>{entry.reason}</p></Show></li>}</For></ul></section>
      <p class={wsMuted}>Pengajuan draf, revisi induk, dan override darurat belum tersedia pada UI demo.</p>
    </Match>
    <Match when={props.slug === 'beranda' && props.role === 'KAPRODI'}>
      <PageHead eyebrow="01 / Pusat keputusan" title="Kendali keputusan" description="Periksa dampak perubahan jadwal sebelum mengambil keputusan." />
      <section class={wsHome}>
        <div class={wsQueue}>
          <h2 id="ws-kaprodi-queue">{waiting().length} menunggu review</h2>
          <p>Bandingkan sebelum dan sesudah, periksa tenggat, lalu konfirmasi keputusan. Kaprodi tidak mengedit slot.</p>
          <ActionLink href={route('review')} navigate={props.navigate}>Buka antrean review</ActionLink>
        </div>
        <section class={wsDecisionCard} aria-labelledby="ws-kaprodi-decision">
          <h2 id="ws-kaprodi-decision">Ringkasan keputusan</h2>
          <Show when={earliest()}>{entry => <><p class={wsDecisionMuted}>Tenggat terdekat: {stamp(entry().preview.cutoff)}.</p><p>{entry().preview.before.courseName} · {entry().preview.before.className}</p><p>Sebelum: {dateLabel(entry().preview.before.date)}, {timeRange(entry().preview.before)} WIB · {roomLabel(props.view, entry().preview.before.roomId)}</p><p>Usulan: {dateLabel(entry().preview.after.date)}, {timeRange(entry().preview.after)} WIB · {roomLabel(props.view, entry().preview.after.roomId)}</p></>}</Show>
          <Show when={!earliest()}><p>Belum ada permintaan yang menunggu keputusan.</p></Show>
        </section>
      </section>
      <section class={wsCard}><h2>Tenggat terdekat</h2><TicketList tickets={sortTickets(waiting(), 'deadline').slice(0, 2)} open={props.openTicket} empty="Tidak ada permintaan yang menunggu keputusan." /></section>
    </Match>
    <Match when={props.slug === 'review' && props.role === 'KAPRODI'}>
      <PageHead eyebrow="02 / Keputusan" title="Review Kaprodi" description="Antrean perubahan jadwal. Buka tiket untuk melihat perbandingan, peserta terdampak, dan validasi terkini." />
      <TicketCenter view={props.view} open={props.openTicket} reviewer />
      <section class={wsCard}><h2>Jadwal induk aktif</h2><p>{props.view.semester.name} berstatus {props.view.semester.status} dan berlaku sebagai jadwal efektif. Revisi jadwal induk, histori penuh dan statistik okupansi belum tersedia pada demo ini.</p></section>
    </Match>
    <Match when={props.slug === 'publikasi' && props.role === 'KAPRODI'}>
      <PageHead eyebrow="03 / Jadwal efektif" title="Publikasi" description="Lihat perubahan yang sudah berlaku dan inspeksi jadwal induk. Tidak ada tahap persetujuan tambahan." ><Status value={props.view.semester.status} /></PageHead>
      <section class={wsCard}><h2>Perubahan yang berlaku</h2><TicketList tickets={props.view.tickets.filter(ticket => ['APPROVED', 'OVERRIDE_APPROVED'].includes(ticket.status))} open={props.openTicket} empty="Belum ada perubahan terhadap jadwal induk terpublikasi." /></section>
      {props.calendar}
    </Match>
    <Match when={props.slug === 'beranda' && props.role === 'DOSEN'}>
      <PageHead eyebrow="01 / Pusat pengajaran" title="Orbit pengajaran" description="Lihat kelas berikutnya dan tindak lanjuti perubahan jadwal." />
      <DosenHome {...props} />
    </Match>
    <Match when={props.slug === 'beranda' && props.role === 'MAHASISWA'}>
      <PageHead eyebrow="01 / Agenda personal" title="Agenda kuliah" description="Lihat kelas hari ini dan perubahan pada jadwal berdasarkan KRS aktif Anda." />
      <MahasiswaHome {...props} />
    </Match>
    <Match when={props.slug === 'jadwal'}>
      <PageHead eyebrow="02 / Kalender personal" title={mine()} description={calendarText()}><Show when={props.role === 'MAHASISWA'}><button class={wsButton()} type="button" onClick={props.history}>Riwayat perubahan</button></Show></PageHead>
      {props.calendar}
      <p class={wsMuted}>Ekspor jadwal belum tersedia pada demo.</p>
    </Match>
    <Match when={props.slug === 'permintaan' && props.role === 'DOSEN'}>
      <PageHead eyebrow="03 / Aktivitas pengajuan" title="Permintaan" description="Lacak permintaan aktif dan riwayat keputusan. Jadwal lama tetap berlaku selama menunggu." />
      <TicketCenter view={props.view} open={props.openTicket} />
      <ActionLink href={route('jadwal')} navigate={props.navigate}>Pilih sesi di Jadwal</ActionLink>
    </Match>
  </Switch>;
}

function DosenHome(props: PagesProps) {
  const now = () => Date.parse(props.view.now);
  const upcoming = () => ordered(props.view.schedule).find(entry => slotStart(entry) > now());
  const ongoing = () => ordered(props.view.schedule).filter(entry => slotStart(entry) <= now() && slotEnd(entry) > now());
  const today = () => props.view.schedule.filter(entry => entry.date === wibDate(props.view.now));
  const week = () => currentWeek(props.view);
  return <>
    <section class={wsHome}>
      <div>
        <h2 id="ws-dosen-next">Kelas berikutnya</h2>
        <Show when={upcoming()} fallback={<h2>Tidak ada sesi berikutnya</h2>}>{entry => (
          <>
            <h2>{entry().courseName}</h2>
            <p>{days[entry().weekday - 1]}, {dateLabel(entry().date)} · {timeRange(entry())} WIB · {entry().roomId} · {entry().className}</p>
            <p class={wsNextTime}>{minutesUntil(slotStart(entry()) - now())}</p>
            <button class={wsButton({ tone: 'primary' })} type="button" onClick={() => props.openEntry(entry())}>Detail sesi <Icon name="arrow" /></button>
          </>
        )}</Show>
      </div>
    </section>
    <Show when={ongoing().length}><section class={wsCard}><h2>Sekarang menurut jadwal</h2><p>Berdasarkan waktu, bukan kehadiran atau konfirmasi kelas berlangsung.</p><For each={ongoing()}>{entry => <Course entry={entry} view={props.view} open={props.openEntry} />}</For></section></Show>
    <div class={wsMetricsGrid}><section class={wsCard}><h2>Hari ini</h2><Agenda entries={today()} view={props.view} open={props.openEntry} empty="Tidak ada sesi pada tanggal demo hari ini." /></section>
      <section class={wsCard}><h2>Minggu {week()}</h2><p>{props.view.schedule.filter(entry => entry.week === week()).length} sesi pada minggu ini.</p>
        <p>{props.view.tickets.filter(isWaiting).length} permintaan aktif.</p>
        <ActionLink href={workspacePath(props.role, 'jadwal')} navigate={props.navigate}>Buka jadwal</ActionLink>
      </section></div>
  </>;
}

function MahasiswaHome(props: PagesProps) {
  const now = () => Date.parse(props.view.now);
  const upcoming = () => ordered(props.view.schedule).find(entry => slotStart(entry) > now());
  const today = () => props.view.schedule.filter(entry => entry.date === wibDate(props.view.now));
  const week = () => currentWeek(props.view);
  return <>
    <section class={wsHome}>
      <section class={wsCard}>
        <h2 id="ws-mahasiswa-today">Hari ini</h2>
        <Agenda entries={today()} view={props.view} open={props.openEntry} empty="Tidak ada sesi pada tanggal demo hari ini." />
      </section>
      <section class={wsCard}>
        <h2>Berikutnya</h2>
        <Show when={upcoming()} fallback={<p class={wsEmpty}>Tidak ada sesi berikutnya.</p>}>
          {entry => (
            <>
              <p>{days[entry().weekday - 1]}, {dateLabel(entry().date)} · {timeRange(entry())} WIB · {entry().roomId} · {entry().className}</p>
              <p class={wsNextTime}>{minutesUntil(slotStart(entry()) - now())}</p>
              <button class={wsButton({ tone: 'primary' })} type="button" onClick={() => props.openEntry(entry())}>Detail sesi <Icon name="arrow" /></button>
            </>
          )}
        </Show>
      </section>
      <section class={wsCard}>
        <h2 id="ws-mahasiswa-week">Minggu {week()}</h2>
        <p>{props.view.schedule.filter(entry => entry.week === week()).length} sesi pada minggu ini.</p>
        <p>{new Set(props.view.history.map(change => change.ticketId)).size} perubahan yang berlaku pada jadwal Anda.</p>
        <button class={wsButton()} type="button" onClick={props.history}>Riwayat perubahan</button>
        <ActionLink href={workspacePath(props.role, 'jadwal')} navigate={props.navigate}>Buka jadwal</ActionLink>
      </section>
    </section>
  </>;
}

function minutesUntil(ms: number) {
  const minutes = Math.ceil(ms / 60_000);
  return minutes >= 1_440 ? `Dalam ${Math.floor(minutes / 1_440)} hari ${Math.floor(minutes % 1_440 / 60)} jam (waktu demo).` : minutes >= 60 ? `Dalam ${Math.floor(minutes / 60)} jam ${minutes % 60} menit (waktu demo).` : `Dalam ${minutes} menit (waktu demo).`;
}

function sortTickets(tickets: readonly ChangeRequest[], sort: string) {
  return [...tickets].sort((a, b) => (sort === 'deadline' ? a.preview.cutoff.localeCompare(b.preview.cutoff) : 0) || (sort === 'latest' ? b.updatedAt.localeCompare(a.updatedAt) : a.createdAt.localeCompare(b.createdAt)));
}

function TicketList(props: { tickets: readonly ChangeRequest[]; open: (ticket: ChangeRequest) => void; empty: string }) {
  return <ul class={wsList}><For each={props.tickets} fallback={<li class={wsEmpty}>{props.empty}</li>}>{ticket => <li><button type="button" class={wsCourse} onClick={() => props.open(ticket)}>
    <span><strong>{ticket.preview.before.courseName} · {ticket.preview.before.className}</strong><small>{ticket.id} · {isWaiting(ticket) ? `Tenggat ${stamp(ticket.preview.cutoff)}` : stamp(ticket.updatedAt)}</small></span><Status value={ticket.status} /><Icon name="next" />
  </button></li>}</For></ul>;
}

function TicketCenter(props: { view: OrbitView; open: (ticket: ChangeRequest) => void; reviewer?: boolean }) {
  const [filter, setFilter] = createSignal('active');
  const [sort, setSort] = createSignal('deadline');
  const filters = props.reviewer ? [{ id: 'active', label: 'Menunggu' }, { id: 'history', label: 'Riwayat' }] : [{ id: 'active', label: 'Aktif' }, { id: 'inbox', label: 'Masuk' }, { id: 'history', label: 'Riwayat' }];
  const visible = () => sortTickets(props.view.tickets.filter(ticket => filter() === 'active' ? isWaiting(ticket) : !isWaiting(ticket)), filter() === 'active' ? sort() : 'latest');
  return <section class={wsCard}><div class={wsActions}><div class={wsSegment} role="group" aria-label="Jenis antrean"><For each={filters}>{item => <button type="button" aria-pressed={aria(item.id === filter())} onClick={() => setFilter(item.id)}>{item.label}</button>}</For></div>
    <Show when={props.reviewer && filter() === 'active'}><label>Urutan <select onChange={event => setSort(event.currentTarget.value)}><option value="deadline" selected={sort() === 'deadline'}>Tenggat terdekat</option><option value="oldest" selected={sort() === 'oldest'}>Terlama masuk</option></select></label></Show></div>
    <Show when={filter() !== 'inbox'} fallback={<p>Tukar jadwal dan persetujuan dosen pasangan belum tersedia pada demo.</p>}><TicketList tickets={visible()} open={props.open} empty={filter() === 'active' ? 'Tidak ada permintaan aktif.' : 'Belum ada keputusan.'} /></Show>
  </section>;
}

function MasterData(props: { view: OrbitView }) {
  const [search, setSearch] = createSignal('');
  const spaces = () => props.view.rooms.filter(room => `${room.name} ${room.kind} ${room.ownership}`.toLowerCase().includes(search().trim().toLowerCase()));
  const classes = () => [...new Map(props.view.schedule.map(entry => [entry.sessionId, entry])).values()];
  return <>
    <section class={wsCard}><h2>Ruangan</h2><label>Cari ruangan<input type="search" value={search()} onInput={event => setSearch(event.currentTarget.value)} /></label>
      <ul class={wsResourceGrid}><For each={spaces()} fallback={<li>Tidak ada ruangan yang cocok.</li>}>{room => <li><strong>{room.name}</strong><p>{room.kind} · {room.ownership} · {room.capacity} kursi</p><For each={props.view.blackouts.filter(item => item.roomId === room.id)}>{block => <p>{days[block.weekday - 1]} · {timeRange(block)} WIB<Show when={block.week}> · Minggu {block.week}</Show> · {block.label}</p>}</For></li>}</For></ul>
    </section>
    <section class={wsCard}><h2>Kelas dan dosen</h2><ul class={wsList}><For each={classes()}>{entry => <li><strong>{entry.courseCode} · {entry.courseName} · {entry.className}</strong><p>{entry.lecturerName} · {entry.sks} SKS · {entry.participants} peserta</p></li>}</For></ul><p>Jumlah peserta berasal dari fixture KRS. Identitas mahasiswa tidak ditampilkan.</p></section>
    <p class={wsMuted}>Import XLSX dan pengubahan data akademik belum tersedia. Dataset ini hanya-baca.</p>
  </>;
}

export function ChangeHistory(props: { view: OrbitView; selected?: string | undefined }) {
  const [course, setCourse] = createSignal(props.selected ?? '');
  const [week, setWeek] = createSignal('');
  const [type, setType] = createSignal('');
  const courses = () => [...new Map(props.view.history.map(item => [item.after.sessionId, item.after.courseName])).entries()];
  const changes = () => props.view.history.filter(item => (!course() || course() === item.after.sessionId) && (!week() || Number(week()) === item.after.week) && (!type() || type() === item.scope)).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.after.week - b.after.week);
  return <div class={wsWorkflow}><p>Hanya perubahan terpublikasi yang relevan dengan KRS Anda. Jadwal utama menampilkan waktu terbaru.</p>
    <div class={wsCalendarFilters}><label>Mata kuliah<select onChange={event => setCourse(event.currentTarget.value)}><option value="">Semua</option><For each={courses()}>{([id, label]) => <option value={id} selected={course() === id}>{label}</option>}</For></select></label>
      <label>Minggu<select onChange={event => setWeek(event.currentTarget.value)}><option value="">Semua</option><For each={Array.from({ length: props.view.semester.weeks }, (_, index) => index + 1)}>{item => <option value={item}>{item}</option>}</For></select></label>
      <label>Cakupan<select onChange={event => setType(event.currentTarget.value)}><option value="">Semua</option><option value="INCIDENTAL">Insidental</option><option value="PERMANENT">Permanen</option></select></label></div>
    <ul class={wsList}><For each={changes()} fallback={<li class={wsEmpty}>Tidak ada perubahan terpublikasi yang cocok.</li>}>{change => <li><Badge tone="warn">Berubah · Minggu {change.after.week}</Badge><h3>{change.after.courseName}</h3><p>{stamp(change.publishedAt)}</p><Comparison before={change.before} after={change.after} view={props.view} /></li>}</For></ul>
  </div>;
}
