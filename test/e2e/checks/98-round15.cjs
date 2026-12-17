// Round 15 · remaining round-14 findings, 2026-11-26.
// Every popup line that carries a date, and whether the frame cuts the date itself (names after it may end in an ellipsis).
const datedLines = (page) => page.evaluate(() => [...document.querySelectorAll('.panel p')].flatMap((n) => {
  const m = /\d{1,2} \w{3,9} \d{4}|\w+ \d{1,2}, \d{4}|\b\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/.exec(n.textContent); // round 17: this year's dates print as \"1 Oct\"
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
  { name: 'round 15 · A4 · an editor saves this quarter so far as a page from the board', path: 'demo&settings', viewports: ['1280', '390'], run: async ({ page, click, toast, expect }) => {
    await click('.rail button:has-text("Save quarter so far as a page")');
    expect.includes(await toast(), 'saved as a page in this space', 'done line');
    // Round 16: live, nothing showed by the link; the confirmation sits in the register box with the button.
    expect.includes(await page.locator('.rail p.small.ok:has-text("Evidence pack")').innerText(), 'saved as a page', 'said by the link');
  } },
);
module.exports.push(
  { name: 'round 15 · D1 · the version box reverts the version in force, with a reason, through approvers', path: 'demo&current', viewports: ['1280', '390'], run: async ({ page, click, text, toast, expect }) => {
    await click('.version-details > summary');
    await click('.acks summary:has-text("Revert version 7")');
    expect.includes(await text('.acks .revert'), 'Nothing changes on the page until they do', 'what happens');
    await click('.acks button:has-text("Send revert for approval")');
    expect.includes(await text('.acks .revert .error'), 'Say why this version is being reverted', 'reason required');
    await page.locator('.acks .revert textarea').fill('Breaks the accrual rule');
    await click('.acks button:has-text("Send revert for approval")');
    expect.includes(await toast(), 'Revert of version 7 sent · waiting on', 'sent line');
  } },
);
module.exports.push(
  // Round 15 personas: the live popup is 288 × 112; the Read by line sat third and fell out of the frame.
  { name: 'round 15 · the popup shows the version, the Read by line and the read button inside 288 × 112', path: 'demo&view=popup', viewports: ['popup'], run: async ({ page, expect }) => {
    await page.waitForSelector('p.small:has-text("Read by")', { timeout: 5000 }).catch(() => {});
    const seen = await page.evaluate(() => [...document.querySelectorAll('p, button')].filter((n) => /Read by|Read overdue|Must read|I’ve read version|Version \d/.test(n.textContent ?? '')).map((n) => ({ text: n.textContent.trim(), bottom: Math.round(n.getBoundingClientRect().bottom) })));
    expect.true(seen.some((x) => /Read by|Read overdue|Must read/.test(x.text)), `a Read by line shows: ${JSON.stringify(seen)}`);
    for (const x of seen) expect.true(x.bottom <= 112, `"${x.text}" ends at ${x.bottom}px`);
  } },
);
module.exports.push(
  // Round 17 personas (Sam, Farah): an open change's line was cut before "waiting on"; the state now comes first and fits.
  { name: 'round 17 · each open change in the popup says its state first, and the state fits in 288px', path: 'demo&view=popup', viewports: ['popup'], run: async ({ page, expect }) => {
    await page.waitForSelector('.small > p', { timeout: 5000 }).catch(() => {});
    const lines = await page.evaluate(() => [...document.querySelectorAll('.small > p')].filter((n) => n.textContent.includes('“')).map((n) => {
      const text = n.textContent.trim();
      const probe = document.createElement('span'); probe.textContent = text.split(' · “')[0]; probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:inherit';
      n.append(probe); const stateWidth = probe.getBoundingClientRect().width; probe.remove();
      return { text, stateWidth: Math.round(stateWidth), lineWidth: Math.round(n.clientWidth) };
    }));
    for (const l of lines) {
      expect.true(/^(Waiting on|Ready to publish|Effective) /.test(l.text), `state first: "${l.text}"`);
      expect.true(l.stateWidth <= l.lineWidth, `state fits: ${l.stateWidth}px of ${l.lineWidth}px in "${l.text}"`);
    }
    console.log(`     open-change lines in the popup: ${lines.length} ${JSON.stringify(lines.map((l) => l.text))}`);
  } },
);
