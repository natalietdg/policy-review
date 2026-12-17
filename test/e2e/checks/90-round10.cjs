// Round 10 · outcome lens: the result reaches the person, and the board says where they stand before any queue.
const ALL = ['1280', '390'];
module.exports = [
  { name: 'round 10 · item 2 · Priya · the comment preview mentions each approver with the money line, message or not', path: 'demo&propose=4', viewports: ALL, run: async ({ page, expect }) => {
    await page.locator('.comment-details summary').click();
    const comment = (await page.locator('.comment-preview').innerText()).replace(/\s+/g, ' ');
    expect.match(comment, /^@\S/, 'opens with a mention');
    expect.includes(comment, 'RM 40 → RM 60 (+50%)', 'money line');
    expect.includes(comment, '· needs ', 'what is needed');
    expect.excludes(comment, 'not notified', 'nobody left out');
  } },
  { name: 'round 10 · item 5 · Sam · readers are told at publish by default, and the admin can opt out', path: 'demo&admin', viewports: ALL, run: async ({ page, expect }) => {
    const box = page.locator('.readers-at-publish input[type="checkbox"]');
    expect.includes(await page.locator('.readers-at-publish').innerText(), 'Tell Must read readers on the page when a version goes live', 'label');
    expect.true(await box.isChecked(), 'on by default');
    await box.uncheck(); expect.true(!(await box.isChecked()), 'can be turned off');
  } },
  { name: 'round 10 · item 3 · Dana · the board opens on where she stands, reader and approver, before the queue', path: 'demo&report', viewports: ALL, run: async ({ page, text, expect }) => {
    const line = await text('.status-main'); // round 38: one clause on the report; what waits on her is the Show mine filter
    expect.match(line, /^2 policies to read, (first due|overdue since)/, 'reader part');
    expect.match(await text('.report-controls'), /Show everyone · \d+/, 'approver part: the report opens on her rows');
    expect.excludes(line, 'waiting on you', 'a count without a noun');
    const y = await page.evaluate(() => ({ s: document.querySelector('.status-line').getBoundingClientRect().top, b: document.querySelector('.board').getBoundingClientRect().top }));
    expect.true(y.s < y.b, `status line above the board ${JSON.stringify(y)}`);
  } },
  { name: 'round 10 · item 3 · Sam · a reader sees only what he has to read', path: 'demo&report&reader', viewports: ALL, run: async ({ text, expect }) => {
    const line = await text('.status-line');
    expect.match(line, /^2 policies to read/, 'reader part'); expect.excludes(line, 'to approve', 'no approver part');
  } },
  { name: 'round 10 · item 3 · Priya · an owner sees when her change goes live and what it needs', path: 'demo&mine', viewports: ALL, run: async ({ page, text, click, expect }) => {
    // Round 38: the owner's line is her change's own card; the report lists it as hers.
    expect.match(await text('.rail-block.status'), /Effective\s*\d{1,2} [A-Z][a-z]{2} \d{4}/, 'effective date with its year');
    await click('.board-nav .report-row');
    expect.includes(await text('table.report'), '· yours', 'her change on the report');
  } },
  { name: 'round 10 · item 3 · reading the version updates the line', path: 'demo&current', run: async ({ page, click, text, expect }) => {
    expect.equal(await page.locator('.status-line').count(), 0, 'no to-do line on Current (round 38)');
    await click('button:has-text("I’ve read version 7")');
    await click('.board-nav .report-row');
    expect.match(await text('.status-line'), /^1 policy to read/, 'after');
  } },
];
