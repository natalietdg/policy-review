// Round 12 · live findings on the development site, 2026-11-21.
// Every text line in the popup, with where it ends and whether it is cut short.
const popupLines = (page) => page.evaluate(() => {
  const out = [];
  for (const node of document.querySelectorAll('.panel p, .panel button, .panel a')) {
    if (node.closest('button, a') !== node && node.closest('button, a')) continue;
    const box = node.getBoundingClientRect();
    if (!box.height || getComputedStyle(node).display === 'none') continue;
    out.push({ text: node.textContent.trim(), bottom: Math.round(box.bottom), right: Math.round(box.right), cut: node.scrollWidth > node.clientWidth + 1, title: node.getAttribute('title') ?? '' });
  }
  return out;
});
module.exports = [
  { name: 'round 12 · 1 · Reword asks for the title and reason, filled in, and flags an amount none of the sentences carry', path: 'demo&mine', viewports: ['1280', '390'], run: async ({ page, click, text, expect }) => {
    await click('.rail button:has-text("Reword")');
    const title = page.locator('.reword-confirm input.reword-title'), reason = page.locator('.reword-confirm .reword-reason');
    expect.equal(await title.inputValue(), 'Raise the support fee and require purchase orders', 'title filled in');
    expect.equal(await reason.inputValue(), 'Support costs rose; large invoices were paid without purchase orders.', 'reason filled in');
    await title.fill('Raise the support fee to RM 75');
    expect.includes(await text('.reword-confirm .title-flag'), 'RM 75', 'flag while typing');
    await click('.reword-confirm button:has-text("Yes, reword")');
    expect.includes(await text('.rail'), 'Raise the support fee to RM 75', 'new title on the card');
    expect.includes(await text('.rail .title-flag'), 'Title names RM 75 · no changed sentence does', 'flag on the card');
  } },
  { name: 'round 12 · 1 · a stale title is fixed with the same sentences, approvals standing', path: 'demo&mine', run: async ({ page, click, text, toast, expect }) => {
    await click('.rail button:has-text("Reword")');
    await page.locator('.reword-confirm input.reword-title').fill('Raise the support fee to RM 75');
    await click('.reword-confirm button:has-text("Yes, reword")');
    await click('.rail button:has-text("Reword")');
    expect.includes(await text('.reword-confirm .title-flag'), 'RM 75', 'flag on the stale title');
    await page.locator('.reword-confirm input.reword-title').fill('Support fee to RM 60, training at RM 200');
    await click('.reword-confirm button:has-text("Yes, reword")');
    expect.includes(await toast(), 'Title and reason saved · sentences unchanged · approvals stand', 'done line');
    expect.includes(await text('.rail'), 'Support fee to RM 60, training at RM 200', 'new title');
    expect.equal(await page.locator('.rail .title-flag:visible').count(), 0, 'flag gone');
  } },
  { name: 'round 12 · 1 · a coherent title carries no flag', path: 'demo', run: async ({ page, expect }) => {
    expect.equal(await page.locator('.title-flag').count(), 0, 'no flag');
  } },
  { name: 'round 12 · 3 · the board says the audit chain verified, with its count, on every view', path: 'demo', viewports: ['1280', '390'], run: async ({ page, click, text, expect }) => {
    expect.match(await text('.rail .chain-line'), /^Audit chain verified · \d+ records$/, 'proposal view');
    await click('.modes .tab:has-text("Current")');
    await page.locator('.version-details > summary').click(); await page.waitForTimeout(100); // 8 Dec: inside Version details
    expect.match(await text('.rail .chain-line'), /^Audit chain verified · \d+ records$/, 'Current view');
    expect.equal(await page.locator('.board :text("Audit chain verified")').count(), 1, 'said once on Current');
  } },
  { name: 'round 12 · 3 · a broken chain is said in the warning, not as verified', path: 'demo&chainbreak', run: async ({ page, text, expect }) => {
    expect.match(await text('.rail .integrity'), /audit record is broken/i, 'warning');
    expect.equal(await page.locator('.rail .chain-line').count(), 0, 'no verified line');
  } },
  { name: 'round 12 · 4 · Current says the Must read deadline once', path: 'demo&current', viewports: ['1280', '390'], run: async ({ page, expect, demoDay }) => {
    const body = await page.locator('.board').innerText(); const due = demoDay('2027-05-01');
    const n = body.split(due).length - 1;
    expect.equal(n, 1, `deadline mentions on the board: ${JSON.stringify(body.split('\n').filter((l) => l.includes(due)))}`);
  } },
  { name: 'round 12 · 4 · Current says an overdue deadline once', path: 'demo&current&overdue', run: async ({ page, expect, demoDay }) => {
    const body = await page.locator('.board').innerText(); const due = demoDay('2026-11-01');
    expect.equal(body.split(due).length - 1, 1, `overdue mentions: ${JSON.stringify(body.split('\n').filter((l) => l.includes(due)))}`);
  } },
  { name: 'round 12 · 4 · the report has no Sent by you table, and keeps every fact it held', path: 'demo&report', viewports: ['1280', '390'], run: async ({ page, text, expect }) => {
    expect.equal(await page.locator('h2:has-text("Sent by you")').count(), 0, 'Sent by you table');
    const waiting = await text('table.report.waiting');
    // Waiting on you: own changes that wait on others are one line each under the table, nudge and reason kept.
    expect.excludes(waiting, 'Carry over five unused leave days', 'not a row under Waiting on you');
    expect.includes(await text('.yours-elsewhere'), '“Carry over five unused leave days”', 'own change line');
    expect.includes(await text('.yours-elsewhere'), 'CAN’T PUBLISH you are an approver on it', 'stuck reason kept');
    await page.locator('.report-controls button:has-text("Show everyone")').click(); await page.waitForTimeout(150);
    const all = await text('table.report.waiting');
    expect.includes(all, '“Carry over five unused leave days” · yours', 'own change is a row under everyone');
    expect.includes(all, 'CAN’T PUBLISH you are an approver on it', 'stuck reason on the row');
    expect.equal(await page.locator('.yours-elsewhere').count(), 0, 'no second listing under everyone');
  } },
  { name: 'round 12 · 5 · the popup fits the live 328x112 frame; a cut line carries its full text', path: 'demo&view=popup', viewports: ['popup'], run: async ({ page, expect }) => {
    for (const l of await popupLines(page)) {
      expect.atMost(l.bottom, 112, `"${l.text}" bottom`);
      expect.atMost(l.right, 328, `"${l.text}" right`);
      if (l.cut) expect.equal(l.title, l.text, `"${l.text}" tooltip`);
    }
  } },
  { name: 'round 12 · 5 · the popup fits for someone not on Must read', path: 'demo&view=popup&guest', viewports: ['popup'], run: async ({ page, expect }) => {
    const lines = await popupLines(page);
    expect.true(lines.some((l) => /^I’ve read version 7/.test(l.text)), `read button, the one primary for everyone (round 38) ${JSON.stringify(lines.map((l) => l.text))}`);
    expect.equal(await page.locator('.popup-row button.primary').count(), 1, 'one primary');
    for (const l of lines) {
      expect.atMost(l.bottom, 112, `"${l.text}" bottom`);
      if (l.cut) expect.equal(l.title, l.text, `"${l.text}" tooltip`);
    }
  } },
];
