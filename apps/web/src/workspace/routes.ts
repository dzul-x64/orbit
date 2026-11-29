import type { Role } from '../demo/index.ts';

export const workspaceRoutes = {
  BAAK: [
    { slug: 'beranda', label: 'Beranda', icon: 'home' },
    { slug: 'data-akademik', label: 'Data Akademik', icon: 'data' },
    { slug: 'penjadwalan', label: 'Penjadwalan', icon: 'calendar' },
    { slug: 'pengajuan', label: 'Pengajuan', icon: 'inbox' },
  ],
  KAPRODI: [
    { slug: 'beranda', label: 'Beranda', icon: 'home' },
    { slug: 'review', label: 'Review', icon: 'inbox' },
    { slug: 'publikasi', label: 'Publikasi', icon: 'calendar' },
  ],
  DOSEN: [
    { slug: 'beranda', label: 'Beranda', icon: 'home' },
    { slug: 'jadwal', label: 'Jadwal', icon: 'calendar' },
    { slug: 'permintaan', label: 'Permintaan', icon: 'inbox' },
  ],
  MAHASISWA: [
    { slug: 'beranda', label: 'Beranda', icon: 'home' },
    { slug: 'jadwal', label: 'Jadwal', icon: 'calendar' },
  ],
} as const satisfies Record<Role, readonly { slug: string; label: string; icon: string }[]>;

export const routes = workspaceRoutes;
export const roleLabels: Record<Role, string> = { BAAK: 'BAAK', KAPRODI: 'Kaprodi', DOSEN: 'Dosen', MAHASISWA: 'Mahasiswa' };

export const workspacePath = (role: Role, slug: string) => `/workspace/${role.toLowerCase()}/${slug}`;
export const homePath = (role: Role) => workspacePath(role, 'beranda');
