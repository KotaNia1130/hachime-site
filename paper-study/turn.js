// One physical leaf, viewed from its opposite side on the second spread.
(async () => {
  const image = document.querySelector('.book img');
  const canvas = document.querySelector('canvas');
  const book = document.querySelector('.book');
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

  // Shade the continuous sheet before projecting it. Adjacent bands can overlap
  // by one screen pixel without painting a darker seam along their joins.
  const lit = document.createElement('canvas');
  lit.width = clean.width;
  lit.height = clean.height;
  const light = lit.getContext('2d');
  function shadePaper(t, lift) {
    light.clearRect(0, 0, lit.width, lit.height);
    light.drawImage(after, 0, 0);
    light.drawImage(before, spine, 0, rightWidth, 1024, spine, 0, rightWidth, 1024);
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

  function draw(t, leafPage) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (t === 0 || t === 1) {
      ctx.drawImage(t ? after : before, 0, 0);
      return;
    }
    // The left leaf with the yellow note stays put until the turning leaf lands.
    ctx.drawImage(after, 0, 0);
    ctx.drawImage(before, 0, 0, spine, 1024, 0, 0, spine, 1024);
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
      let top = 45 + 7 * Math.exp(-u * 30) + rounding;
      // Only a flag attached to this particular leaf extends its turning silhouette.
      const flagId = leafPage / chapterSize;
      if (Number.isInteger(flagId) && flagId > 0 && available(flagId)) {
        const [x, y, angle] = flags[flagId];
        const fx = front ? x : 2 * spine - x;
        if (Math.abs(sx - fx) < flagWidth / 2)
          top = Math.min(top, y + (sx - fx) * Math.tan(front ? angle : -angle));
      }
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

  const chapters = [
    ['首頁', '#dfc5a1'],
    ['新手起步', '#e4cd7e'],
    ['跳蛛圖鑑', '#b2bd94'],
    ['飼養筆記', '#b1c6c2'],
    ['繁殖日記', '#d7b0aa'],
    ['用品規劃', '#bfbbce'],
    ['關於八目', '#d2bd9e'],
  ];
  const chapterSize = 3;
  const last = (chapters.length - 1) * chapterSize;
  const chapterOf = (p) => Math.floor(p / chapterSize);
  const notes = [
    {
      id: 1,
      xy: [
        [213, 170],
        [599, 137],
        [630, 528],
        [242, 559],
      ],
      patch: [175, 108, 501, 485],
      label: [272, 268],
      angle: -0.078,
    },
    {
      id: 2,
      xy: [
        [927, 584],
        [1277, 583],
        [1281, 812],
        [929, 818],
      ],
      patch: [890, 549, 430, 307],
      label: [981, 686],
      angle: -0.01,
    },
  ];
  const ink = createInkLayer();
  const nav = document.querySelector('nav');
  const prev = document.querySelector('.previous'),
    next = document.querySelector('.next');
  const back = document.querySelector('.back-tab'),
    hint = document.querySelector('#hint');
  const undo = document.querySelector('#undo');
  const noteButtons = [...document.querySelectorAll('.note')];
  const tools = [...document.querySelectorAll('[data-tool]')];
  let page = 0,
    tool = '',
    route = null,
    peel = null,
    drawing = null,
    wet = null;
  let hiddenUntil = {};
  try {
    hiddenUntil = JSON.parse(localStorage.getItem('hachime-study-hidden-v1')) || {};
  } catch {}
  let expiryTimer;
  const available = (id) => !(hiddenUntil[id] > Date.now());
  // Positions refer to the photographed page edge in the 1536 × 1024 spread.
  const compact = matchMedia('(max-width:760px)');
  const shortLabels = ['首頁', '新手', '圖鑑', '飼養', '繁殖', '用品', '八目'];
  const flags = [
    [104, 13, -0.035],
    [855, 13, 0.028],
    [951, 10, -0.021],
    [1047, 12, 0.023],
    [1143, 9, -0.034],
    [1239, 13, 0.031],
    [1335, 11, -0.024],
  ];
  const flagWidth = 74,
    flagLength = 117;
  function flagPosition(id, p) {
    const [x, y, angle] = flags[id];
    const flipped = id > 0 && p > id * chapterSize;
    return {
      x: flipped ? 2 * spine - x : x,
      y,
      angle: flipped ? -angle : angle,
      attached: p === id * chapterSize,
    };
  }
  const tabs = chapters.map(([title], id) => {
    const tab = document.createElement('button');
    tab.setAttribute('aria-label', title);
    tab.title = title;
    tab.addEventListener('click', () => go(id * chapterSize, true));
    nav.append(tab);
    return tab;
  });
  function sheet() {
    const c = document.createElement('canvas');
    c.width = 1536;
    c.height = 1024;
    return c;
  }
  let before = sheet(),
    after = sheet();
  const resting = sheet();
  function drawFlags(g, pageNumber) {
    flags.forEach((_, id) => {
      const { x, y, angle, attached } = flagPosition(id, pageNumber);
      if (!available(id)) return;
      g.save();
      g.translate(x, y);
      if (!attached) {
        g.beginPath();
        g.rect(-flagWidth, 0, flagWidth * 2, 44 - y);
        g.clip();
      }
      g.rotate(angle);
      const width = flagWidth,
        length = attached ? flagLength : 44 - y;
      // One translucent strip crosses the edge. The unsupported tip casts a
      // shadow; the adhesive length lets the original paper grain show through.
      const freeEnd = 45 - y;
      g.fillStyle = 'rgba(63,48,28,.13)';
      g.fillRect(-width / 2 + 2, 2, width, freeEnd);
      g.beginPath();
      g.moveTo(-width / 2, 1);
      g.lineTo(width / 2, -0.5);
      g.lineTo(width / 2 - 0.6, length);
      g.lineTo(-width / 2 + 0.6, length - 1);
      g.closePath();
      g.clip();
      const translucent = g.createLinearGradient(0, freeEnd - 1, 0, freeEnd + 7);
      const tint = chapters[id][1];
      translucent.addColorStop(0, tint + 'fa');
      translucent.addColorStop(0.35, tint + 'df');
      translucent.addColorStop(1, tint + 'a9');
      g.fillStyle = translucent;
      g.fillRect(-width / 2, -2, width, length + 4);
      g.globalAlpha = 0.1;
      g.globalCompositeOperation = 'multiply';
      g.drawImage(image, 250 + id * 12, 720, width, length, -width / 2, 0, width, length);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#fff9';
      g.fillRect(-width / 2, 0, 1, length);
      g.fillStyle = '#51472f22';
      g.fillRect(width / 2 - 1, 0, 1, length);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = (compact.matches ? 26 : 22) + 'px "Noto Serif CJK TC",serif';
      g.fillStyle = '#3d4033';
      if (!attached) g.fillText(shortLabels[id], 0, freeEnd / 2 + 1);
      if (attached) {
        g.fillRect(-7, freeEnd / 2, 14, 1.5);
        g.font = '18px "Noto Serif CJK TC",serif';
        [...chapters[id][0]].forEach((c, i) => g.fillText(c, 0, freeEnd + 13 + i * 19));
      }
      g.restore();
    });
  }
  function paintBase(g, p) {
    g.clearRect(0, 0, clean.width, clean.height);
    g.drawImage(clean, 0, 0);
    if (p === 0) paintNotes(g);
    drawFlags(g, p);
  }
  function paintNotes(g) {
    for (const n of notes) {
      if (!available(n.id)) continue;
      const moving = peel?.id === n.id && peel.distance > 0;
      g.save();
      if (moving) {
        const strength = Math.min(1, peel.distance / 170),
          [ax, ay] = n.xy[0];
        g.translate(ax + peel.dx * 0.36, ay + peel.dy * 0.36);
        g.rotate(-0.13 * strength);
        g.scale(1, 1 - 0.16 * strength);
        g.translate(-ax, -ay);
        g.beginPath();
        n.xy.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.closePath();
        g.shadowColor = '#34291855';
        g.shadowBlur = 14 * strength;
        g.shadowOffsetY = 12 * strength;
        g.fillStyle = chapters[n.id][1];
        g.fill();
        g.shadowColor = 'transparent';
        g.clip();
        g.drawImage(image, 0, 0);
        const [cx, cy] = n.xy[2];
        const shade = g.createRadialGradient(cx, cy, 0, cx, cy, 155 * strength + 1);
        shade.addColorStop(0, '#fff9dc');
        shade.addColorStop(0.55, '#8b713e28');
        shade.addColorStop(1, 'transparent');
        g.fillStyle = shade;
        g.fill();
      } else {
        g.drawImage(image, ...n.patch, ...n.patch);
      }
      g.translate(...n.label);
      g.rotate(n.angle);
      g.font = '38px "Noto Serif CJK TC",serif';
      g.fillStyle = '#3e4537';
      g.fillText(chapters[n.id][0], 0, 0);
      g.restore();
    }
  }
  function snapshot(surface, p) {
    const g = surface.getContext('2d');
    paintBase(g, p);
    ink.replay(p);
    g.save();
    clipPages(g);
    g.drawImage(ink.layer, 0, 0);
    g.restore();
  }
  function clipPages(g) {
    g.beginPath();
    g.roundRect(79, 51, 1377, 912, 28);
    g.clip();
  }
  function display() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(resting, 0, 0);
    ctx.save();
    clipPages(ctx);
    ctx.drawImage(ink.layer, 0, 0);
    if (wet && wet.page === page) {
      const t = (performance.now() - wet.start) / 1450;
      if (t < 1) {
        ctx.translate(wet.x, wet.y);
        ctx.scale(1, 0.82);
        const radius = wet.radius * (0.64 + 0.36 * Math.min(1, t * 3));
        const stain = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
        stain.addColorStop(0, '#839caa24');
        stain.addColorStop(0.83, '#a9bec235');
        stain.addColorStop(0.94, '#6f8b922b');
        stain.addColorStop(1, 'transparent');
        ctx.globalAlpha = Math.min(1, (1 - t) * 2);
        ctx.fillStyle = stain;
        ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
      }
    }
    ctx.restore();
  }
  function rest() {
    paintBase(resting.getContext('2d'), page);
    ink.replay(page);
    display();
  }
  function neighbor(from, direction) {
    for (let p = from + direction; p >= 0 && p <= last; p += direction)
      if (available(chapterOf(p))) return p;
    return from;
  }
  function sync() {
    hideHand();
    const id = chapterOf(page);
    book.dataset.page = String(page);
    book.classList.toggle('turning', !!route);
    book.classList.toggle('drawing', !!tool && !route);
    tabs.forEach((tab, i) => {
      const { x, y, attached } = flagPosition(i, page);
      tab.style.left = (x / 1536) * 100 + '%';
      tab.style.top = (y / 1024) * 100 + '%';
      tab.style.height = ((attached ? flagLength : 45 - y) / 1024) * 100 + '%';
      tab.hidden = !available(i);
      if (i === id) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
    prev.disabled = neighbor(page, -1) === page;
    next.disabled = neighbor(page, 1) === page;
    for (const btn of noteButtons) btn.hidden = page !== 0 || !available(+btn.dataset.chapter);
    back.hidden = page === 0;
    back.style.setProperty('--stock', chapters[id][1]);
    for (const b of tools) b.setAttribute('aria-pressed', String(b.dataset.tool === tool));
    const missing = Object.keys(hiddenUntil).some((i) => !available(i));
    undo.hidden = !missing;
    hint.textContent =
      tool === 'pen'
        ? '在紙上寫字或畫畫，再點鋼筆就放回。'
        : tool === 'eraser'
          ? '在筆跡上擦拭，再點橡皮擦就放回。'
          : tool === 'water'
            ? '點紙面決定水灑在哪裡。'
            : missing
              ? '撕下的章節會在 30 秒後貼回。'
              : page === 0
                ? (matchMedia('(max-width:760px)').matches ? '左右滑動看桌面。' : '') +
                  '點便條翻到章節，從便條右下角拖開可以撕下。'
                : chapters[id][0] + '　·　點頁邊翻頁，點紙籤跳章節。';
    image.alt =
      page === 0
        ? '筆記本目錄。' +
          notes
            .filter((n) => available(n.id))
            .map((n) => chapters[n.id][0])
            .join('、')
        : '筆記本跨頁，' + chapters[id][0];
  }
  function endRoute() {
    if (!route) return;
    cancelAnimationFrame(route.frame);
    page = route.dest;
    route = null;
    rest();
    sync();
  }
  function go(dest, riffle = false) {
    if (dest < 0 || dest > last || !available(chapterOf(dest))) return;
    if (route) {
      if (route.dest === dest) return;
      endRoute();
    }
    if (dest === page) return;
    if (drawing) {
      drawing = null;
      ink.save();
    }
    peel = null;
    wet = null;
    tool = '';
    if (reduced.matches) {
      page = dest;
      rest();
      sync();
      return;
    }
    const dir = Math.sign(dest - page),
      steps = [];
    if (riffle)
      for (let p = page + dir; p !== dest; p += dir) if (available(chapterOf(p))) steps.push(p);
    steps.push(dest);
    // Use actual intervening spreads, sampling six leaves on longer jumps.
    const stops =
      steps.length <= 6
        ? steps
        : Array.from({ length: 6 }, (_, i) => steps[Math.ceil(((i + 1) * steps.length) / 6) - 1]);
    route = { dest, frame: 0 };
    sync();
    let position = 0;
    function leaf() {
      const to = stops[position],
        forward = to > page;
      snapshot(before, Math.min(page, to));
      snapshot(after, Math.max(page, to));
      const started = performance.now(),
        duration = stops.length === 1 ? 465 : position === stops.length - 1 ? 210 : 112;
      function tick(now) {
        const t = Math.min(1, (now - started) / duration);
        const eased = 0.5 - 0.5 * Math.cos(Math.PI * t);
        draw(forward ? eased : 1 - eased, Math.min(page, to));
        if (t < 1) {
          route.frame = requestAnimationFrame(tick);
          return;
        }
        page = to;
        if (++position < stops.length) leaf();
        else endRoute();
      }
      route.frame = requestAnimationFrame(tick);
    }
    leaf();
  }
  function saveExpiry() {
    try {
      localStorage.setItem('hachime-study-hidden-v1', JSON.stringify(hiddenUntil));
    } catch {}
    clearTimeout(expiryTimer);
    const times = Object.values(hiddenUntil).filter((t) => t > Date.now());
    if (times.length)
      expiryTimer = setTimeout(
        () => {
          if (!route) rest();
          sync();
          saveExpiry();
        },
        Math.max(0, Math.min(...times) - Date.now() + 10),
      );
  }
  function tear(id) {
    hiddenUntil[id] = Date.now() + 30000;
    peel = null;
    saveExpiry();
    rest();
    sync();
  }
  undo.onclick = () => {
    hiddenUntil = {};
    saveExpiry();
    if (!route) rest();
    sync();
  };
  function point(e) {
    const b = canvas.getBoundingClientRect();
    return [
      Math.round(((e.clientX - b.left) * 1536) / b.width),
      Math.round(((e.clientY - b.top) * 1024) / b.height),
    ];
  }
  for (const btn of noteButtons) {
    const id = +btn.dataset.chapter;
    let origin = null,
      skip = false;
    btn.onclick = (e) => {
      if (!skip || e.detail === 0) go(id * chapterSize);
      skip = false;
    };
    btn.onkeydown = (e) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        tear(id);
        undo.focus();
      }
    };
    btn.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      skip = false;
      const [x, y] = point(e),
        corner = notes[id - 1].xy[2];
      const hit = Math.max(86, (32 * 1536) / canvas.getBoundingClientRect().width);
      if (Math.abs(x - corner[0]) < hit && Math.abs(y - corner[1]) < hit) {
        origin = { x, y, pid: e.pointerId };
        btn.setPointerCapture(e.pointerId);
      }
    };
    btn.onpointermove = (e) => {
      if (!origin || e.pointerId !== origin.pid) return;
      const [x, y] = point(e),
        dx = x - origin.x,
        dy = y - origin.y,
        distance = Math.hypot(dx, dy);
      if (distance < 9 && !peel) return;
      skip = true;
      peel = { id, dx, dy, distance };
      paintBase(resting.getContext('2d'), page);
      display();
    };
    btn.onpointerup = () => {
      if (!origin) return;
      origin = null;
      if (peel?.distance >= 100) tear(id);
      else {
        peel = null;
        rest();
      }
    };
    btn.onpointercancel = () => {
      origin = null;
      peel = null;
      skip = true;
      rest();
    };
  }
  back.onclick = () => go(0);
  for (const [button, direction] of [
    [prev, -1],
    [next, 1],
  ]) {
    let from = null,
      dragged = false;
    button.onclick = (e) => {
      if (!dragged || !e.detail) go(neighbor(page, direction));
      dragged = false;
    };
    button.onpointerdown = (e) => {
      if (e.isPrimary && e.button === 0) {
        from = [e.clientX, e.clientY];
        dragged = false;
        button.setPointerCapture(e.pointerId);
      }
    };
    button.onpointercancel = () => {
      from = null;
    };
    button.onpointerup = (e) => {
      if (!from) return;
      const dx = e.clientX - from[0],
        dy = e.clientY - from[1];
      from = null;
      dragged = Math.hypot(dx, dy) > 12;
      if (dragged && Math.abs(dx) > 24 && Math.abs(dx) > 1.4 * Math.abs(dy))
        go(neighbor(page, dx < 0 ? 1 : -1));
    };
  }
  // Project the picked-up object at its contact point on the sheet.
  const hand = document.createElement('div');
  hand.id = 'hand';
  hand.hidden = true;
  hand.setAttribute('aria-hidden', 'true');
  const heldImage = document.createElement('img');
  hand.append(heldImage);
  document.body.append(hand);
  function hideHand() {
    hand.hidden = true;
    book.classList.remove('using-hand');
    for (const b of tools) b.classList.remove('in-hand');
  }
  function followHand(e) {
    if (tool !== 'pen' && tool !== 'eraser') return;
    if (hand.dataset.kind !== tool) {
      hand.dataset.kind = tool;
      heldImage.src =
        tool === 'pen' ? document.querySelector('#nib').src : tools[1].querySelector('img').src;
    }
    hand.hidden = false;
    book.classList.add('using-hand');
    tools[tool === 'pen' ? 0 : 1].classList.add('in-hand');
    hand.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)';
  }
  canvas.addEventListener('pointerleave', hideHand);
  canvas.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse') hideHand();
  });
  canvas.addEventListener('pointercancel', hideHand);
  function finishDrawing() {
    if (drawing) {
      ink.save();
      drawing = null;
    }
  }
  function selectTool(value) {
    finishDrawing();
    if (route) endRoute();
    tool = value;
    peel = null;
    sync();
  }
  for (const button of tools)
    button.onclick = () => selectTool(tool === button.dataset.tool ? '' : button.dataset.tool);
  function spill(x, y) {
    const op = { kind: 'water', x, y, radius: 150 };
    ink.add(page, op);
    ink.spreadWater(op);
    ink.save();
    wet = { ...op, page, start: performance.now() };
    if (!reduced.matches) {
      const deskCup = tools[2],
        home = deskCup.getBoundingClientRect(),
        bookRect = canvas.getBoundingClientRect();
      const dx = bookRect.x + (x * bookRect.width) / 1536 - home.x - home.width / 2;
      const dy = bookRect.y + (y * bookRect.height) / 1024 - home.y - home.height / 2;
      const at = 'translate(' + dx + 'px,' + dy + 'px)';
      const frames = [
        { transform: at + ' rotate(-20deg)' },
        { transform: at + ' rotate(-40deg)', offset: 0.36 },
        { transform: 'none' },
      ];
      if (!wasDragged) frames.unshift({ transform: 'none' });
      deskCup.animate(frames, { duration: wasDragged ? 420 : 540, easing: 'ease-out' });
    }
    const drop = wet;
    function dry() {
      if (wet !== drop || route) return;
      display();
      if (performance.now() - drop.start < 1450) requestAnimationFrame(dry);
      else {
        wet = null;
        display();
      }
    }
    selectTool('');
    dry();
  }
  function onPaper(x, y) {
    return x >= 80 && x <= 1455 && y >= 52 && y <= 960;
  }
  function beginStroke(e) {
    followHand(e);
    const pt = point(e),
      op = { kind: tool, points: [pt] };
    drawing = { pid: e.pointerId, op };
    ink.add(page, op);
    ink.segment(op, pt, pt);
    display();
  }
  function extendStroke(e) {
    if (!drawing || drawing.pid !== e.pointerId) return;
    const samples = e.getCoalescedEvents?.() || [];
    for (const event of samples.length ? samples : [e]) {
      const pt = point(event),
        op = drawing.op,
        prior = op.points.at(-1);
      if (pt[0] === prior[0] && pt[1] === prior[1]) continue;
      op.points.push(pt);
      ink.segment(op, prior, pt);
    }
    display();
  }
  canvas.onpointerdown = (e) => {
    if (!tool || !e.isPrimary || e.button !== 0) return;
    const [x, y] = point(e);
    if (!onPaper(x, y)) return;
    if (tool === 'water') {
      spill(x, y);
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    beginStroke(e);
  };
  canvas.onpointermove = (e) => {
    followHand(e);
    extendStroke(e);
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = finishDrawing;

  for (const item of tools.slice(0, 2)) {
    let pickup = null,
      carried = false;
    item.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      pickup = [e.clientX, e.clientY];
      carried = false;
      item.setPointerCapture(e.pointerId);
    };
    item.onpointermove = (e) => {
      if (!pickup) return;
      if (!carried) {
        if (Math.hypot(e.clientX - pickup[0], e.clientY - pickup[1]) < 7) return;
        carried = true;
        selectTool(item.dataset.tool);
      }
      followHand(e);
      if (onPaper(...point(e))) {
        if (drawing) extendStroke(e);
        else beginStroke(e);
      } else finishDrawing();
    };
    item.onpointerup = item.onpointercancel = () => {
      pickup = null;
      if (carried) {
        finishDrawing();
        hideHand();
      }
    };
    item.addEventListener(
      'click',
      (e) => {
        if (carried && e.detail) {
          e.stopImmediatePropagation();
          carried = false;
        }
      },
      true,
    );
  }
  // The cup can also be picked up and dropped directly on a mark.
  const cup = tools[2];
  let held = null,
    wasDragged = false;
  cup.style.touchAction = 'none';
  cup.onpointerdown = (e) => {
    if (e.isPrimary && e.button === 0) {
      held = { x: e.clientX, y: e.clientY };
      wasDragged = false;
      cup.setPointerCapture(e.pointerId);
    }
  };
  cup.onpointermove = (e) => {
    if (!held) return;
    const dx = e.clientX - held.x,
      dy = e.clientY - held.y;
    if (Math.hypot(dx, dy) > 6) {
      wasDragged = true;
      cup.style.transform = 'translate(' + dx + 'px,' + dy + 'px) rotate(-20deg)';
      cup.style.zIndex = '3';
    }
  };
  function releaseCup() {
    held = null;
    cup.style.transform = '';
    cup.style.zIndex = '';
  }
  cup.onpointercancel = releaseCup;
  cup.onpointerup = (e) => {
    if (!held) return;
    releaseCup();
    if (!wasDragged) return;
    const [x, y] = point(e);
    if (x > 80 && x < 1455 && y > 52 && y < 960) {
      if (route) endRoute();
      spill(x, y);
    }
  };
  cup.addEventListener(
    'click',
    (e) => {
      if (wasDragged && e.detail) {
        e.stopImmediatePropagation();
        wasDragged = false;
      }
    },
    true,
  );
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key === 'Escape') {
      selectTool('');
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      go(neighbor(route?.dest ?? page, e.key === 'ArrowRight' ? 1 : -1));
    }
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches) endRoute();
  });
  addEventListener('pagehide', () => ink.save());
  compact.addEventListener('change', () => {
    if (!route) rest();
    sync();
  });
  canvas.hidden = false;
  rest();
  sync();
  saveExpiry();
})();
