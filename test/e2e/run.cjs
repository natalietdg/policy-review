// Regression suite: every fixed finding from the persona, QA and review rounds, run headless against the built demo.
// Serves static/panel/dist on a free port, runs each check at the viewports its finding came from, light and dark,
// and fails on any page or console error. `npm run test:e2e`; E2E_GREP=<text> runs the checks whose name matches.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const DIST = path.join(__dirname, '../../static/panel/dist');
const VIEWPORTS = { 1280: { width: 1280, height: 900 }, 768: { width: 768, height: 1024 }, popup: { width: 288, height: 112 }, 390: { width: 390, height: 844 }, '844x390': { width: 844, height: 390 } };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };

function serve() {
  const server = http.createServer((req, res) => {
    const file = path.join(DIST, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/$/, '/index.html'));
    if (!file.startsWith(DIST) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// Assertions quote what the screen said, so a failure reads as the finding it guards.
class Failure extends Error {}
const expect = {
  equal: (actual, expected, what = '') => { if (actual !== expected) throw new Failure(`${what} expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`); },
  includes: (actual, part, what = '') => { if (!String(actual).includes(part)) throw new Failure(`${what} expected to contain ${JSON.stringify(part)}, got ${JSON.stringify(actual)}`); },
  excludes: (actual, part, what = '') => { if (String(actual).includes(part)) throw new Failure(`${what} expected not to contain ${JSON.stringify(part)}, got ${JSON.stringify(actual)}`); },
  match: (actual, re, what = '') => { if (!re.test(String(actual))) throw new Failure(`${what} expected to match ${re}, got ${JSON.stringify(actual)}`); },
  true: (value, what = '') => { if (!value) throw new Failure(`${what} expected true, got ${JSON.stringify(value)}`); },
  atMost: (actual, max, what = '') => { if (!(actual <= max)) throw new Failure(`${what} expected at most ${max}, got ${actual}`); },
  atLeast: (actual, min, what = '') => { if (!(actual >= min)) throw new Failure(`${what} expected at least ${min}, got ${actual}`); },
};

// The demo's dates move with today (main.ts DEMO_WRITTEN): a date written as of 17 Nov 2026, as the board shows it now.
const DEMO_SHIFT_DAYS = Math.round((Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`) - Date.UTC(2026, 10, 17)) / 86400000);
const demoIso = (iso) => new Date(Date.parse(`${iso}T00:00:00Z`) + DEMO_SHIFT_DAYS * 86400000).toISOString().slice(0, 10);
const demoDay = (iso) => new Date(`${demoIso(iso)}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
function helpers(page) {
  const text = async (sel) => (await page.locator(sel).first().innerText({ timeout: 3000 }).catch(() => '')).replace(/\s+/g, ' ').trim();
  const texts = async (sel) => (await page.locator(sel).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
  const toast = () => text('.done-line');
  const click = async (sel) => { await page.locator(sel).first().click({ timeout: 3000 }); await page.waitForTimeout(150); };
  // Round 38: the evidence pack and the register CSV live on the report; a register selector opens it first.
  const toRegister = async () => { if (!(await page.locator('.rail-block.register').count())) { await page.locator('.board-nav .report-row').click(); await page.waitForTimeout(150); } };
  const download = async (sel) => { if (sel.includes('.rail-block.register')) await toRegister(); const [d] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }), page.locator(sel).first().click()]); return { name: d.suggestedFilename(), body: fs.readFileSync(await d.path(), 'utf8') }; };
  return { page, text, texts, toast, click, download, toRegister, expect, demoDay, demoIso };
}

async function main() {
  const files = fs.readdirSync(path.join(__dirname, 'checks')).filter((f) => f.endsWith('.cjs')).sort();
  const grep = process.env.E2E_GREP ?? '';
  const checks = files.flatMap((f) => require(path.join(__dirname, 'checks', f)).map((c) => ({ ...c, file: f }))).filter((c) => !grep || c.name.includes(grep));
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/index.html`;
  const browser = await chromium.launch();
  const runs = checks.flatMap((c) => (c.viewports ?? ['1280']).flatMap((vp) => (c.themes ?? ['light', 'dark']).map((theme) => ({ c, vp, theme }))));
  const results = [];
  let next = 0;
  const worker = async () => {
    while (next < runs.length) {
      const { c, vp, theme } = runs[next++];
      const label = `${c.name} [${vp} ${theme}]`;
      const context = await browser.newContext({ viewport: VIEWPORTS[vp], acceptDownloads: true });
      const page = await context.newPage();
      page.setDefaultTimeout(4000);
      const errors = [];
      page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(`console error: ${m.text()}`); });
      try {
        await page.goto(`${base}?${c.path}${theme === 'dark' ? '&theme=dark' : ''}`);
        await page.waitForTimeout(350);
        await c.run({ ...helpers(page), vp, theme, base });
        if (errors.length) throw new Failure(errors.join(' | '));
        results.push({ label, ok: true });
      } catch (e) {
        results.push({ label, ok: false, why: e instanceof Failure ? e.message : `${e.message.split('\n')[0]}` });
      } finally { await context.close(); }
    }
  };
  await Promise.all(Array.from({ length: Number(process.env.E2E_WORKERS ?? 6) }, worker));
  await browser.close(); server.close();
  const failed = results.filter((r) => !r.ok);
  for (const r of failed) console.log(`✗ ${r.label}\n    ${r.why}`);
  console.log(`e2e: ${checks.length} checks, ${results.length} runs, ${results.length - failed.length} passed, ${failed.length} failed`);
  process.exit(failed.length ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
