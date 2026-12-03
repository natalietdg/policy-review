// Round 21 polish and round 22 (Policy): the record keeps what a reword cleared, a stopped publish is the proposer's again,
// one instruction for a proposer in their own approver slot, and the demo says what it cannot do.
const REGISTER = '.rail-block:has-text("Audit register")';
const myApproval = (page) => page.locator('.rail-block', { hasText: /Your approval/i }).first();
const csvRows = (body) => body.split('\n').map((line) => line.split('","').map((c) => c.replace(/^"|"$/g, '')));
const recordCarryOver = async ({ page, click }, link = '') => {
  await click('section.acks button:has-text("Record approval from your old app")');
  await click('.carry-over button:has-text("Add an approver")');
  await page.locator('.carry-over input[placeholder="Approved by"]').fill('Farah');
  await click('.carry-over .results button:has-text("Farah Lim")');
  await page.locator('.carry-over .chip input.role').fill('Head of Risk');
  await page.locator('.carry-over input[type="date"]').fill('2025-03-03');
  if (link) await page.locator('.carry-over input[placeholder="https://…"]').fill(link);
  await click('.carry-over button:has-text("Record as carried over")');
};

module.exports = [
  { name: 'round 22 · 2 · the register keeps a withdrawn objection, and the proposed and reworded rows', path: 'demo', run: async ({ page, click, download, expect }) => {
    await myApproval(page).getByRole('button', { name: 'Object', exact: true }).first().click(); await page.waitForTimeout(150);
    await page.locator('.rail .compose.form textarea').first().fill('RM 60 is too steep');
    await page.locator('.rail .compose.form button.button', { hasText: 'Object' }).click(); await page.waitForTimeout(200);
    await click('button:text-is("Withdraw my objection")');
    await click('.modes .tab:text-is("Page settings")');
    const { body } = await download(`${REGISTER} button:has-text("Download CSV")`);
    const rows = csvRows(body).filter((r) => r[3] === '1-3');
    const objection = rows.find((r) => r[0] === 'objection' && r[6].startsWith('RM 60 is too steep'));
    expect.true(objection, `objection row kept after withdrawal: ${JSON.stringify(rows.map((r) => r[0]))}`);
    expect.match(objection[6], /^RM 60 is too steep · withdrawn \d{4}-\d\d-\d\d$/, 'how it ended');
    expect.true(rows.some((r) => r[0] === 'proposed'), 'proposed row');
    expect.equal(rows.find((r) => r[0] === 'reworded')?.[6], 'wording 1 → 2', 'reworded row');
  } },
  { name: 'round 22 · 5 · a stopped publish shows Reword and Withdraw, and withdraws', path: 'demo&stopped', viewports: ['1280', '390'], run: async ({ page, text, click, toast, expect }) => {
    expect.match(await text('.rail-block.status'), /publish stopped/i, 'stopped lozenge');
    expect.equal(await page.locator('.rail-block.status button:visible:has-text("Reword")').count(), 1, 'Reword shown');
    await click('.rail-block.status button:text-is("Withdraw")');
    await page.locator('.rail-block.status input.reason-input').fill('Superseded by the budget change');
    await click('.rail-block.status button:has-text("Yes, withdraw")');
    expect.match(await toast(), /^✓ Withdrawn/, 'done line');
    expect.match(await text('.rail-block.status'), /withdrawn/i, 'closed');
  } },
  { name: 'round 22 · 5 · a stopped publish can be reworded, which takes it out of the stopped state', path: 'demo&stopped', run: async ({ text, click, toast, expect }) => {
    await click('.rail-block.status button:has-text("Reword")');
    await click('.rail-block.status button:has-text("Yes, reword")');
    expect.match(await toast(), /Reworded/, 'done line');
    expect.excludes(await text('.rail-block.status'), 'Publish stopped', 'no longer stopped');
  } },
  { name: 'round 22 · 9 · a proposer in their own approver slot gets one instruction everywhere', path: 'demo&mine', viewports: ['1280', '390'], run: async ({ page, text, expect }) => {
    expect.includes([await text('.status-main'), await page.locator('.status-more').getAttribute('title')].join(' · '), 'replace yourself', 'status line (round 31: behind N more)');
    expect.includes(await text('.rail-block.status .cannot'), 'replace yourself under Approvals', 'change block');
    expect.includes(await myApproval(page).innerText(), 'replace yourself under Approvals', 'your approval');
    expect.excludes(await text('.rail'), 'withdraw and resend', 'no second instruction');
    expect.equal(await page.locator('.rail button:has-text("Replace yourself")').count(), 1, 'the picker the instruction points at');
  } },
  { name: 'round 22 · 10 · Disconnect all asks in place, then says what it did; the demo says it is a demo', path: 'demo&admin', viewports: ['1280', '390'], run: async ({ page, text, click, expect }) => {
    let dialogs = 0; page.on('dialog', (d) => { dialogs += 1; void d.dismiss(); });
    await click('button:has-text("Disconnect all")');
    expect.includes(await text('.disconnect-confirm'), 'Disconnect Slack, Teams and the signing secret?', 'inline confirm');
    await click('.disconnect-confirm button:has-text("Keep them")');
    expect.equal(await page.locator('.disconnect-confirm').isVisible(), false, 'Keep closes it');
    await click('button:has-text("Disconnect all")');
    await click('.disconnect-confirm button:has-text("Yes, disconnect")');
    expect.equal(await text('.done-line'), '✓ Demo · nothing was disconnected', 'toast');
    expect.equal(dialogs, 0, 'no browser dialog');
  } },
  { name: 'round 22 · 11 · the demo shows Jira keys plain, never a link to its own host', path: 'demo&current', viewports: ['1280', '390'], run: async ({ page, text, expect, demoDay }) => {
    expect.equal(await page.locator('a[href*="/browse/"]').count(), 0, 'browse links');
    expect.equal((await page.locator('.rail-block.jira .jira-issues .key').allInnerTexts()).join(','), 'PAY-512,PAY-530', 'plain keys');
    expect.true((await text('.decision-flag')).startsWith(`Decided in PAY-512 after this version · ${demoDay('2026-11-04')} · `), 'decision line, no arrow');
  } },
  { name: 'round 21 · 8 · a pack with no chain says no chain records yet', path: 'demo&settings&fresh', run: async ({ download, expect }) => {
    const { body } = await download('button:has-text("Download evidence pack")');
    const cover = body.split('\n')[0];
    expect.includes(cover, 'no chain records yet', 'cover');
    expect.excludes(cover, 'verified · 0', 'no zero verified');
  } },
  { name: 'round 21 · 9, 10, 13, 14 · carry-over: link left, names and dates on one line, old record as its host, kept on reload', path: 'demo&current&fresh', viewports: ['1280', '390'], run: async ({ page, text, click, expect }) => {
    const link = page.locator('section.acks button:has-text("Record approval from your old app")');
    expect.equal(await page.locator('section.acks .rail-block.carry-over').count(), 0, 'no empty box around the link');
    const linkLeft = (await link.boundingBox()).x, lineLeft = (await page.locator('section.acks p.small:has-text("Written before tracking")').boundingBox()).x;
    expect.atMost(Math.abs(linkLeft - lineLeft), 8, 'link sits left, under the line before it');
    expect.excludes(await text('.rail'), 'Periodic review', 'fresh page has no periodic review');
    const long = 'https://comala.example.com/records/service-fee-schedule/approvals/2025/03/03/version-7/approval-record-full-history';
    await recordCarryOver({ page, click }, long);
    const old = page.locator('.carried-over a.old-record');
    expect.equal(await old.innerText(), 'comala.example.com ›', 'host only');
    expect.equal(await old.getAttribute('href'), long, 'links to the record');
    const lines = await page.locator('.carried-over .nowrap').evaluateAll((els) => els.map((e) => e.getClientRects().length));
    expect.true(lines.length >= 4 && lines.every((n) => n === 1), `names and dates on one line each: ${JSON.stringify(lines)}`);
    await page.reload(); await page.waitForTimeout(400);
    await click('.modes .tab:text-is("Current")');
    expect.match(await text('section.acks .carried-over'), /Approved in\s*Comala Document Management/i, 'carry-over kept on reload');
  } },
  { name: 'round 21 · 9 · an old record that is not https stays plain text', path: 'demo&current&fresh', run: async ({ page, click, expect }) => {
    await recordCarryOver({ page, click }, 'http://old.example.com/rec/1');
    expect.equal(await page.locator('.carried-over a.old-record').count(), 0, 'no link');
    expect.equal(await page.locator('.carried-over span.old-record').innerText(), 'http://old.example.com/rec/1', 'as typed');
  } },
  { name: 'round 21 · 15 · dark primary buttons have dark text on the light blue', path: 'demo&view=popup', viewports: ['popup'], themes: ['dark'], run: async ({ page, expect }) => {
    const color = await page.locator('.button.primary').first().evaluate((b) => getComputedStyle(b).color);
    expect.equal(color, 'rgb(22, 28, 42)', 'primary text colour');
  } },
];
