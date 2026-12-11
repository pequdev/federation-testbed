// scripts/release.mjs: assemble site/ from the builds (RFC-002 §6). The host goes to site/; each remote to an
// immutable site/remotes/<name>/v<version>/, and its pointer site/remotes/<name>/contract-<major>.json names that
// release, its contract and the sha256 of its manifest. A version already in site/ with different files is refused:
// a fix is a new version, a rollback is a pointer moved back. `--only <name>` releases one app (`host` or a remote),
// for independent deploys: CI first loads the published site into site/, so the check runs against what is live.
// `--dry-run` checks without writing.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const SITE = 'site';
const REMOTES = ['messages', 'usage', 'status'];
const args = process.argv.slice(2);
const dry = args.includes('--dry-run');
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
if (only && only !== 'host' && !REMOTES.includes(only)) throw new Error(`unknown app ${only}`);

const sha = (buf) => createHash('sha256').update(buf).digest('hex');
function files(dir) {
  return readdirSync(dir, { recursive: true })
    .map((f) => join(dir, f))
    .filter((f) => statSync(f).isFile());
}
function sameTree(a, b) {
  const fa = files(a)
    .map((f) => [relative(a, f), sha(readFileSync(f))])
    .sort();
  const fb = files(b)
    .map((f) => [relative(b, f), sha(readFileSync(f))])
    .sort();
  return JSON.stringify(fa) === JSON.stringify(fb);
}

const lines = [];
if (!only || only === 'host') {
  if (!existsSync('apps/host/dist/index.html')) throw new Error('build the host first (bun run build)');
  if (!dry) cpSync('apps/host/dist', SITE, { recursive: true });
  lines.push('host → site/');
}
for (const name of only === 'host' ? [] : only ? [only] : REMOTES) {
  const pkg = JSON.parse(readFileSync(`apps/${name}/package.json`, 'utf8'));
  const dist = `apps/${name}/dist`;
  const manifest = join(dist, 'mf-manifest.json');
  if (!existsSync(manifest)) throw new Error(`build ${name} first`);
  const major = pkg.contract.split('.')[0];
  const target = join(SITE, 'remotes', name, `v${pkg.version}`);
  if (existsSync(target) && !sameTree(dist, target)) {
    throw new Error(`${name} v${pkg.version} is already released with other files: bump the version`);
  }
  const pointer = {
    release: pkg.version,
    contract: pkg.contract,
    manifest: `v${pkg.version}/mf-manifest.json`,
    sha256: sha(readFileSync(manifest)),
  };
  if (!dry) {
    mkdirSync(target, { recursive: true });
    cpSync(dist, target, { recursive: true });
    writeFileSync(join(SITE, 'remotes', name, `contract-${major}.json`), `${JSON.stringify(pointer, null, 1)}\n`);
  }
  lines.push(`${name} v${pkg.version} (contract ${pkg.contract}) → remotes/${name}/contract-${major}.json`);
}
for (const l of lines) console.log(`${dry ? 'would release' : 'released'} ${l}`);
