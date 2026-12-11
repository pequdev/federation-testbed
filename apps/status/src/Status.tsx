// apps/status/src/Status.tsx: the smallest remote, a status summary of three synthetic services. Every state is in
// words as well as colour.
import './status.css';
import { rng } from './rng';

export interface StatusProps {
  seed?: number;
}

const SERVICES = ['Ingest', 'Query', 'Connectors'] as const;
const STATES = [
  { id: 'ok', text: 'Operational' },
  { id: 'warn', text: 'Degraded' },
  { id: 'bad', text: 'Outage' },
] as const;

export function pick(seed: number) {
  const next = rng(seed);
  return SERVICES.map((name) => {
    const r = next();
    const state = r < 0.8 ? STATES[0] : r < 0.95 ? STATES[1] : STATES[2];
    return { name, state };
  });
}

export function Status({ seed = 5 }: StatusProps) {
  const rows = pick(seed);
  return (
    <ul className="tb-status" aria-label="Service status (synthetic)">
      {rows.map((r) => (
        <li key={r.name} className={`tb-status__item tb-status__item--${r.state.id}`}>
          <span className="tb-status__dot" aria-hidden="true" />
          <span>{r.name}</span>
          <strong>{r.state.text}</strong>
        </li>
      ))}
    </ul>
  );
}

export default Status;
