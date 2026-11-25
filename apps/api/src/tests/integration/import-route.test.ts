import { describe, expect, it } from "bun:test";
import { createImportRoutes, type ImportResult } from "../../routes/import.routes.ts";
import { bearerHeaders } from "../helpers/auth.ts";

describe("POST /api/import/batch", () => {
  it("upload valid file -> 200 ok (service mocked, no DB)", async () => {
    const mockImport = async (): Promise<ImportResult> => ({
      ok: true,
      inserted: 3,
    });
    const app = createImportRoutes({ importBatchAtomic: mockImport });

    const file = new File(["dummy"], "batch.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const formData = new FormData();
    formData.append("file", file);

    const res = await app.handle(
      new Request("http://localhost/api/import/batch", {
        method: "POST",
        headers: bearerHeaders("BAAK"),
        body: formData,
      }),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, inserted: 3 });
  });

  it("non-BAAK role -> 403", async () => {
    const app = createImportRoutes();

    const file = new File(["dummy"], "batch.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const formData = new FormData();
    formData.append("file", file);

    const res = await app.handle(
      new Request("http://localhost/api/import/batch", {
        method: "POST",
        headers: bearerHeaders("MAHASISWA"),
        body: formData,
      }),
    );

    expect(res.status).toBe(403);
  });
});
