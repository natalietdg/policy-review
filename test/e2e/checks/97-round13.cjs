// Round 13 · live findings on the development site, 2026-11-22.
module.exports = [
  { name: 'round 13 · 2 · "Waiting on someone" opens a page headed "Waiting on someone", and no page stays picked', path: 'demo', viewports: ['1280', '390'], run: async ({ page, click, text, texts, expect }) => {
    await click('.board-nav .report-row');
    expect.equal(await text('.doc-wrap h1.title'), 'Waiting on someone', 'heading');
    expect.equal(await page.locator('.board-nav .nav-row.on:not(.report-row)').count(), 0, 'page rows still picked');
    expect.equal(await page.locator('.board-nav .report-row.on').count(), 1, 'report row picked');
    // The filter is still one press away, and says so.
    expect.includes((await texts('.doc-wrap button')).join(' | '), 'Show mine', 'filter link');
  } },
  { name: 'round 13 · 2 · picking a page after the report moves the highlight back to that page', path: 'demo', run: async ({ page, click, expect }) => {
    await click('.board-nav .report-row');
    await click('.board-nav .nav-row:not(.report-row)');
    expect.equal(await page.locator('.board-nav .report-row.on').count(), 0, 'report row picked');
    expect.equal(await page.locator('.board-nav .nav-row.on').count(), 1, 'one page picked');
  } },
  { name: 'round 13 · 3 · a stale title shows on the proposer\'s status line as their action', path: 'demo&mine', viewports: ['1280', '390'], run: async ({ page, click, text, expect }) => {
    await click('.rail button:has-text("Reword")');
    await page.locator('.reword-confirm input.reword-title').fill('Raise the support fee to RM 75');
    await click('.reword-confirm button:has-text("Yes, reword")');
    expect.includes(await text('.status-line'), '“Raise the support fee to RM 75” names RM 75 but no changed sentence does, retitle it', 'status line');
    await click('.rail button:has-text("Reword")');
    await page.locator('.reword-confirm input.reword-title').fill('Support fee to RM 60, training at RM 200');
    await click('.reword-confirm button:has-text("Yes, reword")');
    expect.excludes(await text('.status-line'), 'retitle it', 'status line after the fix');
  } },
];
