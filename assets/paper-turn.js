/* One bottom-corner fold: right to open, left to return. */
(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let lastTurn = -Infinity;
  let active = null;
  let sharedSheet;
  let styles;

  function prepareStyles() {
    if (styles !== undefined) return;
    styles = [...document.styleSheets]
      .map((sheet) => {
        try {
          return [...sheet.cssRules]
            .map((rule) =>
              rule.cssText.replace(
                /url\((['"]?)(.*?)\1\)/g,
                (_, quote, url) => `url("${new URL(url, sheet.href || location.href).href}")`,
              ),
            )
            .join('\n');
        } catch {
          return '';
        }
      })
      .join('\n');
    if ('adoptedStyleSheets' in ShadowRoot.prototype) {
      sharedSheet = new CSSStyleSheet();
      sharedSheet.replaceSync(styles);
    }
  }

  function finish() {
    if (!active) return;
    const previous = active;
    active = null;
    clearTimeout(previous.timer);
    previous.animations.forEach((animation) => animation.cancel());
    previous.host.remove();
  }

  function capture(source) {
    if (reduced.matches || !Element.prototype.animate || document.hidden) return null;
    const now = performance.now();
    const repeated = active || now - lastTurn < 240;
    lastTurn = now;
    if (repeated) {
      finish();
      return null;
    }
    return copySurface(source);
  }

  function copySurface(surface) {
    const pageRect = surface.getBoundingClientRect();
    const deskRect = document.querySelector('#workspace').getBoundingClientRect();
    const copy = surface.cloneNode(true);
    // The host already sits at the source rectangle, including its outer inset.
    copy.style.inset = '0';
    copy.classList.toggle(
      'is-atlas',
      document.querySelector('#workspace').classList.contains('is-atlas'),
    );
    copy.style.setProperty(
      '--book-rail',
      getComputedStyle(surface).getPropertyValue('--book-rail'),
    );
    const originals = [surface, ...surface.querySelectorAll('*')];
    const clones = [copy, ...copy.querySelectorAll('*')];
    const scrolls = originals.flatMap((node, index) =>
      node.scrollTop || node.scrollLeft
        ? [{ node: clones[index], top: node.scrollTop, left: node.scrollLeft }]
        : [],
    );
    copy.querySelectorAll('[hidden],script,.paper-turn').forEach((node) => node.remove());
    copy.querySelectorAll('[aria-live]').forEach((node) => node.removeAttribute('aria-live'));
    return {
      copy,
      scrolls,
      bounds: {
        left: pageRect.left - deskRect.left,
        top: pageRect.top - deskRect.top,
        width: pageRect.width,
        height: pageRect.height,
      },
    };
  }

  // Sample one bowed edge. The narrow bands beside it describe the rolled
  // underside and its highlight; the printed surface stays undistorted.
  function geometry(width, height, progress, backward) {
    const lean = Math.min(190, width * 0.28);
    const curl = Math.min(64, width * 0.055);
    const travel = (width + lean + curl) * progress;
    const edge = [],
      outer = [],
      glint = [];
    const point = (x, y) => `${(backward ? width - x : x).toFixed(2)}px ${y.toFixed(2)}px`;
    for (let row = 0; row <= 28; row++) {
      const t = row / 28;
      const y = t * height;
      const x = Math.min(width, width - travel + lean * (1 - t) ** 1.8);
      const roll = Math.min(curl * (0.55 + 0.45 * t), (width - x) * 0.45);
      edge.push(point(x, y));
      outer.push(point(x + roll, y));
      glint.push(point(x + roll * 0.36, y));
    }
    const band = (left, right) =>
      'polygon(' + [...left, ...right.slice().reverse()].join(',') + ')';
    return {
      face: band([point(0, 0), point(0, height)], edge),
      back: band(edge, outer),
      highlight: band(edge, glint),
    };
  }

  function play(snapshot, backward = false) {
    if (active) return;
    if (!snapshot || reduced.matches) return;
    const surface = document.querySelector('#workspace');
    const { left, top, width, height } = snapshot.bounds;
    const duration = width < 650 ? 210 : 340;
    const host = document.createElement('div');
    host.className = 'paper-turn';
    Object.assign(host.style, {
      inset: 'auto',
      left: `${left}px`,
      top: `${top}px`,
      width: `${width}px`,
      height: `${height}px`,
    });
    host.setAttribute('aria-hidden', 'true');
    host.dataset.direction = backward ? 'backward' : 'forward';
    host.inert = true;
    const shadow = host.attachShadow({ mode: 'closed' });
    const state = { host, animations: [], timer: 0 };
    active = state;
    try {
      prepareStyles();
      if (sharedSheet) shadow.adoptedStyleSheets = [sharedSheet];
      const style = document.createElement('style');
      style.textContent =
        (sharedSheet ? '' : styles) +
        `
        :host { display:block; pointer-events:none }
        *,*::before,*::after { pointer-events:none!important; animation:none!important; transition:none!important }
        .turn-face,.turn-back,.turn-shadow { position:absolute; inset:0; will-change:clip-path }
        .turn-face { overflow:hidden; z-index:1 }
        .turn-face > #viewport,.turn-face > #detailView { inset:0; width:100%; height:100%; margin:0; box-shadow:none }
        .turn-shadow { z-index:2 }
        .turn-back { z-index:3 }
        .turn-back { background:linear-gradient(165deg,#f6f1e3,#e7dfcc 72%,#f3ecdf); }
        .turn-crease { position:absolute; inset:0; background:#fffaf0; opacity:.62; will-change:clip-path; }
        .turn-shadow { background:#6f6551; opacity:.12; filter:blur(3px); transform:translateX(${backward ? -3 : 3}px) }
      `;
      const face = document.createElement('div');
      face.className = 'turn-face';
      face.append(snapshot.copy);
      const back = document.createElement('div');
      back.className = 'turn-back';
      const crease = document.createElement('div');
      crease.className = 'turn-crease';
      back.append(crease);
      const shade = document.createElement('div');
      shade.className = 'turn-shadow';
      shadow.append(style);
      shadow.append(face, shade, back);
      surface.append(host);
      function restoreScroll(paper) {
        paper.scrolls.forEach(({ node, top, left }) => {
          node.scrollTop = top;
          node.scrollLeft = left;
        });
      }
      restoreScroll(snapshot);
      const faceFrames = [],
        backFrames = [],
        creaseFrames = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const progress = t * t * (3 - 2 * t);
        const shape = geometry(width, height, progress, backward);
        faceFrames.push({ clipPath: shape.face, offset: t });
        backFrames.push({ clipPath: shape.back, offset: t });
        creaseFrames.push({ clipPath: shape.highlight, offset: t });
      }
      face.style.clipPath = faceFrames[0].clipPath;
      back.style.clipPath = shade.style.clipPath = backFrames[0].clipPath;
      const options = {
        duration,
        fill: 'both',
        easing: 'linear',
      };
      state.animations = [
        face.animate(faceFrames, options),
        back.animate(backFrames, options),
        shade.animate(backFrames, options),
        crease.animate(creaseFrames, options),
      ];
      state.animations[0].onfinish = () => {
        if (active === state) finish();
      };
      // Also clean up when a browser suspends animation completion events.
      state.timer = setTimeout(() => {
        if (active === state) finish();
      }, duration + 100);
    } catch {
      finish();
    }
  }

  window.addEventListener('resize', finish);
  reduced.addEventListener('change', () => {
    if (reduced.matches) finish();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) finish();
  });
  window.hachimePaperTurn = { capture, play, stop: finish };
  const warm = () =>
    window.requestIdleCallback
      ? requestIdleCallback(prepareStyles, { timeout: 1500 })
      : setTimeout(prepareStyles, 60);
  if (document.readyState === 'complete') warm();
  else window.addEventListener('load', warm, { once: true });
})();
