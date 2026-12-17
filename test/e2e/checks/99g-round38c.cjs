// Round 38c (Policy): a reader sees no change marker and can leave Page settings; the audit register has its own row.
module.exports = [
  { name: 'round 38c · 1 · a reader sees no “change under review” marker on Current', path: 'demo&reader&current', viewports: ['1280', '390'], run: async ({ page, expect }) => {
    expect.equal(await page.locator('.doc .under-review').count(), 0, 'no marker for a reader');
  } },
  { name: 'round 38c · 2 · a reader in Page settings has Current to go back', path: 'demo&reader&settings', viewports: ['1280', '390'], run: async ({ page, click, expect }) => {
    const current = page.locator('.topbar .modes .tab:text-is("Current")');
    expect.true(await current.isVisible(), 'Current tab shown');
    await click('.topbar .modes .tab:text-is("Current")');
    expect.equal(await page.locator('.settings-view').count(), 0, 'back on the page');
  } },
  { name: 'round 38c · 6 · a reader’s due date is said once, in the top bar', path: 'demo&reader&current', run: async ({ page, text, expect }) => {
    expect.equal(await text('.board-nav .nav-row.on .small'), 'To read', 'no date on the open page’s row');
    expect.match(await text('.topbar-right'), /You must read version 7 by /, 'top bar keeps it');
  } },
  { name: 'round 38c · 12 · Audit opens the report at the register, under its heading', path: 'demo&current', viewports: ['1280', '390'], run: async ({ page, click, expect }) => {
    await click('.board-nav .audit-row');
    expect.equal(await page.locator('.report-view h1:text-is("Audit register")').count(), 1, 'heading');
    const top = await page.locator('.rail-block.register').evaluate((n) => n.getBoundingClientRect().top);
    expect.true(top >= 0 && top < (await page.evaluate(() => innerHeight)), 'register in sight');
  } },
  { name: 'round 38c · 12 · a reader has no Audit row', path: 'demo&reader&current', run: async ({ page, expect }) => {
    expect.equal(await page.locator('.board-nav .audit-row').count(), 0, 'no Audit row');
  } },
  { name: 'round 38c · 10 · a page with no approval on record has one primary, its next step', path: 'demo&current&fresh', viewports: ['1280', '390'], run: async ({ page, expect }) => {
    const primaries = await page.locator('.board button.primary:visible').allInnerTexts();
    expect.equal(JSON.stringify(primaries), JSON.stringify(['Record approval from your old app']), 'primaries');
  } },
  { name: 'round 38c · 14 · phone: a due-date row says “on time”', path: 'demo&report', viewports: ['390'], run: async ({ text, expect }) => {
    expect.match(await text('table.due-results tr:nth-child(2) td:nth-child(3)'), /^\d+ of \d+ on time$/, 'label inline');
  } },
];
