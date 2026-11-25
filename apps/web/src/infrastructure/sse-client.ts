type EventHandler = (...args: unknown[]) => void;

/**
 * SSE client with auto-reconnect and exponential backoff.
 *
 * EventSource cannot carry custom headers, so the short-lived token is passed
 * as a query parameter. The token is refreshed on every (re)connect.
 */
export class SSEClient {
  private readonly url: string;
  private readonly tokenProvider: () => Promise<string>;
  private readonly initialBackoffMs: number;
  private readonly maxBackoffMs: number;

  private es: EventSource | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private backoffMs = 0;
  private handlers = new Map<string, Set<EventHandler>>();
  private closed = false;

  constructor(url: string, tokenProvider: () => Promise<string>) {
    this.url = url;
    this.tokenProvider = tokenProvider;
    this.initialBackoffMs = 1000;
    this.maxBackoffMs = 30000;
  }

  private tokenUrl(token: string): string {
    const sep = this.url.includes("?") ? "&" : "?";
    return `${this.url}${sep}token=${encodeURIComponent(token)}`;
  }

  async connect(): Promise<void> {
    if (this.es !== null) {
      return;
    }
    this.closed = false;
    this.backoffMs = 0;
    await this.reconnect();
  }

  private async reconnect(): Promise<void> {
    if (this.closed) {
      return;
    }
    if (this.es !== null) {
      return;
    }

    let token: string;
    try {
      token = await this.tokenProvider();
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.open(this.tokenUrl(token));
  }

  private open(url: string): void {
    this.closeSource();
    const es = new EventSource(url);
    this.es = es;

    es.onopen = () => {
      this.backoffMs = 0;
      this.emit("open");
    };

    es.onmessage = (event: MessageEvent) => {
      this.emit("message", event.data);
    };

    es.onerror = () => {
      this.closeSource();
      if (!this.closed) {
        this.emit("error");
        this.scheduleReconnect();
      }
    };
  }

  private scheduleReconnect(): void {
    if (this.closed) {
      return;
    }
    this.clearReconnectTimer();
    const delay =
      this.backoffMs === 0
        ? this.initialBackoffMs
        : Math.min(this.backoffMs * 2, this.maxBackoffMs);
    this.backoffMs = delay;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.reconnect();
    }, delay);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private closeSource(): void {
    this.clearReconnectTimer();
    if (this.es !== null) {
      this.es.close();
      this.es = null;
    }
  }

  disconnect(): void {
    this.closed = true;
    this.clearReconnectTimer();
    this.closeSource();
    this.backoffMs = 0;
  }

  on(event: string, handler: EventHandler): void {
    let set = this.handlers.get(event);
    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }
    set.add(handler);
  }

  off(event: string, handler: EventHandler): void {
    const set = this.handlers.get(event);
    if (!set) {
      return;
    }
    set.delete(handler);
    if (set.size === 0) {
      this.handlers.delete(event);
    }
  }

  private emit(event: string, ...args: unknown[]): void {
    const set = this.handlers.get(event);
    if (!set) {
      return;
    }
    for (const handler of set) {
      handler(...args);
    }
  }
}
