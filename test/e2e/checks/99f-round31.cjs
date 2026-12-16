// Round 31 (Policy): the demo reaches Publish with dates from today, owner tools live in Page settings, the reword
// shows on the sentence, one clause in the status line, one primary per screen, and the smaller fixes QA measured.
const today = () => new Date().toISOString().slice(0, 10);
const isoOf = (shown) => new Date(`${shown} UTC`).toISOString().slice(0, 10);
const DATE = /\d{1,2} [A-Z][a-z]{2} \d{4}/;

module.exports = [
  { name: 'round 31 · P1 · demo dates are seeded from today: the default change is effective in the future', path: 'demo', viewports: ['1280', '390'], run: async ({ page, text, expect }) => {
    const note = await page.locator('.doc-note', { hasText: 'if approved' }).first().innerText();
    const shown = note.match(DATE)?.[0];
    expect.true(Boolean(shown) && isoOf(shown) > today(), `effective date ${shown} is after today`);
    expect.excludes(await text('.status-line'), 'overdue', 'nothing is overdue on arrival');
  } },
  { name: 'round 31 · P1 · the viewer is the last approver: Looks right, Approve, then Publish', path: 'demo', viewports: ['1280', '390'], run: async ({ page, text, toast, expect }) => {
    expect.includes(await text('.summary-line'), 'you are the last approver', 'money line');
    await page.locator('#change-1 button:text-is("Looks right")').first().click(); await page.waitForTimeout(200);
    await page.locator('button:text-is("Approve this wording")').first().click(); await page.waitForTimeout(250);
    expect.includes(await toast(), 'approved by everyone · Publish on', 'done line');
    expect.true(await page.locator('.rail button.primary', { hasText: /^Publish on / }).isVisible(), 'a Publish button');
    expect.includes(await text('.summary-line'), '3 of 3 approved', 'the count stays after approving');
  } },
  { name: 'round 31 · P5 · Current keeps the version, the read and Jira; the owner blocks are in Page settings', path: 'demo&current', viewports: ['1280', '390'], run: async ({ page, click, expect }) => {
    for (const sel of ['.rail-block.register', '.rail-block.usual', '.rail-block.signing']) expect.equal(await page.locator(`.rail ${sel}`).count(), 0, `${sel} off Current`);
    const railHeight = await page.locator('.rail').evaluate((n) => n.getBoundingClientRect().height);
    expect.atMost(railHeight, 1100, 'Current rail height (2156px before)');
    await click('.modes .tab:text-is("Page settings")');
    for (const sel of ['.rail-block.audit', '.rail-block.usual', '.rail-block.signing']) expect.equal(await page.locator(`.rail ${sel}`).count(), 1, `${sel} in Page settings`); // round 38: the register's downloads moved to the report
    expect.true(await page.locator('.rail summary', { hasText: 'Slack pairing' }).count() === 1, 'Slack pairing in Page settings');
  } },
  { name: 'round 31 · P6 · one primary on Current: “I’ve read version 7” while it is owed', path: 'demo&current', run: async ({ page, expect }) => {
    const primaries = await page.locator('.board button.primary:visible').allInnerTexts();
    expect.equal(primaries.length, 1, `primaries: ${primaries.join(' | ')}`);
    expect.includes(primaries[0], 'I’ve read version 7', 'the read is the primary');
  } },
  { name: 'round 31 · P6 · “Still correct” is a default button at its natural width', path: 'demo&settings', run: async ({ page, expect }) => {
    const b = page.locator('button:text-is("Still correct")').first();
    expect.true(!(await b.getAttribute('class')).includes('primary'), 'not primary');
    expect.atMost(await b.evaluate((n) => n.getBoundingClientRect().width), 200, 'natural width');
  } },
  // Round 38 · P4: the to-do line is on the report only, one clause with one count; no "· N more".
  { name: 'round 31 · P6 · the status line is one clause with one count, on the report only', path: 'demo', viewports: ['1280', '390'], run: async ({ page, text, click, vp, expect }) => {
    expect.equal(await page.locator('.status-line').count(), 0, 'no to-do line on a change');
    await click('.board-nav .report-row');
    if (vp === '1280') expect.atMost(await page.locator('.status-line').evaluate((n) => n.getBoundingClientRect().height), 32, 'one line tall');
    expect.match(await text('.status-line .status-main'), /^\d+ polic(y|ies) to read/, 'one clause');
    expect.equal(await page.locator('.status-line .status-more').count(), 0, 'no second count');
  } },
  { name: 'round 31 · P6 · “Try a reword” puts the stale approvals on the sentence and the count drops', path: 'demo', viewports: ['1280', '390'], run: async ({ page, text, click, toast, expect }) => {
    expect.includes(await text('.summary-line'), 'you are the last approver', 'before');
    await click('#change-0 button:text-is("Try a reword")');
    expect.includes(await toast(), 'Reworded · 2 approvals back to waiting', 'done line');
    expect.match(await text('#change-0 .reword-note'), /Lim Wei and Mei Tan approved the earlier wording · it no longer counts/, 'on the sentence');
    expect.includes(await text('.summary-line'), '0 of 3 approved', 'count');
    await click('#change-0 button:text-is("Undo the reword")');
    expect.includes(await text('.summary-line'), 'you are the last approver', 'undone');
  } },
  { name: 'round 31 · P6 · the proposer sees whose approval went stale on the reworded sentence', path: 'demo&mine', run: async ({ text, expect }) => {
    expect.match(await text('.reword-note'), /Lim Wei approved the earlier wording · it no longer counts · reworded/, 'on the sentence');
  } },
  { name: 'round 31 · P6 · Approvals: one evidence row, Replace behind ⋯, no Print link', path: 'demo&mine', run: async ({ page, click, expect }) => {
    expect.equal(await page.locator('.evidence-row').count(), 1, 'one row');
    expect.equal(await page.locator('text=Print for approvers').count(), 0, 'Print cut');
    expect.equal(await page.locator('.rail button:visible', { hasText: /^Replace / }).count(), 0, 'Replace folded');
    await click('summary[aria-label="More for Lim Wei"]');
    expect.equal(await page.locator('.rail button:visible', { hasText: 'Replace Lim Wei' }).count(), 1, 'Replace in ⋯');
  } },
  { name: 'round 31 · P6 · still reading: “Tick 1 more sentence · Show it”, not a disabled button', path: 'demo', viewports: ['1280', '390'], run: async ({ page, text, expect }) => {
    expect.equal(await page.locator('.rail button:disabled', { hasText: 'to go' }).count(), 0, 'no disabled Approve');
    expect.includes(await text('.to-go'), 'Review the next sentence · 1 left', 'what is left');
    expect.includes(await text('.open-question'), 'CFO asked Priya: “Does RM 60 include GST?” · not answered yet', 'whose question');
  } },
  { name: 'round 31 · P6 · phone: the next step is docked from the first look', path: 'demo', viewports: ['390'], run: async ({ page, expect }) => {
    const dock = page.locator('.approve-dock');
    expect.equal(await dock.count(), 1, 'docked');
    const box = await dock.evaluate((n) => n.getBoundingClientRect().bottom);
    expect.atMost(Math.abs(box - 844), 2, 'at the screen bottom');
  } },
  { name: 'round 31 · design · no WAITING ON row, no Publish block until it can be pressed', path: 'demo', run: async ({ page, expect }) => {
    expect.equal(await page.locator('.rail .rows', { hasText: 'Waiting on' }).count(), 0, 'no row');
    expect.equal(await page.locator('.rail .label:text-is("Publish")').count(), 0, 'no Publish block');
  } },
  { name: 'round 31 · design · WAITING is blue and the money line is not maroon in dark', path: 'demo&mine', themes: ['dark'], run: async ({ page, expect }) => {
    expect.true(await page.locator('.lozenge.lz-next', { hasText: 'Waiting' }).count() > 0, 'lz-next');
    expect.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(29, 33, 37)', 'ADS dark surface');
  } },
  { name: 'round 31 · design #9 · the proposal card’s WAITING lozenge is blue, never discovery purple', path: 'demo', themes: ['light', 'dark'], run: async ({ page, expect }) => {
    const card = page.locator('.card-head .lozenge', { hasText: /^Waiting$/ });
    expect.true(await card.count() > 0, 'a waiting proposal card');
    expect.equal(await page.locator('.lozenge.lz-open', { hasText: /^Waiting$/ }).count(), 0, 'no purple Waiting anywhere');
    // The token resolved through a probe element, so the check holds in every theme.
    const progressBg = await page.evaluate(() => { const probe = document.body.appendChild(document.createElement('span')); probe.style.background = 'var(--progress-bg)'; const c = getComputedStyle(probe).backgroundColor; probe.remove(); return c; });
    expect.equal(await card.first().evaluate((n) => getComputedStyle(n).backgroundColor), progressBg, 'card lozenge uses --progress-bg');
  } },
  { name: 'round 31 · design · select and date fields are 32px', path: 'demo&settings', run: async ({ page, expect }) => {
    const h = await page.locator('.rail input[type=date], .rail select').first().evaluate((n) => n.getBoundingClientRect().height);
    expect.equal(Math.round(h), 32, 'height');
  } },
  { name: 'round 31 · design · stopped: the reason sits under the lozenge, before the Reword button', path: 'demo&stopped', run: async ({ page, expect }) => {
    const order = await page.evaluate(() => { const why = document.querySelector('.stopped-why'); const reword = [...document.querySelectorAll('.rail button')].find((b) => b.textContent.startsWith('Reword')); return why && reword ? Boolean(why.compareDocumentPosition(reword) & Node.DOCUMENT_POSITION_FOLLOWING) : null; });
    expect.equal(order, true, 'reason before the button');
  } },
  { name: 'round 31 · design · the sentence card has one “read”: no per-sentence read count or button', path: 'demo&sentence', run: async ({ page, expect }) => {
    expect.equal(await page.locator('text=Read this wording').count(), 0, 'count');
    expect.equal(await page.locator('button:text-is("I’ve read this sentence")').count(), 0, 'button');
  } },
  { name: 'round 31 · design · report: heading follows the toggle, Your changes is a table, a reader gets no Remind', path: 'demo&report&reader', run: async ({ page, text, expect }) => {
    expect.match(await text('h1.title'), /^(Waiting on you|All open changes) · \d+$/, 'heading');
    expect.equal(await page.locator('ul.yours-elsewhere').count(), 0, 'no bullet');
    expect.equal(await page.locator('button:text-is("Remind")').count(), 0, 'no Remind for a reader who cannot edit');
  } },
  { name: 'round 31 · design · report: no Remind on a row that waits on the viewer', path: 'demo&report', run: async ({ page, expect }) => {
    const rows = page.locator('table.waiting tr', { hasText: 'Dana Ong' });
    for (let k = 0; k < await rows.count(); k += 1) expect.equal(await rows.nth(k).locator('button:text-is("Remind")').count(), 0, `row ${k}`);
  } },
  { name: 'round 31 · design · first run: the sample page card is in the main column', path: 'demo&empty', viewports: ['1280', '390'], run: async ({ page, text, expect }) => {
    expect.includes(await text('.empty-board h1'), 'See it on a sample page', 'heading');
    expect.true(await page.locator('.empty-board button.primary', { hasText: 'Create a sample page' }).isVisible(), 'primary button');
  } },
  { name: 'round 31 · design · AI drafts sit under the tabs, not among them', path: 'demo', run: async ({ page, expect }) => {
    expect.equal(await page.locator('.modes .tab.draft').count(), 0, 'not a tab');
    expect.equal(await page.locator('.drafts-line .tab.draft').count(), 1, 'one draft line');
  } },
  { name: 'round 31 · design · the toast arrives with motion', path: 'demo', run: async ({ page, toast, expect }) => {
    await page.locator('#change-1 button:text-is("Looks right")').first().click(); await page.waitForTimeout(200);
    await page.locator('button:text-is("Approve this wording")').first().click(); await page.waitForTimeout(100);
    expect.true(Boolean(await toast()), 'toast');
    expect.includes(await page.locator('.done-line').evaluate((n) => getComputedStyle(n).animationName), 'done-in', 'entry animation');
  } },
  { name: 'round 31 · design · step 3: an approver name stays on one line', path: 'demo&propose=3', run: async ({ page, expect }) => {
    const h = await page.locator('.reviewers .chip').first().evaluate((n) => n.getBoundingClientRect().height);
    expect.atMost(h, 40, 'chip height');
  } },
  { name: 'round 31 · M1 · popup: the read-by date leads and is not cut at 288px', path: 'demo&view=popup', viewports: ['popup'], run: async ({ page, expect }) => {
    const line = page.locator('.must-read-line');
    expect.match(await line.innerText(), /^Read by \d{1,2} [A-Z][a-z]{2}/, 'date first');
    expect.equal(await line.evaluate((n) => n.scrollWidth <= n.clientWidth), true, 'fits');
  } },
  { name: 'round 31 · QA 8 · the Slack link found in the sister app offers no button that cannot work', path: 'demo&settings&slackfound', run: async ({ page, click, text, expect }) => {
    await click('.rail summary:text-is("Slack pairing")'); await page.waitForTimeout(150);
    expect.equal(await page.locator('button:text-is("Use it")').count(), 0, 'no Use it');
    expect.includes(await text('.rail details[open]'), 'press Approve on a Slack post for a code', 'how to link');
  } },
  { name: 'round 31 · QA 14 · desktop targets are 24px: Must read ×, strip ‹ ›, propose ticks', path: 'demo&settings', run: async ({ page, expect }) => {
    const x = await page.locator('.chip button[aria-label="Remove"]').first().evaluate((n) => { const r = n.getBoundingClientRect(); return Math.min(r.width, r.height); });
    expect.atLeast(x, 24, 'Must read ×');
  } },
  { name: 'round 31 · QA 14 · strip arrows and propose ticks are 24px', path: 'demo', run: async ({ page, base, expect }) => {
    const arrow = await page.locator('.strip-nav button').first().evaluate((n) => { const r = n.getBoundingClientRect(); return Math.min(r.width, r.height); });
    expect.atLeast(arrow, 24, 'strip arrow');
    await page.goto(`${base}?demo&propose=1`); await page.waitForTimeout(350);
    const tick = await page.locator('input.tick').first().evaluate((n) => { const r = n.getBoundingClientRect(); return Math.min(r.width, r.height); });
    expect.atLeast(tick, 24, 'tick');
    expect.true(Boolean(await page.locator('input.tick').first().getAttribute('aria-label')), 'tick is named');
  } },
  { name: 'round 31 · QA 15 · text-link buttons are at least 24px tall', path: 'demo', run: async ({ page, expect }) => {
    const heights = await page.locator('.rail button.link:visible').evaluateAll((ns) => ns.map((n) => n.getBoundingClientRect().height));
    expect.atLeast(Math.min(...heights), 24, 'shortest link');
  } },
  { name: 'round 31 · QA 14 · phone: the admin checkbox rows are 32px', path: 'demo&admin', viewports: ['390'], run: async ({ page, expect }) => {
    const h = await page.locator('label.admin-toggle').first().evaluate((n) => n.getBoundingClientRect().height);
    expect.atLeast(h, 32, 'label height');
  } },
  { name: 'round 31 · QA 16 · keyboard focus stays on the panel after an action re-renders it', path: 'demo', run: async ({ page, expect }) => {
    const b = page.locator('#change-1 button:text-is("Looks right")').first();
    await b.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(250);
    expect.true(await page.evaluate(() => document.activeElement !== document.body && document.getElementById('panel').contains(document.activeElement)), 'focus inside the panel');
  } },
  { name: 'round 31 · PB3 · Page settings explains signing codes in one line', path: 'demo', run: async ({ page, click, text, expect }) => {
    await click('.modes .tab:text-is("Page settings")'); await page.waitForTimeout(200);
    const line = await text('.signing-explain');
    expect.includes(line, 'six-digit number from the approver’s authenticator app', 'what a code is');
    expect.equal((await page.locator('.signing-explain').evaluate((n) => n.getClientRects().length)) >= 1, true, 'shown');
  } },
];
