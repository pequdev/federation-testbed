// apps/usage/src/Usage.tsx: a usage-based billing view on synthetic data. A daily chart (SVG, with a title and a
// description) has a table beside it with the same numbers, so nothing is chart-only; the estimate shows every
// line, its quantity and its example price.
import { useMemo, useState } from 'react';

import './usage.css';
import { cost, EXAMPLE_PRICES, month } from './data';

export interface UsageProps {
  seed?: number;
}

const LABEL = { ingressGb: 'Data in (GB)', egressGb: 'Data out (GB)', storageGbHours: 'Storage (GB-hours)' } as const;
type Metric = 'ingressGb' | 'egressGb';

export function Usage({ seed = 11 }: UsageProps) {
  const days = useMemo(() => month(seed), [seed]);
  const estimate = useMemo(() => cost(days), [days]);
  const [metric, setMetric] = useState<Metric>('egressGb');
  const [showTable, setShowTable] = useState(false);
  const peak = Math.max(...days.map((d) => d[metric]));
  const W = 620;
  const H = 160;
  const bar = W / days.length;
  const eur = (n: number) => n.toLocaleString('en', { style: 'currency', currency: 'EUR' });
  const unit = (n: number) => n.toLocaleString('en', { style: 'currency', currency: 'EUR', maximumFractionDigits: 4 });

  return (
    <div className="tb-usage">
      <div className="tb-usage__bar">
        <fieldset>
          <legend>Show</legend>
          {(['egressGb', 'ingressGb'] as const).map((m) => (
            <label key={m}>
              <input type="radio" name="tb-usage-metric" checked={metric === m} onChange={() => setMetric(m)} />{' '}
              {LABEL[m]}
            </label>
          ))}
        </fieldset>
        <button type="button" aria-expanded={showTable} onClick={() => setShowTable((s) => !s)}>
          {showTable ? 'Hide daily table' : 'Show daily table'}
        </button>
      </div>
      <svg
        className="tb-usage__chart"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-labelledby="tb-usage-title tb-usage-desc"
      >
        <title id="tb-usage-title">{LABEL[metric]} per day, January 2026</title>
        <desc id="tb-usage-desc">
          Highest day {peak.toLocaleString('en')}; weekends lower. The same numbers are in the daily table.
        </desc>
        {days.map((d, i) => {
          const h = Math.max(1, (d[metric] / peak) * (H - 8));
          return <rect key={d.date} x={i * bar + 1} y={H - h} width={bar - 2} height={h} rx={2} />;
        })}
      </svg>
      {showTable ? (
        <table className="tb-usage__daily">
          <caption>Daily usage, January 2026 (synthetic)</caption>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">{LABEL.ingressGb}</th>
              <th scope="col">{LABEL.egressGb}</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.date}>
                <th scope="row">{d.date}</th>
                <td>{d.ingressGb}</td>
                <td>{d.egressGb}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      <div className="tb-usage__fit">
        <table className="tb-usage__estimate">
          <caption>Estimate for the month at example prices (not a price list)</caption>
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col">Quantity</th>
              <th scope="col">Price per unit</th>
              <th scope="col">Amount</th>
            </tr>
          </thead>
          <tbody>
            {estimate.lines.map((l) => (
              <tr key={l.item}>
                <th scope="row">{LABEL[l.item]}</th>
                <td>{l.quantity.toLocaleString('en')}</td>
                <td>{unit(EXAMPLE_PRICES[l.item])}</td>
                <td>{eur(l.amount)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={3}>
                Total
              </th>
              <td>{eur(estimate.total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

export default Usage;
