// Round 23 (Policy): the demo's other pages carry their own facts, many-page downloads survive a page that fails,
// the popup keeps the proof of a read, one settings page and one date format, and a phone folds the page list.
const navRow = (page, title) => page.locator('.nav-row', { hasText: title }).first();
const DATE = /\b\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept?|Oct|Nov|Dec) \d{4}\b/;

module.exports = [
  { name: 'round 23 · 12 · the demo Travel policy has its own Must read, no Jira keys and no page 1 chain', path: 'demo&report', viewports: ['1280', '390'], run: async ({ page, text, click, expect, demoDay }) => {
    await click('.status-line .status-read');
    expect.includes(await text('.doc-title'), 'Travel policy', 'the status link opened Travel');
    const rail = await text('.rail');
    expect.excludes(rail, 'PAY-512', 'no page 1 Jira keys');
    expect.excludes(rail, 'PAY-530', 'no page 1 Jira keys');
    expect.true(!/chain verified/i.test(rail), `no page 1 chain line: ${rail.slice(0, 200)}`);
    expect.true(!/must read\s*0\b/i.test(rail), `Must read is not 0: ${rail.slice(0, 300)}`);
    expect.includes(await text('.topbar'), `must read version 1 by ${demoDay('2026-12-01')}`, 'the date the left list says');
  } },
  { name: 'round 23 · 12 · back on page 1 the chain line returns', path: 'demo', run: async ({ page, text, expect }) => {
    await navRow(page, 'Travel policy').click(); await page.waitForTimeout(200);
    await navRow(page, 'Service fee schedule').click(); await page.waitForTimeout(200);
    await page.locator('.modes .tab:text-is("Current")').click(); await page.waitForTimeout(200);
    await page.locator('.version-details > summary').click(); await page.waitForTimeout(100); 
    expect.match(await text('.rail'), /chain verified/i, 'page 1 chain');
  } },
  { name: 'round 23 · 13 · no link on the board points at the panel host', path: 'demo&report', viewports: ['1280', '390'], run: async ({ page, expect }) => {
    expect.equal(await page.locator('a[href^="/wiki"]').count(), 0, 'relative /wiki links');
  } },
  { name: 'round 23 · 15 · All pages names a page it could not read and still downloads', path: 'demo&settings&unreadable', run: async ({ page, download, toast, expect }) => {
    const { body } = await download('.rail-block.register button:has-text("Download the register (CSV)")');
    expect.match(body, /"page not read","Leave policy"/, 'a row for the page');
    expect.includes(body, '"Travel policy"', 'the pages after it are still read');
    expect.includes(await toast(), '1 page not read: Leave policy', 'done line');
    expect.equal(await page.locator('.download-progress').count(), 0, 'progress line cleared');
  } },
  { name: 'round 23 · 15 · the evidence pack counts a page it could not read on its cover', path: 'demo&settings&unreadable', run: async ({ download, expect }) => {
    const { body } = await download('.rail-block.register button:has-text("Download evidence pack")');
    expect.includes(body.split('\n')[0], '1 page not read', 'cover');
    expect.match(body, /"page not read","Leave policy"/, 'row');
  } },
  { name: 'round 23 · 18 + 19 · the popup keeps "You read" in the frame, and after a reload', path: 'demo&view=popup', viewports: ['popup'], run: async ({ page, expect }) => {
    await page.getByRole('button', { name: /I’ve read version 7/ }).first().click(); await page.waitForTimeout(250);
    const line = page.locator('.read-line');
    expect.equal(await line.count(), 1, 'the ✓ line is kept');
    expect.match(await line.innerText(), /^✓ You read version 7 on /, 'what it says');
    expect.atMost((await line.boundingBox()).y + (await line.boundingBox()).height, 112, 'inside the 112px frame');
    await page.reload(); await page.waitForTimeout(350);
    expect.equal(await page.locator('.read-line').count(), 1, 'still read after reload');
  } },
  // Round 38c: Save shows only once Replace opens a box, so "Saved." and the nothing-typed note never meet.
  { name: 'round 23 · 20 · Save with nothing typed says so', path: 'demo&admin', viewports: ['1280', '390'], run: async ({ page, text, click, expect }) => {
    expect.equal(await page.locator('button:text-is("Save channels"):visible').count(), 0, 'no Save while every channel is connected');
    await click('.channels-admin .channel-row button:has-text("Replace")');
    await click('button:text-is("Save channels")');
    expect.includes(await text('.channels-admin'), 'Type a webhook or secret to save.', 'note');
    expect.excludes(await text('.channels-admin'), 'Saved.', 'no false saved');
    await page.locator('.channels-admin input').first().fill('https://hooks.slack.com/services/T/B/x');
    await click('button:text-is("Save channels")');
    expect.includes(await text('.channels-admin'), 'Saved.', 'saves once typed');
    expect.excludes(await text('.channels-admin'), 'Type a webhook or secret to save.', 'never both');
    expect.equal(await page.locator('button:text-is("Save channels"):visible').count(), 0, 'Save folds away again');
  } },
  { name: 'round 23 · 21 + 24 · demo settings has the live sections, each under one heading, one Save style', path: 'demo&admin', viewports: ['1280', '390'], run: async ({ page, texts, expect }) => {
    expect.equal((await texts('h2')).join(' | '), 'Channels | Default approvers | Signing codes | Sample page', 'sections');
    expect.equal(await page.locator('.rail-block .label').count(), 0, 'no second heading inside a box');
    // Round 38c: pages exist, so nothing here is primary; Create a sample page leads only on first run.
    expect.equal(await page.locator('button.primary').count(), 0, 'no primary once pages exist');
  } },
  { name: 'round 23 · 24 · "Add an approver" sits at the left, under its list', path: 'demo&admin', viewports: ['1280'], run: async ({ page, expect }) => {
    const box = await page.locator('.site-usual').boundingBox();
    const add = await page.locator('.site-usual button:has-text("Add an approver")').boundingBox();
    expect.atMost(add.x - box.x, 40, 'left edge');
  } },
  { name: 'round 23 · 21 · the demo sample button says it is a demo', path: 'demo&admin', run: async ({ page, click, expect }) => {
    await click('button:has-text("Create a sample page")');
    expect.true(await page.getByText('Demo · no page was created').isVisible(), 'demo note');
  } },
  { name: 'round 23 · 22 · picking a person shows their signing state before Reset', path: 'demo&admin', viewports: ['1280', '390'], run: async ({ page, text, click, expect, demoDay }) => {
    await click('.signing-admin button:has-text("Pick a person")');
    await page.locator('.signing-admin input[placeholder="Name"]').fill('Mei');
    await click('.signing-admin .results button:has-text("Mei Tan")');
    expect.includes(await text('.signing-admin'), `Mei Tan · set up · expires ${demoDay('2027-03-31')}`, 'state and expiry');
    await page.locator('.signing-admin input[placeholder="Name"]').fill('Lim');
    await click('.signing-admin .results button:has-text("Lim Wei")');
    expect.includes(await text('.signing-admin'), 'Lim Wei · not set up', 'not set up');
  } },
  { name: 'round 23 · 23 · one date format across nav, top bar and popup', path: 'demo', viewports: ['1280'], run: async ({ page, text, expect, base, demoDay }) => {
    expect.true((await text('.nav-row:has-text("Travel policy")')).endsWith(`by ${demoDay('2026-12-01')}`), 'nav');
    expect.match(await text('.rail'), DATE, 'rail uses the format');
    expect.true(!/\b(January|February|March|April|June|July|August|September|October|November|December) \d{1,2}, \d{4}/.test(await text('.board')), 'no month-first dates on the board');
    await page.goto(`${base}?demo&view=popup`); await page.waitForTimeout(300);
    expect.includes(await text('.must-read-line'), `Read by ${demoDay('2027-05-01')}`, 'popup');
  } },
  { name: 'round 23 · 25 · a phone folds the page list to the open page', path: 'demo', viewports: ['390'], run: async ({ page, click, expect }) => {
    const visibleRows = async () => page.locator('.nav-row:not(.report-row):not(.audit-row):visible').count();
    // Round 38e: the open page and every page waiting on you stay; Travel policy folds away.
    expect.equal(await visibleRows(), 2, 'folded');
    expect.equal(await page.locator('.nav-row:has-text("Travel policy"):visible').count(), 0, 'Travel policy folded');
    await click('button:has-text("Show all 3 pages")');
    expect.equal(await visibleRows(), 3, 'unfolded');
    await navRow(page, 'Leave policy').click(); await page.waitForTimeout(200);
    expect.equal(await visibleRows(), 2, 'folds again after picking');
  } },
  { name: 'round 23 · 25 · a wide screen keeps the whole list and no toggle', path: 'demo', viewports: ['1280', '768'], run: async ({ page, expect }) => {
    expect.equal(await page.locator('.nav-row:not(.report-row):not(.audit-row):visible').count(), 3, 'all rows');
    expect.equal(await page.locator('.nav-toggle:visible').count(), 0, 'no toggle');
  } },
];
