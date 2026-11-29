// Site default approvers: set once on the admin page instead of copying the same list into every space.
module.exports = [
  { name: 'site default approvers · the admin adds a person with a role and saves the site list', path: 'demo&admin', viewports: ['1280', '390'], run: async ({ page, text, click, expect }) => {
    const BLOCK = '.rail-block.site-usual';
    expect.includes(await text(BLOCK), 'None set for this site', 'empty to start');
    await click(`${BLOCK} button:has-text("Add an approver")`);
    await page.locator(`${BLOCK} input[placeholder="Who approves by default"]`).fill('Farah');
    await click(`${BLOCK} .results button:has-text("Farah Lim")`);
    await page.locator(`${BLOCK} .chip input.role`).fill('Finance');
    await click(`${BLOCK} button:has-text("Save default approvers")`);
    expect.equal(await text(`${BLOCK} p.small:not(.muted)`), 'Saved · default approvers: Finance (Farah Lim)', 'saved line');
    expect.excludes(await text(BLOCK), 'None set for this site', 'list no longer empty');
    expect.excludes(await text(BLOCK), '—', 'no em dash');
  } },
];
