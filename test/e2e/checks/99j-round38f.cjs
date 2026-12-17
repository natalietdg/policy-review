// Round 38f (Policy): an approval from Slack reads as reviewed, a non-editor is never offered Publish, the fee demo
// draft stays on its own page, ?report lands on the report for an approver, and the popup link is brand coloured.
module.exports = [
  { name: 'round 38f · 1 · an approval with no ticks on record shows as reviewed, not 0 of N', path: 'demo&approver&page=2&change=2-1', viewports: ['1280', '390'], run: async ({ page, text, expect }) => {
    expect.equal(await text('.strip-count'), '1 of 1 sentence', 'strip');
    expect.equal(await page.locator('.verdict-actions').count(), 0, 'verdict buttons');
    expect.match(await text('.my-verdict'), /^✓ Looks right/, 'my verdict');
  } },
  { name: 'round 38f · 2 · a non-editor who cancels a publish reads who publishes, with no Publish button', path: 'demo&approver&page=1&change=1-5', viewports: ['1280', '390'], run: async ({ page, toast, expect }) => {
    await page.locator('.link', { hasText: /^Cancel the .* publish$/ }).first().click();
    await page.fill('.reason-input', 'Wrong date');
    await page.locator('.link', { hasText: 'Yes, cancel' }).click();
    await page.waitForTimeout(200);
    expect.includes(await toast(), 'someone who can edit the page publishes it', 'toast');
    expect.excludes(await toast(), 'press Publish', 'toast');
    expect.equal(await page.locator('button', { hasText: /^Publish/ }).count(), 0, 'Publish buttons');
    expect.equal(await page.getByText('Ready · someone who can edit the page publishes it').count(), 1, 'ready line');
  } },
  { name: 'round 38f · 3 · Travel policy has no fee draft to propose', path: 'demo&page=3', viewports: ['1280'], run: async ({ page, expect }) => {
    expect.equal(await page.getByText(/Propose your edits/).count(), 0, 'Propose your edits');
  } },
  { name: 'round 38f · 3 · rewording the leave change does not pull in the fee draft', path: 'demo&page=2&change=2-2', viewports: ['1280'], run: async ({ page, text, expect }) => {
    const before = await page.locator('.changed').allInnerTexts();
    await page.locator('button', { hasText: /^Reword/ }).first().click();
    await page.locator('.link', { hasText: 'Yes, reword' }).click();
    await page.waitForTimeout(200);
    const after = await page.locator('.changed').allInnerTexts();
    expect.true(after.every((t) => !/support fee|Training sessions/.test(t)), `sentences after reword: ${after}`);
    expect.equal(after.length, before.length, 'sentence count');
    expect.includes(await text('.rail'), 'No unpublished changes to reword from.', 'reword answer');
  } },
  { name: 'round 38f · 3 · a non-editing approver is never told their draft differs', path: 'demo&approver&page=1&change=1-6', viewports: ['1280'], run: async ({ page, expect }) => {
    expect.equal(await page.getByText(/Your draft still says/).count(), 0, 'draft drift line');
  } },
  { name: 'round 38f · 4 · ?report opens the report for a non-editing approver', path: 'demo&approver&report', viewports: ['1280', '390'], run: async ({ text, expect }) => {
    expect.match(await text('h1.title'), /^All open changes/, 'title');
  } },
  { name: 'round 38f · 9 · the popup’s sentences-changed link is brand coloured, not underlined', path: 'demo&view=popup', viewports: ['popup'], run: async ({ page, expect }) => {
    const link = page.locator('body.popup a', { hasText: /changed$/ }).first();
    const [colour, line] = await link.evaluate((e) => [getComputedStyle(e).color, getComputedStyle(e).textDecorationLine]);
    const brand = await page.evaluate(() => { const probe = document.createElement('span'); probe.style.color = 'var(--brand)'; document.body.append(probe); const c = getComputedStyle(probe).color; probe.remove(); return c; });
    expect.equal(colour, brand, 'link colour');
    expect.equal(line, 'none', 'underline');
  } },
];
