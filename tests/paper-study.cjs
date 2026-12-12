const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function checkBook(browser, width, height) {
  const page = await browser.newPage({
    viewport: { width, height },
    reducedMotion: 'reduce',
    hasTouch: width < 760,
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const land = (n) => page.waitForSelector('.book[data-page="' + n + '"]:not(.turning)');
  const click = (locator) => (width < 760 ? locator.tap() : locator.click());
  await page.goto(new URL('paper-study/', process.env.BASE_URL).href);
  await land(0);
  const flags = page.locator('.flag');
  const ribbon = page.locator('.ribbon');
  // The dark fabric must be part of the cover texture under the turning leaves.
  const hasRibbonInk = () =>
    page.locator('#spread').evaluate((canvas) => {
      const y = canvas.height - document.querySelector('.paper').naturalHeight + 140;
      const [red] = canvas.getContext('2d').getImageData(144, y, 1, 1).data;
      return red < 140;
    });
  assert(await ribbon.isVisible());
  assert(await hasRibbonInk());
  assert.equal(await flags.count(), 6);
  for (let i = 0; i < 6; i++) {
    const flag = flags.nth(i);
    await click(flag);
    await land((i + 1) * 3);
    assert(await ribbon.isHidden());
    assert.equal(await hasRibbonInk(), false);
    assert.equal(await flag.getAttribute('aria-current'), 'page');
    // Sample the centre of the strip across the page edge. A cut, highlight or
    // shadow between its two halves produces a sharp step in mean luminance.
    const contrast = await flag.evaluate((el) => {
      const canvas = document.querySelector('#spread');
      const paper = document.querySelector('.paper');
      if (canvas.width !== paper.naturalWidth) throw new Error('Wrong page texture');
      const x = Math.round((canvas.width * parseFloat(el.style.left)) / 100);
      const y = canvas.height - paper.naturalHeight + 38;
      const pixels = canvas.getContext('2d').getImageData(x - 24, y, 48, 15).data;
      const rows = Array.from({ length: 15 }, (_, j) => {
        let sum = 0;
        for (let k = 0; k < 48; k++) sum += pixels[4 * (j * 48 + k) + 1];
        return sum / 48;
      });
      return Math.max(...rows) - Math.min(...rows);
    });
    assert(contrast < 10, 'Visible seam at tab ' + (i + 1) + ' (' + contrast + ')');
  }
  await click(flags.first());
  await land(3);
  const before = await flags.first().boundingBox();
  await page.keyboard.press('ArrowRight');
  await land(4);
  const after = await flags.first().boundingBox();
  assert(after.x < before.x && after.height < before.height);
  await click(page.locator('#brand'));
  await land(0);
  assert(await ribbon.isVisible());
  assert(await hasRibbonInk());
  await page.reload();
  await land(0);
  await click(ribbon);
  await land(4);
  await click(page.locator('#menu'));
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('.book').getAttribute('data-page'), '4');
  await click(page.locator('dialog button', { hasText: '跳蛛圖鑑' }));
  await land(6);
  await click(page.locator('.back-tab'));
  await land(0);
  await page.locator('.sage').press('Delete');
  assert(await flags.nth(1).isHidden());
  assert(await page.locator('#resume').isHidden());
  await click(page.locator('#undo'));
  await click(ribbon);
  await land(6);
  assert.deepEqual(errors, []);
  await page.close();
  console.log('PASS continuous chapter tabs, menu, ribbon and restore at ' + width + 'px');
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--no-sandbox'],
  });
  try {
    await checkBook(browser, 1440, 900);
    await checkBook(browser, 390, 844);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
