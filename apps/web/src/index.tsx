import { createSignal, For, lazy, Loading, onCleanup, Show } from 'solid-js';
import { render } from '@solidjs/web';
import { createRouter, defineRoute, useBeforeLeave, useLocation, useNavigate } from '@solidjs/router';
import { demoAccountButton, demoAccountName, demoAccountRole, demoAccountsGrid, demoChooserSection, demoResetButton } from './styles/demo.styles';
import { createDemo, DEMO_ACCOUNTS, DEMO_STORAGE_KEY, type DemoAccount } from './demo';
import { homePath, workspaceRoutes } from './workspace/routes';
import '@fontsource-variable/inter';
import '@fontsource-variable/oxanium';
import '../styled-system/styles.css';

const PublicExperience = lazy(() => import('./public'));
const Workspace = lazy(() => import('./workspace'));

const adapter = createDemo();

function App() {
  const location = useLocation();
  const move = useNavigate();
  const [account, setAccount] = createSignal<DemoAccount | null>(adapter.getAccount() ?? null);
  const [dirty, setDirty] = createSignal(false);
  const [reset, setReset] = createSignal(false);
  const [authMessage, setAuthMessage] = createSignal<string | null>(adapter.storageWarning());
  const path = () => location.pathname.replace(/\/$/, '') || '/';
  const active = () => {
    const user = account();
    return user && path().startsWith('/workspace/') && path().split('/')[2] === user.role.toLowerCase() ? user : null;
  };
  const navigate = (to: string) => { if (to !== path()) move(to); };
  const confirmDiscard = () => !dirty() || window.confirm('Buang perubahan yang belum disimpan?');
  useBeforeLeave((event) => {
    if (!confirmDiscard()) event.preventDefault();
    else setDirty(false);
  });
  const beforeUnload = (event: BeforeUnloadEvent) => { if (dirty()) event.preventDefault(); };
  const onStorageSync = (event: StorageEvent) => {
    if (event.key !== null && event.key !== DEMO_STORAGE_KEY) return;
    const latest = adapter.getAccount();
    const current = account();
    if (current && latest?.id !== current.id) {
      setDirty(false);
      setAccount(null);
      setAuthMessage('Sesi demo berubah di tab lain atau telah diatur ulang. Pilih akun kembali.');
      if (path().startsWith('/workspace/')) navigate('/demo');
      return;
    }
    if (!current && latest?.id !== current) {
      setAccount(latest);
    }
  };
  window.addEventListener('beforeunload', beforeUnload);
  window.addEventListener('storage', onStorageSync);
  onCleanup(() => {
    window.removeEventListener('beforeunload', beforeUnload);
    window.removeEventListener('storage', onStorageSync);
  });

  function signIn(user: DemoAccount) {
    const [, segment, role, slug, extra] = path().split('/');
    const requested = segment === 'workspace' && !extra && role === user.role.toLowerCase()
      && workspaceRoutes[user.role].some((route) => route.slug === slug);
    try {
      adapter.switchAccount(user.id);
      setAccount(user);
      setReset(false);
      setAuthMessage(adapter.storageWarning());
      if (!requested) navigate(homePath(user.role));
    } catch {
      setAuthMessage(adapter.storageWarning() ?? 'Gagal menyimpan pemilihan akun ke penyimpanan browser.');
    }
  }

  function signOut() {
    if (!confirmDiscard()) return;
    setDirty(false);
    try {
      adapter.switchAccount(null);
    } catch {
      setAuthMessage(adapter.storageWarning() ?? 'Gagal memperbarui status keluar pada penyimpanan.');
    }
    setAccount(null);
    navigate('/demo');
  }

  return (
    <Loading fallback={<div role="status" aria-live="polite" class={demoChooserSection}>Memuat ORBIT…</div>}>
      <Show keyed when={active()} fallback={
        <PublicExperience path={path().startsWith('/workspace/') ? '/demo' : path()} navigate={navigate}>
          <section class={demoChooserSection} aria-label="Akun demo">
            <p>Akun dan jadwal di sini sintetis. Pilih akun demo tanpa kata sandi.</p>
            <Show when={path().startsWith('/workspace/')}><p role="status">Pilih akun yang sesuai dengan peran ruang kerja yang ingin dibuka.</p></Show>
            <Show when={authMessage()}><p role="status">{authMessage()}</p></Show>
            <div class={demoAccountsGrid}>
              <For each={DEMO_ACCOUNTS}>{(user) => (
                <button class={demoAccountButton} type="button" onClick={() => signIn(user)}>
                  <strong class={demoAccountRole}>{user.id === 'mahasiswa-control' ? 'Mahasiswa kontrol' : user.role === 'MAHASISWA' ? 'Mahasiswa' : user.role === 'KAPRODI' ? 'Kaprodi' : user.role === 'DOSEN' ? 'Dosen' : 'BAAK'}</strong>
                  <span class={demoAccountName}>{user.name}</span>
                </button>
              )}</For>
            </div>
            <button class={demoResetButton} type="button" onClick={() => {
              if (!window.confirm('Hapus perubahan pada semua akun demo dan kembalikan data awal?')) return;
              try {
                adapter.reset();
                setAccount(null);
                setReset(true);
                setAuthMessage(adapter.storageWarning());
              } catch {
                setAuthMessage(adapter.storageWarning() ?? 'Gagal mengatur ulang data demo pada penyimpanan.');
              }
            }}>Atur ulang demo</button>
            <Show when={reset()}><p role="status">Data demo dikembalikan ke kondisi awal.</p></Show>
          </section>
        </PublicExperience>
      }>{(user) => <Workspace adapter={adapter} accountId={user.id} path={path()} navigate={navigate} signOut={signOut} onDirtyChange={setDirty} />}</Show>
    </Loading>
  );
}

const Router = createRouter({ explicitLinks: true, routes: [defineRoute({ path: '/*path', component: App })] });
const root = document.getElementById('app');
if (root) render(() => <Router />, root);
