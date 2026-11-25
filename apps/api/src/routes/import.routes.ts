import { createHash, randomUUID } from "node:crypto";
import { unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { Elysia, t } from "elysia";
import { db } from "../db/index.ts";
import { idempotencyKeys } from "../db/schema/idempotency.ts";
import { type ImportResult, importBatchAtomic } from "../services/import.service.ts";
import { authMacro } from "./auth.macro.ts";

export type { ImportResult };

// Access is gated by JWT-based RBAC (role == "BAAK").
// Idempotensi tersimpan di tabel idempotency_keys (TTL 24 jam).
const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function createImportRoutes({
  importBatchAtomic: runImport = importBatchAtomic,
}: {
  importBatchAtomic?: typeof importBatchAtomic;
} = {}) {
  const app = new Elysia({ prefix: "/api/import" });

  authMacro(app, { roles: ["BAAK"] }).post(
    "/batch",
    async ({ body, request, set }) => {
      const idempotencyKey = request.headers.get("idempotency-key");
      const bytes = new Uint8Array(await body.file.arrayBuffer());
      const hashedKey = idempotencyKey ? sha256Hex(idempotencyKey) : "";
      const requestHash = sha256Hex(
        `${request.method}|${new URL(request.url).pathname}|${createHash("sha256").update(bytes).digest("hex")}`,
      );

      const rows = hashedKey
        ? await db.select().from(idempotencyKeys).where(eq(idempotencyKeys.key, hashedKey))
        : [];
      const existing = rows[0];

      const hit =
        existing !== undefined && Date.now() - existing.createdAt.getTime() < IDEMPOTENCY_TTL_MS;

      if (hit && existing && existing.requestHash !== requestHash) {
        set.status = 409;
        return { ok: false, errors: [{ message: "Idempotency-Key hash conflict" }] };
      }

      if (hit && existing) {
        set.status = existing.responseStatus;
        return JSON.parse(existing.responseBody) as ImportResult;
      }

      const tempPath = join(tmpdir(), `orbit-import-${randomUUID()}.xlsx`);
      try {
        await writeFile(tempPath, bytes);
        const result = await runImport(tempPath);

        set.status = result.ok ? 200 : 400;

        if (hashedKey) {
          await db
            .insert(idempotencyKeys)
            .values({
              key: hashedKey,
              requestHash,
              responseStatus: set.status as number,
              responseBody: JSON.stringify(result),
              createdAt: new Date(),
            })
            .onDuplicateKeyUpdate({
              set: {
                requestHash,
                responseStatus: set.status as number,
                responseBody: JSON.stringify(result),
                createdAt: new Date(),
              },
            });
        }

        return result;
      } finally {
        await unlink(tempPath).catch(() => undefined);
      }
    },
    { body: t.Object({ file: t.File() }) },
  );

  return app;
}

export const importRoutes = createImportRoutes();
