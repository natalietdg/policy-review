// Persona fixes: one check per fixed finding in codegeist-personas/PERSONA-FIXES.md sections 01, 02, 04 to 07.
// Each asserts the fixed behaviour on today's demo (Service fee schedule), quoting the screen.
const PHONE = ['390'];
const button = (page, name) => page.getByRole('button', { name, exact: true }).first();
const sentence = (page, text) => page.locator('.doc .sentence', { hasText: text }).first();
const approvalsBlock = (page) => page.locator('.rail-block', { hasText: /Approvals · \d of \d/i }).first();
const myApproval = (page) => page.locator('.rail-block', { hasText: /Your approval/i }).first();
// Dana's second sentence: the only one with a "Looks right" button on landing.
const tickLast = async (page) => { await page.locator('.verdict-ok').first().click(); await page.waitForTimeout(200); };
const csvRows = (body) => body.split('\n').map((line) => line.slice(1, -1).split('","'));
const pickPerson = async (page, scope, toggle, query, name) => {
  const more = scope.locator(`summary[aria-label="More for ${toggle.replace(/^Replace /, '')}"]`);
  if (await more.count()) { await more.first().click(); await page.waitForTimeout(100); }
  await scope.getByRole('button', { name: toggle, exact: true }).first().click();
  await scope.locator('input:visible').last().fill(query);
  await page.waitForTimeout(150);
  await scope.getByRole('button', { name, exact: true }).first().click();
  await page.waitForTimeout(200);
};

module.exports = [
  // ---- 01 · round 1 · shared findings ----
  {
    name: 'fixes · round 1 · Legal · Approve says what happened',
    path: 'demo', viewports: ['1280', '390'],
    run: async ({ page, toast, expect }) => {
      await tickLast(page);
      await button(page, 'Approve this wording').click(); await page.waitForTimeout(200);
      expect.includes(await toast(), 'Approved · approved by everyone · Publish on', 'done line');
    },
  },
  {
    name: 'fixes · round 1 · proposer · Reword asks once and says how many approvals go',
    path: 'demo&mine',
    run: async ({ page, expect }) => {
      const confirm = page.locator('.compose-actions', { hasText: 'Reword from your edits?' });
      expect.equal(await confirm.isVisible(), false, 'confirm row before the press');
      await button(page, 'Reword · 1 approval back to waiting').click(); await page.waitForTimeout(150);
      expect.includes((await confirm.innerText()).replace(/\s+/g, ' '), 'Reword from your edits? 1 approval back to waiting', 'confirm row');
      expect.true(await confirm.getByRole('button', { name: 'Yes, reword' }).isVisible(), 'Yes, reword shown');
      expect.true(await confirm.getByRole('button', { name: 'Keep as is' }).isVisible(), 'Keep as is shown');
    },
  },
  {
    name: 'fixes · round 1 · CFO · Earlier wording is a button that unfolds',
    path: 'demo&mine',
    run: async ({ page, text, expect }) => {
      const lozenge = page.locator('button.lozenge-button').first();
      expect.equal(await lozenge.getAttribute('aria-expanded'), 'false', 'aria-expanded before');
      await lozenge.click(); await page.waitForTimeout(150);
      expect.equal(await lozenge.getAttribute('aria-expanded'), 'true', 'aria-expanded after');
      expect.match(await text('.signed'), /^Earlier wording · approved \d{1,2} \w{3,4} 2026/, 'unfolded wording');
    },
  },
  {
    name: 'fixes · round 1 · reader · can ask about a sentence without approver rights',
    path: 'demo&current&reader',
    run: async ({ page, text, expect }) => {
      await sentence(page, 'Urgent tickets are answered within six hours.').click(); await page.waitForTimeout(150);
      await button(page, 'Ask about this sentence').click(); await page.waitForTimeout(150);
      const box = page.locator('#receipt-card textarea');
      expect.equal(await box.getAttribute('placeholder'), 'One question about this sentence', 'ask box');
      expect.true(await button(page, 'Ask').isDisabled(), 'Ask disabled while empty');
      expect.excludes(await text('.topbar'), 'Propose your edits', 'reader top bar');
    },
  },
  {
    name: 'fixes · round 1 · CFO · wait days on each pending approver',
    path: 'demo&mine',
    run: async ({ page, expect }) => {
      const block = (await approvalsBlock(page).innerText()).replace(/\s+/g, ' ');
      expect.match(block, /Dana Ong .*HR waiting \d+ days?/i, 'Dana row');
      expect.match(block, /Lim Wei .*Legal 1 suggestion · waiting \d+ days?/i, 'Lim row');
    },
  },
  {
    name: 'fixes · round 1 · reader · each read counter names what it counts',
    path: 'demo&sentence',
    run: async ({ text, expect }) => {
      expect.excludes(await text('#receipt-card'), 'Read this wording', 'no per-sentence read count (round 31: reads are per version)');
      expect.includes(await text('.rail'), '1 person has read version 7', 'version counter');
    },
  },
  {
    name: 'fixes · round 1 · CFO · who decides has names and who named them',
    path: 'demo&mine',
    run: async ({ page, text, expect }) => {
      expect.includes(await myApproval(page).innerText(), 'You can’t approve your own change · replace yourself under Approvals · Legal (Lim Wei), CFO (Mei Tan) and your replacement decide', 'proposer block (round 22 · 9: one instruction)');
      expect.match(await text('.rail'), /Approvals · 1 of 3 · named by Dana Ong/i, 'approvals label');
    },
  },

  // ---- 02 · round 1 · the eight fixes ----
  {
    name: 'fixes · round 1 · proposer · Use wording asks once before it resets',
    path: 'demo&mine',
    run: async ({ page, expect }) => {
      const confirm = page.locator('.compose-actions', { hasText: 'Use Legal’s wording?' });
      expect.equal(await confirm.isVisible(), false, 'confirm row before the press');
      await button(page, 'Use Legal’s wording').click(); await page.waitForTimeout(150);
      expect.includes((await confirm.innerText()).replace(/\s+/g, ' '), 'Use Legal’s wording? 1 approval back to waiting', 'confirm row');
      expect.true(await confirm.getByRole('button', { name: 'Not now' }).isVisible(), 'Not now shown');
    },
  },
  {
    name: 'fixes · round 1 · CFO · phone is one column',
    path: 'demo', viewports: PHONE,
    run: async ({ page, expect }) => {
      const doc = await page.locator('.doc').boundingBox();
      const rail = await page.locator('.rail').first().boundingBox();
      expect.atMost(Math.abs(rail.x - doc.x), 24, 'rail and page share a left edge');
      expect.atLeast(rail.y, doc.y + doc.height - 1, 'rail sits under the page');
    },
  },
  {
    name: 'fixes · round 1 · Legal · Change after approving takes the approval back',
    path: 'demo',
    run: async ({ page, toast, expect }) => {
      await tickLast(page);
      await button(page, 'Approve this wording').click(); await page.waitForTimeout(200);
      await page.locator('.my-verdict button', { hasText: 'Change' }).first().click(); await page.waitForTimeout(200);
      expect.includes(await toast(), 'Your approval is taken back · tick every sentence to approve again', 'done line');
      expect.match((await approvalsBlock(page).innerText()).replace(/\s+/g, ' '), /Dana Ong Waiting/i, 'Dana row');
    },
  },
  {
    name: 'fixes · round 1 · Legal · Object with my notes shows the notes first',
    path: 'demo',
    run: async ({ page, toast, expect }) => {
      await page.locator('#change-1').getByRole('button', { name: 'Not this', exact: true }).click(); await page.waitForTimeout(150);
      await page.locator('#change-1 textarea').fill('Card line is not enough');
      await page.locator('#change-1').getByRole('button', { name: 'Send', exact: true }).click(); await page.waitForTimeout(200);
      const block = (await myApproval(page).innerText()).replace(/\s+/g, ' ');
      expect.match(block, /Sentence 2 Not this: Card line is not enough CFO asked Priya: “Does RM 60 include GST\?” · not answered yet .*Object with my notes/i, 'notes above the button');
      await button(page, 'Object with my notes').click(); await page.waitForTimeout(200);
      expect.includes(await toast(), 'Sent to Priya · 1 note · posted on the page', 'done line');
    },
  },
  {
    name: 'fixes · round 1 · reader · a question is posted on the page',
    path: 'demo&current&reader',
    run: async ({ page, toast, expect }) => {
      await sentence(page, 'Urgent tickets are answered within six hours.').click(); await page.waitForTimeout(150);
      await button(page, 'Ask about this sentence').click(); await page.waitForTimeout(150);
      await page.locator('#receipt-card textarea').fill('Does this cover weekends?');
      await button(page, 'Ask').click(); await page.waitForTimeout(200);
      expect.includes(await toast(), 'Asked · Sam Lee is mentioned on the page', 'done line');
    },
  },
  {
    name: 'fixes · round 1 · auditor · version receipt at the top of Current',
    path: 'demo&current',
    run: async ({ page, expect, demoDay }) => {
      const first = (await page.locator('.rail > *').first().innerText()).replace(/\s+/g, ' ');
      expect.match(first, /^Version 7 is live/i, 'first rail block');
      expect.includes(first, `Legal (Lim Wei) · ${demoDay('2026-09-27')}, CFO (Mei Tan) · ${demoDay('2026-09-28')}`, 'approvers with roles and dates');
      expect.includes(first, `${demoDay('2026-10-01')}`, 'effective date');
    },
  },
  {
    name: 'fixes · round 1 · auditor · CSV carries version, approval and suggestion rows',
    path: 'demo&settings&mine',
    run: async ({ download, expect }) => {
      const { body } = await download('.rail-block.register button:has-text("Download the register (CSV)")');
      const types = new Set(csvRows(body).slice(1).map((r) => r[0]));
      for (const t of ['version', 'approval', 'suggestion']) expect.true(types.has(t), `row type ${t} in ${[...types].join(', ')}`);
    },
  },
  {
    name: 'fixes · round 1 · Legal · Earlier wording shows the wording they signed',
    path: 'demo&mine',
    run: async ({ page, text, expect }) => {
      await page.locator('button.lozenge-button').first().click(); await page.waitForTimeout(150);
      const fold = await text('.signed');
      expect.match(fold, /Earlier wording · approved .* RM 55 per seat a month\. Now The support fee is RM 60/i, 'signed against now');
          },
  },
  {
    name: 'fixes · round 1 · auditor · untracked sentence says Written before tracking',
    path: 'demo&current',
    run: async ({ page, text, expect }) => {
      await sentence(page, 'This schedule sets the fees clients pay').click(); await page.waitForTimeout(150);
      expect.includes(await text('#receipt-card'), 'No approval on record · from before version 7', 'record card');
    },
  },
  {
    name: 'fixes · round 1 · proposer · conflict shown at step 4 before Send',
    path: 'demo&propose=4',
    run: async ({ text, expect }) => {
      expect.includes(await text('.rail'), 'Conflict · “Raise the support fee and require purchase orders” also changes “The support fee is RM 40 per seat a month.” · whichever publishes second stops', 'step 4');
    },
  },

  // ---- 04 · round 2 · findings on the fixed build ----
  {
    name: 'fixes · round 2 · auditor · AI draft is not filed under Past',
    path: 'demo',
    run: async ({ page, expect }) => {
      expect.equal(await page.locator('details.past').count(), 0, 'Past folds');
      expect.equal(await page.locator('.topbar .tab.draft').count(), 1, 'AI draft tabs');
      expect.excludes(await page.locator('.topbar').innerText(), 'withdrawn', 'top bar');
    },
  },
  {
    name: 'fixes · round 2 · proposer · Cancel publish asks, then confirms',
    path: 'demo&page=1&change=1-5',
    run: async ({ page, toast, expect, demoDay }) => {
      await button(page, `Cancel the ${demoDay('2027-01-01')} publish`).click(); await page.waitForTimeout(150);
      expect.true(await page.getByText(`Cancel the ${demoDay('2027-01-01')} publish? Approvals stay.`).isVisible(), 'confirm row');
      await page.locator('.reason-input:visible').first().fill('Date moved'); await button(page, 'Yes, cancel').click(); await page.waitForTimeout(200);
      expect.includes(await toast(), 'Publish cancelled · approvals stand · press Publish when ready', 'done line');
    },
  },
  {
    name: 'fixes · round 2 · proposer · done line stays in view on a scrolled rail',
    path: 'demo&mine',
    run: async ({ page, expect }) => {
      await page.evaluate(() => window.scrollTo(0, 400)); await page.waitForTimeout(100);
      await button(page, 'Reword · 1 approval back to waiting').click();
      await page.locator('.compose-actions', { hasText: 'Reword from your edits?' }).getByRole('button', { name: 'Yes, reword' }).click(); await page.waitForTimeout(200);
      const box = await page.locator('.done-line').boundingBox();
      expect.true(box, 'done line drawn');
      expect.atLeast(box.y, 0, 'done line top'); expect.atMost(box.y + box.height, page.viewportSize().height, 'done line bottom');
    },
  },
  {
    name: 'fixes · round 2 · CFO · phone strip sticks, landscape list is static',
    path: 'demo', viewports: ['390', '844x390'],
    run: async ({ page, expect, vp }) => {
      if (vp === '390') {
        await page.evaluate(() => window.scrollTo(0, 900)); await page.waitForTimeout(150);
        const top = await page.evaluate(() => document.querySelector('.strip').getBoundingClientRect().top);
        expect.atMost(Math.abs(top), 2, 'strip top while scrolled');
      } else {
        expect.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.board-nav')).position), 'static', 'page list position');
      }
    },
  },
  {
    name: 'fixes · round 2 · Legal · a wording with a semicolon is one note',
    path: 'demo',
    run: async ({ page, expect }) => {
      await page.locator('#change-1').getByRole('button', { name: 'Suggest wording', exact: true }).click(); await page.waitForTimeout(150);
      await page.locator('#change-1 textarea').fill('Receipt needed; card line is not enough.');
      await page.locator('#change-1').getByRole('button', { name: 'Send wording', exact: true }).click(); await page.waitForTimeout(200);
      const block = (await myApproval(page).innerText()).replace(/\s+/g, ' ');
      expect.match(block, /Sentence 2 suggested “Receipt needed; card line is not enough\.”/i, 'note row');
      expect.equal((block.match(/Sentence \d/gi) ?? []).length, 1, 'note rows');
    },
  },
  {
    name: 'fixes · round 2 · owner · left list recounts after an action',
    path: 'demo&page=1&change=1-5',
    run: async ({ page, text, expect, demoDay }) => {
      expect.includes(await text('.nav-row:has-text("Service fee schedule")'), 'waiting on you · 2 scheduled', 'before'); // round 38e: waiting on you replaces the in-review count
      await button(page, `Cancel the ${demoDay('2027-01-01')} publish`).click();
      await page.locator('.reason-input:visible').first().fill('Date moved'); await button(page, 'Yes, cancel').click(); await page.waitForTimeout(200);
      expect.includes(await text('.nav-row:has-text("Service fee schedule")'), 'waiting on you · 1 scheduled', 'after cancel');
    },
  },
  {
    name: 'fixes · round 2 · reader · proposed sentence card, headings not clickable, ask form closes',
    path: 'demo',
    run: async ({ page, text, expect, demoDay }) => {
      await sentence(page, 'The support fee is RM 60 per seat a month').click(); await page.waitForTimeout(150);
      expect.includes(await text('#receipt-card'), `Proposed in “Raise the support fee and require purchase orders” · not live yet · effective ${demoDay('2026-12-01')} if approved`, 'record card');
      await button(page, 'Ask about this sentence').click(); await page.waitForTimeout(150);
      expect.equal(await page.locator('#receipt-card textarea').count(), 1, 'ask form open');
      await sentence(page, 'Invoices are payable within 30 days.').click(); await page.waitForTimeout(150);
      expect.equal(await page.locator('#receipt-card textarea').count(), 0, 'ask form after a new pick');
      await page.locator('.doc .heading', { hasText: 'Billing' }).first().click(); await page.waitForTimeout(150);
      expect.includes(await text('#receipt-card q'), 'Invoices are payable within 30 days.', 'heading click keeps the pick');
      expect.equal(await page.locator('.doc .heading[tabindex]').count(), 0, 'focusable headings');
    },
  },
  {
    name: 'fixes · round 2 · auditor · wait line counts from the reword, none once scheduled',
    path: 'demo',
    run: async ({ page, base, expect }) => {
      expect.match((await approvalsBlock(page).innerText()).replace(/\s+/g, ' '), /waiting \d+ days? · reworded (today|\d+ days? ago)/, 'open change');
      await page.goto(`${base}?demo&page=1&change=1-5`); await page.waitForTimeout(300);
      expect.excludes(await approvalsBlock(page).innerText(), 'waiting', 'scheduled change');
    },
  },
  {
    name: 'fixes · round 2 · auditor · CSV has at and state, no read sentence rows, publisher',
    path: 'demo&settings',
    run: async ({ download, expect }) => {
      const rows = csvRows((await download('.rail-block.register button:has-text("Download the register (CSV)")')).body);
      const head = rows[0];
      for (const col of ['at', 'state', 'published by']) expect.true(head.includes(col), `column ${col} in ${head.join(',')}`);
      expect.true(!rows.some((r) => r[0] === 'read sentence'), 'no read sentence rows: nothing writes them');
      const version = rows.find((r) => r[0] === 'version');
      expect.match(version[head.indexOf('published by')], /\S/, 'publisher on the version row');
    },
  },
  {
    name: 'fixes · round 2 · auditor · dates carry the year, a past date warns',
    path: 'demo&propose=3',
    run: async ({ page, text, expect, demoDay }) => {
      expect.true((await page.locator('.modes .tab').evaluateAll((n) => n.map((x) => x.title))).some((t) => t.includes(`live from ${demoDay('2027-02-01')}`)), 'top bar date (8 Dec: in the tab tooltip)');
      await page.locator('.rail input[type=date]').first().fill('2020-01-01'); await page.waitForTimeout(150);
      expect.includes(await text('.rail'), '1 Jan 2020 is past · it publishes as soon as everyone approves', 'step 3');
    },
  },
  {
    name: 'fixes · round 2 · Legal · a question stays on the approved row',
    path: 'demo',
    run: async ({ page, expect }) => {
      expect.match((await approvalsBlock(page).innerText()).replace(/\s+/g, ' '), /Mei Tan Approved CFO \d{1,2} \w{3,4} 2026 · 1 question · 1 open/i, 'CFO row');
    },
  },
  {
    name: 'fixes · round 2 · proposer · the propose form survives leaving',
    path: 'demo&propose=2',
    run: async ({ page, base, expect }) => {
      await page.locator('.rail label', { hasText: 'Title' }).locator('input').fill('Keep this title'); await page.waitForTimeout(100);
      await page.goto(`${base}?demo&current`); await page.waitForTimeout(300);
      const resume = page.locator('.topbar button', { hasText: 'Continue your change' }).first();
      expect.equal((await resume.innerText()).trim(), 'Continue your change · 2 sentences', 'Current button');
      await resume.click(); await page.waitForTimeout(200);
      expect.true(await page.locator('.rail').innerText().then((t) => t.includes('Keep this title')) || await page.locator('.rail input').first().inputValue() === 'Keep this title', 'title restored');
    },
  },
  {
    name: 'fixes · round 2 · Legal · an empty objection is refused',
    path: 'demo',
    run: async ({ page, expect }) => {
      await myApproval(page).getByRole('button', { name: 'Object', exact: true }).first().click(); await page.waitForTimeout(150);
      const send = page.locator('.rail .compose.form button.button', { hasText: 'Object' });
      expect.true(await send.isDisabled(), 'Object disabled while empty');
      await page.locator('.rail .compose.form textarea').first().fill('Too steep');
      expect.equal(await send.isDisabled(), false, 'Object enabled with a reason');
      await page.locator('#change-1').getByRole('button', { name: 'Not this', exact: true }).click(); await page.waitForTimeout(150);
      expect.true(await page.locator('#change-1').getByRole('button', { name: 'Send', exact: true }).isDisabled(), 'Not this Send disabled while empty');
    },
  },
  {
    name: 'fixes · round 2 · Legal · approving says the objection is withdrawn',
    path: 'demo',
    run: async ({ page, toast, expect }) => {
      await myApproval(page).getByRole('button', { name: 'Object', exact: true }).first().click(); await page.waitForTimeout(150);
      await page.locator('.rail .compose.form textarea').first().fill('Too steep');
      await page.locator('.rail .compose.form button.button', { hasText: 'Object' }).click(); await page.waitForTimeout(200);
      await tickLast(page);
      await button(page, 'Approve this wording').click(); await page.waitForTimeout(200);
      expect.includes(await toast(), 'Approved · your objection is withdrawn · approved by everyone', 'done line');
    },
  },

  // ---- 06 · round 3 · the twelve calls ----
  {
    name: 'fixes · round 3 · proposer · Remind late approvers from the report',
    path: 'demo&report',
    run: async ({ page, toast, expect }) => {
      expect.equal(await page.locator('table.report tr', { hasText: 'Count public holidays in leave' }).getByRole('button', { name: 'Remind' }).count(), 0, 'no Remind on a row waiting on you (round 31)');
      const row = page.locator('table.yours-elsewhere tr', { hasText: 'Carry over five unused leave days' }).first();
      await row.getByRole('button', { name: 'Remind' }).click(); await page.waitForTimeout(200);
      expect.includes(await toast(), 'Reminded Dana Ong and Mei Tan · on the page', 'done line');
      expect.match((await row.innerText()).replace(/\s+/g, ' '), /reminded \d{1,2} \w{3,4} \d{4}/, 'report row');
    },
  },
  {
    name: 'fixes · round 3 · auditor · Must read is edited by page editors only, and logged',
    path: 'demo&settings&reader',
    run: async ({ page, base, text, expect, download }) => {
      const block = page.locator('.rail-block:has(p.label:text-is("Must read"))').first();
      expect.includes((await block.innerText()).replace(/\s+/g, ' '), 'Set by whoever can edit this page', 'reader Must read');
      expect.equal(await block.locator('input, button').count(), 0, 'reader controls');
      await page.goto(`${base}?demo&settings`); await page.waitForTimeout(300);
      const rows = csvRows((await download('.rail-block.register button:has-text("Download the register (CSV)")')).body);
      expect.atLeast(rows.filter((r) => r[0] === 'must read changed').length, 1, 'must read changed rows');
    },
  },
  {
    name: 'fixes · round 3 · owner · usual approvers prefill step 3',
    path: 'demo&propose=3',
    run: async ({ text, expect }) => {
      const rail = await text('.rail');
      expect.includes(rail, 'Usual approvers for this page · change them here', 'step 3');
      expect.includes(rail, 'Lim Wei ·', 'Lim prefilled'); expect.includes(rail, 'Mei Tan ·', 'Mei prefilled');
    },
  },
  {
    name: 'fixes · round 3 · owner · Replace an approver keeps the other approvals',
    path: 'demo&mine',
    run: async ({ page, toast, expect }) => {
      await pickPerson(page, approvalsBlock(page), 'Replace Lim Wei', 'Far', 'Farah Lim');
      expect.includes(await toast(), 'Farah Lim replaces Lim Wei as Legal · told on the page · other approvals stand', 'done line');
      expect.match((await approvalsBlock(page).innerText()).replace(/\s+/g, ' '), /Mei Tan Approved/i, 'CFO approval stands');
    },
  },
  {
    name: 'fixes · round 3 · proposer · answer a question; it reads answered',
    path: 'demo&mine',
    run: async ({ page, toast, expect }) => {
      await button(page, 'Answer').click(); await page.waitForTimeout(150);
      const send = button(page, 'Send answer');
      expect.true(await send.isDisabled(), 'Send answer disabled while empty');
      await page.locator('.doc .sentence-form textarea').fill('Yes, RM 60 includes GST.');
      await send.click(); await page.waitForTimeout(200);
      expect.includes(await toast(), 'Answered · Mei Tan told on the page', 'done line');
      expect.match((await approvalsBlock(page).innerText()).replace(/\s+/g, ' '), /1 question · answered/, 'CFO row');
    },
  },
  {
    name: 'fixes · round 3 · Legal · a used wording counts as their tick',
    path: 'demo&mine',
    run: async ({ page, toast, expect }) => {
      await button(page, 'Use Legal’s wording').click();
      await page.locator('.compose-actions', { hasText: 'Use Legal’s wording?' }).getByRole('button', { name: 'Yes, reword' }).click(); await page.waitForTimeout(200);
      expect.includes(await toast(), 'Reworded with Legal’s wording · their tick stays', 'done line');
    },
  },
  {
    name: 'fixes · round 3 · proposer · a reword says unchanged ticks stay',
    path: 'demo&mine',
    run: async ({ page, toast, expect }) => {
      await button(page, 'Reword · 1 approval back to waiting').click();
      await page.locator('.compose-actions', { hasText: 'Reword from your edits?' }).getByRole('button', { name: 'Yes, reword' }).click(); await page.waitForTimeout(200);
      expect.includes(await toast(), 'Reworded · unchanged ticks stay · approvers asked again', 'done line');
    },
  },
  {
    name: 'fixes · round 3 · Legal · a ticked sentence keeps was and why',
    path: 'demo',
    run: async ({ page, expect }) => {
      const ticked = page.locator('#change-0');
      expect.true(await ticked.evaluate((n) => n.matches('.mine-ok') || !!n.querySelector('.mine-ok')), 'sentence 1 ticked');
      expect.true(await ticked.locator('.was').isVisible(), 'was line visible');
      expect.includes(await ticked.locator('.was').innerText(), 'was: The support fee is RM 40 per seat a month.', 'was line');
      expect.true(await page.locator('.doc .why').first().isVisible(), 'why visible');
    },
  },
  {
    name: 'fixes · round 3 · reader · since you last read, and a personal Must read line',
    path: 'demo&current',
    run: async ({ page, text, toast, expect, demoDay }) => {
      const rail = await text('.rail');
      expect.includes(rail, 'Since you read version 6 · 1 sentence changed · marked on the page', 'since line');
      expect.includes(await text('.topbar'), `You must read version 7 by ${demoDay('2027-05-01')}`, 'Must read line (round 12: said once, in the top bar)');
      expect.atLeast(await page.locator('.doc .since').count(), 1, 'changed sentence marked');
      await button(page, 'I’ve read version 7').click(); await page.waitForTimeout(200);
      expect.match(await toast(), /Read version 7 · recorded \d{1,2} \w{3,4} \d{4}/, 'ack line');
    },
  },
  {
    name: 'fixes · round 3 · CFO · phone card scrolls into view',
    path: 'demo&sentence', viewports: PHONE,
    run: async ({ page, expect }) => {
      await page.waitForTimeout(300);
      const top = await page.evaluate(() => document.getElementById('receipt-card').getBoundingClientRect().top);
      expect.atLeast(top, -2, 'card top'); expect.atMost(top, 80, 'card top');
    },
  },
  {
    name: 'fixes · round 3 · auditor · register ties rows to a change and a wording',
    path: 'demo&settings',
    run: async ({ page, toast, download, expect }) => {
      const rows = csvRows((await download('.rail-block.register button:has-text("Download the register (CSV)")')).body);
      expect.equal(rows[0].length, 21, 'columns (round 9 adds control)');
      for (const col of ['proposal', 'wording']) expect.true(rows[0].includes(col), `column ${col}`);
      const approval = rows.find((r) => r[0] === 'approval');
      expect.match(approval.join(','), /\((Legal|HR|CFO), (lim|dana|mei)\)/, 'account id on approval row');
      await download('.rail-block.register button:has-text("Download the register (CSV)")');
      expect.match(await toast(), /^✓ Downloaded .*\.csv · \d+ rows/, 'all pages done line');
    },
  },
  {
    name: 'fixes · round 3 · CFO · money line under the strip',
    path: 'demo', viewports: ['1280', '390'],
    run: async ({ text, expect }) => {
      expect.equal(await text('.summary-line'), 'RM 40 → RM 60 (+50%) · RM 90 new · RM 50 new · you are the last approver', 'money line');
    },
  },
  {
    name: 'fixes · round 3 · proposer · the why travels to step 4',
    path: 'demo&propose=4',
    run: async ({ text, expect }) => {
      expect.includes(await text('.rail'), 'Why · Support costs rose; training was given free.', 'step 4 read-back');
    },
  },
  {
    name: 'fixes · round 3 · owner · the report has Mine, Remind, Publishes soon and CSV',
    path: 'demo&report',
    run: async ({ page, text, expect, demoDay }) => {
      expect.equal(await page.getByRole('button', { name: 'Remind' }).count(), 1, 'Remind on the sent row only (round 31: none on rows waiting on you)');
      expect.true(await button(page, 'Show everyone · 3').isVisible(), 'mine toggle');
      expect.true(await button(page, 'Download this list').isVisible(), 'CSV');
      const body = await text('main, .board');
      expect.includes(body, 'Publishes soon · 2', 'calendar heading');
      expect.includes(body, `“Answer disputed invoices within 10 days” · Sam Lee ${demoDay('2027-01-01')}`, 'calendar row');
    },
  },
  {
    name: 'fixes · round 3 · polish · and-lists on the publish line and the popup',
    path: 'demo&mine',
    run: async ({ page, base, text, expect }) => {
      expect.true((await page.locator('.modes .tab').evaluateAll((n) => n.map((x) => x.title))).some((t) => t.includes('waiting on Legal and HR')), 'tab line (round 31: the Publish block waits until it can be pressed)');
      await page.goto(`${base}?demo&view=popup`); await page.waitForTimeout(300);
      const lines = (await page.evaluate(() => document.body.innerText)).split('\n').map((l) => l.trim());
      expect.true(lines.includes('Waiting on HR · “Raise the support fee and require purchase orders”'), `popup lines ${JSON.stringify(lines)}`);
    },
  },

  // ---- 07 · stickiness audit ----
  {
    name: 'fixes · stickiness · P1 · a link opens the board on that page and change',
    path: 'demo&page=2&change=2-1',
    run: async ({ page, text, expect }) => {
      expect.includes(await text('.nav-row.on'), 'Leave policy', 'page');
      expect.includes(await page.locator('.topbar .tab.on').getAttribute('title'), 'Count public holidays in leave', 'change (8 Dec: full title in the tooltip)');
    },
  },
  {
    name: 'fixes · stickiness · P3 · last tick brings the approve block into view',
    path: 'demo', viewports: PHONE,
    run: async ({ page, expect }) => {
      await tickLast(page); await page.waitForTimeout(300);
      const box = await page.locator('.rail-block.review').boundingBox();
      expect.atLeast(box.y, 0, 'approve block top'); expect.atMost(box.y + 40, page.viewportSize().height, 'approve block top');
    },
  },
  {
    name: 'fixes · stickiness · P6 · popup says what changed since you read',
    path: 'demo&view=popup',
    run: async ({ page, expect, demoDay }) => {
      expect.includes(await page.evaluate(() => document.body.innerText), `Read by ${demoDay('2027-05-01')} · 1 sentence changed`, 'popup');
    },
  },
  {
    name: 'fixes · stickiness · P9 · Must read pages with no change are on the board',
    path: 'demo',
    run: async ({ text, expect, demoDay }) => {
      expect.equal(await text('.nav-row:has-text("Travel policy")'), `Travel policy 5 of 12 to read · by ${demoDay('2026-12-01')}`, 'page row');
    },
  },
  {
    name: 'fixes · stickiness · P10 · delegate per person until a date',
    path: 'demo',
    run: async ({ page, toast, expect }) => {
      const block = myApproval(page);
      await block.getByRole('button', { name: 'Delegate to…', exact: true }).click(); await page.waitForTimeout(150);
      await block.locator('label.until input').fill('2026-11-30');
      await block.locator('.picker input:not([type=date])').fill('Far'); await page.waitForTimeout(150);
      await block.getByRole('button', { name: 'Farah Lim', exact: true }).click(); await page.waitForTimeout(200);
      expect.includes(await toast(), 'Delegated to Farah Lim · until 30 Nov 2026 · told on the page', 'done line');
    },
  },
  {
    name: 'fixes · stickiness · P11 · report opens on Mine when rows wait on you',
    path: 'demo&report',
    run: async ({ page, text, expect }) => {
      expect.equal(await text('h1.title'), 'All open changes · 3', 'report title (round 38: one title, as the nav row)');
      expect.true(await button(page, 'Show everyone · 3').isVisible(), 'toggle offers everyone');
    },
  },
  {
    name: 'fixes · stickiness · P12 · approve line offers what is next for you',
    path: 'demo',
    run: async ({ page, toast, expect }) => {
      await tickLast(page);
      await button(page, 'Approve this wording').click(); await page.waitForTimeout(200);
      expect.includes(await toast(), 'Next for you · “Count public holidays in leave”', 'done line');
    },
  },
  {
    name: 'fixes · stickiness · P13 · notes list as they land',
    path: 'demo',
    run: async ({ page, expect }) => {
      await page.locator('#change-0 .my-verdict button', { hasText: 'Change' }).click(); await page.waitForTimeout(200);
      await page.locator('#change-0').getByRole('button', { name: 'Not this', exact: true }).click(); await page.waitForTimeout(150);
      await page.locator('#change-0 textarea').fill('RM 60 is too steep');
      await page.locator('#change-0').getByRole('button', { name: 'Send', exact: true }).click(); await page.waitForTimeout(200);
      const block = (await myApproval(page).innerText()).replace(/\s+/g, ' ');
      expect.match(block, /Sentence 1 Not this: RM 60 is too steep/i, 'note listed');
      expect.includes(block, 'Review the next sentence · 1 left', 'still one to go');
    },
  },
  {
    name: 'fixes · stickiness · P14 · Object with my notes hides while an objection stands',
    path: 'demo',
    run: async ({ page, expect }) => {
      await page.locator('#change-1').getByRole('button', { name: 'Not this', exact: true }).click(); await page.waitForTimeout(150);
      await page.locator('#change-1 textarea').fill('Card line is not enough');
      await page.locator('#change-1').getByRole('button', { name: 'Send', exact: true }).click(); await page.waitForTimeout(200);
      await button(page, 'Object with my notes').click(); await page.waitForTimeout(200);
      expect.equal(await page.getByRole('button', { name: 'Object with my notes' }).count(), 0, 'Object with my notes buttons');
      expect.true(await button(page, 'Withdraw my objection').isVisible(), 'Withdraw my objection shown');
    },
  },
  {
    name: 'fixes · stickiness · P15 · Propose lands on step 2',
    path: 'demo&current',
    run: async ({ page, text, expect }) => {
      await button(page, 'Propose your edits · 2 sentences').click(); await page.waitForTimeout(200);
      const rail = await text('.rail');
      expect.includes(rail, 'Step 2 of 4', 'step');
      expect.match(rail, /✓ Changes 2 sentences Edit/i, 'step 1 folded');
    },
  },
  {
    name: 'fixes · stickiness · P17 · add a group to Must read by name',
    path: 'demo&settings',
    run: async ({ page, toast, expect }) => {
      await page.getByPlaceholder('Add a group by name').fill('Sal'); await page.waitForTimeout(150);
      await button(page, 'Sales').click(); await page.waitForTimeout(200);
      expect.includes(await toast(), 'Added group Sales to Must read · 3 people now', 'done line (round 9: a group stays a group)');
    },
  },
  {
    name: 'fixes · stickiness · P18 · register date range and a typed done line',
    path: 'demo&report',
    run: async ({ page, toast, download, expect }) => {
      const all = await download('.rail-block.register button:has-text("Download the register (CSV)")');
      expect.match(await toast(), /^✓ Downloaded .*-all-time\.csv · \d+ rows · \d+ [a-z ]+ · \d+ [a-z ]+ · \d+ [a-z ]+$/, 'typed done line');
      await page.locator('label.range-field', { hasText: 'From' }).locator('input').fill('2026-11-01'); await page.waitForTimeout(150);
      const cut = await download('.rail-block.register button:has-text("Download the register (CSV)")');
      expect.includes(cut.name, '2026-11-01-to-today', 'range file name');
      expect.atMost(csvRows(cut.body).length, csvRows(all.body).length, 'range cuts rows');
    },
  },
  {
    name: 'fixes · stickiness · P19 · no revision or merge in the CSV',
    path: 'demo&settings',
    run: async ({ download, text, expect }) => {
      const { body } = await download('.rail-block.register button:has-text("Download the register (CSV)")');
      const word = body.match(/\b(merge|merged|revision|revisions|rebase)\b/i);
      expect.equal(word ? word[0] : null, null, 'banned word in the CSV');
    },
  },
  {
    name: 'fixes · stickiness · P20 · earlier wording strikes what changed',
    path: 'demo&mine',
    run: async ({ page, expect }) => {
      await page.locator('button.lozenge-button').first().click(); await page.waitForTimeout(150);
      expect.atLeast(await page.locator('.signed s').count(), 1, 'struck words');
      expect.atLeast(await page.locator('.signed mark').count(), 1, 'marked new words');
    },
  },
  {
    name: 'fixes · stickiness · P22 · phone top bar says you must read',
    path: 'demo&current', viewports: PHONE,
    run: async ({ text, expect, demoDay }) => {
      expect.includes(await text('.topbar'), `You must read version 7 by ${demoDay('2027-05-01')}`, 'top bar');
    },
  },
];
