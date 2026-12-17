// Round 11 · live findings on the development site, 2026-11-21.
const lines = (page, sel) => page.locator(sel).first().evaluate((node) => { const r = document.createRange(); r.selectNodeContents(node); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size; });
module.exports = [
  { name: 'round 11 · 1 · a verified chain says so, with its count, in the register block', path: 'demo&current', run: async ({ page, text, expect }) => {
    await page.locator('.version-details > summary').click(); await page.waitForTimeout(100); // Round 12: said once on Current, in the version box at the rail top; the register block keeps a break only.
    expect.match(await text('.rail .chain-line'), /Audit chain verified · \d+ records/, 'version box');
  } },
  { name: 'round 11 · 1 · the Audit register link opens the register block in sight', path: 'demo&chainbreak', viewports: ['1280', '390'], run: async ({ page, click, text, expect }) => {
    await click('.rail .integrity button.link'); // "See it" for one fact, "Review them" for more await page.waitForTimeout(150);
    expect.match(await text('h1.title'), /^Audit register$/, 'on the register view (round 38d: the register leads)');
    const seen = await page.evaluate(() => { const b = document.querySelector('.rail-block.register').getBoundingClientRect(); return { top: b.top, bottom: b.bottom, h: innerHeight, focused: document.activeElement?.classList.contains('register') ?? false }; });
    expect.true(seen.top >= 0 && seen.top < seen.h, `register block in the viewport ${JSON.stringify(seen)}`);
    expect.true(seen.focused, 'register block has focus');
    expect.includes(await text('.rail-block.register'), 'Audit chain broken at record 3', 'the break is named there too');
  } },
  { name: 'round 11 · 1 · a register download is confirmed where the button is', path: 'demo&settings', run: async ({ download, text, expect }) => {
    const { name } = await download('.rail-block.register button:has-text("Download the register (CSV)")');
    expect.includes(await text('.rail-block.register .ok'), `Downloaded ${name}`, 'inline confirmation');
  } },
  { name: 'round 11 · 3 · a Must read reader confirms in the popup\'s first row', path: 'demo&view=popup', viewports: ['1280', '390'], run: async ({ page, click, text, expect }) => {
    const ack = page.locator('.popup-row button').first();
    expect.equal((await ack.innerText()).trim(), 'I’ve read version 7', 'first button in the row');
    const box = await ack.boundingBox();
    expect.atMost(box.y + box.height, 150, 'inside the popup\'s visible height');
    await click('.popup-row button:has-text("I’ve read version 7")');
    expect.match(await text('p.small.ok'), /^✓ You read version 7 on /, 'read');
    expect.equal(await page.locator('.popup-row button:has-text("I’ve read")').count(), 0, 'button gone once read');
  } },
  { name: 'round 11 · 3 · the "to read" status line opens the page to read on its Current tab', path: 'demo&report&reader', viewports: ['1280', '390'], run: async ({ page, click, text, expect }) => {
    expect.match(await text('.status-line .status-main'), /^2 policies to read/, 'status text');
    await click('.status-line .status-read'); await page.waitForTimeout(150);
    expect.true(await page.locator('section.acks').isVisible(), 'Current (a reader has no tabs, round 38)');
    expect.equal(await text('.doc-title'), 'Travel policy', 'soonest-due page');
  } },
  { name: 'round 11 · 4 · the Must read line never sits under Propose your edits', path: 'demo&current', viewports: ['1280', '768', '390'], run: async ({ page, expect }) => {
    const r = await page.evaluate(() => { const p = document.querySelector('.topbar-right p.small'), btn = document.querySelector('.topbar-right button')?.getBoundingClientRect(); if (!p || !btn) return {}; const range = document.createRange(); range.selectNodeContents(p); const t = [...range.getClientRects()]; return { line: { l: Math.min(...t.map((x) => x.left)), r: Math.max(...t.map((x) => x.right)), t: Math.min(...t.map((x) => x.top)), b: Math.max(...t.map((x) => x.bottom)) }, btn: { l: btn.left, r: btn.right, t: btn.top, b: btn.bottom } }; }); // the text itself, not its box: the text overflowed a shrunken box
    expect.true(r.line && r.btn, `both shown ${JSON.stringify(r)}`);
    const GAP = 8; // live fonts are wider than the test's: touching here was overlapping on the site
    const overlap = r.line.l < r.btn.r + GAP && r.btn.l < r.line.r + GAP && r.line.t < r.btn.b && r.btn.t < r.line.b;
    expect.true(!overlap, `at least ${GAP}px clear of the button ${JSON.stringify(r)}`);
  } },
  { name: 'round 11 · 5 · the Jira block counts issues and decisions apart', path: 'demo&current', run: async ({ page, text, expect }) => {
    expect.equal(await page.locator('.rail-block.jira .label').textContent(), 'Jira · 2 issues · 1 decision', 'label');
    expect.equal((await page.locator('.rail-block.jira .jira-issues .key').allInnerTexts()).join(','), 'PAY-512,PAY-530', 'issue links');
  } },
  { name: 'round 11 · 6 · Waiting headers and Remind stay on one line, Amount says what moved', path: 'demo&report', viewports: ['1280', '768'], run: async ({ page, expect }) => {
    for (const label of ['Amount', 'Days']) expect.equal(await lines(page, `table.report th .th-sort:has-text("${label}")`), 1, `${label} header lines`);
    expect.equal(await lines(page, 'table.report td:last-child button:has-text("Remind")'), 1, 'Remind lines');
    const amounts = await page.locator('table.report:not(.sent) tr:has(td) td.amount').allInnerTexts();
    expect.true(amounts.length > 0 && amounts.every((t) => t.trim()), `every Amount cell filled ${JSON.stringify(amounts)}`);
  } },
  { name: 'round 11 · 3 · at the live popup size both buttons fit whole, 8px clear, the read button first', path: 'demo&view=popup', viewports: ['popup'], run: async ({ page, expect }) => {
    // Live, 328 by 150: the row overflowed, "I've read version 6" wrapped out of sight and the board button ran off the edge.
    const r = await page.evaluate(() => [...document.querySelectorAll('.popup-row button')].map((b) => { const x = b.getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(b); return { text: b.textContent, right: x.right, bottom: x.bottom, lines: new Set([...range.getClientRects()].map((q) => Math.round(q.top))).size }; }));
    expect.equal(r[0]?.text, 'I’ve read version 7', 'read button first');
    // The live frame shows 112px (measured from the 2026-11-21 screenshot); every button clears its bottom by 8px.
    for (const b of r) { expect.equal(b.lines, 1, `${b.text} on one line`); expect.atMost(b.right, 320, `${b.text} 8px inside the width`); expect.atMost(b.bottom, 104, `${b.text} 8px clear of the frame bottom`); }
  } },
];
