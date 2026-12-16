// Persona rounds five and six: one check per finding fixed since, quoting the screen as it reads today.
const ALL = ['1280', '390', '844x390'];
const PHONES = ['390', '844x390'];
const R5 = 'personas · round 5 · ';
const R6 = 'personas · round 6 · ';

// Blocks and pickers found by what they hold, not by position in the rail.
const approvalBlock = (page) => page.locator('.rail-block', { hasText: /your approval/i }).first();
const mustReadBlock = (page) => page.locator('.rail-block:has(input[placeholder="Add a person by name"])');
const picker = (page, label) => page.locator('.picker', { has: page.getByRole('button', { name: label, exact: true }) }).first();
const searchIn = async (page, label, query) => {
  const p = picker(page, label);
  await p.getByRole('button', { name: label, exact: true }).click();
  await p.locator('input').fill(query);
  await page.waitForTimeout(200);
  return p;
};
// The approvers field on step 3; the date field shares its class.
const WHO = '.who-reviews:has(input[placeholder="Add an approver by name"])';
const csvRows = (body) => body.split('\n').slice(1);
const rowsOf = (body, type) => csvRows(body).filter((r) => r.startsWith(`"${type}",`));
// Dana ticks the second sentence and approves: the one approval the demo has left for her.
const approveAsDana = async ({ page, click }) => {
  await click('#change-1 .verdict-ok');
  await approvalBlock(page).getByRole('button', { name: 'Approve this wording' }).click();
  await page.waitForTimeout(200);
};
const setRange = async (page, from, to) => {
  if (!(await page.locator('.rail-block.register').count())) { await page.locator('.board-nav .report-row').click(); await page.waitForTimeout(150); } // round 38: the range lives on the report
  await page.locator('label.range-field:has-text("From") input').fill(from);
  await page.locator('label.range-field:has-text("To") input').fill(to);
};

module.exports = [
  // ---- Owner · Dana Ong
  {
    name: `${R5}owner · step 3 says sending saves the usual approvers`,
    path: 'demo&propose=3', viewports: ALL,
    run: async ({ text, expect }) => expect.includes(await text(WHO), 'Sending saves these as this page’s usual', 'step 3 approvers'),
  },
  {
    name: `${R6}owner · usual note stays honest after removing an approver`,
    path: 'demo&propose=3', viewports: ['1280'],
    run: async ({ page, text, expect }) => {
      expect.includes(await text(WHO), 'Usual approvers for this page · change them here', 'note before edit');
      await page.locator('.who-reviews .chip', { hasText: 'Lim Wei' }).getByRole('button', { name: 'Remove' }).click();
      await page.waitForTimeout(150);
      const after = await text(WHO);
      expect.excludes(after, 'Usual approvers for this page', 'note after removing Lim Wei');
      expect.includes(after, 'Sending saves these as this page’s usual', 'save line after removing Lim Wei');
    },
  },
  {
    name: `${R5}owner · space usual approvers can be seen and set, and step 3 starts from them`,
    path: 'demo&settings', viewports: ['1280'],
    run: async ({ page, text, toast, click, expect }) => {
      const block = await text('.rail-block.usual');
      expect.includes(block, 'New changes in this space start here', 'usual block');
      expect.includes(block, 'Required on every change', 'usual block');
      await page.locator('.rail-block.usual .chip', { hasText: 'Lim Wei' }).getByRole('button', { name: 'Remove' }).click();
      await click('.rail-block.usual button:has-text("Save usual approvers")');
      expect.equal(await toast(), '✓ Usual approvers saved · HR, CFO', 'save toast');
      await click('.modes .tab:text-is("Current")');
      await click('button:has-text("Propose your edits")');
      await page.waitForTimeout(200);
      await page.locator('input[placeholder="e.g. Raise the support fee"]').fill('Fee change');
      await click('.steps-nav button:has-text("Next")');
      const who = await text(WHO);
      expect.includes(who, 'From this space · change them here', 'step 3 note');
      expect.excludes(who, 'Lim Wei', 'step 3 approvers');
      expect.includes(who, 'Mei Tan', 'step 3 approvers');
    },
  },
  {
    name: `${R5}owner · replace a departed approver everywhere at once`,
    path: 'demo&settings', viewports: ['1280'],
    run: async ({ page, toast, click, expect }) => {
      await click('.rail-block.usual summary:has-text("Replace someone everywhere")');
      const p = await searchIn(page, 'Replace Lim Wei everywhere', 'Far');
      await p.getByRole('button', { name: 'Farah Lim' }).click();
      await page.waitForTimeout(200);
      expect.match(await toast(), /^✓ Replaced on \d+ changes? by Priya · skipped \d+ · usual lists updated$/, 'replace everywhere toast');
    },
  },
  {
    name: `${R6}owner · replace everywhere also updates the usual list`,
    path: 'demo&settings', viewports: ['1280'],
    run: async ({ page, text, click, expect }) => {
      await click('.rail-block.usual summary:has-text("Replace someone everywhere")');
      const p = await searchIn(page, 'Replace Lim Wei everywhere', 'Far');
      await p.getByRole('button', { name: 'Farah Lim' }).click();
      await page.waitForTimeout(200);
      const chips = (await page.locator('.rail-block.usual .chip').allTextContents()).join(' | ');
      expect.includes(chips, 'Farah Lim', 'usual chips');
      expect.excludes(chips, 'Lim Wei', 'usual chips');
      expect.includes(await text('.topbar .tab:has-text("Raise the support fee")'), 'waiting on', 'tab still open');
    },
  },
  {
    name: `${R5}owner · Travel policy row opens Travel policy on the demo`,
    path: 'demo', viewports: ['1280'],
    run: async ({ text, click, expect }) => {
      await click('.nav-row:has-text("Travel policy")');
      expect.equal(await text('.doc-title'), 'Travel policy', 'page after the Travel row');
      
    },
  },
  {
    name: `${R5}owner · Remove from Must read asks first`,
    path: 'demo&settings', viewports: ['1280'],
    run: async ({ page, toast, expect }) => {
      const block = mustReadBlock(page);
      await block.locator('.chip', { hasText: 'Lim Wei' }).getByRole('button', { name: 'Remove' }).click();
      await page.waitForTimeout(150);
      expect.includes(await block.innerText(), 'Remove Lim Wei from Must read?', 'confirm line');
      expect.equal(await block.locator('.chip').count(), 4, 'chips before yes');
      await block.getByRole('button', { name: 'Yes, remove' }).click();
      await page.waitForTimeout(150);
      expect.equal(await toast(), '✓ Removed Lim Wei from Must read', 'remove toast');
      expect.equal(await block.locator('.chip').count(), 3, 'chips after yes');
    },
  },
  {
    name: `${R5}owner · Travel policy fits the landscape page list`,
    path: 'demo', viewports: ['844x390'],
    run: async ({ page, expect }) => {
      const box = await page.locator('.nav-row:has-text("Travel policy")').boundingBox();
      expect.atMost(box.x + box.width, 844, 'Travel policy row right edge');
    },
  },
  {
    name: `${R5}owner · one red mark per late report row`,
    path: 'demo&report', viewports: ['1280'],
    run: async ({ page, expect }) => {
      const row = page.locator('tr.late-row').first();
      expect.includes(await row.locator('.late').innerText(), 'late', 'late chip');
      const [days, chip, plain] = await Promise.all([row.locator('td.days').evaluate((e) => getComputedStyle(e).color), row.locator('.late').evaluate((e) => getComputedStyle(e).color), row.locator('td').first().evaluate((e) => getComputedStyle(e).color)]);
      expect.true(days !== chip, `day count colour ${days} differs from the late chip ${chip}`);
      expect.equal(days, plain, 'day count colour matches plain cells');
    },
  },
  {
    name: `${R6}owner · a past Must read date says it is past`,
    path: 'demo&settings', viewports: ['1280'],
    run: async ({ page, toast, expect }) => {
      const block = mustReadBlock(page);
      await block.locator('input[type=date]').fill('2026-11-01');
      await page.waitForTimeout(100);
      expect.includes(await block.innerText(), 'That date is past', 'line under the date');
      await block.getByRole('button', { name: 'Change date' }).click();
      await page.waitForTimeout(150);
      const t = await toast();
      expect.equal(t, '✓ Must read by 1 Nov 2026 · that date is past', 'past date toast');
      expect.excludes(t, 'reminders three days before', 'past date toast');
    },
  },

  // ---- Legal · Farah Lim
  {
    name: `${R5}legal · objection said once, no doubled quote`,
    path: 'demo', viewports: ['1280'],
    run: async ({ page, toast, click, expect }) => {
      await click('#change-1 button:has-text("Not this")');
      await page.locator('#change-1 textarea').fill('No source for the premium rate');
      await page.locator('#change-1 .sentence-form').getByRole('button', { name: 'Send', exact: true }).click();
      await page.waitForTimeout(150);
      await approvalBlock(page).getByRole('button', { name: 'Object with my notes' }).click();
      await page.waitForTimeout(200);
      expect.equal(await toast(), '✓ Sent to Priya · 1 note · posted on the page', 'object toast');
      const block = await approvalBlock(page).innerText();
      expect.match(block, /You objected · \d{1,2} \w{3,4} \d{4}/, 'your approval');
      expect.excludes(block, '““', 'your approval');
      expect.equal(block.split('No source for the premium rate').length - 1, 1, 'times the note is said in your approval');
    },
  },
  {
    name: `${R5}legal · objector's Approvals row is one short line`,
    path: 'demo', viewports: ['1280'],
    run: async ({ page, click, expect }) => {
      await click('#change-1 button:has-text("Not this")');
      await page.locator('#change-1 textarea').fill('No source for the premium rate');
      await page.locator('#change-1 .sentence-form').getByRole('button', { name: 'Send', exact: true }).click();
      await page.waitForTimeout(150);
      await approvalBlock(page).getByRole('button', { name: 'Object with my notes' }).click();
      await page.waitForTimeout(200);
      const row = (await page.locator('.related-row', { hasText: 'Dana Ong' }).first().innerText()).replace(/\s+/g, ' ');
      expect.includes(row, 'objected · notes on the sentences', 'Dana Ong approvals row');
      expect.excludes(row, 'No source for the premium rate', 'Dana Ong approvals row');
    },
  },
  {
    name: `${R5}legal · done line sits at the bottom on a laptop, clear of the strip`,
    path: 'demo', viewports: ['1280'],
    run: async ({ page, click, expect }) => {
      await approveAsDana({ page, click });
      const [box, strip] = await Promise.all([page.locator('.done-line').boundingBox(), page.locator('.strip').boundingBox()]);
      expect.atLeast(box.y, 900 / 2, 'done line top');
      expect.atLeast(box.y, strip.y + strip.height, 'done line below the strip');
    },
  },
  {
    name: `${R5}legal · earlier-wording fold marks what was added since`,
    path: 'demo&mine', viewports: ['1280'],
    run: async ({ page, text, expect }) => {
      await page.locator('.related-row', { hasText: 'Lim Wei' }).locator('.lozenge-button').click();
      await page.waitForTimeout(150);
      expect.match(await text('.signed'), /Earlier wording · approved \d{1,2} \w{3,4} \d{4}/, 'fold head');
      expect.equal(JSON.stringify(await page.locator('.signed q s').allInnerTexts()), '["55"]', 'struck in the signed text');
      const added = await page.locator('.signed-now mark').allInnerTexts();
      expect.includes(added.join(' | '), '60', 'marked in the Now line');
      expect.includes(added.join(' | '), 'or RM 90 for premium seats.', 'marked in the Now line');
    },
  },
  {
    name: `${R5}legal · signed copy per approver downloads`,
    path: 'demo&mine', viewports: ['1280'],
    run: async ({ click, download, toast, expect }) => {
      await click('summary:text-is("Signed copies")');
      const { name, body } = await download('.signed-copy:text-is("Lim Wei")');
      expect.equal(name, 'Service-fee-schedule-1-3-Lim-Wei-signed.txt', 'file name');
      for (const line of ['Page: Service fee schedule', 'Approver: Lim Wei', 'Account id: lim', 'Version: 1 of the wording (current is 2)', '1. The support fee is RM 55 per seat a month.']) expect.includes(body, line, 'signed copy');
      expect.equal(await toast(), `✓ Downloaded ${name}`, 'download toast');
    },
  },
  {
    name: `${R6}legal · signed copy carries a SHA-256 of the sentences`,
    path: 'demo', viewports: ['1280'],
    run: async ({ page, click, download, expect }) => {
      await click('summary:text-is("Signed copies")');
      const { body } = await download('.signed-copy:text-is("Mei Tan")');
      expect.includes(body, 'Approver: Mei Tan', 'signed copy');
      const sha = /SHA-256 of the sentences signed \(one per line, UTF-8\): ([0-9a-f]{64})/.exec(body);
      expect.true(sha, 'SHA-256 line');
      const sentences = body.split('Sentences signed:\n')[1].split('\n').filter((l) => /^\d+\. /.test(l)).map((l) => l.replace(/^\d+\. /, '')).join('\n');
      const again = await page.evaluate(async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join(''), sentences);
      expect.equal(sha[1], again, 'SHA-256 of the signed sentences');
    },
  },
  {
    name: `${R6}legal · no Replace on the viewer's own row`,
    path: 'demo&mine', viewports: ['1280'],
    run: async ({ page, expect }) => {
      await page.locator('summary[aria-label="More for Lim Wei"]').click(); await page.waitForTimeout(100);
      expect.equal(await page.getByRole('button', { name: 'Replace Dana Ong', exact: true }).count(), 0, 'Replace Dana Ong buttons');
      expect.equal(await page.getByRole('button', { name: 'Replace Lim Wei', exact: true }).count(), 1, 'Replace Lim Wei buttons');
    },
  },
  {
    name: `${R6}legal · Why said once, on the page`,
    path: 'demo', viewports: ['1280'],
    run: async ({ text, expect }) => {
      expect.equal(await text('.doc .why'), 'Why · Support costs rose; large invoices were paid without purchase orders.', 'page Why');
      expect.excludes(await text('.rail-block.status'), 'Support costs rose', 'rail status block');
    },
  },

  // ---- Proposer · Priya Nair
  {
    name: `${R5}proposer · Replace picker leaves out people already on the change`,
    path: 'demo&mine', viewports: ['1280'],
    run: async ({ page, expect }) => {
      await page.locator('summary[aria-label="More for Lim Wei"]').click(); await page.waitForTimeout(100);
      const p = await searchIn(page, 'Replace Lim Wei', 'Mei');
      expect.equal((await p.locator('.results').innerText()).trim(), 'Nobody found by that name', 'results for Mei');
      await p.locator('input').fill('Dana');
      await page.waitForTimeout(200);
      expect.equal((await p.locator('.results').innerText()).trim(), 'Nobody found by that name', 'results for Dana');
      await p.locator('input').fill('Far');
      await page.waitForTimeout(200);
      expect.equal((await p.locator('.results').innerText()).trim(), 'Farah Lim', 'results for Far');
    },
  },
  {
    name: `${R5}proposer · a change that can never publish says so`,
    path: 'demo&mine', viewports: ['1280'],
    run: async ({ text, expect }) => expect.equal(await text('.rail-block.status .cannot'), 'Can’t publish · you are an approver on it · replace yourself under Approvals', 'change block'),
  },
  {
    name: `${R5}proposer · Sent by you lists my changes and flags the stuck one`,
    path: 'demo&report', viewports: ['1280', '390'],
    run: async ({ page, expect }) => {
      // Round 12: no Sent by you table. Round 31: own changes waiting on others are rows under Your changes.
      expect.equal(await page.locator('h2', { hasText: 'Sent by you' }).count(), 0, 'no Sent by you table');
      const row = (await page.locator('table.yours-elsewhere tr', { hasText: 'Carry over five unused leave days' }).innerText()).replace(/\s+/g, ' ');
      expect.includes(row, 'Leave policy', 'sent row');
      expect.match(row, /can’t publish you are an approver on it/i, 'sent row');
    },
  },
  {
    name: `${R5}proposer · Waiting on you leaves out my own stuck change`,
    path: 'demo&report', viewports: ['1280'],
    run: async ({ page, text, expect }) => {
      expect.equal(await text('h1.title'), 'All open changes · 3', 'report title (round 38: one title, as the nav row)');
      const first = (await page.locator('table.report:not(.yours-elsewhere)').first().innerText()).replace(/\s+/g, ' ');
      expect.excludes(first, 'Carry over five unused leave days', 'Waiting on you rows');
      expect.includes(first, 'Count public holidays in leave', 'Waiting on you rows');
    },
  },
  {
    name: `${R6}proposer · no focus ring for the proposer`,
    path: 'demo&mine', viewports: ALL,
    run: async ({ page, expect }) => {
      expect.equal(await page.locator('.changed.focus').count(), 0, 'focus rings');
      expect.equal(await page.locator('.strip').count(), 0, 'review strips');
    },
  },
  {
    name: `${R6}proposer · stuck change shows Can't publish in Sent by you from the proposer seat`,
    path: 'demo&mine&report', viewports: ['1280'],
    run: async ({ page, expect }) => {
      // Round 12: the own-changes lines under Waiting on you carry what Sent by you did.
      const sent = (await page.locator('.yours-elsewhere').innerText()).replace(/\s+/g, ' ');
      expect.includes(sent, 'Raise the support fee and require purchase orders', 'sent rows');
      expect.equal(await page.locator('.yours-elsewhere .lozenge').count(), 2, 'Can’t publish flags');
    },
  },

  // ---- CFO · Marcus Tan
  {
    name: `${R5}cfo · no page jump on the last tick at the page end`,
    path: 'demo', viewports: ['1280'],
    run: async ({ page, expect }) => {
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(100);
      const before = await page.evaluate(() => window.scrollY);
      expect.atLeast(before, 1, 'scrolled to the page end');
      await page.locator('#change-1 .verdict-ok').evaluate((b) => b.click());
      await page.waitForTimeout(250);
      expect.equal(await page.evaluate(() => window.scrollY), before, 'scrollY after the last tick');
    },
  },
  {
    name: `${R5}cfo · strip segments and the answered line are thumb-sized`,
    path: 'demo', viewports: PHONES,
    run: async ({ page, expect }) => {
      const segs = await page.locator('.strip .seg').evaluateAll((es) => es.map((e) => e.getBoundingClientRect().height));
      expect.equal(segs.length, 2, 'strip segments');
      for (const h of segs) expect.atLeast(h, 32, 'strip segment height');
      // A ticked sentence folds its answered line away; the open one shows it.
      const lines = await page.locator('.verdicts > summary').evaluateAll((es) => es.map((e) => e.getBoundingClientRect().height).filter((h) => h > 0));
      expect.atLeast(lines.length, 1, 'answered lines on screen');
      for (const h of lines) expect.atLeast(h, 32, 'answered line height');
    },
  },
  {
    name: `${R5}cfo · Next for you lands on the next change in the demo`,
    path: 'demo', viewports: ['1280', '390'],
    run: async ({ page, text, toast, click, expect }) => {
      await approveAsDana({ page, click });
      expect.match(await toast(), /^✓ Approved · approved by everyone · Publish on .+ · Next for you · “Count public holidays in leave”$/, 'approve toast');
      await click('.done-line .next-link');
      await page.waitForTimeout(150);
      expect.equal(await text('.doc-title'), 'Leave policy', 'page after Next for you');
      expect.includes(await page.locator('.topbar .tab.on').getAttribute('title'), 'Count public holidays in leave', 'open tab (8 Dec: full title in the tooltip)');
      expect.includes(await text('.strip'), '0 of 1 sentence', 'strip on the next change');
    },
  },
  {
    name: `${R5}cfo · Leave policy row counts its open changes`,
    path: 'demo', viewports: ['1280', '390'],
    run: async ({ text, expect }) => {
      const row = await text('.nav-row:has-text("Leave policy")');
      expect.includes(row, 'waiting on you', 'Leave policy row'); // round 38e: "waiting on you" stands in for "2 in review"
      expect.excludes(row, 'in review', 'Leave policy row');
      expect.excludes(row, 'none open', 'Leave policy row');
    },
  },
  {
    name: `${R5}cfo · done line leaves on its own`,
    path: 'demo', viewports: PHONES,
    run: async ({ page, click, expect }) => {
      await page.clock.install();
      await approveAsDana({ page, click });
      expect.equal(await page.locator('.done-line').count(), 1, 'done lines after approving');
      await page.clock.runFor(6500);
      await page.waitForTimeout(100);
      expect.equal(await page.locator('.done-line').count(), 0, 'done lines after 6.5 s');
    },
  },
  {
    name: `${R5}cfo · report shows the amount`,
    path: 'demo&report', viewports: ['1280', '390'],
    run: async ({ page, expect }) => {
      expect.includes((await page.locator('table.report').first().innerText()).replace(/\s+/g, ' '), 'RM 40 → RM 60', 'report rows');
      const amount = await page.locator('table.report tr', { hasText: 'Raise the support fee' }).locator('td.amount').innerText();
      expect.includes(amount, 'RM 40 → RM 60', 'amount cell');
    },
  },
  {
    name: `${R5}cfo · report rows are cards on a phone`,
    path: 'demo&report', viewports: ['390'],
    run: async ({ page, expect }) => {
      const row = page.locator('table.report tr', { hasText: 'Raise the support fee' }).first();
      expect.equal(await row.evaluate((e) => getComputedStyle(e).display), 'flex', 'report row display');
      const box = await row.boundingBox();
      expect.atMost(box.x + box.width, 390, 'card right edge');
      const sent = page.locator('table.yours-elsewhere tr', { hasText: 'Carry over five unused leave days' }).first();
      expect.includes((await sent.innerText()).replace(/\s+/g, ' '), 'Remind', 'card holds Remind (round 31: not on rows waiting on you)');
    },
  },
  {
    name: `${R6}cfo · an open question shows on the sentence's answered line`,
    path: 'demo', viewports: ['1280', '390'],
    run: async ({ text, expect }) => expect.equal(await text('#change-0 .verdicts > summary'), 'Legal and CFO have answered · 1 question', 'sentence 1 answered line'),
  },
  {
    name: `${R6}cfo · Replace names the approver in full`,
    path: 'demo&mine', viewports: ['1280'],
    run: async ({ page, expect }) => {
      await page.locator('summary[aria-label="More for Lim Wei"]').click(); await page.waitForTimeout(100);
      expect.equal(await page.getByRole('button', { name: 'Replace Lim Wei', exact: true }).count(), 1, 'Replace Lim Wei');
      expect.equal(await page.getByRole('button', { name: 'Replace Lim', exact: true }).count(), 0, 'Replace Lim');
    },
  },

  // ---- Auditor · Grace Ho
  {
    name: `${R5}auditor · demo read keeps the earlier read in the register`,
    path: 'demo&current', viewports: ['1280'],
    run: async ({ page, download, expect }) => {
      await page.locator('section.acks').getByRole('button', { name: /read version 7/ }).click();
      await page.waitForTimeout(150);
      await page.locator('.modes .tab:text-is("Page settings")').click(); await page.waitForTimeout(150);
      const { body } = await download('.rail-block.register button:has-text("Download the register (CSV)")');
      const reads = rowsOf(body, 'read').filter((r) => r.includes('"Dana Ong (dana)"'));
      expect.true(reads.some((r) => /"6","\d{4}-\d{2}-\d{2}T09:00:00\.000Z"/.test(r) && r.endsWith('"older version","",""')), `Dana's v6 read kept: ${JSON.stringify(reads)}`);
      expect.true(reads.some((r) => r.includes('"7"') && r.includes('"current"')), `Dana's v7 read: ${JSON.stringify(reads)}`);
    },
  },
  {
    name: `${R5}auditor · publisher carries an account id`,
    path: 'demo&settings', viewports: ['1280'],
    run: async ({ download, expect }) => {
      const { body } = await download('.rail-block.register button:has-text("Download the register (CSV)")');
      expect.true(rowsOf(body, 'receipt').every((r) => /"(Sam Lee \(sam\)|Dana Ong \(dana\))"/.test(r)), 'receipt rows name the publisher with an id');
      expect.includes(rowsOf(body, 'version')[0], '"Sam Lee (sam)"', 'version row published by');
    },
  },
  {
    name: `${R5}auditor · all pages file holds every page`,
    path: 'demo&settings', viewports: ['1280'],
    run: async ({ download, toast, expect }) => {
      const { name, body } = await download('.rail-block.register button:has-text("Download the register (CSV)")');
      expect.equal(name, 'audit-register-all-pages-all-time.csv', 'file name');
      const pages = [...new Set(csvRows(body).map((r) => r.split('","')[1]))].sort();
      expect.true(pages.includes('Leave policy') && pages.includes('Service fee schedule'), `pages in the file: ${JSON.stringify(pages)}`);
      expect.match(await toast(), /^✓ Downloaded audit-register-all-pages-all-time\.csv · \d+ rows/, 'download toast');
    },
  },
  {
    name: `${R5}auditor · register date boxes are labelled`,
    path: 'demo&report', viewports: ['1280', '390'],
    run: async ({ page, expect }) => {
      const labels = await page.locator('label.range-field').evaluateAll((ls) => ls.map((l) => `${l.firstChild.textContent}:${l.querySelector('input[type=date]') ? 'date' : 'none'}`));
      expect.equal(JSON.stringify(labels), '["From:date","To:date"]', 'register range labels');
    },
  },
  {
    name: `${R5}auditor · a dated register keeps the frozen Must read rows`,
    path: 'demo&settings', viewports: ['1280'],
    run: async ({ page, download, expect, demoIso }) => {
      const [from, to] = [demoIso('2026-10-01'), demoIso('2026-10-31')]; // demo dates shift with today
      await setRange(page, from, to);
      const { name, body } = await download('.rail-block.register button:has-text("Download the register (CSV)")');
      expect.equal(name, `audit-register-all-pages-${from}-to-${to}.csv`, 'file name');
      expect.equal(rowsOf(body, 'must read at due date').length, 5, 'must read at due date rows in October');
      expect.equal(rowsOf(body, 'version').length, 1, 'version in force row');
    },
  },
  {
    name: `${R5}auditor · report CSV names people with account ids`,
    path: 'demo&report', viewports: ['1280'],
    run: async ({ download, expect }) => {
      const { body } = await download('.report-controls button:has-text("Download this list")');
      expect.includes(body, 'Lim Wei (Legal, lim)', 'report CSV person');
      expect.includes(body, 'Dana Ong (HR, dana)', 'report CSV person');
    },
  },
  {
    name: `${R5}auditor · overdue said loud once, receipt box grey`,
    path: 'demo&current&overdue', viewports: ['1280'],
    run: async ({ page, expect, demoDay }) => {
      const top = page.locator('.topbar-right p', { hasText: 'overdue since' });
      expect.equal((await top.innerText()).trim(), `Version 7 · overdue since ${demoDay('2026-11-01')}`, 'top bar line');
      expect.includes(await top.getAttribute('class'), 'warn-text', 'top bar line class');
      // Round 12: said once; the receipt box no longer repeats it.
      expect.equal(await page.locator('section.acks p', { hasText: 'overdue since' }).count(), 0, 'receipt box line');
    },
  },
  {
    name: `${R6}auditor · a period before today drops live Must read rows`,
    path: 'demo&settings', viewports: ['1280'],
    run: async ({ page, download, expect }) => {
      await setRange(page, '2026-01-01', '2026-03-31');
      const { body } = await download('.rail-block.register button:has-text("Download the register (CSV)")');
      expect.equal(rowsOf(body, 'must read').length, 0, 'live must read rows in Q1 2026');
      expect.equal(rowsOf(body, 'version').length, 1, 'version in force row');
    },
  },
  {
    name: `${R6}auditor · removing a person keeps their verdict at the due date`,
    path: 'demo&settings', viewports: ['1280'],
    run: async ({ page, download, expect }) => {
      const block = mustReadBlock(page);
      await block.locator('.chip', { hasText: 'Lim Wei' }).getByRole('button', { name: 'Remove' }).click();
      await block.getByRole('button', { name: 'Yes, remove' }).click();
      await page.waitForTimeout(150);
      const { body } = await download('.rail-block.register button:has-text("Download the register (CSV)")');
      expect.equal(rowsOf(body, 'must read').filter((r) => r.includes('"Service fee schedule"') && r.includes('Lim Wei (lim)')).length, 0, 'live must read rows for Lim Wei');
      const frozen = rowsOf(body, 'must read at due date');
      expect.true(frozen.some((r) => r.includes('"Lim Wei (lim)"') && r.includes('"read on time"')), 'Lim Wei frozen row');
      expect.true(frozen.some((r) => r.includes('"Farah Lim (farah)"') && r.includes('"not read"')), 'Farah Lim frozen row');
    },
  },
  {
    name: `${R6}auditor · moving the due date leaves the frozen verdicts alone`,
    path: 'demo&settings', viewports: ['1280'],
    run: async ({ page, download, expect }) => {
      const block = mustReadBlock(page);
      await block.locator('input[type=date]').fill('');
      await block.getByRole('button', { name: 'Change date' }).click();
      await page.waitForTimeout(150);
      const { body } = await download('.rail-block.register button:has-text("Download the register (CSV)")');
      expect.true(rowsOf(body, 'must read').some((r) => r.includes('"Lim Wei (lim)"') && r.includes('"read",')), 'live row reads "read" with no date');
      expect.true(rowsOf(body, 'must read at due date').some((r) => r.includes('"Lim Wei (lim)"') && r.includes('"read on time"')), 'frozen row still "read on time"');
    },
  },

  // ---- Reader · Sam Ng
  {
    name: `${R5}reader · popup Jira count is its own line`,
    path: 'demo&view=popup', viewports: ['1280', '390'],
    run: async ({ page, expect }) => {
      const lines = await page.evaluate(() => [...document.querySelectorAll('p')].map((p) => p.textContent));
      expect.true(lines.includes('1 Jira decision'), `popup lines: ${JSON.stringify(lines)}`);
      const stray = await page.evaluate(() => [...document.querySelectorAll('div')].some((d) => [...d.childNodes].some((n) => n.nodeType === 3 && n.textContent.includes('Jira'))));
      expect.equal(stray, false, 'bare Jira text node');
    },
  },
  {
    name: `${R5}reader · popup since line links the change`,
    path: 'demo&view=popup', viewports: ['1280', '390'],
    run: async ({ page, expect, demoDay }) => {
      const line = page.locator('p.small', { hasText: '1 sentence changed' }).first();
      expect.equal((await line.innerText()).replace(/\s+/g, ' ').trim(), `Read by ${demoDay('2027-05-01')} · 1 sentence changed`, 'popup since line (round 31: the date leads)');
      expect.equal(await line.locator('a').innerText(), '1 sentence changed', 'link in the since line');
    },
  },
  {
    name: `${R5}reader · no Propose button for someone who cannot edit`,
    path: 'demo&current&reader', viewports: ['1280', '390'],
    run: async ({ page, text, expect, demoDay }) => {
      expect.equal(await page.getByRole('button', { name: /Propose your edits|Continue your change/ }).count(), 0, 'propose buttons');
      expect.equal(await page.locator('.topbar .button.primary').count(), 0, 'primary buttons in the top bar');
      expect.equal(await text('.topbar-right'), `You must read version 7 by ${demoDay('2027-05-01')}`, 'reader top bar');
    },
  },
  {
    name: `${R5}reader · phone since mark says what it means`,
    path: 'demo&current', viewports: ['390'],
    run: async ({ page, text, expect }) => {
      expect.equal(await text('.since-note'), 'Changed since version 6', 'since note');
      expect.true(await page.locator('.since-note').isVisible(), 'since note visible');
    },
  },
  {
    name: `${R5}reader · marks stay after I've read`,
    path: 'demo&current', viewports: ['1280'],
    run: async ({ page, text, toast, expect }) => {
      await page.locator('section.acks').getByRole('button', { name: /read version 7/ }).click();
      await page.waitForTimeout(150);
      expect.match(await toast(), /^✓ Read version 7 · recorded \d{1,2} \w{3,4} \d{4}$/, 'read toast');
      expect.equal(await page.locator('.doc .since').count(), 1, 'since marks after the read');
      const acks = await text('section.acks');
      expect.includes(acks, 'Changed since version 6 · 1 sentence changed · marked on the page', 'receipt box');
      expect.match(acks, /✓ You read version 7 on/, 'receipt box');
    },
  },
  {
    name: `${R5}reader · since link opens the record card`,
    path: 'demo&current', viewports: ['1280', '390'],
    run: async ({ page, text, expect }) => {
      await page.locator('section.acks a', { hasText: '1 sentence changed' }).click();
      await page.waitForTimeout(250);
      const card = await text('#receipt-card');
      expect.includes(card, 'Urgent tickets are answered within six hours.', 'record card');
      expect.includes(card, 'Replaced: “Urgent tickets are answered within four hours.”', 'record card');
    },
  },
  {
    name: `${R5}reader · a sentence under review says so on Current`,
    path: 'demo&current', viewports: ['1280', '390'],
    run: async ({ page, text, click, expect }) => {
      const link = page.locator('.under-review').first();
      expect.equal((await link.innerText()).trim(), 'change under review ›', 'under review link');
      const before = await link.evaluate((a) => a.previousElementSibling.textContent);
      expect.equal(before, 'The support fee is RM 40 per seat a month.', 'sentence above the link');
      await click('.under-review');
      expect.includes(await text('.topbar .tab.on'), 'Raise the support fee', 'tab after the click');
    },
  },
  {
    name: `${R5}reader · a newer Jira decision is flagged against the version`,
    path: 'demo&current', viewports: ['1280'],
    run: async ({ text, expect, demoDay }) => expect.true((await text('.decision-flag')).startsWith(`Decided in PAY-512 after this version · ${demoDay('2026-11-04')}`), 'decision flag'),
  },
  {
    name: `${R5}reader · overdue shows no count to a reader`,
    path: 'demo&settings&reader&overdue', viewports: ['1280'],
    run: async ({ page, expect }) => {
      // Round 38 P3: a reader sees no one else's read status, so no count at all.
      expect.equal(await page.locator('.rail-block p', { hasText: /still to read/ }).count(), 0, 'no count for a reader');
      expect.equal(await page.locator('.rail .error:not(:empty)').count(), 0, 'red lines in the rail');
    },
  },
  {
    name: `${R6}reader · overdue top bar is amber for the reader, the count stays grey`,
    path: 'demo&current&reader&overdue', viewports: ['390'],
    run: async ({ page, expect, demoDay }) => {
      const top = page.locator('.topbar-right p');
      expect.equal((await top.innerText()).trim(), `Version 7 · overdue since ${demoDay('2026-11-01')}`, 'reader top bar');
      expect.includes(await top.getAttribute('class'), 'warn-text', 'reader top bar class');
      expect.equal(await page.locator('.rail-block p.error', { hasText: 'Overdue since' }).count(), 0, 'red overdue count');
    },
  },
];
