// apps/messages/src/stream.ts: a synthetic message stream. Seeded, so a run can be repeated; no real data anywhere.
export interface Message {
  offset: number;
  partition: number;
  key: string;
  bytes: number;
  at: number;
  value: string;
}

/** Mulberry32: a small seeded generator, good enough for synthetic rows. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const EVENTS = ['order.created', 'order.paid', 'cart.updated', 'user.signed_in', 'invoice.issued', 'shipment.sent'];

export function makeStream(seed: number, partitions = 6, start = Date.UTC(2026, 0, 1)) {
  const next = rng(seed);
  let offset = 0;
  let clock = start;
  return (count: number): Message[] => {
    const out: Message[] = [];
    for (let i = 0; i < count; i++) {
      clock += Math.floor(next() * 4);
      const event = EVENTS[Math.floor(next() * EVENTS.length)] ?? 'event';
      const id = Math.floor(next() * 1e6).toString(36);
      out.push({
        offset: offset++,
        partition: Math.floor(next() * partitions),
        key: `k-${id}`,
        bytes: 120 + Math.floor(next() * 3900),
        at: clock,
        value: `{"type":"${event}","id":"${id}"}`,
      });
    }
    return out;
  };
}

/** Keep the newest `max` rows: a bounded buffer, so a long stream never grows memory without end. */
export function append(rows: Message[], fresh: Message[], max: number): Message[] {
  const all = rows.concat(fresh);
  return all.length > max ? all.slice(all.length - max) : all;
}
