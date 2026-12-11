import { sha256 } from '@testbed/contract';
import { act, render, screen, waitFor } from '@testing-library/react';
import { Component, type ComponentType, type ReactNode } from 'react';
import {
  LoadError,
  loadComponent,
  type Pattern,
  patternFrom,
  RemoteSlot,
  type RemoteSpec,
  type Runtime,
  resolveManifest,
} from './index';

const MANIFEST = '{"name":"tb_x"}';
const spec: RemoteSpec = {
  name: 'tb_x',
  expose: 'Widget',
  contract: '1.0.0',
  pointer: 'http://t/remotes/x/contract-1.json',
  label: 'Widget',
  timeoutMs: 50,
};

async function pointerFor(contract = '1.0.0', body = MANIFEST) {
  return JSON.stringify({
    release: '0.1.0',
    contract,
    manifest: 'v0.1.0/mf-manifest.json',
    sha256: await sha256(new TextEncoder().encode(body)),
  });
}

function fetcherWith(files: Record<string, string | number>): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = String(input).split('?')[0] ?? '';
    const f = files[url];
    if (typeof f === 'number' || f === undefined)
      return new Response('<!doctype html>', { status: typeof f === 'number' ? f : 404 });
    return new Response(f, { status: 200 });
  }) as typeof fetch;
}

function runtimeWith(component: ComponentType | null | 'never'): Runtime & { registered: string[] } {
  const registered: string[] = [];
  return {
    registered,
    registerRemotes: (r) => registered.push(...r.map((x) => x.entry)),
    loadRemote: <T,>() =>
      component === 'never'
        ? new Promise<T | null>(() => {})
        : Promise.resolve((component ? { Widget: component } : null) as T | null),
  };
}

const Widget = () => <p>widget ok</p>;
const Thrower = () => {
  throw new Error('boom');
};

async function files(contract = '1.0.0', body = MANIFEST) {
  return { [spec.pointer]: await pointerFor(contract, body), 'http://t/remotes/x/v0.1.0/mf-manifest.json': body };
}

class Root extends Component<{ children: ReactNode }, { crashed: boolean }> {
  state = { crashed: false };
  static getDerivedStateFromError() {
    return { crashed: true };
  }
  componentDidCatch() {}
  render() {
    return this.state.crashed ? <p>host crashed</p> : this.props.children;
  }
}

function slot(pattern: Pattern, runtime: Runtime, fetcher: typeof fetch) {
  return render(
    <Root>
      <RemoteSlot
        spec={spec}
        pattern={pattern}
        props={{}}
        fallback={<p>saved</p>}
        runtime={runtime}
        fetcher={fetcher}
      />
    </Root>,
  );
}

test('resolveManifest: pointer read, contract and integrity checked only when asked', async () => {
  const f = fetcherWith(await files());
  expect(await resolveManifest(spec, true, 0, f)).toBe('http://t/remotes/x/v0.1.0/mf-manifest.json');
  const wrong = fetcherWith(await files('2.0.0'));
  await expect(resolveManifest(spec, true, 0, wrong)).rejects.toMatchObject({ reason: 'contract' });
  await expect(resolveManifest(spec, false, 0, wrong)).resolves.toContain('mf-manifest.json');
  const tampered = fetcherWith({ ...(await files()), 'http://t/remotes/x/v0.1.0/mf-manifest.json': '{"changed":1}' });
  await expect(resolveManifest(spec, true, 0, tampered)).rejects.toMatchObject({ reason: 'integrity' });
  await expect(resolveManifest(spec, false, 0, fetcherWith({}))).rejects.toMatchObject({ reason: 'pointer' });
});

test('loadComponent: P2 times out, P1 does not', async () => {
  const f = fetcherWith(await files());
  await expect(loadComponent(spec, 'P2', runtimeWith('never'), 0, f)).rejects.toBeInstanceOf(LoadError);
  let settled = false;
  loadComponent(spec, 'P1', runtimeWith('never'), 0, f).finally(() => {
    settled = true;
  });
  await new Promise((r) => setTimeout(r, 80));
  expect(settled).toBe(false);
});

test('ready: the remote renders and the slot reports it', async () => {
  const { container } = slot('P2', runtimeWith(Widget), fetcherWith(await files()));
  await screen.findByText('widget ok');
  expect(container.querySelector('[data-remote-state]')?.getAttribute('data-remote-state')).toBe('ready');
});

test('P0: a remote that throws takes the host down', async () => {
  slot('P0', runtimeWith(Thrower), fetcherWith(await files()));
  await screen.findByText('host crashed');
});

test('P1: the throw stays in the slot, no saved view, no status message', async () => {
  const { container } = slot('P1', runtimeWith(Thrower), fetcherWith(await files()));
  await screen.findByText('Something went wrong.');
  expect(container.querySelector('[data-remote-state]')?.getAttribute('data-remote-state')).toBe('crashed');
  expect(screen.queryByRole('status')).toBeNull();
});

test('P2: missing remote shows the saved view, says so politely and can retry', async () => {
  const runtime = runtimeWith(Widget);
  const { container } = slot('P2', runtime, fetcherWith({}));
  await screen.findByText('saved');
  const el = container.querySelector('[data-remote-state]');
  expect(el?.getAttribute('data-remote-state')).toBe('fallback');
  expect(el?.getAttribute('data-remote-reason')).toBe('pointer');
  expect(screen.getByRole('status').textContent).toContain('not available');
  expect(screen.getByRole('button', { name: 'Try Widget again' })).toBeTruthy();
});

test('P3: a contract major mismatch never loads code', async () => {
  const runtime = runtimeWith(Widget);
  const { container } = slot('P3', runtime, fetcherWith(await files('2.0.0')));
  await waitFor(() =>
    expect(container.querySelector('[data-remote-reason]')?.getAttribute('data-remote-reason')).toBe('contract'),
  );
  expect(runtime.registered).toEqual([]);
});

test('P2: recovery after the remote returns', async () => {
  let up = false;
  const ok = await files();
  const fetcher = ((input: RequestInfo | URL, init?: RequestInit) =>
    up ? fetcherWith(ok)(input, init) : fetcherWith({})(input, init)) as typeof fetch;
  slot('P2', runtimeWith(Widget), fetcher);
  const retry = await screen.findByRole('button', { name: 'Try Widget again' });
  up = true;
  await act(async () => retry.click());
  await screen.findByText('widget ok');
  expect(screen.getByRole('status').textContent).toBe('Widget is back.');
});

test('patternFrom reads ?pattern= and falls back', () => {
  expect(patternFrom('?pattern=P0')).toBe('P0');
  expect(patternFrom('?pattern=P9')).toBe('P2');
  expect(patternFrom('')).toBe('P2');
});
