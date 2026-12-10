// One physical leaf, viewed from its opposite side on the second spread.
(async () => {
  const image = document.querySelector('.book img');
  const canvas = document.querySelector('canvas');
  const button = document.querySelector('button');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  await image.decode();

  // Keep the original binding, desk and page stack on both spreads. Sample
  // unmarked areas of the same stock for the underlying pages and the verso.
  const clean = document.createElement('canvas');
  clean.width = image.naturalWidth;
  clean.height = image.naturalHeight;
  const stock = clean.getContext('2d');
  stock.drawImage(image, 0, 0);
  function samplePaper(x, y, width, height, sourceY, sourceHeight) {
    const patch = document.createElement('canvas');
    patch.width = width;
    patch.height = height;
    const p = patch.getContext('2d');
    p.drawImage(image, x, sourceY, width, sourceHeight, 0, 0, width, height);
    p.globalCompositeOperation = 'destination-in';
    for (const [dx, dy] of [
      [width, 0],
      [0, height],
    ]) {
      const mask = p.createLinearGradient(0, 0, dx, dy);
      mask.addColorStop(0, 'transparent');
      mask.addColorStop(0.045, 'black');
      mask.addColorStop(0.955, 'black');
      mask.addColorStop(1, 'transparent');
      p.fillStyle = mask;
      p.fillRect(0, 0, width, height);
    }
    stock.drawImage(patch, x, y);
  }
  samplePaper(173, 100, 508, 508, 599, 338);
  samplePaper(891, 548, 430, 310, 190, 310);

  const spine = 765;
  const rightWidth = 692;
  const leftWidth = 686;
  const strips = 150;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let progress = 0;
  let frame = 0;
  let target = 0;
  let pointer;

  // Shade the continuous sheet before projecting it. Adjacent bands can overlap
  // by one screen pixel without painting a darker seam along their joins.
  const lit = document.createElement('canvas');
  lit.width = clean.width;
  lit.height = clean.height;
  const light = lit.getContext('2d');
  function shadePaper(t, lift) {
    light.drawImage(clean, 0, 0);
    light.drawImage(image, spine, 0, rightWidth, 1024, spine, 0, rightWidth, 1024);
    for (const edge of [spine - leftWidth, spine + rightWidth]) {
      const shade = light.createLinearGradient(spine, 0, edge, 0);
      for (let i = 0; i <= 12; i++) {
        const u = i / 12;
        const angle = Math.PI * t + (u * 1.54 - 0.63) * lift;
        shade.addColorStop(u, 'rgba(65,48,30,' + 0.18 * Math.sin(angle) ** 2 + ')');
      }
      light.fillStyle = shade;
      light.fillRect(Math.min(edge, spine), 0, Math.abs(edge - spine), 1024);
    }
  }

  function draw(t) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (t === 0 || t === 1) {
      ctx.drawImage(t ? clean : image, 0, 0);
      return;
    }
    // The left leaf with the yellow note stays put until the turning leaf lands.
    ctx.drawImage(clean, 0, 0);
    ctx.drawImage(image, 0, 0, spine, 1024, 0, 0, spine, 1024);
    const lift = Math.sin(Math.PI * t);
    shadePaper(t, lift);
    const step = (rightWidth + (leftWidth - rightWidth) * t) / strips;
    let x = spine;
    let z = 0;
    const bands = [];
    for (let i = 0; i < strips; i++) {
      const u = (i + 0.5) / strips;
      // Increasing rotation toward the free edge bows the sheet around the binding.
      const angle = Math.PI * t + (u * 1.54 - 0.63) * lift;
      const dx = step * Math.cos(angle);
      z += step * Math.sin(angle);
      bands.push({ x, dx, z, u });
      x += dx;
    }
    const reach = Math.abs(x - spine);
    const shadowWidth = Math.max(18, reach * 0.68);
    const shadow = ctx.createLinearGradient(x, 0, x + shadowWidth, 0);
    shadow.addColorStop(0, 'rgba(60, 44, 25,' + 0.18 * lift + ')');
    shadow.addColorStop(1, 'transparent');
    ctx.fillStyle = shadow;
    ctx.fillRect(x, 58, shadowWidth, 903);

    for (const { x, dx, z, u } of bands) {
      const front = dx >= 0;
      const width = front ? rightWidth : leftWidth;
      const sx = front ? spine + u * width : spine - u * width;
      // Match the rounded fore-edge and shallow curve at the top of the binding.
      const radius = 34;
      const edge = Math.max(0, radius - (1 - u) * width);
      const rounding = radius - Math.sqrt(radius * radius - edge * edge);
      const top = 45 + 7 * Math.exp(-u * 30) + rounding;
      const bottom = 968 - 8 * u - rounding;
      const y = top - z * 0.04;
      const height = bottom - top + z * 0.032;
      const left = Math.min(x, x + dx);
      const bandWidth = Math.abs(dx) + 1.1;
      const slant = (-0.13 * z) / height;
      ctx.setTransform(1, 0, slant, 1, 0.085 * z - slant * y, 0);
      ctx.drawImage(
        lit,
        sx - width / (2 * strips),
        top,
        width / strips,
        bottom - top,
        left,
        y,
        bandWidth,
        height,
      );
    }
    ctx.resetTransform();
  }

  function finish() {
    cancelAnimationFrame(frame);
    frame = 0;
    progress = target;
    draw(progress);
    button.dataset.side = target ? 'left' : 'right';
    button.setAttribute('aria-label', target ? '翻回上一頁' : '翻到下一頁');
    image.alt = target ? '翻開後的空白米白色跨頁。' : originalDescription;
  }

  function turn(next) {
    if (next === target) return;
    cancelAnimationFrame(frame);
    target = next;
    if (reduced.matches) return finish();
    const from = progress;
    const start = performance.now();
    const duration = Math.max(140, 620 * Math.abs(next - from));
    function tick(now) {
      const t = Math.min(1, (now - start) / duration);
      progress = from + (next - from) * (0.5 - 0.5 * Math.cos(Math.PI * t));
      draw(progress);
      if (t < 1) frame = requestAnimationFrame(tick);
      else finish();
    }
    frame = requestAnimationFrame(tick);
  }

  const originalDescription = image.alt;
  let swiped = false;
  button.addEventListener('click', (e) => {
    if (!frame && (!swiped || e.detail === 0)) turn(1 - target);
    swiped = false;
  });
  button.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    swiped = false;
    pointer = { x: e.clientX, y: e.clientY, id: e.pointerId };
    button.setPointerCapture(e.pointerId);
  });
  button.addEventListener('pointercancel', () => {
    pointer = undefined;
  });
  button.addEventListener('pointerup', (e) => {
    if (!pointer || pointer.id !== e.pointerId) return;
    const dx = e.clientX - pointer.x;
    const dy = e.clientY - pointer.y;
    pointer = undefined;
    if (Math.hypot(dx, dy) < 12) return;
    // Consume the synthetic click after a swipe, including in reduced-motion mode.
    swiped = true;
    if (
      !frame &&
      Math.abs(dx) > 24 &&
      Math.abs(dx) > 1.4 * Math.abs(dy) &&
      (target === 0 ? dx < 0 : dx > 0)
    )
      turn(1 - target);
  });
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    turn(e.key === 'ArrowRight' ? 1 : 0);
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches && frame) finish();
  });
  draw(0);
  canvas.hidden = false;
  button.hidden = false;
})();
