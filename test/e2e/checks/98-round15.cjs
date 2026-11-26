// Round 15 · remaining round-14 findings, 2026-11-26.
// Every popup line that carries a date, and whether the frame cuts the date itself (names after it may end in an ellipsis).
const datedLines = (page) => page.evaluate(() => [...document.querySelectorAll('.panel p')].flatMap((n) => {
  const m = /\d{1,2} \w{3,9} \d{4}|\w+ \d{1,2}, \d{4}/.exec(n.textContent);
  const text = n.firstChild?.nodeType === 3 ? n.firstChild : null;
  if (!m || !text || m.index + m[0].length > text.length) return [];
  const range = document.createRange(); range.setStart(text, m.index); range.setEnd(text, m.index + m[0].length);
  return [{ text: n.textContent.trim(), cut: range.getBoundingClientRect().right > n.getBoundingClientRect().right - 12 }]; // 12px: the ellipsis
}));
module.exports = [
  { name: 'round 15 · A2 · the popup never cuts a due or effective date', path: 'demo&view=popup', viewports: ['popup'], run: async ({ page, expect }) => {
    const lines = await datedLines(page);
    expect.true(lines.length > 0, 'a dated line shows');
    for (const l of lines) expect.equal(l.cut, false, `"${l.text}" cut`);
  } },
];
module.exports.push(
  { name: 'round 15 · A4 · an editor saves this quarter so far as a page from the board', path: 'demo&current', viewports: ['1280', '390'], run: async ({ click, toast, expect }) => {
    await click('.rail button:has-text("Save quarter so far as a page")');
    expect.includes(await toast(), 'saved as a page in this space', 'done line');
  } },
);
module.exports.push(
  { name: 'round 15 · D1 · the version box reverts the version in force, with a reason, through approvers', path: 'demo&current', viewports: ['1280', '390'], run: async ({ page, click, text, toast, expect }) => {
    await click('.acks summary:has-text("Revert version 7")');
    expect.includes(await text('.acks .revert'), 'Nothing changes on the page until they do', 'what happens');
    await click('.acks button:has-text("Send revert for approval")');
    expect.includes(await text('.acks .revert .error'), 'Say why this version is being reverted', 'reason required');
    await page.locator('.acks .revert textarea').fill('Breaks the accrual rule');
    await click('.acks button:has-text("Send revert for approval")');
    expect.includes(await toast(), 'Revert of version 7 sent · waiting on', 'sent line');
  } },
);
