// packages/tokens/src/index.ts: the design tokens every remote and the host style from (RFC-002 §5). Version 2 is
// current. Version 1 is kept on purpose: the design-system skew fault (F6) builds a remote against it, so the study
// can show what a stale token set looks like next to the host. Tokens are CSS custom properties under --tb-*, set by
// the host on :root; a remote reads them and never sets them.

export const TOKENS_VERSION = '2.0.0';

export const tokens = {
  '--tb-bg': '#0f1115',
  '--tb-surface': '#171a21',
  '--tb-surface-2': '#1f232c',
  '--tb-text': '#eef0f4',
  '--tb-text-muted': '#a7adba',
  '--tb-line': '#2d3340',
  '--tb-accent': '#e14d2a',
  '--tb-accent-text': '#ffffff',
  '--tb-ok': '#3fb97a',
  '--tb-warn': '#e8b341',
  '--tb-bad': '#ff6b6b',
  '--tb-focus': '#7cc4ff',
  '--tb-radius': '6px',
  '--tb-space': '8px',
  '--tb-font': 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  '--tb-mono': 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
} as const;

/** Version 1: a lighter accent and no focus token, as an older design-system release would ship. */
export const tokensV1 = {
  ...tokens,
  '--tb-accent': '#ff7a59',
  '--tb-focus': undefined,
} as const;

export type TokenName = keyof typeof tokens;

export function css(set: Record<string, string | undefined> = tokens): string {
  const body = Object.entries(set)
    .filter((e): e is [string, string] => typeof e[1] === 'string')
    .map(([k, v]) => `  ${k}: ${v};`)
    .join('\n');
  return `:root {\n${body}\n}\n`;
}
