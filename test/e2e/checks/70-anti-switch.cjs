// Anti-switch batch: what an auditor (Rashid) needs before trusting the evidence pack over the incumbent's export.
const col = (line, k) => line.split('","')[k];
const pack = async ({ download }) => (await download('.rail-block.register button:has-text("Download evidence pack")')).body.split('\n');

module.exports = [
  { name: 'anti-switch · Rashid · a row for every page version, receipt or not', path: 'demo&settings', run: async (h) => {
    const rows = (await pack(h)).filter((l) => l.startsWith('"page version","Service fee schedule"'));
    h.expect.equal(rows.map((l) => col(l, 2)).join(','), '1,2,3,4,5,6,7', 'versions');
    h.expect.equal(col(rows.find((l) => col(l, 2) === '6'), 18).replace(/"$/, ''), 'no receipt', 'version 6 state');
  } },
  { name: 'anti-switch · Rashid · published changes covered with what the receipt proves', path: 'demo&settings', run: async (h) => {
    const row = (await pack(h)).find((l) => l.startsWith('"approvers"') && l.includes('"1-2"'));
    h.expect.includes(row, 'Legal (Lim Wei, lim); CFO (Mei Tan, mei)', 'actual approvers');
    h.expect.includes(row, 'published · required not on record', 'state');
  } },
  { name: 'anti-switch · Rashid · required approvers checked, not everyone named', path: 'demo&settings', run: async ({ page, click, download, expect }) => {
    await page.locator('.rail-block.usual .chip:has-text("Mei Tan") button:has-text("×")').click();
    await page.locator('.rail-block.usual .required-toggle input').check(); await click('.rail-block.usual button:has-text("Save usual approvers")');
    await click('.modes .tab:text-is("Current")');
    await click('.topbar-right button:has-text("Propose your edits")');
    await page.locator('.step.open input').first().fill('Training fee'); await click('.steps-nav button:has-text("Next")');
    await page.locator('.step.open .picker input, .step.open input[placeholder="Add an approver by name"]').first().fill('Mei'); await page.waitForTimeout(200);
    await click('.step.open .results button:has-text("Mei Tan")');
    await click('.steps-nav button:has-text("Next")'); await click('.steps-nav button:has-text("Send")');
    const row = (await download('.rail-block.register button:has-text("Download evidence pack")')).body.split('\n').find((l) => l.startsWith('"approvers"') && l.includes('Training fee'));
    expect.includes(row, 'required by the space: Legal (Lim Wei, lim)', 'required list');
    expect.includes(row, 'named: Legal (Lim Wei, lim); Mei Tan (Mei Tan, mei)', 'named list (Mei added with no role)');
    expect.includes(row, 'missing required Legal', 'verdict names only the required');
    expect.excludes(row, 'missing required Legal and CFO', 'verdict');
  } },
  { name: 'anti-switch · Rashid · a dated period keeps Must read at each due date and says what it leaves out', path: 'demo&report', run: async ({ page, download, expect, demoIso }) => {
    const [from, to] = [demoIso('2026-10-01'), demoIso('2026-10-31')]; // demo dates shift with today
    await page.locator('.rail-block.register input[title="From"]').fill(from); await page.locator('.rail-block.register input[title="To"]').fill(to);
    const { name, body } = await download('.rail-block.register button:has-text("Download evidence pack")');
    const lines = body.split('\n');
    expect.equal(name, `evidence-pack-${from}-to-${to}.csv`, 'file');
    expect.includes(lines[0], 'excluded: rows dated outside the period; undated current state, including today’s live Must read (Must read at each due date in the period is kept)', 'cover');
    expect.equal(lines.filter((l) => l.startsWith('"must read at due date"')).length, 5, 'snapshot rows');
    expect.equal(lines.filter((l) => l.startsWith('"must read",')).length, 0, 'live must read rows');
  } },
  { name: 'anti-switch · Rashid · the newer Jira decision is in the pack', path: 'demo&settings', run: async (h) => {
    const row = (await pack(h)).find((l) => l.startsWith('"decision after version"'));
    h.expect.includes(row, '"PAY-512"', 'issue'); h.expect.includes(row, 'not yet reviewed against the page', 'state');
  } },
  { name: 'anti-switch · receipts property compared with the app record', path: 'demo&settings', run: async ({ download, expect }) => {
    const row = (await download('.rail-block.register button:has-text("Download the register (CSV)")')).body.split('\n').find((l) => l.startsWith('"receipts property"'));
    expect.includes(row, 'the copy on the page matches the app record', 'register row');
  } },
];
