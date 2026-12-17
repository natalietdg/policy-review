// Round 38e (Policy): the non-editing approver lands on and keeps sight of the page waiting on them, sees no editor
// warnings or reword demo, See it lists what it promised, no empty Show mine toggle, and editor nav rows stay one line.
const visibleRows = async (page) => (await page.locator('.board-nav .nav-row').evaluateAll((rows) => rows.filter((r) => r.offsetParent).map((r) => r.innerText))).map((t) => t.replace(/\s+/g, ' ').trim());
module.exports = [
  { name: 'round 38e · 1 · phone: the page waiting on a non-editing approver shows without unfolding', path: 'demo&approver&page=1', viewports: ['390'], run: async ({ page, expect }) => {
    const rows = await visibleRows(page);
    expect.true(rows.some((r) => r.startsWith('Leave policy') && r.includes('waiting on you')), `Leave policy row in sight: ${rows}`);
  } },
  { name: 'round 38e · 2 · See it lands on a register that names the version published outside and the edited note', path: 'demo&current&outside&receiptsedited', viewports: ['1280', '390'], run: async ({ page, click, texts, expect }) => {
    await click('.integrity .link');
    const flags = await texts('.rail-block.register .register-flag');
    expect.true(flags.some((t) => /version 6 published in Confluence without approval · by Sam Lee/.test(t)), `outside version line: ${flags}`);
    expect.true(flags.some((t) => /approval note for change 1-2 edited outside the app/.test(t)), `edited note line: ${flags}`);
  } },
  { name: 'round 38e · 3 · a non-editing approver sees no Can’t publish line on Dana’s change', path: 'demo&approver&page=2&change=2-2', viewports: ['1280', '390'], run: async ({ page, expect }) => {
    expect.equal(await page.locator('.cannot').count(), 0, 'Can’t publish lines');
  } },
  { name: 'round 38e · 3 · the author still sees Can’t publish on her own change', path: 'demo&page=2&change=2-2', viewports: ['1280'], run: async ({ text, expect }) => {
    expect.match(await text('.cannot'), /^Can’t publish · you are an approver on it/, 'Can’t publish line');
  } },
  { name: 'round 38e · 4 · a non-editing approver gets no Try a reword', path: 'demo&approver&page=2&change=2-1', viewports: ['1280'], run: async ({ page, expect }) => {
    expect.equal(await page.locator('.reword-note .link', { hasText: 'Try a reword' }).count(), 0, 'Try a reword links');
  } },
  { name: 'round 38e · 5 · a non-editing approver opens on the page that waits on them, with its primary button', path: 'demo&approver', viewports: ['1280', '390'], run: async ({ page, text, expect }) => {
    expect.match(await text('.board-nav .nav-row.on'), /^Leave policy/, 'open page');
    expect.equal(await page.locator('.button.primary:visible').count(), 1, 'one primary button');
  } },
  { name: 'round 38e · 6 · with nothing of the viewer’s, the report has no Show mine toggle', path: 'demo&scheduled&report', viewports: ['1280', '390'], run: async ({ text, expect }) => {
    expect.excludes(await text('.report-controls'), 'Show mine', 'report controls');
  } },
  { name: 'round 38e · 10 · editor nav rows say waiting on you instead of in review, on one line at 1280', path: 'demo', viewports: ['1280'], run: async ({ page, expect }) => {
    const rows = await visibleRows(page);
    expect.true(rows.filter((r) => r.includes('waiting on you')).every((r) => !r.includes('in review')), `rows: ${rows}`);
    const twoLine = await page.locator('.board-nav .nav-row .small').evaluateAll((smalls) => smalls.filter((s) => s.getBoundingClientRect().height > 24 && (s.textContent ?? '').split(' · ').length < 3).map((s) => s.textContent)); // two facts fit one line; a third (overdue, after 09:00 UTC in the demo) may wrap
    expect.equal(twoLine.length, 0, `wrapped cues: ${twoLine}`);
  } },
];
