type Listener = (event: { data?: unknown }) => void;

export class FakeSocket {
  sent: string[] = [];
  closed = false;
  private listeners = new Map<string, Listener[]>();

  addEventListener(type: string, listener: Listener): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  send(data: string): void {
    this.sent.push(data);
  }

  close(): void {
    this.closed = true;
    this.emit('close');
  }

  open(): void {
    this.emit('open');
  }

  receive(message: unknown): void {
    const data =
      typeof message === 'string' ? message : JSON.stringify(message);
    this.emit('message', { data });
  }

  drop(): void {
    this.emit('close');
  }

  fail(): void {
    this.emit('error');
    this.emit('close');
  }

  sentMessages(): unknown[] {
    return this.sent.map((text) => JSON.parse(text));
  }

  private emit(type: string, event: { data?: unknown } = {}): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener(event);
    }
  }
}
