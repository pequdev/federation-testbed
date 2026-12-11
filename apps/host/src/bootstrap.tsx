// apps/host/src/bootstrap.tsx: the host shell. Three slots, one per remote, all under the pattern in ?pattern=
// (P0–P3, default P2). Each remote is found through its pointer at remotes/<name>/contract-<major>.json next to this
// page, so a remote ships on its own and the host never rebuilds. Every fallback is a static, honest summary.
import { loadRemote, registerRemotes } from '@module-federation/enhanced/runtime';
import { PATTERNS, patternFrom, RemoteSlot, type RemoteSpec, type Runtime } from '@testbed/host-kit';
import { css } from '@testbed/tokens';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import './host.css';

const runtime: Runtime = { registerRemotes, loadRemote };
const base = document.baseURI;
const spec = (name: string, expose: string, label: string): RemoteSpec => ({
  name: `tb_${name}`,
  expose,
  label,
  contract: '1.0.0',
  pointer: new URL(`remotes/${name}/contract-1.json`, base).href,
  timeoutMs: 5000,
});
const SPECS = {
  status: spec('status', 'Status', 'Service status'),
  messages: spec('messages', 'Messages', 'Messages'),
  usage: spec('usage', 'Usage', 'Usage and estimate'),
};

const style = document.createElement('style');
style.textContent = css();
document.head.prepend(style);

function Host() {
  const pattern = patternFrom(location.search);
  return (
    <>
      <a className="tb-skip" href="#main">
        Skip to content
      </a>
      <header className="tb-header">
        <p className="tb-brand">Federation testbed</p>
        <nav aria-label="Failure-handling pattern">
          {PATTERNS.map((p) => (
            <a key={p} href={`?pattern=${p}`} aria-current={p === pattern ? 'page' : undefined}>
              {p}
            </a>
          ))}
        </nav>
        <RemoteSlot
          spec={SPECS.status}
          pattern={pattern}
          props={{}}
          runtime={runtime}
          fallback={<p>Status unknown: the status service did not answer.</p>}
        />
      </header>
      <main id="main" className="tb-main">
        <h1>Cluster overview</h1>
        <p className="tb-lede">
          Synthetic data. Each panel is a separately deployed remote; pattern <strong>{pattern}</strong> decides what
          you see when one fails.
        </p>
        <div className="tb-grid">
          <div>
            <h2>Messages</h2>
            <RemoteSlot
              spec={SPECS.messages}
              pattern={pattern}
              props={{}}
              runtime={runtime}
              fallback={<p>The live message view is unavailable. The rest of this page still works.</p>}
            />
          </div>
          <div>
            <h2>Usage</h2>
            <RemoteSlot
              spec={SPECS.usage}
              pattern={pattern}
              props={{}}
              runtime={runtime}
              fallback={<p>Usage figures are unavailable right now. Nothing is billed from this view.</p>}
            />
          </div>
        </div>
      </main>
    </>
  );
}

const el = document.getElementById('root');
if (el) {
  createRoot(el).render(
    <StrictMode>
      <Host />
    </StrictMode>,
  );
}
