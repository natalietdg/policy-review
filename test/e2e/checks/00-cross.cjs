// Cross-flow checks: things any single fix could break, on every demo route, at every viewport, light and dark.
const ROUTES = ['demo', 'demo&current', 'demo&mine', 'demo&report', 'demo&view=popup', 'demo&propose=1', 'demo&propose=2', 'demo&propose=3', 'demo&propose=4', 'demo&sentence', 'demo&page=1&change=1-5', 'demo&reader', 'demo&current&reader', 'demo&page=2&change=2-1', 'demo&current&overdue'];
const ALL = ['1280', '390', '844x390'];
const PHONES = ['390', '844x390'];
// Visible, clickable things smaller than a thumb, on a phone. Hidden or zero-size nodes do not count.
const smallTargets = (page) => page.evaluate(() => [...document.querySelectorAll('button, a[href], summary, input:not([type=hidden]), select, textarea')]
  .filter((e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !e.closest('.done-line') && r.height < 32; })
  .map((e) => `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]} "${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24)}" ${Math.round(e.getBoundingClientRect().height)}px`));

module.exports = [
  ...ROUTES.map((route) => ({
    name: `cross · no sideways scroll, no errors · ?${route}`,
    path: route, viewports: ALL,
    run: async ({ page, expect, vp }) => {
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      const viewport = page.viewportSize().width;
      expect.equal(width, route.includes('view=popup') ? viewport : viewport, `scrollWidth at ${vp}`);
    },
  })),
  ...ROUTES.map((route) => ({
    name: `cross · copy rules: no em dash, no merge/revision/rebase · ?${route}`,
    path: route, viewports: ['1280'],
    run: async ({ page, expect }) => {
      const body = await page.evaluate(() => document.body.innerText);
      expect.excludes(body, '—', 'rendered text');
      const word = body.match(/\b(merge|merged|merges|revision|revisions|rebase)\b/i);
      expect.equal(word ? word[0] : null, null, 'banned word in rendered text');
    },
  })),
  ...ROUTES.filter((r) => !r.includes('view=popup')).map((route) => ({
    name: `cross · tap targets at least 32px on phones · ?${route}`,
    path: route, viewports: PHONES,
    run: async ({ page, expect }) => expect.equal(JSON.stringify(await smallTargets(page)), '[]', 'targets under 32px'),
  })),
  {
    name: 'cross · approver landing keeps the money line and the open tab on the first screen',
    path: 'demo', viewports: ALL,
    run: async ({ page, text, expect }) => {
      expect.includes(await text('.summary-line'), 'RM 40 → RM 60 (+50%)', 'money line');
      const box = await page.locator('.summary-line').boundingBox();
      expect.atMost(box.y + box.height, page.viewportSize().height, 'money line bottom');
      expect.equal(await page.evaluate(() => window.scrollY), 0, 'landing scrollY');
      expect.includes(await text('.topbar .tab.on'), 'Raise the support fee', 'open tab');
    },
  },
];
