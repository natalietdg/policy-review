// Round 38g (Policy): a stopped publish can be published again, cancelled or caught up; an approval with no ticks
// reads as ticked on the sentence; the demo's Change keeps a retired approval in History; Esc returns focus to the sentence.
const focused = (page) => page.evaluate(() => { const e = document.activeElement; return e ? `${e.closest('[id]')?.id ?? ''}|${(e.textContent ?? '').trim()}` : ''; });
module.exports = [
  { name: 'round 38g · 1 · a stopped publish offers Publish and a cancel link to an editor', path: 'demo&stopped', viewports: ['1280', '390'], run: async ({ page, text, expect }) => {
    expect.match(await text('.rail-block.status'), /publish stopped/i, 'stopped lozenge');
    expect.equal(await page.locator('.rail .primary:visible').count(), 1, 'one primary button');
    expect.match(await page.locator('.rail .primary:visible').innerText(), /^Publish on /, 'Publish is the primary');
    expect.equal(await page.locator('.rail button:visible', { hasText: /^Reword/ }).count(), 1, 'Reword still offered');
    expect.equal(await page.locator('.rail button:visible:text-is("Cancel the stopped publish")').count(), 1, 'cancel link');
  } },
  { name: 'round 38g · 1 · cancelling a stopped publish leaves it ready, with the reason kept', path: 'demo&stopped', run: async ({ page, text, click, toast, expect }) => {
    await click('.rail button:text-is("Cancel the stopped publish")');
    await page.locator('.rail input.reason-input:visible').fill('Try again next week');
    await click('.rail button:has-text("Yes, cancel")');
    expect.match(await toast(), /Stopped publish cancelled · approvals stand/, 'done line');
    const status = await text('.rail-block.status');
    expect.match(status, /ready to publish/i, 'ready lozenge');
    expect.includes(status, 'Try again next week', 'cancel reason kept');
    expect.equal(await page.locator('.rail button:visible', { hasText: /^Publish/ }).count(), 1, 'Publish offered');
  } },
  { name: 'round 38g · 1 · publishing a stopped publish again schedules it and keeps the stop on the record', path: 'demo&stopped', run: async ({ page, text, expect }) => {
    await page.locator('.rail button', { hasText: /^Publish on / }).click();
    await page.waitForTimeout(200);
    const status = await text('.rail-block.status');
    expect.match(status, /^Publishes /i, 'scheduled again');
    expect.excludes(status, 'Publish stopped', 'no longer stopped');
    expect.match(status, /publish stopped: .* · scheduled again/, 'the stop kept as cancelled');
  } },
  { name: 'round 38g · 1 · a stopped publish tells a non-editor who publishes it', path: 'demo&stopped&reader', viewports: ['1280', '390'], run: async ({ page, expect }) => {
    expect.equal(await page.getByText('Ready · someone who can edit the page publishes it').count(), 1, 'ready line');
    expect.equal(await page.locator('.rail button:visible', { hasText: /^Publish/ }).count(), 0, 'no Publish');
    expect.equal(await page.locator('.rail .primary:visible').count(), 1, 'one primary button');
    expect.match(await page.locator('.rail .primary:visible').innerText(), /^Reword/, 'Reword is the primary');
  } },
  { name: 'round 38g · 2 · a stopped publish behind the page catches up, then offers Publish', path: 'demo&stopped&behind', run: async ({ page, click, toast, expect }) => {
    expect.equal(await page.locator('.rail button:visible', { hasText: /^Publish/ }).count(), 0, 'no Publish while behind');
    await click('.rail button:has-text("Catch up to version")');
    expect.match(await toast(), /^✓ Caught up to version \d+ · approvals kept/, 'done line');
    expect.equal(await page.locator('.rail button:visible', { hasText: /^Catch up/ }).count(), 0, 'Catch up gone');
    expect.equal(await page.locator('.rail button:visible', { hasText: /^Publish on / }).count(), 1, 'Publish offered');
  } },
  { name: 'round 38g · 4 · an approval with no ticks shows on the sentence as answered', path: 'demo&page=2&change=2-1', viewports: ['1280', '390'], run: async ({ text, expect }) => {
    expect.match(await text('.rail'), /Approvals · 1 of 3/, 'CFO approved');
    expect.match(await text('#change-0 details.verdicts summary'), /^CFO has answered/, 'sentence line');
  } },
  { name: 'round 38g · 5 · unticking in the demo keeps the retired approval in History', path: 'demo&approver&page=2&change=2-1', run: async ({ page, click, toast, expect }) => {
    const before = await page.locator('.rail details summary', { hasText: /^History · / }).innerText();
    await click('#change-0 .my-verdict button:text-is("Change")');
    expect.match(await toast(), /approval is taken back/, 'done line');
    const fold = page.locator('.rail details', { has: page.locator('summary', { hasText: /^History · / }) });
    expect.equal(await fold.locator('summary').innerText(), before, 'same number of steps');
    await fold.locator('summary').click();
    expect.includes(await fold.innerText(), 'withdrawn when a sentence was unticked', 'retired approval');
  } },
  { name: 'round 38g · 9 · Esc closes a sentence form and focus returns to that sentence', path: 'demo&approver&page=2&change=2-2', run: async ({ page, expect }) => {
    for (const key of ['s', 'Escape']) { await page.keyboard.press(key); await page.waitForTimeout(150); }
    expect.equal(await focused(page), 'change-0|Looks right', 'after Esc');
    await page.keyboard.press('y'); await page.waitForTimeout(250);
    const at = await focused(page);
    expect.match(at, /^change-\d+\|/, `after y focus stays on a sentence, got ${at}`);
    expect.excludes(at, 'History', 'not on History');
  } },
];
