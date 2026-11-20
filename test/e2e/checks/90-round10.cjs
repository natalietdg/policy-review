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
];
