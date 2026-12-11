// scripts/e2e.mjs: the host and its remotes in the installed Chrome (RFC-002 §7). Needs `bun run build` and
// `bun run release`. For each pattern at 1440 and 375 wide: all three remotes reach `ready`, rows render, no sideways
// scroll, no page errors, and axe (WCAG 2.2 AA, colour contrast included) finds nothing on the page. One smoke fault
// per pattern proves the wiring the fault matrix (federation study, F1–F8) relies on: the messages pointer is
// blocked, and each pattern must behave as RFC-002 says (P0 host down, P1 slot crashed, P2/P3 saved view and status).
// Screenshots go to out/e2e/.
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

import { serve } from './serve.mjs';

const PORT = Number(process.env.E2E_PORT ?? 3031);
const OUT = 'out/e2e';
const axeSource = await readFile('node_modules/axe-core/axe.min.js', 'utf8');
const server = await serve(PORT);
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL ?? 'chrome' });
await mkdir(OUT, { recursive: true });
const failures = [];
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`);
  if (!ok) failures.push(name);
};
const state = (page, name) => page.locator(`[data-remote="tb_${name}"]`).getAttribute('data-remote-state');

try {
  for (const pattern of ['P0', 'P1', 'P2', 'P3']) {
    for (const width of [1440, 375]) {
      const name = `${pattern} ${width}`;
      const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(`http://127.0.0.1:${PORT}/?pattern=${pattern}`);
      for (const r of ['status', 'messages', 'usage']) {
        await page.locator(`[data-remote="tb_${r}"][data-remote-state="ready"]`).waitFor({ timeout: 10000 });
      }
      check(`${name}: three remotes ready`, true);
      const rows = await page.locator('.tb-messages__table tbody tr:not([aria-hidden])').count();
      check(`${name}: message rows render`, rows > 5, `${rows} rows`);
      const { scroll, inner } = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        inner: window.innerWidth,
      }));
      check(`${name}: no sideways scroll`, scroll <= inner, `scrollWidth ${scroll}, viewport ${inner}`);
      await page.addScriptTag({ content: axeSource });
      const found = await page.evaluate(async () => {
        const r = await window.axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] },
        });
        return r.violations.map((v) => `${v.id} (${v.nodes.length})`);
      });
      check(`${name}: axe clean`, found.length === 0, found.join(', '));
      check(`${name}: no page errors`, errors.length === 0, errors.join(' | '));
      await page.screenshot({ path: `${OUT}/ready-${pattern}-${width}.png` });
      await page.close();
    }

    // Smoke fault: the messages pointer is missing (a static host's HTML 404).
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/remotes/messages/contract-1.json*', (r) =>
      r.fulfill({ status: 404, contentType: 'text/html', body: '<!doctype html><title>Not found</title>' }),
    );
    await page.goto(`http://127.0.0.1:${PORT}/?pattern=${pattern}`);
    const name = `${pattern} messages missing`;
    if (pattern === 'P0') {
      await page.waitForFunction(() => !document.querySelector('.tb-main'), null, { timeout: 10000 });
      check(`${name}: the host goes down (no guard)`, true);
    } else {
      await page.locator('[data-remote="tb_messages"]:not([data-remote-state="loading"])').waitFor({ timeout: 10000 });
      const s = await state(page, 'messages');
      const usage = await page
        .locator('[data-remote="tb_usage"][data-remote-state="ready"]')
        .waitFor({ timeout: 10000 })
        .then(
          () => true,
          () => false,
        );
      check(`${name}: other remotes unaffected`, usage);
      if (pattern === 'P1') {
        check(`${name}: slot crashed, no saved view`, s === 'crashed', `state ${s}`);
      } else {
        const status = await page.locator('[data-remote="tb_messages"] [role="status"]').textContent();
        check(`${name}: saved view`, s === 'fallback', `state ${s}`);
        check(`${name}: status message`, (status ?? '').includes('not available'), status ?? '');
      }
    }
    await page.screenshot({ path: `${OUT}/fault-${pattern}.png` });
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}

console.log(failures.length ? `e2e: ${failures.length} failed` : 'e2e: all checks pass');
process.exit(failures.length ? 1 : 0);
