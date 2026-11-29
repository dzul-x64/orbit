import { createSignal, For, onCleanup, Show } from 'solid-js';
import { render } from '@solidjs/web';
import { createRouter, defineRoute, useBeforeLeave, useLocation, useNavigate } from '@solidjs/router';
import { css } from '../styled-system/css';
import { createDemo, DEMO_ACCOUNTS, type DemoAccount } from './demo';
import PublicExperience from './public';
import Workspace from './workspace';
import { homePath, workspaceRoutes } from './workspace/routes';
import '@fontsource-variable/inter';
import '@fontsource-variable/oxanium';
import '../styled-system/styles.css';
import './base.css';

const adapter = createDemo();
const chooser = css({ display: 'grid', gap: '4', maxWidth: '44rem', padding: '4', marginInline: 'auto' });

function App() {
  const location = useLocation();
  const move = useNavigate();
  const [account, setAccount] = createSignal<DemoAccount | null>(adapter.getAccount() ?? null);
  const [dirty, setDirty] = createSignal(false);
  const [reset, setReset] = createSignal(false);
  const path = () => location.pathname.replace(/\/$/, '') || '/';
  const active = () => {
    const user = account();
    return user && path().startsWith('/workspace/') && path().split('/')[2] === user.role.toLowerCase() ? user : null;
  };
  const navigate = (to: string) => { if (to !== path()) move(to); };
  const confirmDiscard = () => !dirty() || window.confirm('Buang pengisian yang belum disimpan?');
  useBeforeLeave((event) => {
    if (!confirmDiscard()) event.preventDefault();
    else setDirty(false);
  });
  const beforeUnload = (event: BeforeUnloadEvent) => { if (dirty()) event.preventDefault(); };
  window.addEventListener('beforeunload', beforeUnload);
  onCleanup(() => window.removeEventListener('beforeunload', beforeUnload));

  function signIn(user: DemoAccount) {
    const [, segment, role, slug, extra] = path().split('/');
    const requested = segment === 'workspace' && !extra && role === user.role.toLowerCase()
      && workspaceRoutes[user.role].some((route) => route.slug === slug);
    adapter.switchAccount(user.id);
    setAccount(user);
    setReset(false);
    if (!requested) navigate(homePath(user.role));
  }

  function signOut() {
    if (!confirmDiscard()) return;
    setDirty(false);
    adapter.switchAccount(null);
    setAccount(null);
    navigate('/demo');
  }

  return (
    <Show keyed when={active()} fallback={
      <PublicExperience path={path().startsWith('/workspace/') ? '/demo' : path()} navigate={navigate}>
        <section class={chooser} aria-label="Akun demo">
          <p>Semua akun dan jadwal di sini sintetis. Pilihan akun bukan autentikasi.</p>
          <Show when={path().startsWith('/workspace/')}><p role="status">Pilih akun yang sesuai untuk membuka workspace.</p></Show>
          <div class="demo-accounts">
            <For each={DEMO_ACCOUNTS}>{(user) => (
              <button type="button" onClick={() => signIn(user)}>
                <strong>{user.id === 'mahasiswa-control' ? 'Mahasiswa kontrol' : user.role === 'MAHASISWA' ? 'Mahasiswa' : user.role === 'DOSEN' ? 'Dosen' : user.role === 'KAPRODI' ? 'Kaprodi' : 'BAAK'}</strong>
                <span>{user.name}</span>
              </button>
            )}</For>
          </div>
          <button class="demo-reset" type="button" onClick={() => {
            if (!window.confirm('Kembalikan semua akun demo ke kondisi awal?')) return;
            adapter.reset(); setAccount(null); setReset(true);
          }}>Atur ulang demo</button>
          <Show when={reset()}><p role="status">Data demo dikembalikan ke kondisi awal.</p></Show>
          <p>Pemulihan kata sandi tidak tersedia.</p>
        </section>
      </PublicExperience>
    }>{(user) => <Workspace adapter={adapter} accountId={user.id} path={path()} navigate={navigate} signOut={signOut} onDirtyChange={setDirty} />}</Show>
  );
}

const Router = createRouter({ explicitLinks: true, routes: [defineRoute({ path: '/*path', component: App })] });
const root = document.getElementById('app');
if (root) render(() => <Router />, root);
