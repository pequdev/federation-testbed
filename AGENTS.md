# AGENTS.md: how to work in the federation testbed

Read [RFC-002](docs/rfc-002-federation-testbed.md) first. These rules hold for people and agents alike; the gates
below enforce most of them.

## Rules
- **Contract first.** Each remote's exported props are its API. A breaking change bumps `contract` in its
  `package.json` (major); an addition bumps the minor. Never break a contract inside a major.
- **Who owns React.** The host lends React 19 as a strict singleton (`federation.ts`). Remotes consume it with
  `import: false` and never bundle React. Change sharing only in `federation.ts`.
- **Releases are immutable.** A released `remotes/<name>/v<version>/` never changes; a fix is a new version, a
  rollback is the pointer moved back. `scripts/release.mjs` refuses to overwrite.
- **Availability is not the HTTP status.** Read the pointer's body (`readPointer`).
- **Patterns stay comparable.** `<RemoteSlot>` is the only loader. A change to one pattern must not change another;
  the `data-remote-*` attributes and performance marks are measured from outside, so keep their names.
- **Data:** synthetic and seeded only. Prices are example values. No real names, brands or customer data.
- **Tokens:** remotes read `--tb-*` custom properties and never set them. `tokensV1` stays as it is: it exists for
  the design-system skew fault.
- **Accessibility:** WCAG 2.2 AA. Real tables, labelled controls, visible focus, moving content that can be paused,
  every state in words, a polite status message when a remote falls back, focus kept when it does.
- **Stable keys:** React keys come from data ids, never from indexes of dynamic lists or generated ids.
- **Tests:** no `.only`, no unexplained skips, no `@ts-ignore`, no `any`, no non-null assertions.

## Gates (run before every commit)
```bash
npx bun@1.4.5 install --frozen-lockfile
npx bun@1.4.5 run quality:gate   # Biome, typecheck, unit and component tests, build, release, e2e in Chrome
```
