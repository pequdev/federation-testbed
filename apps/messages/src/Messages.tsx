// apps/messages/src/Messages.tsx: the data-heavy remote. A synthetic stream fills a bounded buffer; the table is
// virtualised (TanStack Virtual) with spacer rows, so the markup stays a real table. Moving content can
// be paused (WCAG 2.2.2), and the count is text, never a live region that would talk over the user.
import { useVirtualizer } from '@tanstack/react-virtual';
import { useEffect, useRef, useState } from 'react';

import './messages.css';
import { append, type Message, makeStream } from './stream';

export interface MessagesProps {
  /** Messages per second. */
  rate?: number;
  seed?: number;
  /** Newest rows kept. */
  max?: number;
  /** Start paused (tests, reduced motion). */
  paused?: boolean;
}

const ROW = 32;
const TICK = 100;
const COLUMNS = [
  { label: 'Offset', cls: 'tb-messages__col--n' },
  { label: 'Partition', cls: 'tb-messages__col--n' },
  { label: 'Key', cls: 'tb-messages__col--key' },
  { label: 'Size', cls: 'tb-messages__col--size tb-messages__wide' },
  { label: 'Time', cls: 'tb-messages__col--time tb-messages__wide' },
  { label: 'Value', cls: 'tb-messages__wide' },
] as const;
const td = (i: number) => `tb-messages__td ${COLUMNS[i]?.cls ?? ''}`;

export function Messages({ rate = 2000, seed = 7, max = 20000, paused: startPaused }: MessagesProps) {
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [paused, setPaused] = useState(startPaused ?? reduce);
  const [rows, setRows] = useState<Message[]>([]);
  const stream = useRef(makeStream(seed));
  const scroller = useRef<HTMLElement>(null);

  useEffect(() => {
    setRows(stream.current(200));
  }, []);

  useEffect(() => {
    if (paused) return;
    const per = Math.max(1, Math.round((rate * TICK) / 1000));
    const t = setInterval(() => setRows((r) => append(r, stream.current(per), max)), TICK);
    return () => clearInterval(t);
  }, [paused, rate, max]);

  const virtual = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW,
    overscan: 10,
  });
  const first = rows[0]?.offset ?? 0;
  const items = virtual.getVirtualItems();
  const before = items[0]?.start ?? 0;
  const after = Math.max(0, virtual.getTotalSize() - (items.at(-1)?.end ?? 0));

  return (
    <div className="tb-messages">
      <div className="tb-messages__bar">
        <button type="button" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
          {paused ? 'Resume stream' : 'Pause stream'}
        </button>
        <span className="tb-messages__count">
          {rows.length.toLocaleString('en')} messages in view (newest {max.toLocaleString('en')} kept), synthetic data
        </span>
      </div>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must take focus for keyboard scrolling (axe scrollable-region-focusable) */}
      <section ref={scroller} className="tb-messages__scroll" aria-label="Messages, scrollable" tabIndex={0}>
        <table className="tb-messages__table">
          <caption className="tb-messages__caption">Messages, newest last</caption>
          <thead>
            <tr>
              {COLUMNS.map((c) => (
                <th key={c.label} scope="col" className={`tb-messages__th ${c.cls}`}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {before > 0 ? (
              // biome-ignore lint/a11y/noAriaHiddenOnFocusable: a spacer row holds nothing focusable; hidden so it is not read as a row
              <tr aria-hidden="true">
                <td className="tb-messages__spacer" colSpan={COLUMNS.length} style={{ height: before }} />
              </tr>
            ) : null}
            {items.map((v) => {
              const m = rows[v.index];
              if (!m) return null;
              return (
                <tr key={m.offset} style={{ height: ROW }}>
                  <td className={td(0)}>{m.offset}</td>
                  <td className={td(1)}>{m.partition}</td>
                  <td className={td(2)}>{m.key}</td>
                  <td className={td(3)}>{m.bytes.toLocaleString('en')} B</td>
                  <td className={td(4)}>{new Date(m.at).toISOString().slice(11, 23)}</td>
                  <td className={td(5)}>{m.value}</td>
                </tr>
              );
            })}
            {after > 0 ? (
              // biome-ignore lint/a11y/noAriaHiddenOnFocusable: a spacer row holds nothing focusable; hidden so it is not read as a row
              <tr aria-hidden="true">
                <td className="tb-messages__spacer" colSpan={COLUMNS.length} style={{ height: after }} />
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
      <p className="tb-messages__note">Offsets {first.toLocaleString('en')} and newer.</p>
    </div>
  );
}

export default Messages;
