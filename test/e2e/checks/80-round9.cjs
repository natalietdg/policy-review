// Round 9: the receipts-batch bugs, the five long-open findings, the new asks and one switch reason per persona.
const col = (line, k) => line.split('","')[k];
const pack = async ({ download }) => (await download('.rail-block.register button:has-text("Download evidence pack")')).body.split('\n');
const register = async ({ download }) => (await download('.rail-block.register button:has-text("Download the register (CSV)")')).body.split('\n');
// RFC 6238 from the secret the setup screen shows; offset in 30-second steps from now.
const code = (secret, offset) => { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = '', out = []; for (const ch of secret) bits += A.indexOf(ch).toString(2).padStart(5, '0'); for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2)); const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000) + offset)); const h = require('crypto').createHmac('sha1', Buffer.from(out)).update(msg).digest(); const o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, '0'); };
const tickLast = async (page) => { await page.locator('#change-1 .verdict-ok').click(); await page.waitForTimeout(150); };
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

module.exports = [
  // ---- B · round-9 bugs
  { name: 'round 9 · B3 · Rashid · edited receipts warn even with an outside version', path: 'demo&current&receiptsedited&outside', run: async ({ text, expect }) => {
    const box = (await text('.rail .integrity')).toLowerCase();
    expect.includes(box, '1 approval note on the page was edited outside the app', 'receipts warning, with its count');
    expect.includes(box, 'published in confluence without approval', 'outside warning'); expect.includes(box, 'version 6', 'outside version');
  } },
  { name: 'round 9 · B4 · Rashid · a page with no receipts reads no receipts yet', path: 'demo&settings', run: async (h) => {
    const row = (await pack(h)).find((l) => l.startsWith('"receipts property","Travel policy"'));
    h.expect.includes(row, 'no receipts yet', 'Travel'); h.expect.excludes(row, 'matches', 'Travel');
  } },
  { name: 'round 9 · B5 · Rashid · a failed property read is not "no copy"', path: 'demo&settings&propertyunknown', run: async (h) => {
    const row = (await register(h)).find((l) => l.startsWith('"receipts property"'));
    h.expect.includes(row, 'couldn’t read the copy on the page', 'register row'); h.expect.excludes(row, 'no copy', 'register row');
  } },
  { name: 'round 9 · B6 · Rashid · v6 between receipted versions was edited outside', path: 'demo&settings', run: async (h) => {
    const lines = await pack(h);
    const v6 = lines.find((l) => l.startsWith('"page version","Service fee schedule","6"'));
    h.expect.includes(v6, 'edited outside the app, no receipt', 'v6'); h.expect.excludes(v6, 'before tracking', 'v6');
    h.expect.includes(lines.find((l) => l.startsWith('"page version","Service fee schedule","2"')), 'before tracking', 'v2');
  } },
  // ---- C · long-open findings
  { name: 'round 9 · C7 · Dana · rail amber in the first week, red after', path: 'demo&settings', run: async ({ page, click, expect }) => {
    const set = async (d) => { await page.locator('.rail .compose-actions:has(button:has-text("Change date")) input[type="date"]').fill(d); await click('.rail button:has-text("Change date")'); };
    await set(day(-1));
    expect.equal(await page.locator('.rail .overdue').getAttribute('class'), 'small warn-text overdue', 'day one');
    await set(day(-10));
    expect.equal(await page.locator('.rail .overdue').getAttribute('class'), 'error overdue', 'day ten');
  } },
  { name: 'round 9 · C8 · Priya · Approvals above the conflict for the proposer', path: 'demo&mine', viewports: ['1280', '390'], run: async ({ page, expect }) => {
    const y = await page.evaluate(() => { const labels = [...document.querySelectorAll('.rail .rail-block')]; const a = labels.findIndex((b) => b.textContent.startsWith('Approvals')); const c = labels.findIndex((b) => b.classList.contains('warn') && b.textContent.includes('Conflict')); return { a, c }; });
    expect.true(y.a >= 0 && y.c >= 0, `both blocks ${JSON.stringify(y)}`); expect.true(y.a < y.c, `approvals before conflict ${JSON.stringify(y)}`);
  } },
  { name: 'round 9 · C8 · an approver still sees the conflict first', path: 'demo&change=1-6', run: async ({ page, expect }) => {
    const y = await page.evaluate(() => { const b = [...document.querySelectorAll('.rail .rail-block')]; return { a: b.findIndex((x) => x.textContent.startsWith('Approvals')), c: b.findIndex((x) => x.textContent.includes('Conflict')) }; });
    expect.true(y.c >= 0 && y.c < y.a, `conflict before approvals ${JSON.stringify(y)}`);
  } },
  { name: 'round 9 · C9 · Priya · withdraw asks why and the register keeps it', path: 'demo&mine', run: async ({ page, click, toast, download, expect }) => {
    await click('.rail button:text-is("Withdraw")');
    const yes = page.locator('.rail button:has-text("Yes, withdraw")');
    expect.true(await yes.isDisabled(), 'yes waits for a reason');
    await page.locator('.rail .reason-input').first().fill('Budget moved to Q2'); await yes.click(); await page.waitForTimeout(150);
    expect.includes(await toast(), 'reason kept', 'toast');
    expect.includes(await page.locator('.doc-wrap .doc-note').last().innerText(), 'Budget moved to Q2', 'change note');
    await click('.topbar .tab:has-text("Page settings")');
    const row = (await download('.rail-block.register button:has-text("Download the register (CSV)")')).body.split('\n').find((l) => l.startsWith('"withdrawn"'));
    expect.equal(col(row, 6), 'Budget moved to Q2', 'why column');
  } },
  { name: 'round 9 · C9 · Grace · cancel asks why and the pack keeps it', path: 'demo&change=1-5', run: async ({ page, click, download, expect }) => {
    await click('.rail button:has-text("Cancel the")');
    const yes = page.locator('.rail button:has-text("Yes, cancel")');
    expect.true(await yes.isDisabled(), 'yes waits for a reason');
    await page.locator('.rail .reason-input').first().fill('Legal wants a January date'); await yes.click(); await page.waitForTimeout(150);
    expect.includes(await page.locator('.rail').innerText(), 'Legal wants a January date', 'change record');
    await click('.topbar .tab:has-text("Page settings")');
    const row = (await download('.rail-block.register button:has-text("Download evidence pack")')).body.split('\n').find((l) => l.startsWith('"publish cancelled"'));
    expect.includes(row, 'Legal wants a January date', 'pack row');
  } },
  { name: 'round 9 · C10 · Grace · Must read per reader, due date and list changed', path: 'demo&settings', run: async ({ text, texts, expect, demoDay }) => {
    const readers = await texts('.rail .readers li');
    expect.true(readers.some((r) => r.startsWith('Lim Wei · read on time')), `Lim on time: ${readers.join(' | ')}`);
    expect.true(readers.some((r) => r.startsWith('Sam Lee · not read · last read v6')), `Sam: ${readers.join(' | ')}`);
    expect.includes(await text('.rail .due-line'), `Due ${demoDay('2027-05-01')} · set by Dana Ong`, 'due line (round 38c: settings has no top bar date, so the date is here)');
    expect.equal(await text('.rail .list-changed'), `List changed ${demoDay('2026-10-20')} by Dana Ong · removed Farah Lim`, 'list changed');
  } },
  { name: 'round 9 · C10 · overdue reader reads late or overdue', path: 'demo&settings&overdue', run: async ({ texts, expect }) => {
    expect.true((await texts('.rail .readers li')).some((r) => r.startsWith('Sam Lee · not read · overdue')), 'Sam overdue');
  } },
  { name: 'round 9 · C11 · Farah · signed copy says Version', path: 'demo&mine', run: async ({ click, download, expect }) => {
    await click('summary:text-is("Signed copies")');
    const { body } = await download('.rail .signed-copy:text-is("Lim Wei")');
    expect.includes(body, 'Version: 1 of the wording (current is 2)', 'copy'); expect.excludes(body, 'Revision:', 'copy');
  } },
  // ---- D · new asks
  { name: 'round 9 · D12 · Rashid · dated pack has no undated rows', path: 'demo&report', run: async ({ page, download, expect, demoIso }) => {
    await page.locator('.rail-block.register input[title="From"]').fill(demoIso('2026-07-01')); await page.locator('.rail-block.register input[title="To"]').fill(demoIso('2026-09-30'));
    const lines = (await download('.rail-block.register button:has-text("Download evidence pack")')).body.split('\n').slice(2);
    const undated = lines.filter((l) => !l.startsWith('"version"') && col(l, 17) === '');
    expect.equal(undated.length, 0, `undated rows: ${undated.map((l) => l.slice(0, 60)).join(' | ')}`);
    expect.equal(lines.filter((l) => l.startsWith('"page version"')).map((l) => col(l, 2)).join(','), '7', 'only v7 is dated in Q3');
  } },
  { name: 'round 9 · D13 · Priya · Remind on Sent by you', path: 'demo&report', viewports: ['1280', '390'], run: async ({ page, toast, expect }) => {
    // Round 12: the Sent by you rows became the own-changes lines under Waiting on you, nudge included.
    const remind = page.locator('.yours-elsewhere button:has-text("Remind")').first();
    expect.equal(await remind.count(), 1, 'remind on a sent row');
    await remind.click(); await page.waitForTimeout(150);
    expect.includes(await toast(), 'Reminded', 'toast');
    expect.includes(await page.locator('.yours-elsewhere').innerText(), 'reminded', 'row after');
  } },
  { name: 'round 9 · D14 · Marcus · Approve fully on screen at 390 after the tick', path: 'demo', viewports: ['390', '844x390'], run: async ({ page, expect }) => {
    await tickLast(page);
    const r = await page.evaluate(() => { const b = [...document.querySelectorAll('.rail button')].find((x) => x.textContent === 'Approve this wording'); const box = b.getBoundingClientRect(); return { top: box.top, bottom: box.bottom, h: innerHeight }; });
    expect.atLeast(r.top, 0, 'button top'); expect.atMost(r.bottom, r.h, 'button bottom');
  } },
  { name: 'round 9 · D15 · Dana · usual approvers linked from the report', path: 'demo&report', run: async ({ page, click, expect }) => {
    await click('button.usual-link'); await page.waitForTimeout(150);
    expect.equal(await page.locator('.rail-block.usual').count(), 1, 'usual block shown');
  } },
  // ---- E · switch reasons
  { name: 'round 9 · E16 · Farah · signing code: set up by QR, then intent line and code sign the approval', path: 'demo&signing', viewports: ['1280', '390'], run: async ({ page, click, toast, expect }) => {
    await tickLast(page);
    const approve = page.locator('.rail button:text-is("Approve this wording")');
    expect.true(await approve.isDisabled(), 'disabled before setup');
    await click('.rail button:has-text("Set up your signing code")');
    expect.equal(await page.locator('.rail-block.signing svg.qr').count(), 1, 'QR drawn in the page');
    const secret = (await page.locator('.signing-secret').innerText()).replace(/\s+/g, '');
    await page.locator('.rail-block.signing .code-input').fill('000000'); await click('.rail-block.signing button:has-text("Validate")');
    expect.includes(await page.locator('.rail-block.signing .error').innerText(), 'not right', 'wrong code refused');
    const first = code(secret, 0);
    await page.locator('.rail-block.signing .code-input').fill(first); await click('.rail-block.signing button:has-text("Validate")');
    expect.includes(await toast(), 'Signing code set up', 'setup toast');
    expect.equal(await page.locator('.signing-secret').count(), 0, 'secret not shown again');
    await click('.topbar .tab:has-text("Raise the support fee")');
    expect.true(await approve.isDisabled(), 'disabled with no code');
    await page.locator('.rail .intent-check').check();
    expect.includes(await page.locator('.rail .intent').innerText(), 'I approve this wording as HR', 'intent line');
    await page.locator('.rail .code-input').fill(first);
    await approve.click(); await page.waitForTimeout(200);
    expect.includes(await page.locator('.rail').innerText(), 'already used', 'the setup code cannot sign again');
    await page.locator('.rail .code-input').fill(code(secret, 1));
    await approve.click(); await page.waitForTimeout(200);
    expect.includes(await toast(), 'Approved', 'approved with the next code');
    await click('summary:text-is("Signed copies")');
    const copies = page.locator('.rail button.signed-copy:text-is("Dana Ong")');
    let body = ''; for (let i = 0; i < await copies.count(); i++) { const d = await Promise.all([page.waitForEvent('download'), copies.nth(i).click()]); const t = require('fs').readFileSync(await d[0].path(), 'utf8'); if (t.includes('Approver: Dana Ong')) body = t; }
    expect.includes(body, 'Signed: with signing code · “I approve this wording as HR”', 'copy'); expect.includes(body, 'and the intent line', 'hash label');
  } },
  { name: 'round 9 · E16 · without the space setting Approve needs no code', path: 'demo', run: async ({ page, expect }) => {
    await tickLast(page);
    expect.equal(await page.locator('.rail .code-input').count(), 0, 'no code field');
    expect.true(!(await page.locator('.rail button:text-is("Approve this wording")').isDisabled()), 'enabled');
  } },
  { name: 'round 9 · E18 · Grace · Must read at each due date on screen', path: 'demo&report', viewports: ['1280', '390'], run: async ({ text, expect, demoDay }) => {
    const t = await text('table.due-results');
    expect.includes(t, `${demoDay('2026-10-15')} · version 7`, 'due'); expect.includes(t, '1 of 5', 'on time'); expect.includes(t, 'Sam Lee, Dana Ong, Priya, Farah Lim', 'not read');
  } },
  { name: 'round 9 · E19 · Dana · lock while under review is a space setting', path: 'demo&settings', run: async ({ page, toast, text, expect }) => {
    await page.locator('.rail .lock-toggle input').check(); await page.waitForTimeout(150);
    expect.includes(await toast(), 'lock while a change is under review · this page is locked now', 'toast');
    expect.includes(await text('.rail-block.usual'), 'Locked now · only the app and the proposer can edit', 'state line');
  } },
  { name: 'round 9 · E20a · Rashid · control ID on every register row', path: 'demo&settings', run: async ({ page, click, download, expect }) => {
    await page.locator('.rail .control-input').fill('CC5.3'); await click('.rail .control-field + button:has-text("Save")');
    const lines = (await download('.rail-block.register button:has-text("Download the register (CSV)")')).body.split('\n');
    expect.equal(lines[0].split(',').pop(), '"control"', 'header');
    expect.true(lines.slice(1).filter((l) => l.includes('"Service fee schedule"')).every((l) => l.endsWith('"CC5.3"')), 'every row of this page'); // round 38: the CSV holds every page
  } },
  { name: 'round 9 · E20b · Rashid · pack cover says the chain verified', path: 'demo&settings', run: async (h) => {
    const cover = (await pack(h))[0];
    h.expect.match(cover, /chain verified · \d+ records/, 'cover');
  } },
  { name: 'round 9 · E20b · a broken chain is shown on the rail and the cover', path: 'demo&settings&chainbreak', run: async (h) => {
    h.expect.includes((await h.text('.rail .integrity')).toLowerCase(), 'audit record is broken', 'rail');
    h.expect.includes((await pack(h))[0], 'chain BROKEN: Service fee schedule at record 3', 'cover');
  } },
  { name: 'round 9 · E20c · Rashid · Must read against a group stays a group', path: 'demo&settings', run: async ({ page, toast, text, texts, expect }) => {
    await page.locator('.rail input[placeholder="Add a group by name"]').fill('Sal'); await page.waitForTimeout(200);
    await page.locator('.rail .results button:has-text("Sales")').click(); await page.waitForTimeout(150);
    expect.includes(await toast(), 'Added group Sales', 'toast');
    expect.includes(await text('.rail .group-line'), 'Group Sales · 3 people now', 'group line');
    expect.true((await texts('.rail .readers li')).some((r) => r.includes('Mei Tan') && r.includes('via Sales')), 'member listed via group');
  } },
];
