// Round seven personas, the overloaded CFO and auditor, QA round eight, and the Atlassian partner and tech-lead reviews.
const P = ['390'];
const L = ['844x390'];
const ALL = ['1280', '390', '844x390'];
const showEveryone = async (page) => { const b = page.locator('button:has-text("Show everyone")'); if (await b.count()) { await b.click(); await page.waitForTimeout(100); } };

module.exports = [
  // ---- Round seven personas
  { name: 'round 7 · proposer · Waiting on you leaves out her own blocked change', path: 'demo&report', run: async ({ texts, expect }) => {
    const rows = (await texts('table.report:not(.sent):not(.yours-elsewhere) tr td:nth-child(2) a')).join(' | ');
    expect.excludes(rows, 'Carry over five unused leave days', 'Waiting on you rows');
  } },
  { name: 'round 7 · proposer · report controls spaced apart', path: 'demo&report', viewports: ['1280', '390'], run: async ({ page, text, expect }) => {
    expect.match(await text('.report-controls'), /Show everyone · \d+ Download this list/, 'controls');
    const [a, b] = await page.locator('.report-controls button').evaluateAll((bs) => bs.map((x) => x.getBoundingClientRect()));
    expect.atLeast(b.left - a.right, 8, 'gap between controls px');
  } },
  { name: 'round 7 · proposer · no focus ring on her own change', path: 'demo&mine', viewports: ['1280', '390'], run: async ({ page, expect }) => expect.equal(await page.locator('.changed.focus').count(), 0, 'focus rings') },
  { name: 'round 7 · proposer · Replace picker leaves out people it would refuse', path: 'demo&mine', run: async ({ page, text, expect }) => {
    await page.locator('summary[aria-label="More for Lim Wei"]').click();
    await page.locator('button:has-text("Replace Lim Wei")').click();
    await page.locator('.picker input').first().fill('Mei'); await page.waitForTimeout(200);
    expect.equal(await text('.picker .results'), 'Nobody found by that name', 'picker for Mei');
    await page.locator('.picker input').first().fill('Fa'); await page.waitForTimeout(200);
    expect.equal(await text('.picker .results'), 'Farah Lim', 'picker for Fa');
  } },
  { name: 'round 7 · proposer · the change says it cannot publish, with the way out', path: 'demo&mine', viewports: ['1280', '390'], run: async ({ text, expect }) => expect.equal(await text('.cannot'), 'Can’t publish · you are an approver on it · replace yourself under Approvals', 'can’t publish line') },
  { name: 'round 7 · auditor · demo read keeps the earlier read', path: 'demo&current', run: async ({ click, download, expect }) => {
    await click('.acks button:has-text("I’ve read version 7")');
    await click('.modes .tab:text-is("Page settings")');
    const { body } = await download('.rail-block.register button:has-text("Download the register (CSV)")');
    expect.equal(JSON.stringify(body.split('\n').filter((l) => l.startsWith('"read"') && l.includes('Dana Ong (dana)')).map((l) => l.split('","')[15])), '["6","7"]', 'Dana read rows');
  } },
  { name: 'round 7 · auditor · All pages holds every page', path: 'demo&settings', run: async ({ download, expect }) => {
    const { name, body } = await download('.rail-block.register button:has-text("Download the register (CSV)")');
    expect.equal(name, 'audit-register-all-pages-all-time.csv', 'file');
    const pages = [...new Set(body.split('\n').slice(1).map((l) => l.split('","')[1]))].join(', ');
    expect.includes(pages, 'Service fee schedule', 'pages'); expect.includes(pages, 'Leave policy', 'pages');
  } },
  { name: 'round 7 · auditor · range boxes labelled and kept across a reload', path: 'demo&report', run: async ({ page, texts, download, expect }) => {
    expect.equal(JSON.stringify(await texts('.range-field')), '["From","To"]', 'labels');
    await page.locator('.rail-block.register input[title="From"]').fill('2026-10-01'); await page.locator('.rail-block.register input[title="To"]').fill('2026-10-31');
    await page.reload(); await page.waitForTimeout(400);
    expect.equal(await page.locator('.rail-block.register input[title="From"]').inputValue(), '2026-10-01', 'From after reload');
    expect.equal((await download('.rail-block.register button:has-text("Download the register (CSV)")')).name, 'audit-register-all-pages-2026-10-01-to-2026-10-31.csv', 'file name carries the period');
  } },
  { name: 'round 7 · auditor · publisher account id on receipts, ids on report people', path: 'demo&report', run: async ({ page, download, expect }) => {
    await showEveryone(page);
    const { body } = await download('.report-controls button:has-text("Download this list")');
    expect.includes(body.split('\n').find((l) => l.includes('Raise the support fee')), 'Dana Ong (HR, dana)', 'report person');
  } },
  { name: 'round 7 · auditor · Propose your edits hidden from a reader', path: 'demo&current&reader', viewports: ALL, run: async ({ page, expect }) => expect.equal(await page.locator('.topbar-right button').count(), 0, 'propose buttons') },
  { name: 'round 7 · legal · signed copy names the published version and a SHA-256', path: 'demo', run: async ({ click, download, expect }) => {
    await click('summary:text-is("Signed copies")');
    const { body } = await download('.rail .signed-copy:text-is("Lim Wei")');
    expect.includes(body, 'Published as: not published yet', 'published line');
    expect.match(body, /SHA-256 of the sentences signed \(one per line, UTF-8\): [0-9a-f]{64}/, 'hash line');
  } },
  { name: 'round 7 · owner · saved space list drives step 3', path: 'demo&settings', run: async ({ page, text, click, expect }) => {
    await click('.rail-block.usual .chip:has-text("Lim Wei") button:has-text("×")');
    await click('.rail-block.usual button:has-text("Save usual approvers")');
    await click('.modes .tab:text-is("Current")');
    await click('.topbar-right button:has-text("Propose your edits")');
    await page.locator('.step.open input').first().fill('Training fee'); await click('.steps-nav button:has-text("Next")');
    const step = await text('.step.open');
    expect.includes(step, 'From this space · change them here', 'step 3'); expect.excludes(step, 'Lim Wei', 'step 3');
    expect.includes(step, 'Sending saves these as this page’s usual', 'step 3 note');
  } },
  { name: 'round 7 · owner · Replace everywhere updates the usual list too', path: 'demo&settings', run: async ({ page, texts, toast, click, expect }) => {
    await click('.replace-all summary'); await click('.replace-all button:has-text("Replace Lim Wei everywhere")');
    await page.locator('.replace-all input').first().fill('Far'); await page.waitForTimeout(200);
    await click('.replace-all .results button:has-text("Farah Lim")');
    expect.equal(await toast(), '✓ Replaced on 2 changes by Priya · skipped 0 · usual lists updated', 'toast');
    expect.includes((await texts('.rail-block.usual .chip')).join(' | '), 'Farah Lim', 'usual list');
  } },
  { name: 'round 7 · owner · removing from Must read asks first', path: 'demo&settings', run: async ({ text, click, expect }) => {
    await click('.rail-block:has(p.label:has-text("Must read")) .chip:has-text("Lim Wei") button');
    expect.includes(await text('.rail-block:has(p.label:has-text("Must read")) .compose-actions:has-text("Remove")'), 'Remove Lim Wei from Must read? Yes, remove Keep', 'confirm');
  } },
  { name: 'round 7 · reader · own overdue amber, no owner count for a reader', path: 'demo&current&reader&overdue', run: async ({ page, base, expect }) => {
    expect.includes(await page.locator('.topbar-right p').first().getAttribute('class'), 'warn-text', 'own line');
    await page.goto(`${base}?demo&settings&reader&overdue`); await page.waitForTimeout(300);
    // Round 38 P3: the owner count is gone for readers.
    expect.equal(await page.locator('.rail-block:has(p.label:has-text("Must read")) p:has-text("Overdue ·")').count(), 0, 'no owner count');
  } },
  { name: 'round 7 · reader · since marks stay after the read, link opens the card', path: 'demo&current', run: async ({ page, text, click, expect }) => {
    await click('.acks button:has-text("I’ve read version 7")');
    expect.includes(await text('.acks p.small:has-text("Changed since")'), 'Changed since version 6 · 1 sentence changed', 'since line');
    expect.equal(await page.locator('.doc .since').count(), 1, 'marks');
    await click('.acks a:has-text("changed")');
    expect.equal(await text('#receipt-card .picked-q'), 'Urgent tickets are answered within six hours.', 'card');
  } },
  { name: 'round 7 · reader · phone mark explains itself in text', path: 'demo&current', viewports: P, run: async ({ text, expect }) => expect.equal(await text('.since-note'), 'Changed since version 6', 'note') },
  { name: 'round 7 · reader · popup since line links, Jira count on its own line', path: 'demo&view=popup', run: async ({ page, text, expect }) => {
    expect.equal(await page.locator('a:has-text("changed")').count(), 1, 'since link');
    expect.equal(await text('p:has-text("Jira decision")'), '1 Jira decision', 'jira line');
  } },
  { name: 'round 7 · reader · print and signed copy hidden from a reader', path: 'demo&reader', run: async ({ page, expect }) => {
    expect.equal(await page.locator('button:has-text("Print for approvers")').count(), 0, 'print');
    expect.equal(await page.locator('button:has-text("Download signed copy")').count(), 0, 'signed copy');
  } },
  { name: 'round 7 · CFO · report rows are cards on a phone, Remind on screen', path: 'demo&report', viewports: P, run: async ({ page, text, expect }) => {
    await showEveryone(page);
    // Round 31: no Remind on a row waiting on you; the sent row keeps it.
    expect.match(await text('table.report tr:has-text("Raise the support fee")'), /RM 40 → RM 60 \d+ days(late)?$/, 'card');
    const rm = await page.locator('table.report button:has-text("Remind")').first().boundingBox();
    expect.atMost(rm.x + rm.width, 390, 'Remind right edge');
  } },
  { name: 'round 7 · CFO · Amount sort on a phone', path: 'demo&report', viewports: P, run: async ({ page, text, click, expect }) => {
    await showEveryone(page);
    expect.equal(await text('table.report tr:has(.th-sort)'), 'Amount Days ↓', 'sort bar');
    await click('.th-sort:has-text("Amount")');
    expect.includes(await page.locator('table.report tr').nth(1).innerText(), 'Raise the support fee', 'first card');
  } },
  { name: 'round 7 · CFO · landscape toast small and bottom-left', path: 'demo', viewports: L, run: async ({ page, toast, click, expect }) => {
    await click('#change-1 button:has-text("Looks right")'); await click('.rail button:has-text("Approve this wording")');
    expect.match(await toast(), /^✓ Approved · approved by everyone · Publish on \d{1,2} \w{3,4} \d{4}$/, 'toast');
    const t = await page.locator('.done-line').boundingBox();
    expect.atMost(t.x, 16, 'left'); expect.atMost(t.height, 32, 'height');
  } },
  // ---- Overloaded CFO
  { name: 'overload · CFO · grey approve button says what is left', path: 'demo', viewports: ['1280', '390'], run: async ({ text, expect }) => expect.equal(await text('.rail-block.quiet .to-go'), 'Review the next sentence · 1 left', 'what is left (round 31: a line, not a grey button)') },
  { name: 'overload · CFO · open question noted on the approve block', path: 'demo', run: async ({ text, expect }) => expect.equal(await text('.rail-block .open-question'), 'CFO asked Priya: “Does RM 60 include GST?” · not answered yet', 'line') },
  { name: 'overload · CFO · a tick survives a reload', path: 'demo', viewports: ['1280', '390'], run: async ({ page, text, click, expect }) => {
    await click('#change-1 button:has-text("Looks right")'); await page.reload(); await page.waitForTimeout(400);
    expect.equal(await text('#change-1 .my-verdict'), '✓ Looks right Change', 'tick');
  } },
  { name: 'overload · CFO · report CSV carries the amount', path: 'demo&report', run: async ({ page, download, expect }) => {
    await showEveryone(page);
    const { body } = await download('.report-controls button:has-text("Download this list")');
    expect.equal(body.split('\n')[0].split(',').pop(), '"amount"', 'last column');
    expect.includes(body, '"RM 40 → RM 60"', 'amount value');
  } },
  { name: 'overload · CFO · Next for you opens the Leave page', path: 'demo', run: async ({ page, text, click, expect }) => {
    await click('#change-1 button:has-text("Looks right")'); await click('.rail button:has-text("Approve this wording")');
    await click('.done-line .next-link');
    expect.equal(await text('.doc-title'), 'Leave policy', 'page');
  } },
  // ---- QA round eight
  { name: 'qa8 #1 · a long URL in a note wraps inside the rail', path: 'demo', viewports: ['1280', '390'], run: async ({ page, click, expect }) => {
    await click('#change-1 button:has-text("Not this")');
    await page.locator('#change-1 textarea').fill(`https://example.com/${'a'.repeat(300)}`); await click('#change-1 button:has-text("Send")');
    expect.equal(await page.evaluate(() => document.documentElement.scrollWidth), page.viewportSize().width, 'scrollWidth');
  } },
  { name: 'qa8 #2 · the same wording is not reworded twice', path: 'demo&mine', run: async ({ text, click, expect }) => {
    await click('.rail-block.status button:has-text("Reword")'); await click('.rail-block.status button:has-text("Yes, reword")');
    await click('.rail-block.status button:has-text("Reword")'); await click('.rail-block.status button:has-text("Yes, reword")');
    expect.equal(await text('.rail-block.status p.small:has-text("Same wording")'), 'Same wording as now · nothing to reword', 'refusal');
  } },
  { name: 'qa8 #3 · Send wording waits for an edit', path: 'demo', run: async ({ page, click, expect }) => {
    await click('#change-1 button:has-text("Suggest wording")');
    expect.true(await page.locator('#change-1 button:has-text("Send wording")').isDisabled(), 'disabled unchanged');
    await page.locator('#change-1 textarea').fill('Any single invoice above RM 50 needs a purchase order number.');
    expect.true(!(await page.locator('#change-1 button:has-text("Send wording")').isDisabled()), 'enabled after edit');
  } },
  { name: 'qa8 #4 · a scheduled change says when it is in force', path: 'demo&page=1&change=1-5', run: async ({ text, expect, demoDay }) => expect.equal(await text('.doc-wrap > .doc-note:has-text("live from")'), `Approved · live from ${demoDay('2027-01-01')}`, 'note') },
  { name: 'qa8 #5 · popup counts match the board', path: 'demo&view=popup', run: async ({ page, expect }) => expect.equal(await page.locator('.popup-row button:has-text("Board")').getAttribute('title'), '1 open · 2 queued', 'popup board link counts') }, // round 15: counts in the tooltip at 288px
  { name: 'qa8 #6 · sentences reachable by keyboard, Enter opens the card', path: 'demo&current', run: async ({ page, text, expect }) => {
    await page.locator('.board-nav button').last().focus();
    let reached = '';
    for (let k = 0; k < 40 && !reached; k++) { await page.keyboard.press('Tab'); reached = await page.evaluate(() => (document.activeElement?.classList.contains('sentence') ? document.activeElement.textContent : '')); }
    expect.equal(reached, 'This schedule sets the fees clients pay for support services.', 'first sentence by Tab');
    await page.keyboard.press('Enter'); await page.waitForTimeout(150);
    expect.equal(await text('#receipt-card .picked-q'), reached, 'card');
  } },
  { name: 'qa8 #7 · earlier wording paired by the sentence it replaced', path: 'demo&mine', run: async ({ text, click, expect }) => {
    await click('.rail-block.status button:has-text("Reword")'); await click('.rail-block.status button:has-text("Yes, reword")');
    await click('.lozenge-button');
    expect.includes(await text('.signed'), 'Any invoice above RM 50 needs a purchase order number. Dropped since', 'fold');
  } },
  { name: 'qa8 #9 · comment deep link to another page, unknown change says so', path: 'demo&page=2&change=2-1', run: async ({ text, expect }) => expect.equal(await text('.doc-title'), 'Leave policy', 'page') },
  { name: 'qa8 #9 · unknown change id', path: 'demo&page=1&change=9-9', run: async ({ toast, expect }) => expect.equal(await toast(), '✓ That change is not on this page', 'toast') },
  { name: 'qa8 #11 · one day count per change', path: 'demo', run: async ({ text, expect, demoIso }) => {
    const shift = Date.parse(demoIso('2026-11-17')) - Date.parse('2026-11-17');
    const days = (iso) => Math.floor((Date.now() - Date.parse(iso) - shift) / 86400000); // the demo's dates move with today
    expect.includes(await text('.rail-block:has(p.label:has-text("Approvals"))'), `waiting ${days('2026-11-10T09:00:00.000Z')} days · reworded ${days('2026-11-12T07:00:00.000Z')} days ago`, 'wait line');
  } },
  { name: 'qa8 #13 · Cmd+J passes through', path: 'demo', run: async ({ page, expect }) => {
    const before = await page.locator('.changed.focus').getAttribute('id');
    await page.keyboard.press('Meta+j'); await page.waitForTimeout(100);
    expect.equal(await page.locator('.changed.focus').getAttribute('id'), before, 'focus unchanged');
  } },
  { name: 'qa8 #15 #21 · a reader asks on a proposed sentence, Ask waits for text', path: 'demo&reader&change=1-3', run: async ({ page, toast, click, expect }) => {
    await click('#change-0 .sentence'); // round 38: a reader has no change tabs; the link opens it
    await click('button:has-text("Ask about this sentence")');
    expect.true(await page.locator('#receipt-card button.primary:has-text("Ask")').isDisabled(), 'Ask disabled empty');
    await page.locator('#receipt-card textarea').fill('Does this include GST?'); await click('#receipt-card button.primary:has-text("Ask")');
    expect.equal(await toast(), '✓ Asked · Priya is mentioned on the page', 'toast');
  } },
  { name: 'qa8 #16 #17 · backwards range swapped, due date in its own column', path: 'demo&report', run: async ({ page, toast, download, expect, demoIso }) => {
    await page.locator('.rail-block.register input[title="From"]').fill('2030-01-01'); await page.locator('.rail-block.register input[title="To"]').fill('2020-01-01');
    const swapped = await download('.rail-block.register button:has-text("Download the register (CSV)")');
    expect.equal(swapped.name, 'audit-register-all-pages-2020-01-01-to-2030-01-01.csv', 'file');
    const head = swapped.body.split('\n')[0].split(',');
    expect.equal(head[19], '"due"', 'due column'); expect.equal(head[head.length - 1], '"control"', 'last column (round 9 control ID)');
    const mr = swapped.body.split('\n').find((l) => l.startsWith('"must read at due date"')).split('","');
    expect.equal(mr[13], '', 'effective empty'); expect.true(mr[19].startsWith(demoIso('2026-10-15')), 'due column');
  } },
  { name: 'qa8 #20 · one Approve this wording that approves', path: 'demo', run: async ({ page, click, expect }) => {
    await click('#change-1 button:has-text("Looks right")');
    expect.equal(await page.locator('.strip button:has-text("Approve this wording")').count(), 0, 'strip copy');
    expect.equal(await page.locator('.strip button:has-text("Go to approve")').count(), 1, 'strip link');
  } },
  { name: 'qa8 #22 · popup fits 300px', path: 'demo&view=popup', run: async ({ page, expect }) => {
    await page.setViewportSize({ width: 400, height: 300 }); await page.waitForTimeout(100);
    expect.atMost(await page.evaluate(() => document.documentElement.scrollHeight), 300, 'scrollHeight');
  } },
  // ---- Atlassian partner and tech lead
  { name: 'rahul · app name everywhere on screen', path: 'demo', viewports: ALL, run: async ({ page, text, expect }) => { expect.equal(await text('.crumbs'), 'Policy Approvals for Confluence', 'crumbs'); expect.equal(await page.title(), 'Policy Approvals for Confluence', 'title'); } },
  { name: 'rahul · evidence pack cover hash matches its body', path: 'demo&settings', run: async ({ download, expect }) => {
    const { name, body } = await download('.rail-block.register button:has-text("Download evidence pack")');
    expect.equal(name, 'evidence-pack-all-time.csv', 'file');
    const lines = body.split('\n');
    const hash = require('crypto').createHash('sha256').update(lines.slice(1).join('\n')).digest('hex');
    expect.includes(lines[0], `SHA-256 of the lines below: ${hash}`, 'cover');
  } },
  { name: 'rahul · required approvers marked in step 3', path: 'demo&settings', run: async ({ page, texts, click, expect }) => {
    await page.locator('.rail-block.usual .required-toggle input').check(); await click('.rail-block.usual button:has-text("Save usual approvers")');
    await click('.modes .tab:text-is("Current")');
    await click('.topbar-right button:has-text("Propose your edits")');
    await page.locator('.step.open input').first().fill('Training fee'); await click('.steps-nav button:has-text("Next")');
    expect.includes((await texts('.step.open .reviewers .chip')).join(' | '), 'Lim Wei · Required for this space', 'chips');
  } },
  { name: 'rahul · periodic review: Still correct recorded', path: 'demo&settings', run: async ({ toast, click, expect }) => {
    await click('.rail-block:has(p.label:has-text("Review cycle")) button:has-text("Still correct")');
    expect.equal(await toast(), '✓ Still correct · recorded', 'toast');
  } },
  { name: 'rahul · dark mode follows the theme', path: 'demo', themes: ['dark'], run: async ({ page, expect }) => expect.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(29, 33, 37)', 'body background (round 31: ADS dark surface)') },
  { name: 'weijie · sample page is a fee schedule', path: 'demo&current', run: async ({ text, expect }) => expect.equal(await text('.doc-title'), 'Service fee schedule', 'title') },
  { name: 'weijie · Jira decision newer than this version', path: 'demo&current', viewports: ['1280', '390'], run: async ({ page, text, toast, click, expect, demoDay }) => {
    expect.equal(await text('.decision-flag'), `Decided in PAY-512 after this version · ${demoDay('2026-11-04')} · Propose a change from it · Still correct`, 'flag');
    await click('.decision-flag button:has-text("Still correct")');
    expect.equal(await page.locator('.decision-flag').count(), 0, 'cleared'); expect.equal(await toast(), '✓ Version 7 still correct · recorded', 'toast');
  } },
  { name: 'weijie · Propose a change from a decision quotes it as Why', path: 'demo&current', run: async ({ page, click, expect }) => {
    await click('.decision-flag button:has-text("Propose a change from it")'); await click('.steps-nav button:has-text("Next")');
    expect.equal(await page.locator('.step.open input').nth(1).inputValue(), 'PAY-512: “retries use the payout budget; invoices over RM 60 need a purchase order”', 'why');
  } },
];
