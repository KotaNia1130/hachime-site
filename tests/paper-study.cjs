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

// Exercise native pointer capture on both desktop and a touch-only, single-page view.
async function checkDrag(browser, touch) {
  const width = touch ? 390 : 1440;
  const page = await browser.newPage({
    viewport: { width, height: touch ? 844 : 900 },
    hasTouch: touch,
  });
  page.setDefaultTimeout(4500);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(new URL('paper-study/', process.env.BASE_URL).href);
  const land = (n) => page.waitForSelector('.book[data-page="' + n + '"]:not(.turning)');
  await land(0);
  const cdp = await page.context().newCDPSession(page);
  const finger = (type, x) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: x === undefined ? [] : [{ x: Math.round(width * x), y: 425 }],
    });
  const down = async (x) => {
    if (touch) return finger('touchStart', x);
    await page.mouse.move(width * x, 425);
    await page.mouse.down();
  };
  const move = async (x) => {
    if (touch) await finger('touchMove', x);
    else await page.mouse.move(width * x, 425, { steps: 3 });
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
  };
  const up = () => (touch ? finger('touchEnd') : page.mouse.up());
  const snapshot = () =>
    page.locator('#spread').evaluate((canvas) => {
      const ctx = canvas.getContext('2d');
      // Downsample the visible sheet so the check follows its artwork, not a CSS state.
      const small = document.createElement('canvas');
      small.width = 120;
      small.height = 80;
      small.getContext('2d').drawImage(ctx.canvas, 0, 0, 120, 80);
      return small.toDataURL();
    });
  if (touch) {
    await page.locator('.yellow').tap();
    await land(3);
  }
  const origin = touch ? 3 : 0;
  const before = await snapshot();
  await down(0.85);
  await move(0.72);
  const near = await snapshot();
  assert.notEqual(near, before, 'paper moves before release');
  await move(0.31);
  const far = await snapshot();
  assert.notEqual(far, near, 'paper follows the pointer');
  await page.waitForTimeout(470);
  assert.equal(await snapshot(), far, 'paper stays held');
  assert.equal(await page.locator('.book').getAttribute('data-page'), String(origin));
  await move(0.72);
  assert.equal(await snapshot(), near, 'dragging back retraces the bend');
  await up();
  await land(origin);
  assert.equal(await snapshot(), before, 'short release restores the original sheet');

  await down(0.85);
  await move(0.25);
  if (touch) await finger('touchCancel');
  else {
    await page.keyboard.press('Escape');
    await up();
  }
  await land(origin);
  await down(0.85);
  await move(0.25);
  await up();
  await land(origin + 1);
  if (touch) {
    await down(0.1);
    await move(0.94);
    await up();
    await land(origin + 1);
    assert(
      await page.locator('.viewport').evaluate((el) => el.scrollLeft < 100),
      'can pan to the left page',
    );
  }
  await down(0.19);
  await move(0.8);
  await up();
  await land(origin);
  assert.deepEqual(errors, []);
  await page.close();
  console.log(
    'PASS live drag, hold, reversal, cancellation and two-way release at ' + width + 'px',
  );
}

// Pull the top corner down to expose the paper beyond the rounded tip.
// A straight, full-height shadow leaves a dark step in this uncovered area.
async function checkCornerShadows(browser) {
  const page = await browser.newPage({ viewport: { width: 1552, height: 1250 } });
  await page.goto(new URL('paper-study/', process.env.BASE_URL).href);
  const land = (n) => page.waitForSelector('.book[data-page="' + n + '"]:not(.turning)');
  await land(0);
  const book = await page.locator('.book').boundingBox();
  for (const [start, end, sample, dest] of [
    [1390, 610, 527, 1],
    [147, 920, 1004, 0],
  ]) {
    await page.mouse.move(book.x + start, book.y + 172);
    await page.mouse.down();
    await page.mouse.move(book.x + end, book.y + 269, { steps: 4 });
    await page.waitForSelector('.book.dragging');
    const contrast = await page.locator('#spread').evaluate(async (canvas, x) => {
      await new Promise(requestAnimationFrame);
      const headroom = canvas.height - document.querySelector('.paper').naturalHeight;
      const pixels = canvas.getContext('2d').getImageData(x - 15, headroom + 52, 30, 7).data;
      const columns = Array.from({ length: 30 }, (_, i) => {
        let sum = 0;
        for (let j = 0; j < 7; j++) sum += pixels[4 * (j * 30 + i) + 1];
        return sum / 7;
      });
      return Math.max(...columns) - Math.min(...columns);
    }, sample);
    assert(
      contrast < 22,
      'Sharp shadow beyond the corner turning to page ' + dest + ' (' + contrast + ')',
    );
    await page.mouse.up();
    await land(dest);
  }
  await page.close();
  console.log('PASS soft shadows beyond both lifted corners');
}

// Freeze halfway through each motion to check that back turns start on
// the left and that direction changes do not jump straight to a resting page.
async function checkTurnFrames(browser) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 960 } });
  const start = new Date(2026, 0, 1);
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(start.getTime() + 1000));
  await page.goto(new URL('paper-study/', process.env.BASE_URL).href);
  await page.waitForSelector('.book[data-page="0"]');
  const pose = () =>
    page.locator('#spread').evaluate((canvas) => {
      const small = document.createElement('canvas');
      small.width = 96;
      small.height = 68;
      small.getContext('2d').drawImage(canvas, 0, 0, 96, 68);
      return small.toDataURL();
    });
  const home = await pose();
  await page.keyboard.press('ArrowRight');
  await page.clock.fastForward(212);
  const forward = await pose();
  assert(forward !== home);
  await page.keyboard.press('ArrowLeft');
  assert((await pose()) === forward, 'no snap when reversing a moving leaf');
  await page.clock.fastForward(300);
  assert((await pose()) === home);
  await page.keyboard.press('ArrowRight');
  await page.clock.fastForward(560);
  assert.equal(await page.locator('.book').getAttribute('data-page'), '1');
  await page.keyboard.press('ArrowLeft');
  await page.clock.fastForward(212);
  const back = await pose();
  assert(back !== forward && back !== home, 'the returning leaf has its own bend');
  await page.clock.fastForward(400);
  assert((await pose()) === home);
  await page.close();
  console.log('PASS direction changes, distinct forward/backward bends and resting artwork');
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--no-sandbox'],
  });
  try {
    await checkBook(browser, 1440, 900);
    await checkBook(browser, 390, 844);
    await checkDrag(browser, false);
    await checkDrag(browser, true);
    await checkCornerShadows(browser);
    await checkTurnFrames(browser);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
