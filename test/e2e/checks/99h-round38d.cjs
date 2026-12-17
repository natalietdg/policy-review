// Round 38d (Policy): settings columns follow the width, an approver who edits no page keeps the cross-page cues,
// Audit has its own highlighted register-first view, and All open changes stays while something is scheduled.
const columns = (page) => page.locator('.settings-groups').evaluate((n) => getComputedStyle(n).gridTemplateColumns.split(' ').length);
const navRows = async (page) => (await page.locator('.board-nav .nav-row').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
module.exports = [
  { name: 'round 38d · 1 · Page settings: three columns at 1280', path: 'demo&settings', viewports: ['1280'], run: async ({ page, expect }) => {
    expect.equal(await columns(page), 3, 'columns');
  } },
  { name: 'round 38d · 1 · Page settings: two columns at 844, Control ID whole with Save beside it', path: 'demo&settings', viewports: ['844x390'], run: async ({ page, expect }) => {
    expect.equal(await columns(page), 2, 'columns');
    const box = await page.locator('.control-field').first().evaluate((n) => {
      const input = n.querySelector('input').getBoundingClientRect(), group = n.closest('.rail-block').getBoundingClientRect();
      const save = n.parentElement.querySelector('button').getBoundingClientRect();
      return { inside: input.right <= group.right && input.width >= 120, sameLine: Math.abs(save.top + save.height / 2 - (input.top + input.height / 2)) < 8 };
    });
    expect.true(box.inside, 'Control ID input inside its card');
    expect.true(box.sameLine, 'Save on the input’s line');
  } },
  { name: 'round 38d · 1 · Page settings: one column at 390', path: 'demo&settings', viewports: ['390'], run: async ({ page, expect }) => {
    expect.equal(await columns(page), 1, 'columns');
  } },
  { name: 'round 38d · 2 · an approver who edits no page keeps “waiting on you”, All open changes and the to-do line', path: 'demo&approver', viewports: ['1280', '390'], run: async ({ page, click, text, expect }) => {
    if (await page.locator('.board-nav .nav-toggle').isVisible()) await click('.board-nav .nav-toggle');
    const rows = await navRows(page);
    expect.true(rows.some((r) => r.startsWith('Leave policy') && r.includes('waiting on you')), `another page's row says waiting on you: ${rows}`);
    expect.true(rows.every((r) => !/in review|scheduled|overdue|of \d+ to read/.test(r)), `no editor counts: ${rows}`);
    expect.equal(await page.locator('.board-nav .audit-row').count(), 0, 'no Audit row');
    await click('.board-nav .report-row');
    expect.match(await text('.status-line .status-main'), /\S/, 'to-do line');
    expect.match(await text('.report-controls'), /Show (mine|everyone) · [1-9]/, 'changes waiting on the viewer listed');
  } },
  { name: 'round 38d · 2 · a pure reader has no editor counts, no All open changes and no Audit', path: 'demo&reader&current', viewports: ['1280', '390'], run: async ({ page, expect }) => {
    const rows = await navRows(page);
    expect.true(rows.every((r) => !/in review|scheduled|overdue|of \d+ to read|waiting on you/.test(r)), `rows: ${rows}`);
    expect.equal(await page.locator('.board-nav .report-row').count(), 0, 'no All open changes');
    expect.equal(await page.locator('.board-nav .audit-row').count(), 0, 'no Audit row');
  } },
  { name: 'round 38d · 3 · Audit highlights Audit, not All open changes', path: 'demo&current', run: async ({ page, click, expect }) => {
    await click('.board-nav .audit-row');
    expect.equal(await page.locator('.board-nav .audit-row.on').count(), 1, 'Audit on');
    expect.equal(await page.locator('.board-nav .report-row.on').count(), 0, 'All open changes not on');
    await click('.board-nav .report-row');
    expect.equal(await page.locator('.board-nav .report-row.on').count(), 1, 'All open changes on');
    expect.equal(await page.locator('.board-nav .audit-row.on').count(), 0, 'Audit not on');
  } },
  { name: 'round 38d · 4 · Audit leads with the register, All open changes leads with the list', path: 'demo&current', viewports: ['1280', '390'], run: async ({ page, click, text, expect }) => {
    await click('.board-nav .audit-row');
    expect.equal(await text('.report-view h1'), 'Audit register', 'heading');
    const registerFirst = await page.locator('.report-view').evaluate((v) => v.querySelector('.rail-block.register').compareDocumentPosition(v.querySelector('table.report')) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect.true(registerFirst, 'register above the list');
    await click('.board-nav .report-row');
    expect.match(await text('.report-view h1'), /^All open changes · \d+$/, 'heading');
  } },
  { name: 'round 38d · 5 · JUDGES 11: with only scheduled changes, All open changes · 0 opens Publishes soon', path: 'demo&scheduled&current', viewports: ['1280', '390'], run: async ({ page, click, expect }) => {
    if (await page.locator('.board-nav .nav-toggle').isVisible()) await click('.board-nav .nav-toggle');
    await click('.board-nav .report-row');
    expect.equal((await page.locator('.board-nav .report-row').innerText()).trim(), 'All open changes · 0', 'row');
    expect.match((await page.locator('.report-view h2', { hasText: 'Publishes soon' }).innerText()).trim(), /^Publishes soon · [1-9]\d*$/, 'calendar');
  } },
];
