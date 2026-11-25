// @impl:FR-SCHED-06
import { Elysia, t } from "elysia";
import { type BusEvent, currentEventId, readEventsAfter, subscribe } from "./events-bus.ts";

const SSE_TOKEN_TTL_MS = 60 * 1000;

interface SseTokenEntry {
  expiresAt: number;
}

const sseTokens = new Map<string, SseTokenEntry>();

function sseEvent(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export function createEventsRoutes() {
  const app = new Elysia({ prefix: "/api/events" });

  app.post("/sse-token", () => {
    const now = Date.now();
    const token = crypto.randomUUID();
    const expiresAt = now + SSE_TOKEN_TTL_MS;
    sseTokens.set(token, { expiresAt });
    return { token, expiresAt };
  });

  app.get(
    "/stream",
    async ({ query }) => {
      const { token } = query;
      if (!token) {
        return new Response(JSON.stringify({ ok: false, error: "Missing token" }), {
          status: 400,
          headers: { "content-type": "application/json" },
        });
      }
      const entry = sseTokens.get(token);
      if (!entry || entry.expiresAt <= Date.now()) {
        sseTokens.delete(token);
        return new Response(JSON.stringify({ ok: false, error: "Invalid or expired SSE token" }), {
          status: 401,
          headers: { "content-type": "application/json" },
        });
      }

      const lastSeenAtConnect = await currentEventId();
      const encoder = new TextEncoder();
      let unsub: (() => void) | null = null;
      let poll: ReturnType<typeof setInterval> | null = null;
      let lastSeen = lastSeenAtConnect;

      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoder.encode(sseEvent("connected", { message: "connected" })));

          const send = (evt: BusEvent) => {
            if (evt.id <= lastSeen) {
              return;
            }
            lastSeen = evt.id;
            controller.enqueue(encoder.encode(sseEvent(evt.event, evt.data)));
          };

          // Immediate local delivery (same instance).
          unsub = subscribe(send);

          // Poll MariaDB for events published by other instances.
          poll = setInterval(() => {
            readEventsAfter(lastSeen)
              .then((events) => {
                for (const evt of events) {
                  send(evt);
                }
              })
              .catch(() => undefined);
          }, 1000);
        },
        cancel() {
          unsub?.();
          if (poll) {
            clearInterval(poll);
          }
        },
      });

      return new Response(stream, {
        status: 200,
        headers: {
          "content-type": "text/event-stream",
          "cache-control": "no-cache",
          connection: "keep-alive",
        },
      });
    },
    {
      query: t.Object({ token: t.Optional(t.String()) }),
    },
  );

  return app;
}

export const eventsRoutes = createEventsRoutes();
