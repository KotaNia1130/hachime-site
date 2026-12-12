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

  // Measure each leaf outwards from the binding. Reversing a turn mirrors
  // this local frame, so the free edge always rises before the spine.
  function leafBend(t, direction) {
    const lift = Math.sin(Math.PI * t);
    const width = direction === 1 ? rightWidth : leftWidth;
    // Round off the peak curvature and keep both tangents above the desk.
    const arc = 5.9 * (Math.hypot(0.5, 0.06) - Math.hypot(t - 0.5, 0.06));
    return {
      lift,
      width: width + (rightWidth + leftWidth - 2 * width) * t,
      base: Math.PI * t - arc / 2,
      arc,
    };
  }

  function drawLeaf({ t, rise = 0, grip = 0.76 }, direction, leafPage, before, after) {
    const { width, lift, base, arc } = leafBend(t, direction);
    const scale = canvas.width / clean.width;
    const step = width / strips;
    const tabId = leafPage / chapterSize;
    const tab =
      tabId > 0 && Number.isInteger(tabId) && available(tabId)
        ? flagPosition(tabId, leafPage)
        : null;
    const corner = (grip - 0.5) * 2;
    const tilt = -(0.25 * corner - rise * 0.0006) * lift * lift;
    const bands = [];
    let x = 0,
      z = 0,
      projectedLength = 0;
    // Project a cylindrical cross-section. The tilt grows towards the outer
    // corner, leaving the sewn edge stationary even on a diagonal pull.
    function point(u) {
      // A fold projects to zero width at its crest. Accumulate tilt by
      // projected length so a pulled corner cannot cross that crest.
      const skew = (direction * tilt * projectedLength) / width;
      const stretch = 1 + z * 0.000135;
      return {
        x: spine + direction * x - skew * (grip - 0.5) * 915,
        skew,
        y: 502 + (rise * 0.54 - 24 * corner) * lift * u - z * 0.024,
        stretch,
      };
    }
    let a = point(0);
    let crest = 0;
    for (let i = 0; i < strips; i++) {
      const u = (i + 0.5) / strips;
      const angle = base + arc * u;
      const dx = step * Math.cos(angle);
      projectedLength += Math.abs(dx);
      x += dx;
      z += step * Math.sin(angle);
      const b = point((i + 1) / strips);
      if (dx > 0) crest = i + 1;
      bands.push({ a, b, u, dx });
      a = b;
    }
    const tip = a;
    // Draw the two sides separately. The outer half folds over the first,
    // and hides the print on the reverse exactly at the crown of the curl.
    function face(first, last, side) {
      if (first === last) return;
      const source = side === 1 ? before : after;
      const distance = side === 1 ? rightWidth : leftWidth;
      const outline = new Path2D();
      const bottom = [];
      for (let i = first; i <= last; i++) {
        const p = i === strips ? tip : bands[i].a;
        const u = i / strips;
        const sx = spine + side * distance * u;
        const round = 34 - Math.sqrt(34 ** 2 - Math.max(0, 34 - distance * (1 - u)) ** 2);
        let top = lip(sx) + round;
        const foot = 968 - 8 * u - round;
        if (tab) {
          const delta = sx - (side === 1 ? tab.x : 2 * spine - tab.x);
          if (Math.abs(delta) < flagWidth / 2) top = tab.y + delta * Math.tan(side * tab.angle);
        }
        const yTop = (top - 502) * p.stretch;
        const yBottom = (foot - 502) * p.stretch;
        outline.lineTo(p.x + p.skew * yTop, p.y + yTop);
        bottom.push([p.x + p.skew * yBottom, p.y + yBottom]);
      }
      for (const pt of bottom.reverse()) outline.lineTo(...pt);
      // Cast from the same curved silhouette that clips the artwork. Drawing
      // the second side last also shades the paper tucked under the curl.
      ctx.save();
      ctx.shadowColor = 'rgba(54,34,15,' + 0.42 * lift + ')';
      ctx.shadowBlur = (10 + 68 * lift) * scale;
      ctx.shadowOffsetY = 9 * lift * scale;
      ctx.fillStyle = '#ebdfcb';
      ctx.fill(outline);
      ctx.restore();

      ctx.save();
      ctx.clip(outline);
      for (let i = first; i < last; i++) {
        const { a, b, u, dx } = bands[i];
        const skew = (a.skew + b.skew) / 2;
        const cx = (a.x + b.x) / 2,
          cy = (a.y + b.y) / 2;
        const stretch = (a.stretch + b.stretch) / 2;
        const sx = spine + side * distance * u;
        // A small overlap absorbs subpixel seams between neighbouring strips.
        const half =
          Math.abs(dx) / 2 + Math.abs(b.skew - a.skew) * (510 + 458 * Math.abs(corner)) + 1 / scale;
        const textureWidth = distance / strips + 2 * (half - Math.abs(dx) / 2);
        ctx.setTransform(
          scale,
          0,
          skew * scale,
          stretch * scale,
          cx * scale,
          (cy + headroom) * scale,
        );
        ctx.drawImage(
          source,
          sx - textureWidth / 2,
          0,
          textureWidth,
          spreadHeight,
          -half,
          -502 - headroom,
          2 * half,
          spreadHeight,
        );
      }
      ctx.setTransform(scale, 0, 0, scale, 0, headroom * scale);
      const start = bands[first].a;
      const end = bands[last - 1].b;
      const light = ctx.createLinearGradient(start.x, start.y, end.x, end.y);
      light.addColorStop(0, 'rgba(86,59,32,' + lift * (first === 0 ? 0.12 : 0.24) + ')');
      light.addColorStop(0.25, 'rgba(125,93,57,' + lift * 0.05 + ')');
      light.addColorStop(0.64, 'rgba(255,248,217,' + lift * 0.29 + ')');
      light.addColorStop(0.91, 'rgba(255,253,241,' + lift * 0.18 + ')');
      light.addColorStop(1, 'rgba(89,61,33,' + lift * 0.16 + ')');
      ctx.fillStyle = light;
      ctx.fill(outline);
      ctx.strokeStyle = 'rgba(255,250,227,' + lift * 0.9 + ')';
      ctx.lineWidth = 1.8;
      ctx.stroke(outline);
      ctx.restore();
    }
    face(0, crest, direction);
    face(crest, strips, -direction);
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
      label: [420, 346],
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
      label: [1104, 699],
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
  document.querySelector('#menu').onclick = () => {
    release(true);
    menu.showModal();
  };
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
  function drawFlags(g, p, moving) {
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
    if (moving) {
      // Only the flag fixed to this leaf travels with it. Its reverse is
      // visible on the left of the following spread.
      for (const id of order) if (p === id * chapterSize || p === id * chapterSize + 1) strip(id);
      return;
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
      g.translate(compact.matches ? 420 : 1104, compact.matches ? 248 : 312);
      g.textAlign = 'center';
      g.globalCompositeOperation = 'multiply';
      g.font = '23px Georgia,serif';
      g.letterSpacing = '5px';
      g.fillStyle = '#716745';
      g.fillText('FIELD NOTES', 2, -72);
      g.letterSpacing = '0px';
      g.fillStyle = '#34432e';
      g.font = '600 74px ' + titleFace;
      g.fillText('跳蛛觀察', 0, 29);
      g.font = '54px ' + handwriting;
      g.fillText('飼養筆記', 0, 105);
    } else {
      const opener = p % chapterSize === 0;
      g.font = '600 ' + (opener ? 60 : 42) + 'px ' + titleFace;
      g.fillText(id === 0 ? '八目' : chapters[id][0], 882, opener ? 230 : 208);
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
  function paintBase(g, p, moving = false) {
    g.setTransform(1, 0, 0, 1, 0, headroom);
    g.clearRect(0, -headroom, clean.width, spreadHeight);
    g.drawImage(clean, 0, 0);
    if (moving) {
      // Extend unprinted stock over the photographed stack. The projected
      // outline supplies the single moving edge and its rounded corners.
      g.drawImage(clean, 78, 78, 1380, 36, 78, 30, 1380, 36);
      g.drawImage(clean, 78, 894, 1380, 36, 78, 943, 1380, 36);
      for (const x of [68, 1418]) {
        g.drawImage(clean, x === 68 ? 116 : 1370, 74, 48, 852, x, 30, 48, 949);
      }
    }
    if (p === 0) paintNotes(g);
    paintHeading(g, p);
    drawFlags(g, p, moving);
    // The ribbon rests on the inside cover, below every turning leaf.
    if (!moving && p === 0) drawRibbon(g);
  }
  // On narrow screens the cover title precedes the first note on the left.
  const noteOffset = (id) => (compact.matches && id === 1 ? 268 : 0);
  function paintNotes(g) {
    for (const n of notes) {
      if (!available(n.id)) continue;
      const moving = peel?.id === n.id && peel.distance > 0;
      g.save();
      g.translate(0, noteOffset(n.id));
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
      g.font = '68px ' + handwriting;
      g.fillStyle = '#30392a';
      const title = chapters[n.id][0];
      g.textAlign = 'center';
      const ink = g.measureText(title);
      g.fillText(title, 0, (ink.actualBoundingBoxAscent - ink.actualBoundingBoxDescent) / 2);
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
    for (const btn of noteButtons) {
      const chapter = +btn.dataset.chapter;
      btn.hidden = page !== 0 || !available(chapter);
      btn.style.setProperty('--shift', (noteOffset(chapter) / 1024) * 100 + '%');
    }
    back.hidden = page === 0;
    back.style.setProperty('--stock', chapters[id][1]);
    const missing = Object.keys(hiddenUntil).some((i) => !available(i));
    undo.hidden = !missing;
    hint.textContent = missing
      ? compact.matches
        ? '30 秒後貼回。'
        : '撕下的章節會在 30 秒後貼回。'
      : page === 0
        ? (compact.matches ? '左右滑動看跨頁。\n' : '') + '點便條進入章節，拖動右下角可撕下。'
        : chapters[id][0] + '　·　拖動頁邊翻頁，點紙籤跳章節。';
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
  function readingOffset(dest) {
    return dest === 0
      ? 0
      : Math.min(
          viewport.scrollWidth - viewport.clientWidth,
          book.offsetLeft + book.clientWidth / 2,
        );
  }
  function ease(phase) {
    return (1 - Math.cos(Math.PI * phase)) / 2;
  }
  function go(dest, riffle = false, grip = 0.76) {
    release(true);
    if (dest < 0 || dest > last || !available(chapterOf(dest))) return;
    if (route) {
      if (route.dest === dest) return;
      if (route.previous === dest) {
        route.reverse();
        return;
      }
      endRoute();
    }

    const fromScroll = viewport.scrollLeft;
    const toScroll = compact.matches ? readingOffset(dest) : 0;
    if (dest === page) {
      viewport.scrollLeft = toScroll;
      return;
    }
    peel = null;
    if (reduced.matches) {
      viewport.scrollLeft = toScroll;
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
    const leafTime = count === 1 ? 435 : 284;
    const interval = 85;
    const total = leafTime + interval * (count - 1);
    route = { dest, frame: 0 };
    sync();
    const render = prepareTurn(
      stops,
      count === 1 ? 1 : book.clientWidth < 800 ? 0.5 : 0.75,
      forward ? 1 : -1,
    );
    // Retrace a turn from the visible pose when the reader changes direction.
    let previousTime = performance.now(),
      elapsed = 0,
      rate = 1;
    route.previous = page;
    route.reverse = () => {
      rate *= -1;
      [route.previous, route.dest] = [route.dest, route.previous];
    };
    function tick(now) {
      elapsed += rate * Math.max(0, now - previousTime);
      previousTime = Math.max(now, previousTime);
      if (elapsed >= total || (rate < 0 && elapsed <= 0)) {
        viewport.scrollLeft = rate < 0 ? fromScroll : toScroll;
        endRoute();
        return;
      }
      if (fromScroll !== toScroll) {
        viewport.scrollLeft = fromScroll + (toScroll - fromScroll) * ease(elapsed / total);
      }
      // Run a continuous fan of leaves. The two stationary halves border the
      // moving stack, so a flag cannot appear on both sides of the binding.
      const time = forward ? elapsed : total - elapsed;
      const first = Math.max(0, Math.ceil((time - leafTime) / interval));
      const last = Math.min(count - 1, Math.floor(time / interval));
      const leaves = [];
      for (let index = first; index <= last; index++) {
        const phase = (time - index * interval) / leafTime;
        const elapsedPhase = forward ? phase : 1 - phase;
        const t = dragAngle(ease(elapsedPhase), 1, forward ? 1 : -1);
        leaves.push({ index, t, grip });
      }
      render(leaves);
      route.frame = requestAnimationFrame(tick);
    }
    tick(previousTime);
  }
  // Clicks, chapter jumps and direct manipulation share the sheet textures.
  function prepareTurn(stops, scale, direction) {
    // Keep the full-resolution image in place until the first drag frame.
    if (scale !== 1) {
      canvas.width = clean.width * scale;
      canvas.height = spreadHeight * scale;
    }
    ctx.setTransform(scale, 0, 0, scale, 0, headroom * scale);
    // Reuse a single background for the two stationary stacks, even when
    // several leaves are in flight during a chapter jump.
    const background = sheet();
    const flat = background.getContext('2d');
    const resting = new Map();
    function stack(index, x, width) {
      if (resting.get(x) === index) return;
      flat.save();
      flat.beginPath();
      flat.rect(x, 0, width, spreadHeight);
      flat.clip();
      paintBase(flat, stops[index]);
      flat.restore();
      resting.set(x, index);
    }
    const surfaces = new Map();
    function spread(index) {
      if (!surfaces.has(index)) {
        const surface = sheet();
        paintBase(surface.getContext('2d'), stops[index], true);
        surfaces.set(index, surface);
      }
      return surfaces.get(index);
    }
    return (leaves) => {
      const first = leaves[0].index,
        last = leaves[leaves.length - 1].index;
      stack(first, 0, spine);
      stack(last + 1, spine, clean.width - spine);
      ctx.clearRect(0, -headroom, clean.width, spreadHeight);
      ctx.drawImage(background, 0, -headroom);
      // Paint from the two resting stacks toward the highest point of the arc.
      leaves.sort((a, b) => Math.abs(b.t - 0.5) - Math.abs(a.t - 0.5));
      for (const leaf of leaves) {
        const { index } = leaf;
        drawLeaf(leaf, direction, stops[index], spread(index), spread(index + 1));
      }
    };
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
      if (Math.abs(x - corner[0]) < hit && Math.abs(y - noteOffset(id) - corner[1]) < hit) {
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
  // Invert the same bend used by drawLeaf, up to the point being held. The
  // average projection of a circular arc is cos(mid-angle) * sinc(half-angle).
  // This keeps the grabbed point under the pointer even near the resting pages.
  function dragAngle(fraction, radius, direction) {
    if (fraction <= 0 || fraction >= 1) return fraction;
    const target =
      radius * ((direction === 1 ? rightWidth : leftWidth) - fraction * (rightWidth + leftWidth));
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 14; i++) {
      const t = (lo + hi) / 2;
      const bend = leafBend(t, direction);
      const half = (bend.arc * radius) / 2;
      const x = (radius * bend.width * Math.cos(bend.base + half) * Math.sin(half)) / half;
      if (x > target) lo = t;
      else hi = t;
    }
    return (lo + hi) / 2;
  }
  let hold = null;
  function release(cancelled) {
    const h = hold;
    hold = null;
    if (!h) return;
    if (h.button.hasPointerCapture(h.id)) h.button.releasePointerCapture(h.id);
    if (!h.paint) return;
    book.classList.remove('dragging');
    cancelAnimationFrame(route.frame);
    const commit = !cancelled && h.progress >= 0.5;
    route.dest = commit ? h.dest : page;
    const end = commit ? 1 : 0;
    const fromScroll = viewport.scrollLeft;
    const toScroll = commit && compact.matches ? readingOffset(h.dest) : h.scroll;
    const distance = Math.max(
      Math.abs(end - h.progress),
      (Math.abs(fromScroll - toScroll) / viewport.clientWidth) * 0.5,
    );
    const duration = reduced.matches || !distance ? 0 : 90 + 202 * Math.sqrt(distance);
    const start = performance.now();
    function settle(now) {
      const elapsed = now - start;
      if (elapsed >= duration) {
        viewport.scrollLeft = toScroll;
        endRoute();
        return;
      }
      const remaining = 1 - ease(elapsed / duration);
      viewport.scrollLeft = toScroll + (fromScroll - toScroll) * remaining;
      h.paint(end + (h.progress - end) * remaining, h.rise * remaining);
      route.frame = requestAnimationFrame(settle);
    }
    settle(start);
  }
  function movePaper(e) {
    const h = hold;
    if (!h || e.pointerId !== h.id) return;
    const dx = e.clientX - h.x,
      dy = e.clientY - h.y;
    if (!h.button.hasPointerCapture(h.id)) return;
    if (!h.moved) {
      if (Math.hypot(dx, dy) < 4) return;
      h.moved = true;
      h.button.dataset.moved = 'true';
      if (Math.abs(dy) > Math.abs(dx)) return;
      if (dx * h.dir > 0) {
        // On a single-page screen, sliding away from the spine pans the spread.
        h.pan = compact.matches;
        if (h.pan) viewport.scrollLeft = h.scroll - dx;
        return;
      }
      const low = Math.min(page, h.dest);
      const high = Math.max(page, h.dest);
      route = { dest: page, frame: 0 };
      book.classList.add('dragging');
      sync();
      const render = prepareTurn([low, high], 1, h.dir);
      h.paint = (progress, rise) => {
        render([{ index: 0, t: dragAngle(progress, h.radius, h.dir), rise, grip: h.grip }]);
      };
    }
    if (h.pan) viewport.scrollLeft = h.scroll - dx;
    if (!h.paint) return;
    const distance = Math.max(0, -h.dir * dx);
    // Bring the binding into view on phones so a thumb can cross it without
    // leaving the screen. Include that displacement in the paper projection.
    if (compact.matches) viewport.scrollLeft = h.scroll - h.dir * distance * 0.8;
    const travel = distance + h.dir * (h.scroll - viewport.scrollLeft);
    h.progress = Math.max(0, Math.min(1, travel / h.span));
    h.rise = Math.max(-85, Math.min(85, dy / h.scale));
    if (!route.frame)
      route.frame = requestAnimationFrame(() => {
        route.frame = 0;
        h.paint(h.progress, h.rise);
      });
  }
  function gripAt(y) {
    const rect = book.getBoundingClientRect();
    return Math.max(0, Math.min(1, (((y - rect.top) * 1024) / rect.height - 45) / 915));
  }
  for (const [button, dir] of [
    [prev, -1],
    [next, 1],
  ]) {
    button.onclick = (e) => {
      if (!e.detail || !button.dataset.moved)
        go(neighbor(page, dir), false, e.detail ? gripAt(e.clientY) : 0.76);
    };
    button.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0 || route || hold || peel) return;
      delete button.dataset.moved;
      const rect = book.getBoundingClientRect(),
        scale = rect.width / clean.width;
      const width = dir === 1 ? rightWidth : leftWidth;
      const radius = Math.min(
        1,
        Math.max(0.25, Math.abs((e.clientX - rect.left) / scale - spine) / width),
      );
      hold = {
        button,
        dir,
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        scroll: viewport.scrollLeft,
        dest: neighbor(page, dir),
        radius,
        grip: gripAt(e.clientY),
        span: radius * (leftWidth + rightWidth) * scale,
        scale,
      };
      button.setPointerCapture(e.pointerId);
    };
    button.onpointermove = movePaper;
    button.onpointerup = (e) => {
      if (hold?.id === e.pointerId) release(false);
    };
    button.onlostpointercapture = button.onpointercancel = (e) => {
      if (hold?.id === e.pointerId) release(true);
    };
  }
  window.addEventListener('blur', () => release(true));
  document.addEventListener('keydown', (e) => {
    if (menu.open || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key === 'Escape') release(true);
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      go(neighbor(route?.dest ?? page, e.key === 'ArrowRight' ? 1 : -1));
    }
  });
  reduced.addEventListener('change', () => {
    release(true);
    if (reduced.matches) endRoute();
  });
  compact.addEventListener('change', () => {
    release(true);
    if (!route) rest();
    sync();
  });
  canvas.hidden = false;
  rest();
  sync();
  saveExpiry();
})();
