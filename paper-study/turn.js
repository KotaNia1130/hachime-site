// A spread is indexed by its position in the open notebook.
(async () => {
  const image = document.querySelector('.book .paper');
  const symbol = document.querySelector('#brand img');
  const canvas = document.querySelector('canvas');
  const book = document.querySelector('.book');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const handwriting = '"Notebook Hand", cursive';
  const titleFace = '"Field Title", serif';
  await Promise.all([
    image.decode(),
    symbol.decode().catch(() => {}),
    document.fonts.load('40px "Notebook Hand"').catch(() => []),
    document.fonts.load('600 56px "Field Title"').catch(() => []),
  ]);
  // Keep page coordinates in photograph space. Extra space above the
  // photograph lets the stepped tabs rise past the original crop.
  const headroom = 64;
  const spreadHeight = image.naturalHeight + headroom;
  canvas.height = spreadHeight;
  canvas.style.height = (spreadHeight / image.naturalHeight) * 100 + '%';
  canvas.style.top = (-headroom / image.naturalHeight) * 100 + '%';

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
  const strips = 90;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function drawLeaf(t, leafPage, before, after) {
    const lift = Math.sin(Math.PI * t);

    const scale = canvas.width / clean.width;
    const step = (rightWidth + (leftWidth - rightWidth) * t) / strips;
    let x = spine;
    let z = 0;
    const bands = [];
    let minX = spine,
      maxX = spine;
    for (let i = 0; i < strips; i++) {
      const u = (i + 0.5) / strips;
      // Increasing rotation toward the free edge bows the sheet around the binding.
      const angle = Math.PI * t + (u * 1.54 - 0.63) * lift;
      const dx = step * Math.cos(angle);
      z += step * Math.sin(angle);
      bands.push({ x, dx, z, u });
      x += dx;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
    }
    const shadowWidth = 24 + 135 * lift;
    const shadow = ctx.createLinearGradient(x, 0, x + shadowWidth, 0);
    shadow.addColorStop(0, 'rgba(60, 44, 25,' + 0.25 * lift + ')');
    shadow.addColorStop(1, 'transparent');
    ctx.fillStyle = shadow;
    ctx.fillRect(x, 58, shadowWidth, 903);

    const outline = new Path2D();
    outline.moveTo(spine, 52);
    for (const band of bands) {
      const { x, dx, z, u } = band;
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
        const { x, y, angle } = flagPosition(flagId, leafPage);
        const fx = front ? x : 2 * spine - x;
        if (Math.abs(sx - fx) < flagWidth / 2)
          top = Math.min(top, y + (sx - fx) * Math.tan(front ? angle : -angle));
      }
      const bottom = 968 - 8 * u - rounding;
      const y = top - z * 0.038;
      const height = bottom - top + z * 0.032;
      // Rounding adjoining boundaries together keeps each paper strip opaque
      // without an expensive shear and texture upload for every strip.
      const left = Math.round(Math.min(x, x + dx) * scale) / scale;
      const bandWidth = Math.abs(Math.round((x + dx) * scale) - Math.round(x * scale)) / scale;
      const curl = 2 * lift * u;
      band.bottom = y + height;
      outline.lineTo(x + dx, y + curl);
      if (!bandWidth) continue;
      ctx.drawImage(
        front ? before : after,
        sx - width / (2 * strips),
        top + headroom,
        width / strips,
        bottom - top,
        left,
        y,
        bandWidth,
        height,
      );
    }
    for (const band of bands.reverse()) outline.lineTo(band.x, band.bottom);
    outline.closePath();
    const shade = ctx.createLinearGradient(minX, 0, maxX, 0);
    shade.addColorStop(0, `rgba(74,49,29,${0.2 * lift})`);
    shade.addColorStop(0.42, `rgba(97,64,35,${0.085 * lift})`);
    shade.addColorStop(0.86, `rgba(255,248,219,${0.19 * lift})`);
    shade.addColorStop(1, `rgba(110,84,61,${0.18 * lift})`);
    ctx.fillStyle = shade;
    ctx.fill(outline, 'nonzero');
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
      label: [259, 296],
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
      label: [962, 691],
      angle: -0.01,
    },
  ];
  const nav = document.querySelector('nav');
  const viewport = document.querySelector('.viewport');
  const prev = document.querySelector('.previous'),
    next = document.querySelector('.next');
  const back = document.querySelector('.back-tab'),
    hint = document.querySelector('#hint');
  const undo = document.querySelector('#undo');
  const noteButtons = [...document.querySelectorAll('.note')];
  let page = 0,
    route = null,
    peel = null;
  let hiddenUntil = {};
  try {
    hiddenUntil = JSON.parse(localStorage.getItem('hachime-study-hidden-v1')) || {};
  } catch {}
  let expiryTimer;
  const available = (id) => !(hiddenUntil[id] > Date.now());
  // Positions refer to the photographed page edge in the 1536 × 1024 spread.
  const compact = matchMedia('(max-width:760px)');
  const shortLabels = ['首頁', '新手', '圖鑑', '飼養', '繁殖', '用品', '八目'];
  const flagWidth = 103;
  const flagLength = 139;
  function flagPosition(id, p) {
    const flipped = id > 0 && p > id * chapterSize;
    const x = 842 + (id - 1) * 100;
    const tilt = [0, -0.044, 0.019, -0.028, 0.04, -0.016, 0.035][id];
    return {
      x: flipped ? 2 * spine - x : x,
      y: [0, -33, -24, -21, -12, -9, -5][id],
      angle: flipped ? -tilt : tilt,
      attached: p === id * chapterSize,
    };
  }
  const menu = document.querySelector('#contents');
  const beginner = document.querySelector('#start');
  const ribbon = document.querySelector('.ribbon');
  const resume = document.querySelector('#resume');
  const bookmarkKey = 'hachime-study-bookmark-v1';
  let bookmark = 0;
  try {
    const saved = Number(localStorage.getItem(bookmarkKey));
    if (Number.isInteger(saved) && saved >= chapterSize && saved <= last) bookmark = saved;
  } catch {}
  function jump(dest) {
    if (menu.open) menu.close();
    window.scrollTo({ top: 0 });
    go(dest, true);
  }
  document.querySelector('#menu').onclick = () => menu.showModal();
  document.querySelector('#close').onclick = () => menu.close();
  document.querySelector('#brand').onclick = () => jump(0);
  beginner.onclick = () => jump(chapterSize);
  resume.onclick = () => jump(bookmark);
  const entries = chapters.map(([title], i) => {
    const button = document.createElement('button');
    button.textContent = title;
    button.onclick = () => jump(i * chapterSize);
    menu.append(button);
    return button;
  });
  const tabs = chapters.map(([title], id) => {
    if (!id) return ribbon;
    const tab = document.createElement('button');
    tab.className = 'flag';
    tab.setAttribute('aria-label', title);
    tab.title = title;
    tab.addEventListener('click', () => go(id * chapterSize, true));
    nav.append(tab);
    return tab;
  });
  function sheet() {
    const c = document.createElement('canvas');
    c.width = 1536;
    c.height = spreadHeight;
    return c;
  }
  // The canvas photograph has a curved paper edge, with another 4–7 px of linen above it.
  function lip(x) {
    const u = Math.abs(x - spine);
    return (
      (x < spine ? 41 : 42) +
      Math.pow(u / 634, 1.65) * 4.6 +
      9.8 * Math.exp(-u / 56) +
      Math.pow(Math.max(0, u - 613) / 36, 2) * 4 +
      0.35 * Math.sin(x / 39)
    );
  }
  function paperEdge(from, to, offset) {
    const shape = new Path2D();
    shape.moveTo(from, lip(from) + offset);
    for (let x = from + 1; x <= to; x += 1) shape.lineTo(x, lip(x) + offset);
    return shape;
  }
  // The paper stack stays still across all flips, including when dragging a note.
  const rims = [
    [133, 734],
    [794, 1400],
  ].map(([left, right]) => {
    const clip = paperEdge(left, right, 0);
    clip.lineTo(right, 61);
    clip.lineTo(left, 61);
    clip.closePath();
    const tints = [
      '#f8eed6',
      '#af9a79',
      '#e5dac3',
      '#c9bda7',
      '#fff4d9',
      '#b0a088',
      '#fff2db',
      '#ebdfcb',
    ];
    return {
      clip,
      lines: tints.map((color, i) => ({ color, path: paperEdge(left, right, i * 0.76) })),
    };
  });
  function drawFlags(g, p) {
    const order = chapters
      .map((_, i) => i)
      .filter((i) => i && available(i))
      .sort((a, b) => Math.abs(p - b * chapterSize) - Math.abs(p - a * chapterSize));
    function strip(id) {
      const { x, y, angle, attached } = flagPosition(id, p);

      const h = lip(x) - y,
        w = flagWidth / 2,
        len = attached ? flagLength : h + 19;
      const bend = [0, -2.3, 1.8, -1.7, 1, -1.5, 1.9][id];
      g.save();
      if (!attached) {
        const from = x - 76,
          to = x + 76;
        const mask = paperEdge(from, to, -0.3);
        mask.lineTo(to, -headroom);
        mask.lineTo(from, -headroom);
        mask.closePath();
        g.clip(mask);
      }
      g.translate(x, y);
      g.rotate(angle);
      const tab = new Path2D();
      tab.moveTo(-w, 2);
      tab.quadraticCurveTo(-w, 0, -w + 2, 0);
      tab.quadraticCurveTo(0, bend, w - 1, -0.6);
      tab.lineTo(w, 1);
      tab.bezierCurveTo(w - 1, h * 0.47, w + 1, h * 0.66, w - 0.9, len - 1.5);
      tab.lineTo(-w + 1, len);
      tab.closePath();
      g.shadowColor = '#24180e80';
      g.shadowBlur = attached ? 5 : 7;
      g.shadowOffsetX = 2;
      g.shadowOffsetY = attached ? 2 : 4;
      g.strokeStyle = '#503e2644';
      g.lineWidth = 1;
      g.stroke(tab);
      g.shadowColor = 'transparent';
      g.clip(tab);
      g.fillStyle = chapters[id][1];
      // A single opaque layer hides the cut edge of the book all the way
      // across the active flag. Its printed grain continues down the face.
      g.fillRect(-w - 2, -3, flagWidth + 4, len + 6);
      g.globalCompositeOperation = 'multiply';
      g.globalAlpha = 0.56;
      g.drawImage(image, 250 + id * 27, 725, flagWidth, len, -w, -2, flagWidth, len + 3);
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
      const curl = g.createLinearGradient(-w, 0, w, 6);
      for (const [a, c] of [
        [0, '#6441112e'],
        [0.025, '#fffddd27'],
        [0.18, '#f6f5b905'],
        [0.69, '#fff5b22e'],
        [0.94, '#80674415'],
        [1, '#5c341825'],
      ])
        curl.addColorStop(a, c);
      g.fillStyle = curl;
      g.fillRect(-w - 1, -2, flagWidth + 2, len + 5);
      const shade = g.createLinearGradient(0, 0, 0, len);
      shade.addColorStop(0, '#fffde869');
      shade.addColorStop(0.045, '#fffbe71c');
      shade.addColorStop((h * 0.48) / len, '#ffffeb02');
      if (attached) {
        shade.addColorStop(0.55, '#fffbdb11');
        shade.addColorStop(0.86, '#fffcdd29');
      } else {
        // Only buried tabs catch the shadow from the stack above them.
        shade.addColorStop((h - 5) / len, '#4b301311');
        shade.addColorStop(h / len, '#40280c96');
      }
      shade.addColorStop(1, '#5b3f1c0c');
      g.fillStyle = shade;
      g.fillRect(-w - 2, -3, flagWidth + 4, len + 5);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '39px ' + handwriting;
      g.fillStyle = '#33362bec';
      g.fillText(shortLabels[id], -1, h * 0.46, flagWidth - 22);
      g.restore();
    }
    for (const id of order) if (p !== id * chapterSize) strip(id);
    // The visible cut edges of the overlying sheets lie in front of buried tabs.
    for (const { clip, lines } of rims) {
      g.save();
      g.clip(clip);
      g.lineWidth = 1.15;
      for (const { color, path } of lines) {
        g.strokeStyle = color;
        g.stroke(path);
      }
      g.restore();
    }
    for (const id of order) if (p === id * chapterSize) strip(id);
  }
  function paintHeading(g, p) {
    const id = chapterOf(p);
    g.save();
    g.fillStyle = '#31432b';
    if (!p) {
      g.translate(compact.matches ? 409 : 1111, compact.matches ? 740 : 313);
      g.textAlign = 'center';
      g.globalCompositeOperation = 'multiply';
      g.font = '20px Georgia,serif';
      g.letterSpacing = '5px';
      g.fillStyle = '#716745';
      g.fillText('FIELD NOTES', 2, -72);
      g.letterSpacing = '0px';
      g.fillStyle = '#34432e';
      g.font = '600 74px ' + titleFace;
      g.fillText('跳蛛觀察', 0, 29);
      g.font = '51px ' + handwriting;
      g.fillText('飼養筆記', 0, 116);
    } else {
      const opener = p % chapterSize === 0;
      g.font = '600 ' + (opener ? 56 : 33) + 'px ' + titleFace;
      g.fillText(id === 0 ? '八目' : chapters[id][0], 904, opener ? 273 : 189);
    }
    g.restore();
  }
  function drawRibbon(g) {
    g.save();
    g.translate(144, 46);
    g.rotate(-0.036);
    const shape = new Path2D('M-41 8 Q-40 2 -35 1 L34 -1 Q40 -1 41 6 L42 142 L0 120 L-41 142 Z');
    g.shadowColor = '#29180787';
    g.shadowOffsetX = 4;
    g.shadowOffsetY = 5;
    g.shadowBlur = 6;
    g.fillStyle = '#324531';
    g.fill(shape);
    g.shadowColor = 'transparent';
    g.clip(shape);
    const fabric = g.createLinearGradient(0, 0, 0, 145);
    for (const [p, c] of [
      [0, '#1d2c21'],
      [0.034, '#708268'],
      [0.072, '#42553c'],
      [0.17, '#374b32'],
      [0.58, '#45593c'],
      [0.95, '#3f5138'],
    ])
      fabric.addColorStop(p, c);
    g.fillStyle = fabric;
    g.fillRect(-43, 0, 86, 148);
    g.fillStyle = '#fff5bc1a';
    for (let i = 1; i < 148; i += 2.2) g.fillRect(-44, i, 88, 1);
    g.fillStyle = '#141f1430';
    for (let i = -42; i < 43; i += 2.6) g.fillRect(i, 0, 1, 148);
    g.strokeStyle = '#e5d4a694';
    g.setLineDash([3.7, 2.6]);
    for (const x of [-36, 36]) {
      g.beginPath();
      g.moveTo(x, 2);
      g.lineTo(x, 145);
      g.stroke();
    }
    if (symbol.naturalWidth) {
      g.globalCompositeOperation = 'screen';
      g.filter = 'invert(1) sepia(1) saturate(1.4)';
      g.drawImage(symbol, -33, 43, 65, 44);
    }
    g.restore();
  }
  function paintBase(g, p) {
    g.setTransform(1, 0, 0, 1, 0, headroom);
    g.clearRect(0, -headroom, clean.width, spreadHeight);
    g.drawImage(clean, 0, 0);
    if (p === 0) paintNotes(g);
    paintHeading(g, p);
    drawFlags(g, p);
    // The ribbon rests on the inside cover, below every turning leaf.
    if (p === 0) drawRibbon(g);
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
      g.font = '62px ' + handwriting;
      g.fillStyle = '#3e4537';
      g.fillText(chapters[n.id][0], 0, 0);
      g.restore();
    }
  }
  function rest() {
    paintBase(ctx, page);
  }
  function neighbor(from, direction) {
    for (let p = from + direction; p >= 0 && p <= last; p += direction)
      if (available(chapterOf(p))) return p;
    return from;
  }
  function sync() {
    const id = chapterOf(page);
    book.dataset.page = String(page);
    book.classList.toggle('turning', !!route);
    if (!route && id && bookmark !== page) {
      bookmark = page;
      try {
        localStorage.setItem(bookmarkKey, String(page));
      } catch {}
    }
    const canResume = bookmark && available(chapterOf(bookmark));
    resume.hidden = !canResume || bookmark === page;
    resume.textContent = '接續閱讀 · ' + chapters[chapterOf(bookmark)][0];
    beginner.hidden = !available(1);
    ribbon.hidden = page !== 0 || !!route;
    const label = canResume ? resume.textContent : beginner.hidden ? '開啟目錄' : '從新手起步開始';
    ribbon.title = label;
    ribbon.setAttribute('aria-label', '書籤，' + label);
    ribbon.onclick = () => {
      if (canResume) jump(bookmark);
      else if (beginner.hidden) menu.showModal();
      else jump(chapterSize);
    };
    tabs.forEach((tab, i) => {
      entries[i].hidden = !available(i);
      if (i === id) entries[i].setAttribute('aria-current', 'page');
      else entries[i].removeAttribute('aria-current');
      if (!i) return;
      const { x, y, attached } = flagPosition(i, page);
      tab.style.zIndex = String(last + 1 - Math.abs(page - i * chapterSize));
      tab.style.left = (x / 1536) * 100 + '%';
      tab.style.top = (y / 1024) * 100 + '%';
      tab.style.height = ((attached ? flagLength : lip(x) - y) / 1024) * 100 + '%';
      tab.hidden = !available(i);
      if (i === id) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
    prev.disabled = neighbor(page, -1) === page;
    next.disabled = neighbor(page, 1) === page;
    for (const btn of noteButtons) btn.hidden = page !== 0 || !available(+btn.dataset.chapter);
    back.hidden = page === 0;
    back.style.setProperty('--stock', chapters[id][1]);
    const missing = Object.keys(hiddenUntil).some((i) => !available(i));
    undo.hidden = !missing;
    hint.textContent = missing
      ? '撕下的章節會在 30 秒後貼回。'
      : page === 0
        ? (compact.matches ? '左右滑動看跨頁。' : '') + '點便條進入章節，拖動右下角可撕下。'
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
    canvas.width = clean.width;
    canvas.height = spreadHeight;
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

    // On a narrow screen a jump can otherwise land entirely out of view.
    if (compact.matches && (riffle || dest % chapterSize === 0)) {
      const left =
        dest === 0
          ? 0
          : Math.min(
              viewport.scrollWidth - viewport.clientWidth,
              book.offsetLeft + book.clientWidth / 2,
            );
      viewport.scrollTo({ left, behavior: reduced.matches ? 'instant' : 'smooth' });
    }
    if (dest === page) return;
    peel = null;
    if (reduced.matches) {
      page = dest;
      rest();
      sync();
      return;
    }
    // Group long jumps at the actual chapter boundaries. Each visible flag
    // travels on its own leaf, in the same order in either direction.
    const low = Math.min(page, dest);
    const high = Math.max(page, dest);
    const stops = [low];
    if (riffle) {
      for (let p = low + 1; p < high; p++) {
        if (available(chapterOf(p)) && (high - low <= 6 || p % chapterSize === 0)) stops.push(p);
      }
    }
    stops.push(high);
    const forward = dest > page;
    const count = stops.length - 1;
    const leafTime = count === 1 ? 410 : 268;
    const interval = 85;
    const total = leafTime + interval * (count - 1);
    route = { dest, frame: 0 };
    sync();
    // Keep moving frames near display resolution. The final raster uses the
    // full photograph again so that writing retains its original precision.
    const scale = book.clientWidth < 800 ? 0.5 : 0.75;
    canvas.width = clean.width * scale;
    canvas.height = spreadHeight * scale;
    ctx.scale(scale, scale);
    ctx.translate(0, headroom);
    const surfaces = new Map();
    function spread(index) {
      if (!surfaces.has(index)) {
        const surface = sheet();
        paintBase(surface.getContext('2d'), stops[index]);
        surfaces.set(index, surface);
      }
      return surfaces.get(index);
    }
    const start = performance.now();
    function tick(now) {
      const elapsed = Math.max(0, now - start);
      if (elapsed >= total) {
        endRoute();
        return;
      }
      // Run a continuous fan of leaves. The two stationary halves border the
      // moving stack, so a flag cannot appear on both sides of the binding.
      const time = forward ? elapsed : total - elapsed;
      const first = Math.max(0, Math.ceil((time - leafTime) / interval));
      const last = Math.min(count - 1, Math.floor(time / interval));
      const leaves = [];
      for (let index = first; index <= last; index++) {
        const phase = (time - index * interval) / leafTime;
        const t = phase * phase * (3 - 2 * phase);
        leaves.push({ index, t });
      }
      ctx.clearRect(0, -headroom, clean.width, spreadHeight);
      ctx.drawImage(spread(first), 0, 0, spine, spreadHeight, 0, -headroom, spine, spreadHeight);
      const width = clean.width - spine;
      ctx.drawImage(
        spread(last + 1),
        spine,
        0,
        width,
        spreadHeight,
        spine,
        -headroom,
        width,
        spreadHeight,
      );
      // Paint from the two resting stacks toward the highest point of the arc.
      leaves.sort((a, b) => Math.abs(b.t - 0.5) - Math.abs(a.t - 0.5));
      for (const { index, t } of leaves) {
        drawLeaf(t, stops[index], spread(index), spread(index + 1));
      }
      route.frame = requestAnimationFrame(tick);
    }
    tick(start);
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
    const b = book.getBoundingClientRect();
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
      const hit = Math.max(86, (32 * 1536) / book.getBoundingClientRect().width);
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
      rest();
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
  back.onclick = () => jump(0);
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
  document.addEventListener('keydown', (e) => {
    if (menu.open || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      go(neighbor(route?.dest ?? page, e.key === 'ArrowRight' ? 1 : -1));
    }
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches) endRoute();
  });
  compact.addEventListener('change', () => {
    if (!route) rest();
    sync();
  });
  canvas.hidden = false;
  rest();
  sync();
  saveExpiry();
})();
