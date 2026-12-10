// Strokes and spills are kept in drawing order so erasing also removes bled ink.
function createInkLayer() {
  const layer = document.createElement('canvas');
  layer.width = 1536;
  layer.height = 1024;
  const ink = layer.getContext('2d');
  let pages = {};
  try {
    pages = JSON.parse(localStorage.getItem('hachime-study-ink-v1')) || {};
  } catch {}
  function save() {
    try {
      localStorage.setItem('hachime-study-ink-v1', JSON.stringify(pages));
    } catch {}
  }
  function spreadWater({ x, y, radius }) {
    const size = radius * 2;
    const patch = document.createElement('canvas');
    patch.width = patch.height = size;
    const wet = patch.getContext('2d');
    wet.drawImage(layer, -x + radius, -y + radius);
    const pigment = document.createElement('canvas');
    pigment.width = pigment.height = size;
    const flow = pigment.getContext('2d');
    flow.filter = 'blur(3px)';
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      flow.globalAlpha = 0.17;
      flow.drawImage(patch, 4 + 6 * Math.cos(a), 7 + 8 * Math.sin(a));
    }
    flow.globalCompositeOperation = 'destination-in';
    flow.globalAlpha = 1;
    const mask = flow.createRadialGradient(radius, radius, 0, radius, radius, radius);
    mask.addColorStop(0, 'black');
    mask.addColorStop(0.7, 'black');
    mask.addColorStop(1, 'transparent');
    flow.filter = 'none';
    flow.fillStyle = mask;
    flow.fillRect(0, 0, size, size);
    ink.save();
    ink.translate(x - radius, y - radius);
    ink.globalCompositeOperation = 'destination-out';
    ink.globalAlpha = 0.42;
    ink.fillStyle = mask;
    ink.fillRect(0, 0, size, size);
    ink.globalAlpha = 1;
    ink.globalCompositeOperation = 'source-over';
    ink.drawImage(pigment, 0, 0);
    ink.restore();
  }
  function segment(op, a, b) {
    ink.save();
    ink.lineWidth = op.kind === 'pen' ? 4.3 : 43;
    ink.strokeStyle = ink.fillStyle = '#273a40';
    ink.lineCap = 'round';
    ink.lineJoin = 'round';
    if (op.kind === 'eraser') ink.globalCompositeOperation = 'destination-out';
    ink.beginPath();
    if (a[0] === b[0] && a[1] === b[1]) {
      ink.arc(...a, ink.lineWidth / 2, 0, Math.PI * 2);
      ink.fill();
    } else {
      ink.moveTo(...a);
      ink.lineTo(...b);
      ink.stroke();
    }
    ink.restore();
  }
  function replay(page) {
    ink.clearRect(0, 0, layer.width, layer.height);
    for (const op of pages[page] || []) {
      if (op.kind === 'water') spreadWater(op);
      else op.points.forEach((b, i) => segment(op, op.points[Math.max(0, i - 1)], b));
    }
  }
  function add(page, op) {
    (pages[page] ||= []).push(op);
  }
  return { layer, replay, add, segment, spreadWater, save };
}
