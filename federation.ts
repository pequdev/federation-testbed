// federation.ts: the Module Federation settings every app shares (RFC-002 §2). The host lends React 19 as a strict
// singleton; remotes consume it (import: false) and never bundle their own. A remote built against another React
// major is refused by the share scope, which is exactly what the singleton-skew fault (F5) provokes.
import type { ModuleFederationOptions } from '@module-federation/rsbuild-plugin';

export const REACT_REQUIRED = '^19.3.0';
export const REACT_VERSION = '19.3.1';

type Shared = NonNullable<ModuleFederationOptions['shared']>;

const react = (consume: boolean) => ({
  singleton: true,
  strictVersion: true,
  requiredVersion: REACT_REQUIRED,
  version: REACT_VERSION,
  ...(consume ? { import: false as const } : {}),
});

export function sharedReact(role: 'host' | 'remote'): Shared {
  const consume = role === 'remote';
  return {
    react: react(consume),
    'react/jsx-runtime': react(consume),
    'react-dom': react(consume),
    'react-dom/client': react(consume),
  };
}

export function remote(name: string, exposes: Record<string, string>): ModuleFederationOptions {
  return {
    name,
    filename: 'remoteEntry.js',
    manifest: { fileName: 'mf-manifest.json' },
    exposes,
    shared: sharedReact('remote'),
    dts: false,
  };
}
