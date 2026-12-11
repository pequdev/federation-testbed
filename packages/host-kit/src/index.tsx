// packages/host-kit/src/index.tsx: the host's remote loader (RFC-002 §4). One component, <RemoteSlot>, loads one
// exposed module of one remote under one of four failure-handling patterns, so the fault matrix can compare them
// on the same page:
//
//   P0  no guard: a failed load or a throw inside the remote reaches the host's root
//   P1  error boundary only: failures stay in the slot, but a slow remote spins for ever and nobody is told
//   P2  boundary, timeout, static fallback, a polite status message, focus kept, retry (the EDZIO Ledger pattern)
//   P3  P2 plus a contract and integrity check before any remote code runs
//
// Every slot reports itself for measurement: data-remote-state (loading | ready | fallback | crashed),
// data-remote-reason, data-remote-ms (time to ready or fallback) and performance marks `remote:<name>:<state>`.

import { compatible, readPointer, sha256 } from '@testbed/contract';
import {
  Component,
  type ComponentType,
  type ErrorInfo,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

export type Pattern = 'P0' | 'P1' | 'P2' | 'P3';
export const PATTERNS: readonly Pattern[] = ['P0', 'P1', 'P2', 'P3'];

export interface Runtime {
  registerRemotes(remotes: { name: string; entry: string }[], options?: { force?: boolean }): void;
  loadRemote<T>(id: string): Promise<T | null>;
}

export interface RemoteSpec {
  /** Federation container name, e.g. tb_messages. */
  name: string;
  /** Exposed module without the leading ./, e.g. Messages. */
  expose: string;
  /** Contract version this host speaks for the remote. */
  contract: string;
  /** URL of the pointer file (contract-<major>.json). */
  pointer: string;
  /** Human name for messages: "Messages". */
  label: string;
  timeoutMs?: number;
}

export type SlotState = 'loading' | 'ready' | 'fallback' | 'crashed';

export class LoadError extends Error {
  constructor(
    readonly reason: string,
    message?: string,
  ) {
    super(message ?? reason);
  }
}

const DEFAULT_TIMEOUT = 5000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new LoadError('timeout', `no answer within ${ms} ms`)), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

/** Resolve the manifest URL from the pointer; with `check`, refuse a wrong contract or a manifest that changed. */
export async function resolveManifest(
  spec: RemoteSpec,
  check: boolean,
  attempt: number,
  fetcher = fetch,
): Promise<string> {
  const res = await fetcher(`${spec.pointer}?attempt=${attempt}`, { cache: 'no-store' });
  const pointer = readPointer(await res.text());
  if (!res.ok || !pointer) throw new LoadError('pointer', `no readable pointer at ${spec.pointer}`);
  const manifest = new URL(pointer.manifest, new URL(spec.pointer, globalThis.location?.href ?? 'http://localhost/'))
    .href;
  if (!check) return manifest;
  const c = compatible(spec.contract, pointer.contract);
  if (!c.ok) throw new LoadError('contract', c.reason);
  const body = await fetcher(manifest, { cache: 'no-store' });
  if (!body.ok) throw new LoadError('manifest', `manifest answered ${body.status}`);
  const hash = await sha256(await body.arrayBuffer());
  if (hash !== pointer.sha256) throw new LoadError('integrity', 'manifest does not match the pointer');
  return manifest;
}

/** Load the exposed component under a pattern. P0 and P1 have no timeout; P3 checks before loading. */
export async function loadComponent<P>(
  spec: RemoteSpec,
  pattern: Pattern,
  runtime: Runtime,
  attempt = 0,
  fetcher = fetch,
): Promise<ComponentType<P>> {
  const work = (async () => {
    const entry = await resolveManifest(spec, pattern === 'P3', attempt, fetcher);
    runtime.registerRemotes([{ name: spec.name, entry: attempt ? `${entry}?attempt=${attempt}` : entry }], {
      force: attempt > 0,
    });
    const mod = await runtime.loadRemote<Record<string, ComponentType<P>>>(`${spec.name}/${spec.expose}`);
    const C = mod?.[spec.expose] ?? mod?.default;
    if (!C) throw new LoadError('export', `${spec.name}/${spec.expose} has no component`);
    return C;
  })();
  return pattern === 'P2' || pattern === 'P3' ? withTimeout(work, spec.timeoutMs ?? DEFAULT_TIMEOUT) : work;
}

interface BoundaryProps {
  onError(error: Error): void;
  children: ReactNode;
  fallback: ReactNode;
}

/** Catches what the remote throws while rendering. Used by P1–P3; P0 has none. */
export class RemoteBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, _info: ErrorInfo) {
    this.props.onError(error);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export interface SlotProps<P> {
  spec: RemoteSpec;
  pattern: Pattern;
  props: P;
  /** What P2 and P3 show instead: a snapshot or a plain message, never blank. */
  fallback: ReactNode;
  runtime: Runtime;
  fetcher?: typeof fetch;
}

function mark(name: string, state: SlotState) {
  globalThis.performance?.mark?.(`remote:${name}:${state}`);
}

export function RemoteSlot<P extends object>({ spec, pattern, props, fallback, runtime, fetcher }: SlotProps<P>) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<SlotState>('loading');
  const [reason, setReason] = useState('');
  const [C, setC] = useState<ComponentType<P> | null>(null);
  const [fatal, setFatal] = useState<Error | null>(null);
  const [message, setMessage] = useState('');
  const started = useRef(performance.now());
  const [ms, setMs] = useState<number | null>(null);
  const root = useRef<HTMLElement>(null);
  const fallbackHeading = useRef<HTMLHeadingElement>(null);
  const guarded = pattern !== 'P0';
  const graceful = pattern === 'P2' || pattern === 'P3';

  const fail = useCallback(
    (error: Error) => {
      const why = error instanceof LoadError ? error.reason : 'runtime';
      const hadFocus = !!root.current?.contains(document.activeElement);
      setReason(why);
      setMs(Math.round(performance.now() - started.current));
      if (!guarded) {
        setFatal(error);
        return;
      }
      setState(graceful ? 'fallback' : 'crashed');
      mark(spec.name, graceful ? 'fallback' : 'crashed');
      if (graceful) {
        setMessage(`${spec.label} is not available right now. A saved view is shown instead.`);
        if (hadFocus) queueMicrotask(() => fallbackHeading.current?.focus());
      }
    },
    [graceful, guarded, spec.label, spec.name],
  );

  useEffect(() => {
    let live = true;
    started.current = performance.now();
    setState('loading');
    setReason('');
    loadComponent<P>(spec, pattern, runtime, attempt, fetcher).then(
      (Loaded) => {
        if (!live) return;
        setC(() => Loaded);
        setState('ready');
        setMs(Math.round(performance.now() - started.current));
        mark(spec.name, 'ready');
        if (attempt > 0 && graceful) setMessage(`${spec.label} is back.`);
      },
      (e: Error) => live && fail(e),
    );
    return () => {
      live = false;
    };
  }, [attempt, fail, fetcher, graceful, pattern, runtime, spec]);

  if (fatal) throw fatal; // P0: the error goes to the host's root, as with no guard at all

  const fallbackView = graceful ? (
    <div className="tb-slot__fallback">
      <h3 ref={fallbackHeading} tabIndex={-1}>
        {spec.label}: saved view
      </h3>
      {fallback}
      <button type="button" onClick={() => setAttempt((n) => n + 1)}>
        Try {spec.label} again
      </button>
    </div>
  ) : (
    <p className="tb-slot__error">Something went wrong.</p>
  );

  const body =
    state === 'ready' && C ? (
      guarded ? (
        <RemoteBoundary key={attempt} onError={fail} fallback={fallbackView}>
          <C {...props} />
        </RemoteBoundary>
      ) : (
        <C {...props} />
      )
    ) : state === 'loading' ? (
      <p className="tb-slot__loading">Loading {spec.label}…</p>
    ) : (
      fallbackView
    );

  return (
    <section
      ref={root}
      className="tb-slot"
      aria-label={spec.label}
      aria-busy={state === 'loading'}
      data-remote={spec.name}
      data-pattern={pattern}
      data-remote-state={state}
      data-remote-reason={reason || undefined}
      data-remote-ms={ms ?? undefined}
    >
      {body}
      {graceful ? (
        <p className="tb-visually-hidden" role="status">
          {message}
        </p>
      ) : null}
    </section>
  );
}

export function patternFrom(search: string, fallback: Pattern = 'P2'): Pattern {
  const p = new URLSearchParams(search).get('pattern');
  return (PATTERNS as readonly string[]).includes(p ?? '') ? (p as Pattern) : fallback;
}
