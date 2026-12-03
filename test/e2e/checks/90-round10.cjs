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
  { name: 'round 10 · item 3 · Dana · the board opens on where she stands, reader and approver, before the queue', path: 'demo', viewports: ALL, run: async ({ page, text, expect }) => {
    const line = [await text('.status-main'), await page.locator('.status-more').getAttribute('title')].join(' · '); // round 31: one clause, the rest behind N more
    expect.match(line, /^2 policies to read, (first due|overdue since)/, 'reader part');
    expect.match(line, / · \d+ changes? to approve, (oldest \d+ days?|since today)/, 'approver part');
    expect.excludes(line, 'waiting on you', 'a count without a noun');
    const y = await page.evaluate(() => ({ s: document.querySelector('.status-line').getBoundingClientRect().top, b: document.querySelector('.board').getBoundingClientRect().top }));
    expect.true(y.s < y.b, `status line above the board ${JSON.stringify(y)}`);
  } },
  { name: 'round 10 · item 3 · Sam · a reader sees only what he has to read', path: 'demo&reader', viewports: ALL, run: async ({ text, expect }) => {
    const line = await text('.status-line');
    expect.match(line, /^2 policies to read/, 'reader part'); expect.excludes(line, 'to approve', 'no approver part');
  } },
  { name: 'round 10 · item 3 · Priya · an owner sees when her change goes live and what it needs', path: 'demo&mine', viewports: ALL, run: async ({ page, text, expect }) => {
    const line = [await text('.status-main'), await page.locator('.status-more').getAttribute('title')].join(' · '); // round 31: one clause, the rest behind N more
    expect.match(line, /“[^”]+” (needs [A-Z]|live on \d{1,2} [A-Z][a-z]{2} \d{4}|is ready to publish|has an objection|needs your approval|can’t publish while you approve it|names you as an approver beside others, replace yourself)/, 'owner part');
    if (/needs [A-Z]/.test(line) && / · effective /.test(line)) expect.match(line, / · effective \d{1,2} [A-Z][a-z]{2} \d{4}/, 'effective date with its year');
    expect.excludes(line, 'approvals to go', 'not live before approval');
  } },
  { name: 'round 10 · item 3 · reading the version updates the line', path: 'demo&current', run: async ({ page, click, text, expect }) => {
    expect.match(await text('.status-line'), /^2 policies to read/, 'before');
    await click('button:has-text("I’ve read version 7")');
    expect.match(await text('.status-line'), /^1 policy to read/, 'after');
  } },
];
