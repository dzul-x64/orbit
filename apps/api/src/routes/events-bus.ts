import { desc, gt } from "drizzle-orm";
import { db } from "../db/index.ts";
import { sseEvents } from "../db/schema/events.ts";

export interface BusEvent {
  id: number;
  event: string;
  data: unknown;
}

type Subscriber = (evt: BusEvent) => void;
const subscribers = new Set<Subscriber>();

/** Publish an event: persist to MariaDB (for cross-instance delivery) and
 * notify local subscribers immediately. Returns the persisted event id. */
export async function publish(event: string, data: unknown): Promise<number> {
  const [row] = await db
    .insert(sseEvents)
    .values({ event, payload: data as never })
    .$returningId();

  const id = row?.id ?? 0;
  const evt: BusEvent = { id, event, data };
  for (const fn of subscribers) {
    try {
      fn(evt);
    } catch {
      // one failing subscriber must not break others
    }
  }
  return id;
}

/** Subscribe to locally published events. Returns unsubscribe. */
export function subscribe(fn: Subscriber): () => void {
  subscribers.add(fn);
  return () => {
    subscribers.delete(fn);
  };
}

/** Read events with id greater than `after` (ordered ascending). */
export async function readEventsAfter(after: number, limit = 100): Promise<BusEvent[]> {
  const rows = await db
    .select()
    .from(sseEvents)
    .where(gt(sseEvents.id, after))
    .orderBy(sseEvents.id)
    .limit(limit);
  return rows.map((r) => ({ id: r.id, event: r.event, data: r.payload }));
}

/** Highest persisted event id at connection time. */
export async function currentEventId(): Promise<number> {
  const [row] = await db
    .select({ id: sseEvents.id })
    .from(sseEvents)
    .orderBy(desc(sseEvents.id))
    .limit(1);
  return row?.id ?? 0;
}
