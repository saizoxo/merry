import { gift } from './gift.js';

const W = 1600;
const H = 1120;
const SERIF = '"Fraunces Variable", "Fraunces", Georgia, serif';
const SANS = '"Karla Variable", "Karla", "Avenir Next", sans-serif';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function wrapLines(ctx, text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  words.forEach((word) => {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  });
  if (line) lines.push(line);
  return lines;
}

function drawParagraph(ctx, text, x, y, maxWidth, font, lineHeight, color, gap) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const lines = wrapLines(ctx, text, maxWidth);
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * lineHeight));
  return y + lines.length * lineHeight + gap;
}

function drawStar(ctx, cx, cy, outer, inner, points = 4) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? outer : inner;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawSprig(ctx, x, y, scale, rotation, color, berry, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const p0 = [0, 0];
  const p1 = [56, -48];
  const p2 = [128, -84];
  const point = (t) => [
    (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
    (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1],
  ];
  ctx.beginPath();
  ctx.moveTo(p0[0], p0[1]);
  ctx.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1]);
  ctx.stroke();
  for (let i = 0; i < 6; i += 1) {
    const t = 0.18 + i * 0.14;
    const [px, py] = point(t);
    const [nx, ny] = point(t + 0.03);
    const ang = Math.atan2(ny - py, nx - px);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang + side * 0.95);
      ctx.beginPath();
      ctx.ellipse(21, 0, 25 - i * 1.4, 6.6 - i * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  if (berry) {
    ctx.fillStyle = berry;
    for (const t of [0.22, 0.44, 0.64]) {
      const [px, py] = point(t);
      ctx.beginPath();
      ctx.arc(px + 4, py + 16, 6.4 - t * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawBackdrop(ctx) {
  const rand = mulberry32(214);
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0c2622');
  bg.addColorStop(0.48, '#071815');
  bg.addColorStop(1, '#040f0d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const warm = ctx.createRadialGradient(420, 520, 40, 420, 520, 680);
  warm.addColorStop(0, 'rgba(255, 176, 92, 0.26)');
  warm.addColorStop(0.48, 'rgba(255, 165, 82, 0.09)');
  warm.addColorStop(1, 'rgba(255, 165, 82, 0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, W, H);

  const cool = ctx.createRadialGradient(1320, 80, 20, 1320, 80, 560);
  cool.addColorStop(0, 'rgba(58, 122, 104, 0.3)');
  cool.addColorStop(1, 'rgba(58, 122, 104, 0)');
  ctx.fillStyle = cool;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 190; i += 1) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 0.7 + rand() * 2.4;
    ctx.globalAlpha = 0.08 + rand() * 0.38;
    ctx.fillStyle = rand() > 0.28 ? '#fff7e6' : '#ffd690';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawSprig(ctx, -36, 1118, 2.45, -0.86, '#1e4d3f', '#8c3230', 0.9);
  drawSprig(ctx, 1642, 24, 1.9, 2.2, '#245a49', '#8c3230', 0.78);
  drawSprig(ctx, 760, 1118, 1.35, -0.72, '#1a4337', null, 0.7);

  ctx.strokeStyle = 'rgba(228, 181, 102, 0.24)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 26, 26, W - 52, H - 52, 20);
  ctx.stroke();
}

function drawFallbackScene(ctx, x, y, w, h) {
  ctx.save();
  roundRect(ctx, x, y, w, h, 24);
  ctx.clip();
  const bg = ctx.createRadialGradient(x + w * 0.56, y + h * 0.36, 20, x + w * 0.5, y + h * 0.45, w * 0.78);
  bg.addColorStop(0, '#235046');
  bg.addColorStop(0.5, '#112f2a');
  bg.addColorStop(1, '#071815');
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);

  const halo = ctx.createRadialGradient(x + w * 0.6, y + h * 0.52, 10, x + w * 0.6, y + h * 0.52, w * 0.48);
  halo.addColorStop(0, 'rgba(255, 184, 96, 0.36)');
  halo.addColorStop(1, 'rgba(255, 184, 96, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(x, y, w, h);

  ctx.save();
  ctx.translate(x + w * 0.5, y + h * 0.52);
  const scale = w / 600;
  ctx.scale(scale, scale);
  ctx.translate(-300, -300);

  ctx.fillStyle = '#e8e2d5';
  ctx.beginPath();
  ctx.ellipse(300, 430, 262, 112, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f4eee2';
  ctx.beginPath();
  ctx.ellipse(236, 458, 180, 74, -0.08, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#20342e';
  ctx.fillRect(174, 296, 92, 76);
  ctx.fillStyle = '#e6dbc4';
  ctx.fillRect(180, 302, 80, 68);
  ctx.fillStyle = '#f5f0e6';
  ctx.beginPath();
  ctx.moveTo(164, 304);
  ctx.lineTo(220, 252);
  ctx.lineTo(276, 304);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8c322c';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(174, 302);
  ctx.lineTo(220, 258);
  ctx.lineTo(266, 302);
  ctx.stroke();
  ctx.fillStyle = '#ffca73';
  ctx.fillRect(220, 326, 24, 22);
  ctx.fillStyle = '#23483c';
  roundRect(ctx, 190, 334, 20, 36, 9);
  ctx.fill();

  const treeGrad = ctx.createLinearGradient(320, 250, 440, 420);
  treeGrad.addColorStop(0, '#245a49');
  treeGrad.addColorStop(1, '#133a31');
  ctx.fillStyle = treeGrad;
  const tiers = [
    [418, 252, 78, 136],
    [418, 178, 61, 116],
    [418, 116, 44, 96],
    [418, 66, 28, 76],
  ];
  tiers.forEach(([cx, top, half, height]) => {
    ctx.beginPath();
    ctx.moveTo(cx, top);
    ctx.lineTo(cx + half, top + height);
    ctx.lineTo(cx - half, top + height);
    ctx.closePath();
    ctx.fill();
  });
  ctx.fillStyle = '#f3ede1';
  tiers.forEach(([cx, top, half, height]) => {
    ctx.beginPath();
    ctx.moveTo(cx, top);
    ctx.lineTo(cx + half * 0.7, top + height * 0.42);
    ctx.lineTo(cx - half * 0.7, top + height * 0.42);
    ctx.closePath();
    ctx.fill();
  });
  const lights = [
    [388, 350], [426, 366], [456, 340], [398, 292], [438, 278], [462, 246],
    [400, 216], [432, 190], [412, 140], [426, 96],
  ];
  ctx.fillStyle = '#ffd37a';
  lights.forEach(([lx, ly], i) => {
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(lx, ly, i % 3 === 0 ? 4.6 : 3.6, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffd37a';
  drawStar(ctx, 418, 46, 15, 4.6, 5);

  ctx.fillStyle = '#f3efe6';
  ctx.beginPath();
  ctx.arc(108, 408, 34, 0, Math.PI * 2);
  ctx.arc(108, 372, 25, 0, Math.PI * 2);
  ctx.arc(108, 342, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d2625';
  ctx.fillRect(86, 322, 44, 6);
  ctx.fillRect(95, 298, 26, 26);
  ctx.fillStyle = '#b84038';
  ctx.fillRect(93, 342, 30, 6);
  ctx.fillStyle = '#d97d38';
  ctx.beginPath();
  ctx.moveTo(108, 370);
  ctx.lineTo(130, 375);
  ctx.lineTo(108, 380);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#6ca9b2';
  ctx.beginPath();
  ctx.ellipse(196, 494, 92, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 247, 245, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(196, 494, 62, 20, 0.2, 0.4, 4.2);
  ctx.stroke();

  const rand = mulberry32(41);
  for (let i = 0; i < 90; i += 1) {
    const px = rand() * 600;
    const py = rand() * 560;
    const r = 1 + rand() * 2.6;
    ctx.globalAlpha = 0.25 + rand() * 0.55;
    ctx.fillStyle = '#fff8ea';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = 'rgba(229, 245, 241, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(300, 300, 268, Math.PI * 1.04, Math.PI * 1.48);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(300, 300, 252, Math.PI * 1.1, Math.PI * 1.32);
  ctx.stroke();

  ctx.fillStyle = '#3c2318';
  ctx.beginPath();
  ctx.moveTo(84, 566);
  ctx.quadraticCurveTo(300, 542, 516, 566);
  ctx.lineTo(516, 612);
  ctx.lineTo(84, 612);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d8ab5f';
  ctx.fillRect(92, 566, 416, 12);
  ctx.restore();

  ctx.fillStyle = 'rgba(7, 22, 20, 0.5)';
  ctx.fillRect(x, y, w, h);
  const vignette = ctx.createRadialGradient(x + w / 2, y + h / 2, h * 0.24, x + w / 2, y + h / 2, h * 0.64);
  vignette.addColorStop(0, 'rgba(4, 16, 14, 0)');
  vignette.addColorStop(1, 'rgba(4, 16, 14, 0.68)');
  ctx.fillStyle = vignette;
  ctx.fillRect(x, y, w, h);

  ctx.fillStyle = 'rgba(255, 215, 150, 0.86)';
  ctx.font = `italic 400 30px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.fillText('for you, always', x + w / 2, y + h - 24);
  ctx.restore();
}

function drawScenePanel(ctx, snapshot) {
  const x = 44;
  const y = 78;
  const w = 730;
  const h = 960;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 54;
  ctx.shadowOffsetY = 24;
  ctx.fillStyle = '#0b211e';
  roundRect(ctx, x, y, w, h, 24);
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(ctx, x, y, w, h, 24);
  ctx.clip();
  if (snapshot && snapshot.width && snapshot.height) {
    const scale = Math.max(w / snapshot.width, h / snapshot.height);
    const sw = w / scale;
    const sh = h / scale;
    const sx = (snapshot.width - sw) / 2;
    const sy = (snapshot.height - sh) / 2;
    ctx.fillStyle = '#0a1f1b';
    ctx.fillRect(x, y, w, h);
    ctx.drawImage(snapshot, sx, sy, sw, sh, x, y, w, h);
  } else {
    drawFallbackScene(ctx, x, y, w, h);
  }
  const shade = ctx.createLinearGradient(0, y + h - 170, 0, y + h);
  shade.addColorStop(0, 'rgba(4, 14, 12, 0)');
  shade.addColorStop(1, 'rgba(4, 14, 12, 0.42)');
  ctx.fillStyle = shade;
  ctx.fillRect(x, y + h - 170, w, 170);
  ctx.restore();

  ctx.strokeStyle = 'rgba(240, 210, 156, 0.38)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 24);
  ctx.stroke();

  ctx.fillStyle = 'rgba(244, 238, 225, 0.82)';
  ctx.font = `600 18px ${SANS}`;
  ctx.textAlign = 'left';
  ctx.fillText('A LITTLE CHRISTMAS', 62, 1070);
  ctx.textAlign = 'right';
  ctx.font = `italic 400 22px ${SERIF}`;
  ctx.fillStyle = 'rgba(240, 210, 156, 0.88)';
  ctx.fillText(`for ${gift.name}, always`, 754, 1070);
}

function drawPaper(ctx) {
  const x = 818;
  const y = 62;
  const w = 720;
  const h = 996;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
  ctx.shadowBlur = 54;
  ctx.shadowOffsetY = 22;
  ctx.fillStyle = '#f5efe2';
  roundRect(ctx, x, y, w, h, 26);
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(ctx, x, y, w, h, 26);
  ctx.clip();
  const paperShade = ctx.createLinearGradient(x, y, x + w, y + h);
  paperShade.addColorStop(0, 'rgba(255, 252, 243, 0.72)');
  paperShade.addColorStop(0.55, 'rgba(255, 250, 240, 0)');
  paperShade.addColorStop(1, 'rgba(188, 158, 112, 0.14)');
  ctx.fillStyle = paperShade;
  ctx.fillRect(x, y, w, h);
  const rand = mulberry32(9);
  for (let i = 0; i < 520; i += 1) {
    const px = x + rand() * w;
    const py = y + rand() * h;
    ctx.globalAlpha = 0.025 + rand() * 0.035;
    ctx.fillStyle = rand() > 0.5 ? '#5e482c' : '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, 0.8 + rand() * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  ctx.strokeStyle = 'rgba(157, 115, 59, 0.34)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, x + 14, y + 14, w - 28, h - 28, 17);
  ctx.stroke();

  drawSprig(ctx, x + w - 194, y + 70, 0.84, 0.42, '#2a6452', '#a53a34', 0.82);

  const left = x + 58;
  const maxW = w - 116;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = '#5d6b64';
  ctx.font = `600 20px ${SANS}`;
  ctx.fillText(gift.letterKicker, left, y + 74);

  ctx.fillStyle = '#1b2a25';
  ctx.font = `450 58px ${SERIF}`;
  ctx.fillText(gift.letterTitleTop, left, y + 140);
  ctx.fillStyle = '#8c2a2a';
  ctx.font = `italic 400 58px ${SERIF}`;
  ctx.fillText(gift.letterTitleEm, left, y + 200);

  let cursorY = y + 272;
  gift.postcard.forEach((paragraph, i) => {
    cursorY = drawParagraph(ctx, paragraph, left, cursorY, maxW, `400 27px ${SERIF}`, 39, '#2a3933', i === gift.postcard.length - 1 ? 24 : 14);
  });

  cursorY = drawParagraph(ctx, gift.promise, left, cursorY + 4, maxW, `italic 450 32px ${SERIF}`, 42, '#8c2a2a', 10);
  drawParagraph(ctx, gift.signoff, left, cursorY + 2, maxW, `italic 400 24px ${SERIF}`, 33, '#1b2a25', 0);

  ctx.strokeStyle = 'rgba(85, 68, 44, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(left, y + h - 104);
  ctx.lineTo(left + maxW, y + h - 104);
  ctx.stroke();

  ctx.fillStyle = '#5d6b64';
  ctx.font = `600 17px ${SANS}`;
  ctx.fillText(`CHRISTMAS ${new Date().getFullYear()}`, left, y + h - 62);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8c2a2a';
  ctx.font = `italic 400 23px ${SERIF}`;
  ctx.fillText('for you, always', left + maxW, y + h - 62);

  const colors = gift.items.map((item) => item.color);
  const gap = 27;
  const startX = x + w / 2 - ((colors.length - 1) * gap) / 2;
  ctx.strokeStyle = 'rgba(157, 115, 59, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(startX - 16, y + h - 34);
  ctx.lineTo(startX + (colors.length - 1) * gap + 16, y + h - 34);
  ctx.stroke();
  colors.forEach((color, i) => {
    const cx = startX + i * gap;
    const cy = y + h - 34;
    ctx.fillStyle = '#f5efe2';
    ctx.beginPath();
    ctx.arc(cx, cy, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(cx - 2.1, cy - 2.2, 1.9, 0, Math.PI * 2);
    ctx.fill();
  });
}

export async function makePostcard(snapshot) {
  if (document.fonts && document.fonts.load) {
    const loads = [
      `400 27px ${SERIF}`,
      `italic 450 32px ${SERIF}`,
      `italic 400 24px ${SERIF}`,
      `450 58px ${SERIF}`,
      `italic 400 58px ${SERIF}`,
      `600 20px ${SANS}`,
      `600 18px ${SANS}`,
      `600 17px ${SANS}`,
    ];
    await Promise.all(loads.map((font) => document.fonts.load(font, 'seven wishes Shreya').catch(() => null)));
  }
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  drawBackdrop(ctx);
  drawScenePanel(ctx, snapshot);
  drawPaper(ctx);
  return canvas;
}
