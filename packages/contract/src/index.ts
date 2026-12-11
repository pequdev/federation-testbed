// packages/contract/src/index.ts: how a host decides whether it may load a remote release (RFC-002 §3). Pure
// functions, so the host loader, the release script and the tests share one rule.
//
// A remote publishes immutable releases at /remotes/<name>/v<semver>/ and one pointer per contract major,
// /remotes/<name>/contract-<major>.json: { release, contract, manifest, sha256 }. The host reads the pointer, checks
// the contract version, fetches the manifest and checks its sha256 before any remote code runs.

export interface Pointer {
  release: string;
  contract: string;
  manifest: string;
  sha256: string;
}

export type Compatibility = { ok: true; warning?: string } | { ok: false; reason: string };

const SEMVER = /^(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?$/;

export function parse(version: string): [number, number, number] | null {
  const m = SEMVER.exec(version);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

export function major(version: string): number | null {
  return parse(version)?.[0] ?? null;
}

/** A host speaking contract `expected` checks the contract a pointer offers: same major, any minor. */
export function compatible(expected: string, offered: string): Compatibility {
  const want = parse(expected);
  const got = parse(offered);
  if (!want || !got) {
    return { ok: false, reason: `unreadable contract version: ${offered}` };
  }
  if (want[0] !== got[0]) {
    return { ok: false, reason: `contract major ${got[0]}, host speaks ${want[0]}` };
  }
  if (got[1] < want[1]) {
    return { ok: true, warning: `contract ${offered} is older than the host's ${expected}` };
  }
  return { ok: true };
}

/** A static host may answer a missing file with an HTML page and status 200: the body decides, not the status. */
export function readPointer(body: string): Pointer | null {
  if (/^\s*</.test(body)) {
    return null;
  }
  try {
    const p = JSON.parse(body) as Partial<Pointer>;
    const fields = [p.release, p.contract, p.manifest, p.sha256];
    return fields.every((f) => typeof f === 'string' && f.length > 0) ? (p as Pointer) : null;
  } catch {
    return null;
  }
}

export function pointerPath(name: string, contract: string): string {
  return `remotes/${name}/contract-${major(contract)}.json`;
}

/** Hex sha256 of bytes, with Web Crypto (browser and Node 22). */
export async function sha256(bytes: ArrayBuffer | Uint8Array): Promise<string> {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const digest = await crypto.subtle.digest('SHA-256', view as BufferSource);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
