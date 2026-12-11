# RFC-002: a federation testbed for failure handling

Status: accepted, 11 December 2026. Author: pequ.dev.

## 1. Why

Federated frontends let each product ship on its own release cadence behind one shell. They also move failures to
runtime: a remote can be missing, slow, built against another contract, carrying another copy of React or an older
design-system release, or throwing after it mounts. This repo is a small, real federated app made to be broken on
purpose, so that ways of handling those failures can be compared on the same page with the same measures.

It holds no product and no real data. All data is synthetic and generated from a seed.

## 2. Shape

- `apps/host`: the shell. A Module Federation host with no remotes known at build time; it lends React 19 as a
  strict singleton (`federation.ts`).
- `apps/messages`: a data-heavy remote. A synthetic stream fills a bounded buffer (newest 20,000 rows); the table is
  virtualised with spacer rows, so the markup stays a real table. The stream can be paused (WCAG 2.2.2) and starts
  paused under reduced motion.
- `apps/usage`: a usage-based billing view. A daily chart with a title and description, the same numbers as a table,
  and an estimate at example prices that are not anyone's price list.
- `apps/status`: the smallest remote, three synthetic services, every state in words as well as colour.
- `packages/contract`: the pointer, the contract rule and sha256, shared by host, release script and tests.
- `packages/host-kit`: `<RemoteSlot>`, the loader with the four patterns.
- `packages/tokens`: the design tokens, version 2 current and version 1 kept for the skew fault.

Remotes consume React from the host (`import: false`, strict singleton, `^19.3.0`) and never bundle their own.

## 3. Contract and pointer

Each remote has a `contract` version in its `package.json`. A breaking change to its props or exports bumps the
major; an addition bumps the minor. A release is published once at `remotes/<name>/v<version>/` and never changed.
The host finds it through one pointer per contract major, `remotes/<name>/contract-<major>.json`:

```json
{ "release": "0.1.0", "contract": "1.0.0", "manifest": "v0.1.0/mf-manifest.json", "sha256": "…" }
```

A static host answers a missing file with HTML, sometimes with status 200, so the pointer is read from its body
(`readPointer`), never trusted from the status. Same major is compatible; an older minor loads with a warning; another
major is refused.

## 4. The four patterns

| Pattern | Boundary | Timeout | Fallback | Status message | Contract and sha256 check |
|---|---|---|---|---|---|
| P0 | no | no | no: the error reaches the host's root | no | no |
| P1 | yes | no: a slow remote spins | a plain error line | no | no |
| P2 | yes | 5 s | a saved view, focus kept, retry | polite (`role="status"`) | no |
| P3 | yes | 5 s | as P2 | as P2 | before any remote code runs |

Pick one with `?pattern=P0…P3` (default P2). Every slot reports itself for measurement: `data-remote-state`
(loading, ready, fallback, crashed), `data-remote-reason` (pointer, contract, manifest, integrity, timeout, export,
runtime), `data-remote-ms`, and performance marks `remote:<name>:<state>`.

If focus was inside a slot when it failed, it moves to the saved view's heading. A retry registers the remote again
with a cache-busting attempt number, so a remote that comes back loads without a full page reload.

## 5. Tokens

The host writes `@testbed/tokens` onto `:root` as `--tb-*` custom properties; remotes read them and never set them.
Version 1 (a lighter accent, no focus token) stays in the package so a remote can be built against it on purpose.

## 6. Release

`bun run build` builds each app on its own. `bun run release` assembles `site/`: the host at the root, each remote
at its immutable versioned path, and its pointer. A version already in `site/` with different files is refused: a
fix is a new version, a rollback is the pointer moved back. `--only <app>` releases one app.

Deploys (`.github/workflows/deploy.yml`) ship each app on its own to GitHub Pages: a push finds the apps whose files
changed and gives each its own job, one at a time. Each job loads the published site from the `gh-pages` branch
first, so the immutability check runs against what is live, and publishes with the other apps' files kept.

## 7. Tests

- Unit and component tests (Rstest, happy-dom): the contract rule, the loader under each pattern with a fake runtime,
  and each remote.
- `bun run e2e` (installed Chrome): every pattern at 1440 and 375 wide with all remotes up (axe clean, no sideways
  scroll, no page errors), and one smoke fault per pattern (the messages pointer missing).

The fault matrix itself (remote down, slow, stale chunk, contract mismatch, singleton skew, design-system skew, throw
after mount, recovery) runs from outside this repo against a built `site/`, so the testbed stays a plain app.

## 8. Not in scope

Server-side rendering, authentication, real backends and real-user monitoring. A static host is not cloud
production; the testbed measures what a user sees in the browser when a remote fails.
