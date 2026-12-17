// Persona rounds three and four: every finding the later fixes closed, checked on the demo build.
// Old report text is translated to the fee-schedule demo where the behaviour is the same.
const PHONES = ['390', '844x390'];
const ALL = ['1280', '390', '844x390'];
const R3 = 'personas · round 3 · ';
const R4 = 'personas · round 4 · ';

// Clicks without Playwright scrolling the target into view, so scroll checks measure the app, not the test.
const domClick = (page, sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
const visibleButton = (page, label) => page.locator(`button:text-is("${label}"):visible`).first();
const rowsOf = (csv, type) => csv.split('\n').filter((l) => l.startsWith(`"${type}",`));
const mustReadBlock = (page) => page.locator('.rail-block', { has: page.locator('p.label', { hasText: /^Must read/i }) });
const pickerFor = (page, label) => page.locator('.picker', { has: page.locator(`button:text-is("${label}")`) });
// Dana has ticked sentence 1; this ticks sentence 2, so every sentence has a verdict.
const tickLast = async (page) => { await page.locator('#change-1 .verdict-ok').click(); await page.waitForTimeout(150); };
const approveAll = async (page) => { await tickLast(page); await visibleButton(page, 'Approve this wording').click(); await page.waitForTimeout(200); };
const inView = (page, sel) => page.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? r.top >= -1 && r.top < window.innerHeight : false; }, sel);
const waitInView = (page, sel) => page.waitForFunction((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r && r.top >= -1 && r.top < window.innerHeight; }, sel, { timeout: 2500 }).then(() => true, () => false);

module.exports = [
  // ---- Round three · auditor
  {
    name: `${R3}auditor · approval and read rows carry account ids`,
    path: 'demo&settings',
    run: async ({ download, expect }) => {
      const { body } = await download('.rail-block.register button:text-is("Download the register (CSV)")');
      const approval = rowsOf(body, 'approval').join('\n');
      expect.includes(approval, 'Mei Tan (CFO, mei)', 'approval row person');
      expect.includes(rowsOf(body, 'read').join('\n'), '"Lim Wei (lim)"', 'read row person');
    },
  },
  {
    name: `${R3}auditor · register has proposal and wording columns`,
    path: 'demo&settings',
    run: async ({ download, expect }) => {
      const { body } = await download('.rail-block.register button:text-is("Download the register (CSV)")');
      const head = body.split('\n')[0];
      expect.includes(head, '"type","page","version","proposal","wording"', 'CSV header');
      expect.excludes(head, 'revision', 'CSV header');
      expect.includes(rowsOf(body, 'approval')[0], '"1-3"', 'approval row proposal id');
    },
  },
  {
    name: `${R3}auditor · one register across every page`,
    path: 'demo&report',
    run: async ({ download, text, expect }) => {
      expect.equal(await text('.rail-block.register button:has-text("Download the register (CSV)")'), 'Download the register (CSV)', 'one CSV, all pages');
      const { name, body } = await download('.rail-block.register button:has-text("Download the register (CSV)")');
      expect.equal(name, 'audit-register-all-pages-all-time.csv', 'file name');
      expect.includes(body, '"Service fee schedule"', 'rows from page 1');
      expect.includes(body, '"Leave policy"', 'rows from page 2');
    },
  },
  {
    name: `${R3}auditor · must read rows say read on time or not read`,
    path: 'demo&settings',
    run: async ({ download, expect }) => {
      const { body } = await download('.rail-block.register button:text-is("Download the register (CSV)")');
      const rows = rowsOf(body, 'must read');
      expect.true(rows.some((r) => r.includes('"Lim Wei (lim)"') && r.includes('"read on time"')), `Lim Wei row read on time: ${rows.join(' | ')}`);
      expect.true(rows.some((r) => r.includes('"Sam Lee (sam)"') && r.includes('"not read"')), `Sam Lee row not read: ${rows.join(' | ')}`);
    },
  },
  {
    name: `${R3}auditor · a Must read edit leaves a logged row`,
    path: 'demo&settings',
    run: async ({ page, click, download, toast, expect }) => {
      await mustReadBlock(page).locator('.chip button[aria-label="Remove"]').first().click();
      await page.waitForTimeout(150);
      await click('button:text-is("Yes, remove")');
      expect.includes(await toast(), 'Removed Lim Wei from Must read', 'done line');
      const { body } = await download('.rail-block.register button:text-is("Download the register (CSV)")');
      const logged = rowsOf(body, 'must read changed');
      expect.true(logged.some((r) => r.includes('removed Lim Wei') && r.includes('Dana Ong (dana)')), `must read changed rows: ${logged.join(' | ')}`);
    },
  },
  {
    name: `${R3}auditor · sole approver who is the author is flagged self-approved`,
    path: 'demo&propose=3',
    run: async ({ page, click, download, expect }) => {
      for (let i = 0; i < 2; i++) { await page.locator('.who-reviews .chip button[aria-label="Remove"]').first().click(); await page.waitForTimeout(100); }
      await page.locator('input[placeholder="Add an approver by name"]').fill('Dana');
      await click('.who-reviews .results button:text-is("Dana Ong")');
      await click('button:text-is("Next")');
      await click('.steps-nav button:has-text("Send")');
      for (let i = 0; i < 2; i++) { await page.locator('.verdict-ok').first().click(); await page.waitForTimeout(150); }
      await visibleButton(page, 'Approve this wording').click(); await page.waitForTimeout(200);
      const { body } = await download('.rail-block.register button:text-is("Download the register (CSV)")');
      const self = rowsOf(body, 'approval').filter((r) => r.includes('Training fee and the support fee'));
      expect.equal(self.length, 1, 'approval rows for the new change');
      expect.includes(self[0], 'self-approved · sole approver', 'approval row why');
    },
  },
  {
    name: `${R3}auditor · dates on the version receipt carry the year`,
    path: 'demo&current', viewports: ALL,
    run: async ({ text, expect, demoDay }) => {
      const box = await text('.acks');
      expect.includes(box, `Legal (Lim Wei) · ${demoDay('2026-09-27')}, CFO (Mei Tan) · ${demoDay('2026-09-28')}`, 'approved by');
      expect.includes(box, `${demoDay('2026-10-01')}`, 'effective');
    },
  },
  {
    name: `${R3}auditor · read rows say current or older version`,
    path: 'demo&settings',
    run: async ({ download, expect }) => {
      const { body } = await download('.rail-block.register button:text-is("Download the register (CSV)")');
      const reads = rowsOf(body, 'read');
      expect.true(reads.some((r) => r.includes('"Sam Lee (sam)"') && r.endsWith('"older version","",""')), `Sam Lee read row: ${reads.join(' | ')}`);
      expect.true(reads.some((r) => r.includes('"Lim Wei (lim)"') && r.endsWith('"current","",""')), `Lim Wei read row: ${reads.join(' | ')}`);
    },
  },
  {
    name: `${R3}auditor · waiting report downloads as CSV`,
    path: 'demo&report', viewports: ALL,
    run: async ({ download, expect }) => {
      const { name, body } = await download('.report-controls button:text-is("Download this list")');
      expect.equal(name, 'waiting-on-someone.csv', 'file name');
      expect.atLeast(rowsOf(body, 'waiting').length, 1, 'waiting rows');
      expect.equal(rowsOf(body, 'publishes').length, 2, 'publishes rows');
    },
  },
  {
    name: `${R3}auditor · a cancelled publish is kept in the register`,
    path: 'demo&page=1&change=1-5',
    run: async ({ page, click, toast, download, expect, demoDay, demoIso }) => {
      await click(`button:text-is("Cancel the ${demoDay('2027-01-01')} publish")`);
      expect.includes(await page.locator('.compose-actions:visible', { hasText: 'Approvals stay' }).innerText(), `Cancel the ${demoDay('2027-01-01')} publish? Approvals stay.`, 'confirm');
      await page.locator('.reason-input:visible').first().fill('Date moved'); await click('button:text-is("Yes, cancel")');
      expect.includes(await toast(), 'Publish cancelled · approvals stand · press Publish when ready', 'done line');
      await click('.modes .tab:text-is("Page settings")');
      const { body } = await download('.rail-block.register button:text-is("Download the register (CSV)")');
      const rows = rowsOf(body, 'publish cancelled');
      expect.equal(rows.length, 1, 'publish cancelled rows');
      expect.includes(rows[0], `was to publish ${demoIso('2027-01-01')}`, 'why');
      expect.includes(rows[0], 'Dana Ong (dana)', 'who');
    },
  },
  {
    name: `${R3}auditor · a second read keeps the first in the register`,
    path: 'demo&current',
    run: async ({ click, download, expect }) => {
      await click('button:text-is("I’ve read version 7")');
      await click('.modes .tab:text-is("Page settings")');
      const { body } = await download('.rail-block.register button:text-is("Download the register (CSV)")');
      const dana = rowsOf(body, 'read').filter((r) => r.includes('"Dana Ong (dana)"'));
      expect.equal(dana.length, 2, `Dana read rows: ${dana.join(' | ')}`);
      expect.true(dana.some((r) => /"6","\d{4}-\d{2}-\d{2}T/.test(r) && r.endsWith('"older version","",""')), 'earlier read of version 6 kept');
    },
  },
  {
    name: `${R3}auditor · the proposer who is also an approver is told it can't publish`,
    path: 'demo&mine', viewports: ALL,
    run: async ({ text, expect }) => {
      expect.equal(await text('.rail-block.status .cannot'), 'Can’t publish · you are an approver on it · replace yourself under Approvals', 'status line');
    },
  },

  // ---- Round three · CFO
  {
    name: `${R3}cfo · tapped sentence brings its card into view on a phone`,
    path: 'demo&current', viewports: PHONES,
    run: async ({ page, text, expect }) => {
      await page.locator('.doc .sentence', { hasText: 'This schedule sets the fees' }).click();
      expect.true(await waitInView(page, '#receipt-card'), 'record card in view after the tap');
      expect.equal(await text('#receipt-card .picked-q'), 'This schedule sets the fees clients pay for support services.', 'card sentence');
    },
  },
  {
    name: `${R3}cfo · money and who else signed on the first screen`,
    path: 'demo', viewports: ALL,
    run: async ({ page, text, expect }) => {
      expect.equal(await text('.summary-line'), 'RM 40 → RM 60 (+50%) · RM 90 new · RM 50 new · you are the last approver', 'summary line');
      expect.true(await inView(page, '.summary-line'), 'summary line on the first screen');
    },
  },
  {
    name: `${R3}cfo · report opens on what waits on me`,
    path: 'demo&report', viewports: ALL,
    run: async ({ text, texts, click, expect }) => {
      expect.equal(await text('.doc-wrap h1.title'), 'All open changes · 3', 'report title (round 38: one title, as the nav row)');
      expect.equal((await texts('table.report:not(.sent) tr.late-row, table.report:not(.sent) tr:has(td)')).length > 0, true, 'rows shown');
      await click('.report-controls button:text-is("Show everyone · 3")');
      expect.equal(await text('.doc-wrap h1.title'), 'All open changes · 3', 'report title after toggle');
      expect.equal(await text('.report-controls button:has-text("Show mine")'), 'Show mine · 2', 'toggle back');
    },
  },
  {
    name: `${R3}cfo · Remind on a report row`,
    path: 'demo&report', viewports: ALL,
    run: async ({ page, click, toast, expect }) => {
      await click('table.report button:text-is("Remind")');
      expect.includes(await toast(), 'Reminded Dana Ong and Mei Tan · on the page', 'done line (round 31: Remind only on rows that wait on someone else)');
      expect.match(await page.locator('table.yours-elsewhere td .small.muted').first().innerText(), /^reminded \d{1,2} \w{3,4} \d{4}$/, 'row reminded line');
    },
  },
  {
    name: `${R3}cfo · delegate my approvals to someone`,
    path: 'demo', viewports: ALL,
    run: async ({ page, click, toast, text, expect }) => {
      await click('button:text-is("Delegate to…")');
      await pickerFor(page, 'Delegate to…').locator('input:not([type=date])').fill('Farah');
      await click('.picker .results button:text-is("Farah Lim")');
      expect.includes(await toast(), 'Delegated to Farah Lim · told on the page', 'done line');
      expect.includes(await text('.rail-block.quiet, .rail-block.review'), 'Delegated to Farah Lim · Take it back', 'your approval block');
    },
  },
  {
    name: `${R3}cfo · strip segments and links are thumb sized`,
    path: 'demo', viewports: PHONES,
    run: async ({ page, expect }) => {
      const small = await page.evaluate(() => [...document.querySelectorAll('.strip .seg, .row-link, .topbar .modes .tab, .verdicts > summary, .verdict-actions .button, .verdict-actions .link')]
        .map((e) => ({ t: `${e.className} "${(e.textContent || '').trim().slice(0, 20)}"`, h: Math.round(e.getBoundingClientRect().height) })).filter((x) => x.h > 0 && x.h < 32).map((x) => `${x.t} ${x.h}px`));
      expect.equal(JSON.stringify(small), '[]', 'targets under 32px');
    },
  },
  {
    name: `${R3}cfo · done line does not come back after leaving the screen`,
    path: 'demo',
    run: async ({ page, click, toast, expect }) => {
      await approveAll(page);
      expect.includes(await toast(), 'Approved · approved by everyone', 'done line after approve');
      await click('.modes .tab:text-is("Current")');
      await click('.modes .tab:has-text("Raise the support fee")');
      expect.equal(await toast(), '', 'done line after coming back');
    },
  },
  {
    name: `${R3}cfo · earlier wording fold marks what changed`,
    path: 'demo&mine', viewports: ALL,
    run: async ({ page, click, text, texts, expect, demoDay }) => {
      await click('.lozenge-button');
      expect.includes(await text('.signed'), `Earlier wording · approved ${demoDay('2026-11-11')}`, 'fold head');
      expect.includes((await texts('.signed q s')).join(' | '), '55', 'struck words in the signed wording');
      expect.includes((await texts('.signed .signed-now mark')).join(' | '), '60', 'marked words in the wording now');
      expect.true((await page.locator('.signed .signed-now').count()) >= 1, 'Now line');
    },
  },

  // ---- Round three · legal
  {
    name: `${R3}legal · ticked sentence keeps its was-line and why`,
    path: 'demo', viewports: ALL,
    run: async ({ page, text, expect }) => {
      expect.includes(await text('#change-0 .my-verdict'), '✓ Looks right', 'my tick');
      expect.true(await page.locator('#change-0 .was').isVisible(), 'was-line visible');
      expect.equal(await text('#change-0 .was'), 'was: The support fee is RM 40 per seat a month.', 'was-line');
      expect.equal(await text('#change-0 .why'), 'Why · Support costs rose; large invoices were paid without purchase orders.', 'why');
    },
  },
  {
    name: `${R3}legal · a wording used verbatim counts as the suggester's tick`,
    path: 'demo&mine',
    run: async ({ page, click, toast, expect }) => {
      await click('button:text-is("Use Legal’s wording")');
      expect.includes(await page.locator('.compose-actions:visible', { hasText: 'Use Legal’s wording?' }).innerText(), 'Use Legal’s wording? 1 approval back to waiting', 'confirm');
      await visibleButton(page, 'Yes, reword').click(); await page.waitForTimeout(200);
      expect.includes(await toast(), 'Reworded with Legal’s wording · their tick stays', 'done line');
      const chips = await page.locator('#change-1 .verdicts').evaluate((e) => e.textContent.replace(/\s+/g, ' '));
      expect.includes(chips, 'Legal Looks right · their wording was used', 'Legal on sentence 2');
    },
  },
  {
    name: `${R3}legal · a question survives a reword`,
    path: 'demo&mine',
    run: async ({ page, click, text, expect }) => {
      await click('button:text-is("Use Legal’s wording")');
      await visibleButton(page, 'Yes, reword').click(); await page.waitForTimeout(200);
      expect.equal(await text('#change-0 .question'), 'CFO asks: Does RM 60 include GST?', 'question on sentence 1');
      expect.includes(await text('.related-row:has-text("Mei Tan")'), '1 question · 1 open', 'CFO row');
    },
  },
  {
    name: `${R3}legal · notes listed as they land`,
    path: 'demo',
    run: async ({ page, click, text, expect }) => {
      await click('#change-0 .my-verdict button:text-is("Change")');
      await click('#change-1 button:text-is("Not this")');
      await page.locator('#change-1 textarea').fill('No source for the RM 50 limit.');
      await click('#change-1 .sentence-form button:text-is("Send")');
      const block = await text('.rail-block.quiet');
      expect.includes(block, 'Sentence 2', 'note row tag');
      expect.includes(block, 'Not this: No source for the RM 50 limit.', 'note listed');
      expect.includes(block, 'Review the next sentence · 1 left', 'what is left still counts');
    },
  },
  {
    name: `${R3}legal · no second objection while one stands`,
    path: 'demo',
    run: async ({ page, click, toast, expect }) => {
      await click('#change-1 button:text-is("Not this")');
      await page.locator('#change-1 textarea').fill('No source for the RM 50 limit.');
      await click('#change-1 .sentence-form button:text-is("Send")');
      await click('button:text-is("Object with my notes")');
      expect.includes(await toast(), 'Sent to Priya · 1 note · posted on the page', 'done line');
      expect.equal(await page.locator('button:text-is("Object with my notes")').count(), 0, 'Object with my notes buttons');
      expect.equal(await page.locator('button:text-is("Withdraw my objection")').count(), 1, 'Withdraw my objection buttons');
    },
  },
  {
    name: `${R3}legal · word diff ignores punctuation next to a word`,
    path: 'demo', viewports: ALL,
    run: async ({ texts, expect }) => {
      expect.equal((await texts('#change-0 .was s')).join(' | '), '40', 'struck words');
      const marks = (await texts('#change-0 .sentence mark')).join(' | ');
      expect.excludes(marks, 'month', 'marked words');
      expect.includes(marks, '60', 'marked words');
    },
  },
  {
    name: `${R3}legal · the objection quotes the sentence`,
    path: 'demo',
    run: async ({ page, click, download, expect }) => {
      await click('#change-1 button:text-is("Not this")');
      await page.locator('#change-1 textarea').fill('No source for the RM 50 limit.');
      await click('#change-1 .sentence-form button:text-is("Send")');
      await click('button:text-is("Object with my notes")');
      await click('.modes .tab:text-is("Page settings")');
      const { body } = await download('.rail-block.register button:text-is("Download the register (CSV)")');
      const formal = rowsOf(body, 'objection').filter((r) => r.includes('Dana Ong (HR, dana)'));
      expect.true(formal.some((r) => r.includes('“Any single invoice above RM 50 needs a purchase order number. A bank reference is not a purchase order.”: No source for the RM 50 limit.')), `objection rows: ${formal.join(' | ')}`);
      expect.true(formal.every((r) => !/sentence \d:/.test(r)), 'no bare sentence numbers');
    },
  },
  {
    name: `${R3}legal · demo reword keeps approvals on the earlier wording`,
    path: 'demo&mine',
    run: async ({ page, click, text, expect }) => {
      await click('button:text-is("Use Legal’s wording")');
      await visibleButton(page, 'Yes, reword').click(); await page.waitForTimeout(200);
      const mei = await text('.related-row:has-text("Mei Tan")');
      expect.includes(mei, 'EARLIER WORDING', 'CFO approval pinned to the earlier wording');
      expect.match(await text('.rail p.label:has-text("Approvals")'), /Approvals · 0 of 3/, 'count on this wording');
    },
  },
  {
    name: `${R3}legal · signed copy per approver`,
    path: 'demo&mine',
    run: async ({ click, download, expect }) => {
      await click('summary:text-is("Signed copies")');
      const { name, body } = await download('.signed-copy:text-is("Lim Wei")');
      expect.equal(name, 'Service-fee-schedule-1-3-Lim-Wei-signed.txt', 'file name');
      expect.includes(body, 'Approver: Lim Wei', 'approver');
      expect.includes(body, '1. The support fee is RM 55 per seat a month.', 'signed sentence');
      expect.match(body, /SHA-256 of the sentences signed \(one per line, UTF-8\): [0-9a-f]{64}/, 'hash line');
    },
  },

  // ---- Round three · owner
  {
    name: `${R3}owner · step 3 starts from the usual approvers`,
    path: 'demo&propose=3', viewports: ALL,
    run: async ({ page, text, expect }) => {
      expect.equal(await text('.who-reviews .small.muted'), 'Usual approvers for this page · change them here', 'usual note');
      const chips = (await page.locator('.who-reviews .chip:has(input.role)').allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim());
      expect.equal(chips.length, 2, `chips ${JSON.stringify(chips)}`);
      expect.true(chips[0].startsWith('Lim Wei') && chips[1].startsWith('Mei Tan'), `chips ${JSON.stringify(chips)}`);
    },
  },
  {
    name: `${R3}owner · a page editor replaces an approver who left`,
    path: 'demo&mine', viewports: ALL,
    run: async ({ page, click, toast, text, expect }) => {
      await click('summary[aria-label="More for Lim Wei"]');
      await click('button:text-is("Replace Lim Wei")');
      await pickerFor(page, 'Replace Lim Wei').locator('input').fill('Farah');
      await click('.picker .results button:text-is("Farah Lim")');
      expect.includes(await toast(), 'Farah Lim replaces Lim Wei as Legal · told on the page · other approvals stand', 'done line');
      expect.match(await text('.rail p.label:has-text("Approvals")'), /Approvals · 1 of 3/, 'other approvals stand');
    },
  },
  {
    name: `${R3}owner · add a group to Must read`,
    path: 'demo&settings',
    run: async ({ page, click, toast, text, expect }) => {
      await page.locator('input[placeholder="Add a group by name"]').fill('Sales');
      await click('.rail button:text-is("Sales")');
      expect.includes(await toast(), 'Added group Sales to Must read · 3 people now', 'done line (round 9: a group stays a group)');
      expect.match(await mustReadBlock(page).locator('p.label').innerText(), /Must read · 6/, 'list size');
      await page.locator('input[placeholder="Add a group by name"]').fill('Sales');
      await click('.rail button:text-is("Sales")');
      expect.includes(await text('input[placeholder="Add a group by name"] + .results'), 'Sales is already on the list', 'repeat add');
    },
  },
  {
    name: `${R3}owner · sending refreshes the left list`,
    path: 'demo&propose=4',
    run: async ({ click, toast, text, expect }) => {
      await click('.steps-nav button:has-text("Send")');
      expect.includes(await toast(), 'Sent to Legal and CFO · they are told on the page', 'done line');
      expect.includes(await text('.nav-row:has-text("Service fee schedule")'), 'waiting on you · 2 scheduled', 'left list row'); // round 38e: no in-review count beside waiting on you
    },
  },
  {
    name: `${R3}owner · a Must read page with no change is on the board`,
    path: 'demo', viewports: ALL,
    run: async ({ page, click, text, expect, demoDay }) => {
      if (await page.locator('.nav-toggle:visible').count()) await click('.nav-toggle'); // round 23: a phone folds the list
      expect.equal(await text('.nav-row:has-text("Travel policy")'), `Travel policy 5 of 12 to read · by ${demoDay('2026-12-01')}`, 'left list row');
    },
  },
  {
    name: `${R3}owner · Must read is read-only for someone who cannot edit`,
    path: 'demo&settings&reader', viewports: ALL,
    run: async ({ page, expect }) => {
      const block = (await mustReadBlock(page).innerText()).replace(/\s+/g, ' ');
      expect.includes(block, 'Set by whoever can edit this page', 'Must read block');
      expect.equal(await mustReadBlock(page).locator('input, button').count(), 0, 'controls in the Must read block');
    },
  },
  {
    name: `${R3}owner · Must read due date carries the year`,
    path: 'demo&settings', viewports: ALL,
    run: async ({ page, base, expect, demoDay }) => {
      // Round 12: the date is said once on Current, in the reader's own top bar line, with its year.
      expect.equal(await mustReadBlock(page).locator('p.label').innerText(), 'Must read · 4', 'Must read label');
      await page.goto(`${base}?demo&current`); await page.waitForTimeout(300);
      expect.equal((await page.locator('.topbar-right p.small').innerText()).trim(), `You must read version 7 by ${demoDay('2027-05-01')}`, 'the date, once, with its year');
    },
  },
  {
    name: `${R3}owner · removing someone from Must read asks first`,
    path: 'demo&settings',
    run: async ({ page, click, expect }) => {
      await mustReadBlock(page).locator('.chip button[aria-label="Remove"]').first().click();
      await page.waitForTimeout(150);
      expect.includes(await mustReadBlock(page).innerText(), 'Remove Lim Wei from Must read?', 'confirm');
      await click('button:text-is("Keep")');
      expect.match(await mustReadBlock(page).locator('p.label').innerText(), /Must read · 4/, 'list unchanged after Keep');
    },
  },
  {
    name: `${R3}owner · report shows what publishes soon`,
    path: 'demo&report', viewports: ALL,
    run: async ({ page, expect, demoDay }) => {
      const body = (await page.locator('.doc-wrap').innerText()).replace(/\s+/g, ' ');
      expect.includes(body, 'Publishes soon · 2', 'calendar heading');
      expect.includes(body, `“Answer disputed invoices within 10 days” · Sam Lee ${demoDay('2027-01-01')}`, 'first publish');
      expect.includes(body, `“Premium tickets answered within two hours” · Sam Lee ${demoDay('2027-02-01')}`, 'second publish');
    },
  },

  // ---- Round three · proposer
  {
    name: `${R3}proposer · the why is in the read-back and the comment`,
    path: 'demo&propose=4', viewports: ALL,
    run: async ({ page, text, expect, demoDay }) => {
      const step = await text('.step.open');
      expect.includes(step, `2 sentences · effective ${demoDay('2026-12-01')}`, 'read-back count and date');
      expect.includes(step, 'Why · Support costs rose; training was given free.', 'read-back why');
      const comment = (await page.locator('.comment-preview').textContent()).replace(/\s+/g, ' ');
      expect.includes(comment, 'Why: Support costs rose; training was given free.', 'comment why');
    },
  },
  {
    name: `${R3}proposer · a reword says what it keeps`,
    path: 'demo&mine', viewports: ALL,
    run: async ({ page, click, expect }) => {
      await click('button:text-is("Reword · 1 approval back to waiting")');
      expect.equal((await page.locator('.compose-actions:visible', { hasText: 'Reword from your edits?' }).innerText()).replace(/\s+/g, ' ').split(' Yes,')[0], 'Reword from your edits? 1 approval back to waiting', 'confirm');
      await visibleButton(page, 'Yes, reword').click(); await page.waitForTimeout(200);
      expect.includes(await page.locator('.done-line').innerText(), 'Reworded · unchanged ticks stay · approvers asked again', 'done line');
    },
  },
  {
    name: `${R3}proposer · answer an approver's question on the sentence`,
    path: 'demo&mine', viewports: ALL,
    run: async ({ page, click, toast, text, expect }) => {
      await click('#change-0 button:text-is("Answer")');
      await page.locator('#change-0 textarea[placeholder="Your answer, in one line"]').fill('Yes, RM 60 includes GST.');
      await click('button:text-is("Send answer")');
      expect.includes(await toast(), 'Answered · Mei Tan told on the page', 'done line');
      expect.match(await text('#change-0 .answer'), /^Dana answered \d{1,2} \w{3,4} \d{4}: Yes, RM 60 includes GST\.$/, 'answer line');
      expect.includes(await text('.related-row:has-text("Mei Tan")'), '1 question · answered', 'CFO row');
      expect.equal(await page.locator('#change-0 button:text-is("Answer")').count(), 0, 'Answer link after answering');
    },
  },
  {
    name: `${R3}proposer · a reword from the draft is no longer behind the page`,
    path: 'demo&mine',
    run: async ({ page, click, text, expect }) => {
      expect.includes(await text('.rail-block.status .card-head'), 'BEHIND THE PAGE', 'state before');
      await click('button:text-is("Reword · 1 approval back to waiting")');
      await visibleButton(page, 'Yes, reword').click(); await page.waitForTimeout(200);
      expect.excludes(await text('.rail-block.status .card-head'), 'BEHIND THE PAGE', 'state after');
      expect.equal(await page.locator('button:text-is("Catch up to version 7")').count(), 0, 'Catch up buttons');
    },
  },
  {
    name: `${R3}proposer · waiting lists read as one list`,
    path: 'demo&mine',
    run: async ({ page, click, expect }) => {
      await click('button:text-is("Reword · 1 approval back to waiting")');
      await visibleButton(page, 'Yes, reword').click(); await page.waitForTimeout(200);
      const tab = ((await page.locator('.modes .tab', { hasText: 'Raise the support fee' }).first().getAttribute('title')) ?? '').replace(/\s+/g, ' '); // 8 Dec: the state is the tooltip
      expect.includes(tab, 'waiting on Legal, HR and CFO', 'tab line (round 31: no Publish block until it can be pressed)');
      expect.excludes(tab, 'and HR and', 'tab line');
    },
  },
  {
    name: `${R3}proposer · effective dates carry the year`,
    path: 'demo&mine', viewports: ALL,
    run: async ({ page, text, expect, demoDay }) => {
      expect.includes(await text('.rail-block.status'), `${demoDay('2026-12-01')}`, 'effective on the rail');
      expect.true((await page.locator('.modes .tab').evaluateAll((n) => n.map((x) => x.title))).some((t) => t.includes(`live from ${demoDay('2027-01-01')}`)), 'scheduled tab date (8 Dec: in the tooltip)');
    },
  },
  {
    name: `${R3}proposer · the demo conflict names a sentence the change edits`,
    path: 'demo&mine', viewports: ALL,
    run: async ({ text, expect }) => {
      expect.equal(await text('.rail-block.warn q.picked-q'), 'The support fee is RM 40 per seat a month.', 'conflict sentence');
    },
  },
  {
    name: `${R3}proposer · demo reword restarts the wait`,
    path: 'demo&mine',
    run: async ({ page, click, text, expect }) => {
      await click('button:text-is("Use Legal’s wording")');
      await visibleButton(page, 'Yes, reword').click(); await page.waitForTimeout(200);
      // Round 15: one clock with the report (days since first sent); the reword is named after it.
      expect.includes(await text('.related-row:has-text("Dana Ong")'), 'reworded today', 'wait line after the reword');
    },
  },
  {
    name: `${R3}proposer · Sent by you on the report`,
    path: 'demo&report', viewports: ALL,
    run: async ({ text, expect }) => {
      // Round 12: no Sent by you table; under Waiting on you, own changes waiting on others are one line each.
      expect.includes(await text('.yours-elsewhere'), '“Carry over five unused leave days”', 'row');
      expect.includes(await text('.yours-elsewhere'), 'CAN’T PUBLISH you are an approver on it', 'stuck reason');
    },
  },

  // ---- Round three · reader
  {
    name: `${R3}reader · since you last read, and the mark on the page`,
    path: 'demo&current', viewports: ALL,
    run: async ({ page, text, expect }) => {
      expect.equal(await text('.acks p:has-text("Since you read")'), 'Since you read version 6 · 1 sentence changed · marked on the page', 'since line');
      expect.equal(await page.locator('.doc .since').count(), 1, 'marked sentences');
      expect.equal(await text('.doc .since'), 'Urgent tickets are answered within six hours.', 'marked sentence');
    },
  },
  {
    name: `${R3}reader · personal Must read line`,
    path: 'demo&current', viewports: ALL,
    run: async ({ page, text, expect, demoDay }) => {
      expect.equal(await text('.topbar-right p.small'), `You must read version 7 by ${demoDay('2027-05-01')}`, 'top bar line');
      expect.true(await page.locator('.topbar-right p.small.muted').count() === 1, 'top bar line is grey');
    },
  },
  {
    name: `${R3}reader · the read says what it did`,
    path: 'demo&current', viewports: ALL,
    run: async ({ click, toast, text, expect }) => {
      await click('button:text-is("I’ve read version 7")');
      expect.match(await toast(), /^✓ Read version 7 · recorded \d{1,2} \w{3,4} \d{4}$/, 'done line');
      expect.match(await text('.acks .ok'), /^✓ You read version 7 on \d{1,2} \w{3,4} \d{4}$/, 'version box');
    },
  },
  {
    name: `${R3}reader · popup lists one change per line`,
    path: 'demo&view=popup', viewports: ALL,
    run: async ({ texts, expect }) => {
      const lines = await texts('div.small > p');
      expect.equal(lines[0], 'Waiting on HR · “Raise the support fee and require purchase orders”', 'change line');
      expect.equal(lines[lines.length - 1], '1 Jira decision', 'Jira count on its own line');
    },
  },
  {
    name: `${R3}reader · a Jira decision after this version is flagged on Current`,
    path: 'demo&current', viewports: ALL,
    run: async ({ text, expect, demoDay }) => {
      expect.includes(await text('.decision-flag'), `Decided in PAY-512 after this version · ${demoDay('2026-11-04')}`, 'decision line');
    },
  },
  {
    name: `${R3}reader · a sentence under review says so on Current`,
    path: 'demo&current', viewports: ALL,
    run: async ({ texts, click, text, expect }) => {
      expect.equal(JSON.stringify(await texts('.doc .under-review')), JSON.stringify(['change under review ›', 'change under review ›']), 'under review links');
      await click('.doc .under-review');
      expect.includes(await text('.modes .tab.on'), 'Raise the support fee', 'opens the change');
    },
  },
  {
    name: `${R3}reader · a reader sees the change without approver controls`,
    path: 'demo&reader&change=1-3', viewports: ALL, // round 38: a reader lands on Current; a link still opens the change
    run: async ({ page, text, expect, demoDay }) => {
      expect.equal(await page.locator('.strip, .summary-line, .rail-block.quiet, .rail-block.review, .changed.focus, .verdict-actions').count(), 0, 'approver chrome');
      expect.equal(await text('.doc-wrap > p.doc-note'), `Proposed · not live yet · effective ${demoDay('2026-12-01')} if approved`, 'not in force line');
      expect.equal(await page.locator('.rail .label:text-is("Publish")').count(), 0, 'no Publish block until it can be pressed (round 31)');
      expect.equal(await page.locator('.rail button:has-text("Waiting on")').count(), 0, 'disabled publish button');
    },
  },
  {
    name: `${R3}reader · Current has nothing to edit for a reader`,
    path: 'demo&current&reader', viewports: ALL,
    run: async ({ page, text, expect, demoDay }) => {
      expect.equal(await text('.topbar-right p.small'), `You must read version 7 by ${demoDay('2027-05-01')}`, 'reader top bar line');
      expect.equal(await page.locator('button:has-text("Propose your edits"), button:text-is("Propose a change"), button:text-is("Propose a change from it")').count(), 0, 'edit controls');
    },
  },

  // ---- Round four · auditor
  {
    name: `${R4}auditor · version and receipt rows carry account ids`,
    path: 'demo&settings',
    run: async ({ download, expect }) => {
      const { body } = await download('.rail-block.register button:text-is("Download the register (CSV)")');
      const receipt = rowsOf(body, 'receipt').find((r) => r.includes('Urgent tickets are answered within six hours.'));
      expect.match(receipt, /Lim Wei \(Legal, lim, \d{4}-\d{2}-\d{2}T09:00:00\.000Z\)/, 'receipt approved by');
      expect.includes(receipt, '"Sam Lee (sam)"', 'receipt published by');
      expect.match(rowsOf(body, 'version')[0], /Mei Tan \(CFO, mei, \d{4}-\d{2}-\d{2}T09:00:00\.000Z\)/, 'version approved by');
    },
  },
  {
    name: `${R4}auditor · a period file drops undated rows and keeps the version in force`,
    path: 'demo&report',
    run: async ({ page, download, toast, expect }) => {
      await page.locator('label.range-field:has-text("From") input').fill('2026-10-01');
      await page.locator('label.range-field:has-text("To") input').fill('2026-10-31');
      const { name, body } = await download('.rail-block.register button:text-is("Download the register (CSV)")');
      expect.equal(name, 'audit-register-all-pages-2026-10-01-to-2026-10-31.csv', 'file name');
      expect.equal(rowsOf(body, 'version').length, 1, 'version in force row');
      expect.equal(rowsOf(body, 'review due').length, 0, 'undated review due rows');
      expect.equal(rowsOf(body, 'must read').length, 0, 'live must read rows outside the period');
      expect.equal(rowsOf(body, 'approval').length, 0, 'November approvals');
      expect.match(await toast(), /^✓ Downloaded audit-register-all-pages-2026-10-01-to-2026-10-31\.csv · \d+ rows · /, 'typed done line');
    },
  },
  {
    name: `${R4}auditor · sentence card has no stray brace`,
    path: 'demo&current', viewports: ALL,
    run: async ({ page, text, expect, demoDay }) => {
      await page.locator('.doc .sentence', { hasText: 'Urgent tickets are answered' }).click();
      await page.waitForTimeout(150);
      const card = await text('#receipt-card');
      expect.includes(card, `Approved by Lim Wei (Legal, ${demoDay('2026-09-27')}), Mei Tan (CFO, ${demoDay('2026-09-28')}).`, 'approved by line');
      expect.excludes(card, '}', 'record card');
    },
  },
  {
    name: `${R4}auditor · Must read line in the version box is grey until overdue`,
    path: 'demo&current', viewports: ALL,
    run: async ({ page, text, expect, demoDay }) => {
      // Round 12: the line is said once, in the top bar, grey; the version box no longer repeats it.
      expect.equal(await page.locator('.acks p:has-text("You must read")').count(), 0, 'version box line');
      expect.equal(await text('.topbar-right p.small.muted'), `You must read version 7 by ${demoDay('2027-05-01')}`, 'top bar line');
      expect.equal(await page.locator('.acks .warn-text').count(), 0, 'amber lines in the version box');
    },
  },
  {
    name: `${R4}auditor · late count in the left list is grey`,
    path: 'demo', viewports: ALL,
    run: async ({ page, expect }) => {
      const late = page.locator('.nav-row:has-text("Leave policy") span:has-text("overdue")');
      expect.includes(await late.innerText(), '2 overdue', 'late count');
      expect.equal(await late.getAttribute('class'), 'small', 'late count class (grey, like the other counts)');
    },
  },
  {
    name: `${R4}auditor · register dates are labelled`,
    path: 'demo&report', viewports: ALL,
    run: async ({ texts, expect }) => {
      expect.equal(JSON.stringify(await texts('.rail-block.register label.range-field')), JSON.stringify(['From', 'To']), 'range labels');
    },
  },
  {
    name: `${R4}auditor · no due date reads plain read, not on time`,
    path: 'demo&settings',
    run: async ({ page, click, toast, download, expect }) => {
      await mustReadBlock(page).locator('input[type=date]').fill('');
      await click('button:text-is("Change date")');
      expect.includes(await toast(), 'Due date cleared · no reminders', 'done line');
      const { body } = await download('.rail-block.register button:text-is("Download the register (CSV)")');
      const lim = rowsOf(body, 'must read').find((r) => r.includes('"Lim Wei (lim)"'));
      expect.true(Boolean(lim) && lim.includes('"read"') && !lim.includes('on time'), `Lim Wei must read row: ${lim}`);
    },
  },
  {
    name: `${R4}auditor · report CSV names approvers with account ids`,
    path: 'demo&report',
    run: async ({ download, expect }) => {
      const { body } = await download('.report-controls button:text-is("Download this list")');
      expect.includes(rowsOf(body, 'waiting').join('\n'), 'Lim Wei (Legal, lim)', 'waiting row person');
    },
  },

  // ---- Round four · CFO
  {
    name: `${R4}cfo · Next for you opens the next change`,
    path: 'demo', viewports: ['1280', '390'],
    run: async ({ page, toast, text, expect }) => {
      await approveAll(page);
      expect.includes(await toast(), 'Next for you · “Count public holidays in leave”', 'done line');
      await page.locator('.done-line .next-link').click(); await page.waitForTimeout(200);
      expect.equal(await text('.doc-title'), 'Leave policy', 'page');
      expect.includes(await page.locator('.modes .tab.on').getAttribute('title'), 'Count public holidays in leave', 'open tab (8 Dec: full title in the tooltip)');
      expect.equal(await page.locator('.strip').count(), 1, 'strip on the next change');
    },
  },
  {
    name: `${R4}cfo · done line sits clear of the strip`,
    path: 'demo', viewports: ALL,
    run: async ({ page, expect }) => {
      await tickLast(page);
      await visibleButton(page, 'Approve this wording').click(); await page.waitForTimeout(150);
      const pos = await page.evaluate(() => { const d = document.querySelector('.done-line').getBoundingClientRect(); const s = document.querySelector('.strip').getBoundingClientRect(); return { top: d.top, bottom: d.bottom, strip: Math.max(0, s.bottom), h: window.innerHeight }; });
      expect.atLeast(pos.top, pos.strip, 'done line top against the strip bottom');
      expect.atLeast(pos.top, pos.h / 2, 'done line in the lower half');
    },
  },
  {
    name: `${R4}cfo · last tick does not move the page`,
    path: 'demo', viewports: ALL,
    run: async ({ page, expect }) => {
      await page.evaluate(() => window.scrollTo(0, 150)); await page.waitForTimeout(100);
      const before = await page.evaluate(() => window.scrollY);
      await domClick(page, '#change-1 .verdict-ok'); await page.waitForTimeout(250);
      expect.equal(await page.evaluate(() => window.scrollY), before, 'scrollY after the last tick');
    },
  },
  {
    name: `${R4}cfo · landscape first screen shows the change`,
    path: 'demo', viewports: ['844x390'],
    run: async ({ page, expect }) => {
      expect.true(await inView(page, '.strip'), 'strip on the first screen');
      expect.true(await inView(page, '.summary-line'), 'money line on the first screen');
    },
  },
  {
    name: `${R4}cfo · no approve link after approving`,
    path: 'demo', viewports: ALL,
    run: async ({ page, text, expect }) => {
      await tickLast(page);
      expect.equal(await text('.strip-approve'), 'Go to approve', 'strip link before approving');
      await visibleButton(page, 'Approve this wording').click(); await page.waitForTimeout(150);
      expect.equal(await page.locator('.strip-approve').count(), 0, 'strip link after approving');
    },
  },
  {
    name: `${R4}cfo · no strip on a scheduled change`,
    path: 'demo&page=1&change=1-5', viewports: ALL,
    run: async ({ page, text, expect, demoDay }) => {
      expect.equal(await page.locator('.strip, .summary-line').count(), 0, 'strip and summary on a scheduled change');
      expect.equal(await text('.doc-wrap > p.doc-note'), `Approved · live from ${demoDay('2027-01-01')}`, 'state line');
    },
  },
  {
    name: `${R4}cfo · Leave policy counts its open changes`,
    path: 'demo', viewports: ALL,
    run: async ({ text, expect }) => {
      expect.includes(await text('.nav-row:has-text("Leave policy")'), 'waiting on you · 2 overdue', 'left list row'); // round 38e: waiting on you replaces the in-review count
    },
  },
  {
    name: `${R4}cfo · report has an amount column`,
    path: 'demo&report', viewports: ['1280'],
    run: async ({ page, text, expect }) => {
      expect.true(await page.locator('table.report th button:has-text("Amount")').count() === 1, 'amount header');
      expect.equal(await text('table.report tr:has-text("Raise the support fee") td.amount'), 'RM 40 → RM 60', 'amount cell');
    },
  },
  {
    name: `${R4}cfo · folded answers say a suggestion is waiting`,
    path: 'demo&mine', viewports: ALL,
    run: async ({ text, expect }) => {
      expect.equal(await text('#change-1 .verdicts > summary'), 'Legal and CFO have answered · 1 suggestion', 'fold line');
    },
  },

  // ---- Round four · legal
  {
    name: `${R4}legal · objection drops the block back to quiet`,
    path: 'demo',
    run: async ({ page, click, expect }) => {
      await click('#change-1 button:text-is("Not this")');
      await page.locator('#change-1 textarea').fill('No source for the RM 50 limit.');
      await click('#change-1 .sentence-form button:text-is("Send")');
      await click('button:text-is("Object with my notes")');
      const block = page.locator('.rail-block', { hasText: 'You objected' });
      expect.equal(await block.getAttribute('class'), 'rail-block quiet', 'your approval block class');
      expect.equal(await block.locator('button.primary').count(), 0, 'primary buttons in the block');
    },
  },
  {
    name: `${R4}legal · Until shows only after Delegate is pressed`,
    path: 'demo', viewports: ALL,
    run: async ({ page, click, expect }) => {
      expect.equal(await page.locator('label.until').isVisible(), false, 'Until before Delegate');
      await click('button:text-is("Delegate to…")');
      expect.equal(await page.locator('label.until').isVisible(), true, 'Until after Delegate');
    },
  },

  // ---- Round four · owner
  {
    name: `${R4}owner · left list heading says Pages and Travel opens`,
    path: 'demo', viewports: ALL,
    run: async ({ page, click, text, expect }) => {
      expect.match(await text('.board-nav p.label'), /^pages$/i, 'heading');
      if (await page.locator('.nav-toggle:visible').count()) await click('.nav-toggle'); // round 23: a phone folds the list
      await click('.nav-row:has-text("Travel policy")');
      expect.equal(await text('.doc-title'), 'Travel policy', 'page opened');
    },
  },
  {
    name: `${R4}owner · report toggle and export read apart`,
    path: 'demo&report', viewports: ALL,
    run: async ({ texts, expect }) => {
      expect.equal(JSON.stringify(await texts('.report-controls button')), JSON.stringify(['Show everyone · 3', 'Download this list', 'Usual approvers ›']), 'controls');
    },
  },
  {
    name: `${R4}owner · usual note follows the approver list`,
    path: 'demo&propose=3',
    run: async ({ page, text, expect }) => {
      expect.includes(await text('.who-reviews:has(.reviewers)'), 'Sending saves these as this page’s usual', 'save note');
      await page.locator('.who-reviews .chip button[aria-label="Remove"]').first().click(); await page.waitForTimeout(100);
      expect.equal((await page.locator('.who-reviews:has(.reviewers) > p.small.muted').first().innerText()).trim(), '', 'usual note after removing one');
    },
  },
  {
    name: `${R4}owner · replace does not offer someone already on the change`,
    path: 'demo&mine',
    run: async ({ page, click, text, expect }) => {
      await click('summary[aria-label="More for Lim Wei"]');
      await click('button:text-is("Replace Lim Wei")');
      await pickerFor(page, 'Replace Lim Wei').locator('input').fill('Mei');
      await page.waitForTimeout(100);
      expect.equal(await text('.picker:has(button:text-is("Replace Lim Wei")) .results'), 'Nobody found by that name', 'Mei Tan offered');
    },
  },
  {
    name: `${R4}owner · overdue Must read is loud for the owner only`,
    path: 'demo&settings&overdue', viewports: ALL,
    run: async ({ page, base, text, expect, demoDay }) => {
      const line = mustReadBlock(page).locator('p.error:not(.small)');
      expect.equal(await line.innerText(), `Overdue since ${demoDay('2026-11-01')} · 3 still to read`, 'owner overdue line (round 38c: settings has no top bar date, so the date is here)');
      await page.goto(`${base}?demo&current&overdue`); await page.waitForTimeout(300);
      expect.equal(await text('.topbar-right p.warn-text'), `Version 7 · overdue since ${demoDay('2026-11-01')}`, 'top bar line');
    },
  },

  // ---- Round four · proposer
  {
    name: `${R4}proposer · reword count counts only this wording`,
    path: 'demo&mine', viewports: ALL,
    run: async ({ page, click, expect }) => {
      expect.equal(await page.locator('.rail-block.status button:has-text("Reword")').first().innerText(), 'Reword · 1 approval back to waiting', 'reword button');
      await click('button:text-is("Use Legal’s wording")');
      await visibleButton(page, 'Yes, reword').click(); await page.waitForTimeout(200);
      expect.equal(await page.locator('.rail-block.status button:has-text("Reword")').first().innerText(), 'Reword from your edits', 'reword button with nothing approved');
    },
  },
  {
    name: `${R4}proposer · propose on a phone brings the form into view`,
    path: 'demo&current', viewports: PHONES,
    run: async ({ page, text, expect }) => {
      await page.locator('button:has-text("Propose your edits")').click();
      expect.true(await waitInView(page, '.rail-block.steps'), 'step card in view');
      expect.includes(await text('.rail-block.steps .steps-head'), 'Step 2 of 4', 'lands on step 2');
    },
  },
  {
    name: `${R4}proposer · replace never offers the proposer`,
    path: 'demo&mine',
    run: async ({ page, click, text, expect }) => {
      await click('summary[aria-label="More for Lim Wei"]');
      await click('button:text-is("Replace Lim Wei")');
      await pickerFor(page, 'Replace Lim Wei').locator('input').fill('Dana');
      await page.waitForTimeout(100);
      expect.equal(await text('.picker:has(button:text-is("Replace Lim Wei")) .results'), 'Nobody found by that name', 'Dana offered');
    },
  },
  {
    name: `${R4}proposer · the why shows once`,
    path: 'demo&mine', viewports: ALL,
    run: async ({ page, expect }) => {
      expect.equal(await page.locator('.doc .why').count(), 1, 'why lines on the page');
      expect.equal(await page.locator('.rail-block.status .row-tag:text-is("Why")').count(), 0, 'why row on the rail');
    },
  },
  {
    name: `${R4}proposer · a suggestion is open for the proposer`,
    path: 'demo&mine', viewports: ALL,
    run: async ({ page, text, expect }) => {
      expect.equal(await page.locator('#change-1 .verdicts').getAttribute('open'), '', 'fold open');
      expect.includes(await text('#change-1 .verdicts'), 'Suggests “Any single invoice above RM 50 needs a purchase order number; a bank reference is not accepted as one.”', 'suggested wording');
    },
  },

  // ---- Round four · reader
  {
    name: `${R4}reader · reading one sentence says so`,
    path: 'demo&current', viewports: ALL,
    run: async ({ page, text, expect }) => {
      // Round 31: one meaning of read, per version; the sentence card no longer has its own read button.
      await page.locator('.doc .sentence', { hasText: 'Urgent tickets are answered' }).click(); await page.waitForTimeout(150);
      expect.includes(await text('#receipt-card'), 'Urgent tickets are answered within six hours.', 'card open');
      expect.equal(await page.locator('button:text-is("I’ve read this sentence")').count(), 0, 'no per-sentence read button');
      expect.equal(await page.locator('section.acks button:text-is("I’ve read version 7")').count(), 1, 'the read is per version');
    },
  },
  {
    name: `${R4}reader · sentence link scrolls to its card on a phone`,
    path: 'demo&current&sentence', viewports: PHONES,
    run: async ({ page, text, expect }) => {
      expect.true(await waitInView(page, '#receipt-card'), 'record card in view on load');
      expect.equal(await text('#receipt-card .picked-q'), 'Urgent tickets are answered within six hours.', 'picked sentence');
    },
  },
  {
    name: `${R4}reader · popup says since and Must read`,
    path: 'demo&view=popup', viewports: ALL,
    run: async ({ page, expect, demoDay }) => {
      const line = (await page.locator('#panel > p.small').first().innerText()).replace(/\s+/g, ' ');
      expect.equal(line, `Read by ${demoDay('2027-05-01')} · 1 sentence changed`, 'popup since line (round 31: the date leads)');
      expect.equal(await page.locator('#panel > p.small a:text-is("1 sentence changed")').count(), 1, 'since link');
    },
  },
  {
    name: `${R4}reader · since line opens the changed sentence`,
    path: 'demo&current', viewports: ALL,
    run: async ({ page, text, expect }) => {
      await page.locator('.acks a:text-is("1 sentence changed")').click(); await page.waitForTimeout(150);
      expect.equal(await text('#receipt-card .picked-q'), 'Urgent tickets are answered within six hours.', 'card sentence');
    },
  },
  {
    name: `${R4}reader · the since mark has words on a phone`,
    path: 'demo&current', viewports: PHONES,
    run: async ({ page, text, expect }) => {
      expect.true(await page.locator('.since-note').isVisible(), 'since note visible');
      expect.equal(await text('.since-note'), 'Changed since version 6', 'since note');
    },
  },
  {
    name: `${R4}reader · marks stay after the read`,
    path: 'demo&current', viewports: ALL,
    run: async ({ page, click, text, expect }) => {
      await click('button:text-is("I’ve read version 7")');
      expect.equal(await text('.acks p:has-text("Changed since")'), 'Changed since version 6 · 1 sentence changed · marked on the page', 'since line after the read');
      expect.equal(await page.locator('.doc .since').count(), 1, 'marks after the read');
    },
  },
  {
    name: `${R4}reader · overdue reads overdue, no count for a reader`,
    path: 'demo&current&reader&overdue', viewports: ALL,
    run: async ({ page, base, text, expect, demoDay }) => {
      expect.equal(await text('.topbar-right p.warn-text'), `Version 7 · overdue since ${demoDay('2026-11-01')}`, 'top bar line');
      await page.goto(`${base}?demo&settings&reader&overdue`); await page.waitForTimeout(300);
      expect.equal(await mustReadBlock(page).locator('p.error:not(.small)').count(), 0, 'red lines for a reader');
      // Round 38 P3: the reader sees only their own line, never the others' count.
      expect.equal(await mustReadBlock(page).locator('p:has-text("still to read")').count(), 0, 'no count for a reader');
    },
  },
];
