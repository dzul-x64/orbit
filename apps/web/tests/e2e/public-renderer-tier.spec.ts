import { test, expect } from "@playwright/test";

// Pembungkus getContext terdaftar SEBELUM aplikasi memuat, sehingga konteks WebGL2
// yang dibuat aplikasi sendiri dicatat (identitas kanvas + atribut yang diberikan).
// Observasi tidak pernah memanggil getContext lagi; baca catatan window.__orbitWebGLNotes
// setelah setiap pergantian tier. Tidak ada fixed sleep; tiap transisi ditunggu
// dengan expect agar tidak membeku sejumlah detik.
//
// Gerak dimatikan (motion: "off") SEBELUM aplikasi memuat sehingga loop render orbit
// kontinu tidak berjalan dan tidak memicu auto-downgrade tier selama tes siklus konteks.
// Ini tes siklus konteks, bukan tes perjalanan/performa. Renderer tetap aktual 3D.
test("renderer tier via keyboard + context-loss retry, same document", async ({ page }) => {
  await page.context().addInitScript(() => {
    localStorage.setItem("orbit.public.presentation.v1", JSON.stringify({renderer: "3d", motion: "off"}));
    const notes = (window.__orbitWebGLNotes = []);
    let id = 0;
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type: any, attrs: any) {
      const ret = orig.call(this, type, attrs);
      if (type === "webgl2" || type === "webgl") {
        this.__orbitGLId = "gl-" + ++id;
        let granted = null;
        try { granted = ret ? ret.getContextAttributes() : null; } catch {}
        let loseContext = null;
        try { loseContext = ret ? Boolean(ret.getExtension?.("WEBGL_lose_context")) : null; } catch {}
        notes.push({
          canvasId: this.__orbitGLId,
          type,
          requestedAttrs: attrs || null,
          grantedAttrs: granted,
          context: !!ret,
          lost: ret ? ret.isContextLost() : null,
          loseContextAvailable: loseContext,
        });
      }
      return ret;
    };
  });
  await page.goto("/", { waitUntil: "load" });

  const display = page.getByText("Tampilan", { exact: true });
  const renderer = page.getByLabel("Visual orbit");
  const presentation = page.locator("[data-renderer]");

  // Buka panel Tampilan sekali. Kontrol terlihat; kanvas hanya disentuh via keyboard.
  await display.click();

  const capture = async (label: string) => {
    try {
      const data = await page.evaluate(() => {
        const pres = document.querySelector("[data-renderer]") as HTMLElement | null;
        const sel = document.querySelector("select") as HTMLSelectElement | null;
        const el = document.querySelector("canvas.pub-space-canvas:not([hidden])") as HTMLCanvasElement | null;
        const notes: any[] = window.__orbitWebGLNotes || [];
        const canvasId = el ? (el as any).__orbitGLId : null;
        const note = canvasId ? notes.find((n: any) => n.canvasId === canvasId) : null;
        const fallbackP = Array.from(document.querySelectorAll(".pub-display-body p")).find((p) =>
          /Koneksi|WebGL|disederkan|Mode aktif/.test(p.textContent || ""),
        );
        return {
          requested: sel ? sel.value : null,
          actual: pres ? pres.getAttribute("data-renderer") : null,
          canvasId,
          webgl: note
            ? {
                grantedAttrs: note.grantedAttrs,
                requestedAttrs: note.requestedAttrs,
                context: note.context,
                lost: note.lost,
                loseContextAvailable: note.loseContextAvailable,
              }
            : null,
          fallback: fallbackP ? fallbackP.textContent!.trim() : "",
        };
      }, { timeout: 5000 });
      // eslint-disable-next-line no-console
      console.log(`EVIDENCE ${label}`, JSON.stringify(data));
      return { ok: true, data };
    } catch (e) {
      // eslint-disable-next-line no-console
      console.log(`EVIDENCE ${label} ERROR`, String(e));
      return { ok: false, label, error: String(e) };
    }
  };

  // Aplikasi memasang tier preferensi ("3d") pada dokumen yang sama, tanpa reload.
  await expect(presentation).toHaveAttribute("data-renderer", "3d");

  const before = await capture("before");
  expect(before.ok).toBe(true);
  expect(before.data.requested).toBe("3d");
  expect(before.data.actual).toBe("3d");
  // Kontrol siap terfokus sebelum navigasi keyboard; tunggu nilai awal terlihat, tidak fixed sleep.
  await expect(renderer).toHaveValue("3d");
  expect(before.data.webgl?.grantedAttrs?.antialias).toBe(true);
  expect(before.data.canvasId).toMatch(/^gl-\d+$/);

  // Pergantian live 3d -> simple melalui keyboard, panel tetap terbuka, dokumen sama.
  await renderer.press("ArrowDown");

  await expect(renderer).toHaveValue("simple");
  await expect(presentation).toHaveAttribute("data-renderer", "simple");

  const afterSimple = await capture("after-simple");
  expect(afterSimple.ok).toBe(true);
  expect(afterSimple.data.requested).toBe("simple");
  expect(afterSimple.data.actual).toBe("simple");
  expect(afterSimple.data.webgl?.grantedAttrs?.antialias).toBe(false);
  expect(afterSimple.data.canvasId).not.toBe(before.data.canvasId);

  // Transisi balik simple -> 3d melalui keyboard, dokumen sama.
  await expect(renderer).toBeVisible();
  await renderer.press("ArrowUp");

  await expect(renderer).toHaveValue("3d");
  await expect(presentation).toHaveAttribute("data-renderer", "3d");

  const after3d = await capture("after-3d-return");
  expect(after3d.ok).toBe(true);
  expect(after3d.data.requested).toBe("3d");
  expect(after3d.data.actual).toBe("3d");
  expect(after3d.data.webgl?.grantedAttrs?.antialias).toBe(true);
  expect(after3d.data.canvasId).not.toBe(before.data.canvasId);
  expect(after3d.data.canvasId).not.toBe(afterSimple.data.canvasId);

  // Konteks hilang via WEBGL_lose_context (konteks asli, tidak disimulasikan).
  const lossInfo = await page.evaluate(() => {
    const el = document.querySelector("canvas.pub-space-canvas:not([hidden])") as HTMLCanvasElement | null;
    const gl = el ? el.getContext("webgl2") : null;
    if (!gl || !(gl as any).getExtension?.("WEBGL_lose_context")) {
      return { available: false };
    }
    const ext = (gl as any).getExtension("WEBGL_lose_context");
    ext.loseContext();
    return { available: true, lost: Boolean(gl.isContextLost()) };
  }, { timeout: 8000 });
  // eslint-disable-next-line no-console
  console.log("CONTEXT_LOSS", JSON.stringify(lossInfo));
  expect(lossInfo.available).toBe(true);
  expect(lossInfo.lost).toBe(true);

  // Tombol fallback muncul setelah pererender menangkap kehilangan konteks.
  const retry = page.getByRole("button", { name: /Coba mode pilihan/ });
  await expect(retry).toBeVisible();
  await retry.press("Enter");

  await expect(presentation).toHaveAttribute("data-renderer", "3d");

  const retried = await capture("retried");
  expect(retried.ok).toBe(true);
  expect(retried.data.requested).toBe("3d");
  expect(retried.data.actual).toBe("3d");
  expect(retried.data.webgl?.grantedAttrs?.antialias).toBe(true);
  expect(retried.data.canvasId).not.toBe(before.data.canvasId);
  expect(retried.data.canvasId).not.toBe(afterSimple.data.canvasId);
  expect(retried.data.canvasId).not.toBe(after3d.data.canvasId);
});
