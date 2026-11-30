import { expect, test } from './support';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.clear();
  });
});

test('preferensi gerak popover replaces public navbar @responsive', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('banner')).toHaveCount(0);
  const trigger = page.getByRole('button', { name: 'Preferensi gerak', exact: true });
  await trigger.click();
  const select = page.getByRole('combobox', { name: 'Preferensi gerak' });
  await expect(select).toBeVisible();
  await select.selectOption('static');
  await expect(page.locator('.pub')).toHaveAttribute('data-motion', 'static');
  await trigger.click();
  await expect(select).toBeHidden();
});

test('About keeps orbit live and reverses its descent on return', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('orbit.public.presentation.v1', JSON.stringify({ renderer: '2d', motion: 'full' }));
  });
  await page.goto('/tentang-sistem');
  await page.getByRole('heading', { name: /Jadwal berubah/ }).waitFor();
  const canvas = page.locator('.pub-space-canvas:not([hidden])');
  const image = () => canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL());
  const first = await image();
  await expect.poll(async () => (await image()) !== first).toBe(true);
  await page.evaluate(() => {
    const host = document.querySelector<HTMLElement>('.pub-golden')!;
    const samples: number[] = [];
    const read = () => { if (host.dataset.signature === '/') samples.push(Number(host.style.getPropertyValue('--orbit-planes'))); };
    const observer = new MutationObserver(read);
    observer.observe(host, { attributes: true });
    Object.assign(window, { returnSamples: samples });
  });
  await page.getByRole('link', { name: 'Kembali ke orbit' }).click();
  await expect(page).toHaveURL('/');
  expect(await page.evaluate(() => (window as Window & { returnSamples: number[] }).returnSamples.some(v => v > .15))).toBe(true);
});
