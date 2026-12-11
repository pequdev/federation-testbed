# federation-testbed

A small federated frontend made to be broken on purpose: one host shell, three remotes with versioned contracts, and
four ways of handling a remote that fails, side by side on the same page.

- **P0** no guard, **P1** error boundary only, **P2** boundary, timeout, saved view, status message and retry,
  **P3** P2 plus a contract and integrity check before any remote code runs.
- React 19 and TypeScript, Module Federation 2 on Rsbuild, the host lending React as a strict singleton.
- Synthetic data only: a seeded message stream, a usage view at example prices, a service status.

Design and decisions: [RFC-002](docs/rfc-002-federation-testbed.md). Working rules: [AGENTS.md](AGENTS.md).

```bash
npx bun@1.4.5 install
npx bun@1.4.5 run build          # host and remotes, each on its own
npx bun@1.4.5 run release        # site/: host, immutable /remotes/<name>/v<version>/, pointers
npx bun@1.4.5 run serve          # http://127.0.0.1:3030/?pattern=P0|P1|P2|P3
npx bun@1.4.5 run quality:gate   # everything CI runs
```

| Folder | |
|---|---|
| `apps/host` | the shell: three slots, the pattern from `?pattern=` |
| `apps/messages` | data-heavy remote: a virtualised table of a synthetic stream, pausable |
| `apps/usage` | usage and an estimate at example prices; chart and table carry the same numbers |
| `apps/status` | three synthetic services, states in words and colour |
| `packages/host-kit` | `<RemoteSlot>`: the loader and the four patterns |
| `packages/contract` | pointer, contract rule, sha256 |
| `packages/tokens` | design tokens, v2 current, v1 kept for the skew fault |

MIT licence.
