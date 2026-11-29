// Carried over: a page editor records who approved the version in force in another app, once; every receipt says so.
module.exports = [
  { name: 'carry-over · a page with no Policy history records its old approval and every sentence says carried over', path: 'demo&current&fresh', viewports: ['1280', '390'], run: async ({ page, text, click, expect }) => {
    const ACKS = 'section.acks';
    expect.includes(await text(ACKS), 'Written before tracking · version 7', 'before');
    await click(`${ACKS} button:has-text("Record approval from your old app")`);
    const FORM = '.carry-over';
    expect.match(await text(FORM), /who approved version 7 before policy/i, 'form title');
    await click(`${FORM} button:has-text("Record as carried over")`);
    expect.includes(await text(FORM), 'Add who approved it.', 'needs an approver');
    await click(`${FORM} button:has-text("Add an approver")`);
    await page.locator(`${FORM} input[placeholder="Approved by"]`).fill('Farah');
    await click(`${FORM} .results button:has-text("Farah Lim")`);
    await page.locator(`${FORM} .chip input.role`).fill('Head of Risk');
    await page.locator(`${FORM} input[type="date"]`).fill('2025-03-03');
    await click(`${FORM} button:has-text("Record as carried over")`);
    const line = await text(`${ACKS} .carried-over`);
    expect.match(line, /^Carried over from Comala Document Management · approved by Farah Lim \(Head of Risk\) on 3 March 2025 · recorded by .+ · not approved in Policy$/, 'Current line');
    expect.excludes(await text(ACKS), 'Record approval from your old app', 'once only');
    expect.excludes(await text(ACKS), 'sentences changed', 'a carry-over changes no sentences');
    await page.locator('.doc .sentence', { hasText: 'This schedule sets the fees clients pay' }).first().click(); await page.waitForTimeout(150);
    expect.includes(await text('#receipt-card'), 'Carried over from Comala Document Management', 'sentence receipt');
    expect.excludes(await text('#receipt-card'), 'Written before tracking', 'sentence no longer untracked');
    expect.excludes(line, '—', 'no em dash');
  } },
];
