// Round 13 · live findings on the development site, 2026-11-22.
module.exports = [
  { name: 'round 13 · 2 · "Waiting on anyone" opens a page headed "Waiting on anyone · N", and no page stays picked', path: 'demo', viewports: ['1280', '390'], run: async ({ page, click, text, texts, expect }) => {
    await click('.board-nav .report-row');
    expect.equal(await text('.doc-wrap h1.title'), 'Waiting on anyone · 3', 'heading');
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
    expect.includes([await text('.status-main'), await page.locator('.status-more').getAttribute('title')].join(' · '), '“Raise the support fee to RM 75” names RM 75 but no changed sentence does, retitle it', 'status line (round 31: behind N more)');
    await click('.rail button:has-text("Reword")');
    await page.locator('.reword-confirm input.reword-title').fill('Support fee to RM 60, training at RM 200');
    await click('.reword-confirm button:has-text("Yes, reword")');
    expect.excludes([await text('.status-main'), await page.locator('.status-more').getAttribute('title')].join(' · '), 'retitle it', 'status line after the fix');
  } },
  // Live 2026-11-23: the report's Page column read "Expen / se policy" at desktop width.
  { name: 'round 13 · the report never breaks a word in the Page or Change column', path: 'demo', viewports: ['1280', '768'], run: async ({ page, click, expect }) => {
    await click('.board-nav .report-row');
    const split = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('table.report td:nth-child(-n+2)')];
      const broken = [];
      for (const td of cells) {
        const walker = document.createTreeWalker(td, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          for (const m of n.textContent.matchAll(/\S+/g)) {
            const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
            const lines = new Set([...r.getClientRects()].map((x) => Math.round(x.top)));
            if (lines.size > 1) broken.push(m[0]);
          }
        }
      }
      return broken;
    });
    expect.equal(split.join(', '), '', 'words broken across lines');
  } },
  // Live 2026-11-23: the report sat in the page column with the rail's column empty beside it, so "Raise the meal
  // allowance to RM 60" wrapped over five lines. The report has no rail; it takes that width.
  { name: 'round 13 · the report uses the width the rail leaves empty', path: 'demo', viewports: ['1280'], run: async ({ page, click, expect }) => {
    await click('.board-nav .report-row');
    const { table, board, nav } = await page.evaluate(() => ({ table: document.querySelector('table.report').getBoundingClientRect().width, board: document.querySelector('.board').getBoundingClientRect().width, nav: document.querySelector('.board-nav').getBoundingClientRect().width }));
    expect.atLeast(Math.round(table), Math.round(board - nav - 28 - 2), 'report table width');
  } },
];
