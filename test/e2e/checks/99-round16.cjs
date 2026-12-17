// Round 16 · new builds, 2026-11-26.
module.exports = [
  { name: 'round 16 · A · the version box downloads the approved version as Word and PDF', path: 'demo&current', viewports: ['1280', '390'], run: async ({ page, toast, expect }) => {
    await page.locator('.version-details > summary').click(); await page.waitForTimeout(100); 
    for (const [label, ext] of [['Word', 'docx'], ['PDF', 'pdf']]) {
      const [file] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.locator(`.acks .download-version button:text-is("${label}")`).click()]);
      expect.match(file.suggestedFilename(), new RegExp(`-version-\\d+\\.${ext}$`), `${label} file name`);
      expect.includes(await page.locator('.download-version .download-done').innerText(), `.${ext}`, `${label} done line by the link`);
    }
  } },
];
