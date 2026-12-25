import { gift } from './gift.js';

const W = 1280;
const H = 720;
const FPS = 30;
const INTRO = 1.4;
const SCENE = 2.2;
const FINALE = 4.0;

const PALETTES = {
  star: ['#f6e3a0', '#d39a44', '#2a1a10'],
  flame: ['#ffd28a', '#ff8a4a', '#2a1710'],
  heart: ['#f3a6a2', '#c44646', '#2a1414'],
  key: ['#f3d48f', '#b8873e', '#241a10'],
  bell: ['#f5d890', '#c9963e', '#2a1e10'],
  snowflake: ['#d8f0fb', '#8ac7de', '#10222a'],
  gift: ['#f0b0a6', '#b8423d', '#2a1412'],
  musicbox: ['#f6df9a', '#c79a3a', '#2a1d0e'],
};

function easeOut(t) {
  return 1 - (1 - t) ** 3;
}

function easeInOut(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawBg(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#17312d');
  g.addColorStop(0.55, '#0d1f1d');
  g.addColorStop(1, '#081413');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W * 0.5, H * 0.46, 40, W * 0.5, H * 0.46, W * 0.42);
  glow.addColorStop(0, 'rgba(255,214,140,0.22)');
  glow.addColorStop(0.45, 'rgba(255,190,110,0.08)');
  glow.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  for (let i = 0; i < 90; i += 1) {
    const x = ((i * 97) % W) + Math.sin(t * 0.25 + i) * 10;
    const y = ((i * 71 + t * 18) % (H + 40)) - 20;
    const r = 1.2 + (i % 5) * 0.55;
    ctx.globalAlpha = 0.08 + (i % 7) * 0.018;
    ctx.fillStyle = '#f6efe2';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRibbonGift(ctx, x, y, size, pal, phase, label, kicker) {
  const s = size;
  const bob = Math.sin(phase * 1.4) * s * 0.02;
  ctx.save();
  ctx.translate(x, y + bob);

  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.62, s * 0.62, s * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  const boxH = s * 0.78;
  const boxW = s * 1.1;
  const bx = -boxW / 2;
  const by = -boxH / 2 + s * 0.12;

  roundRect(ctx, bx, by, boxW, boxH, s * 0.06);
  const body = ctx.createLinearGradient(bx, by, bx + boxW, by + boxH);
  body.addColorStop(0, pal[0]);
  body.addColorStop(0.55, pal[1]);
  body.addColorStop(1, pal[2]);
  ctx.fillStyle = body;
  ctx.fill();

  ctx.save();
  roundRect(ctx, bx, by, boxW, boxH, s * 0.06);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,245,225,0.12)';
  ctx.fillRect(bx + boxW * 0.08, by, boxW * 0.12, boxH);
  ctx.fillRect(bx + boxW * 0.78, by, boxW * 0.08, boxH);
  ctx.restore();

  const ribbon = '#f4e7c8';
  ctx.fillStyle = ribbon;
  ctx.fillRect(-s * 0.085, by, s * 0.17, boxH);
  ctx.fillRect(bx, by + boxH * 0.42, boxW, s * 0.16);

  roundRect(ctx, bx - s * 0.03, by - s * 0.14, boxW + s * 0.06, s * 0.2, s * 0.05);
  const lid = ctx.createLinearGradient(bx, by - s * 0.14, bx, by + s * 0.08);
  lid.addColorStop(0, '#fff4d8');
  lid.addColorStop(0.5, pal[0]);
  lid.addColorStop(1, pal[1]);
  ctx.fillStyle = lid;
  ctx.fill();

  ctx.strokeStyle = '#f7edd4';
  ctx.lineWidth = Math.max(2, s * 0.03);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 0.02, by - s * 0.08);
  ctx.bezierCurveTo(-s * 0.35, by - s * 0.42, -s * 0.46, by - s * 0.02, -s * 0.08, by - s * 0.02);
  ctx.bezierCurveTo(s * 0.18, by - s * 0.48, s * 0.52, by - s * 0.18, s * 0.04, by - s * 0.04);
  ctx.stroke();
  roundRect(ctx, -s * 0.07, by - s * 0.13, s * 0.14, s * 0.11, s * 0.03);
  ctx.fillStyle = '#f7edd4';
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(246,238,224,0.72)';
  ctx.font = '500 18px Karla, sans-serif';
  ctx.fillText(kicker, 0, s * 0.92);
  ctx.fillStyle = '#f7efe2';
  ctx.font = 'italic 600 42px Fraunces, Georgia, serif';
  ctx.fillText(label, 0, s * 1.12);
  ctx.restore();
}

function drawMusicBox(ctx, x, y, size, phase, crank) {
  const s = size;
  ctx.save();
  ctx.translate(x, y + Math.sin(phase * 1.2) * s * 0.015);

  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.62, s * 0.7, s * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  const bw = s * 1.3;
  const bh = s * 0.72;
  const bx = -bw / 2;
  const by = -bh / 2 + s * 0.1;
  roundRect(ctx, bx, by, bw, bh, s * 0.06);
  const gold = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
  gold.addColorStop(0, '#fff0b8');
  gold.addColorStop(0.25, '#e7c86a');
  gold.addColorStop(0.5, '#b88732');
  gold.addColorStop(0.75, '#f0d27a');
  gold.addColorStop(1, '#8a5a1e');
  ctx.fillStyle = gold;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,246,210,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  roundRect(ctx, bx + s * 0.08, by + s * 0.08, bw - s * 0.16, bh - s * 0.16, s * 0.03);
  ctx.strokeStyle = 'rgba(74,44,12,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  roundRect(ctx, bx - s * 0.02, by - s * 0.18, bw + s * 0.04, s * 0.24, s * 0.06);
  const lid = ctx.createLinearGradient(bx, by - s * 0.18, bx, by + s * 0.1);
  lid.addColorStop(0, '#fff6c8');
  lid.addColorStop(0.45, '#ddb34e');
  lid.addColorStop(1, '#a86a24');
  ctx.fillStyle = lid;
  ctx.fill();

  const knobX = bx + bw + s * 0.02;
  const knobY = by + bh * 0.35;
  ctx.save();
  ctx.translate(knobX, knobY);
  ctx.rotate(crank);
  ctx.strokeStyle = '#e8c86a';
  ctx.lineWidth = s * 0.05;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.18);
  ctx.lineTo(0, s * 0.18);
  ctx.stroke();
  ctx.fillStyle = '#f6e3a0';
  ctx.beginPath();
  ctx.arc(0, -s * 0.18, s * 0.055, 0, Math.PI * 2);
  ctx.arc(0, s * 0.18, s * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#d8b45a';
  ctx.beginPath();
  ctx.arc(knobX, knobY, s * 0.045, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(246,238,224,0.72)';
  ctx.font = '500 18px Karla, sans-serif';
  ctx.fillText('the last keepsake', 0, s * 0.92);
  ctx.fillStyle = '#f7efe2';
  ctx.font = 'italic 600 42px Fraunces, Georgia, serif';
  ctx.fillText('the music box', 0, s * 1.12);
  ctx.restore();
}

function drawText(ctx, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f7efe2';
  ctx.font = 'italic 600 54px Fraunces, Georgia, serif';
  ctx.fillText('for you, always', W / 2, 92);
  ctx.fillStyle = 'rgba(246,238,224,0.72)';
  ctx.font = '500 20px Karla, sans-serif';
  ctx.fillText('seven wishes and one little song', W / 2, 126);
  ctx.restore();
}

function pickMime() {
  const types = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  for (const type of types) {
    if (window.MediaRecorder && MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

export async function makeFilm(options) {
  const order = Array.isArray(options.order) && options.order.length ? options.order : gift.items.map((it) => it.id);
  const items = order.map((id) => gift.items.find((it) => it.id === id)).filter(Boolean);
  const totalScenes = items.length;
  const duration = INTRO + totalScenes * SCENE + FINALE;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  let audioCtx = null;
  let ownCtx = false;
  let dest = null;
  let master = null;

  const canUseMusicCtx = options.music && options.music.ctx;
  if (canUseMusicCtx) {
    audioCtx = options.music.ctx;
    if (audioCtx.state === 'suspended') {
      try { await audioCtx.resume(); } catch {}
    }
    dest = audioCtx.createMediaStreamDestination();
    master = audioCtx.createGain();
    master.gain.value = 0.92;
    master.connect(dest);
    master.connect(audioCtx.destination);
  } else {
    audioCtx = new AudioCtor();
    ownCtx = true;
    dest = audioCtx.createMediaStreamDestination();
    master = audioCtx.createGain();
    master.gain.value = 0.92;
    master.connect(dest);
    master.connect(audioCtx.destination);
  }

  let audioStop = () => {};
  if (options.mode === 'song' && options.songUrl) {
    let audio = null;
    if (options.music && options.music.songBuffer && options.music.ctx === audioCtx) {
      audio = options.music.songBuffer;
    } else if (options.music && options.music.ensureSong) {
      try {
        const r = await options.music.ensureSong(options.songUrl);
        if (r && r.buffer && options.music.ctx === audioCtx) audio = r.buffer;
      } catch {}
    }
    if (!audio) {
      const res = await fetch(options.songUrl);
      const buf = await res.arrayBuffer();
      audio = await audioCtx.decodeAudioData(buf.slice(0));
    }
    const src = audioCtx.createBufferSource();
    src.buffer = audio;
    const g = audioCtx.createGain();
    g.gain.value = 0.9;
    src.connect(g);
    g.connect(master);
    src.start();
    audioStop = () => { try { src.stop(); } catch {} };
  } else if (options.mode === 'lullaby' && options.music && options.music.filmLullaby) {
    const when = audioCtx.currentTime + 0.05;
    const ctrl = options.music.filmLullaby(master, when, INTRO, SCENE, FINALE, items.map((it) => it.id));
    audioStop = () => { try { ctrl && ctrl.stop && ctrl.stop(); } catch {} };
  } else if (options.mode === 'lullaby' && options.songUrl) {
    const res = await fetch(options.songUrl);
    const buf = await res.arrayBuffer();
    const audio = await audioCtx.decodeAudioData(buf.slice(0));
    const src = audioCtx.createBufferSource();
    src.buffer = audio;
    const g = audioCtx.createGain();
    g.gain.value = 0.75;
    src.connect(g);
    g.connect(master);
    src.start();
    audioStop = () => { try { src.stop(); } catch {} };
  }

  const stream = canvas.captureStream(FPS);
  const audioTracks = dest.stream.getAudioTracks();
  if (audioTracks[0]) stream.addTrack(audioTracks[0]);
  const mimeType = pickMime();
  if (!mimeType) {
    audioStop();
    audioCtx.close();
    throw new Error('recording not supported');
  }
  const chunks = [];
  const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4500000, audioBitsPerSecond: 128000 });
  rec.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };

  const done = new Promise((resolve) => {
    rec.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
  });

  const start = performance.now();
  let stopped = false;

  function frame(now) {
    if (stopped) return;
    const t = Math.min(duration, (now - start) / 1000);
    drawBg(ctx, t);
    drawText(ctx, clamp(t / 1.2, 0, 1));

    if (t < INTRO) {
      const p = easeOut(t / INTRO);
      ctx.save();
      ctx.globalAlpha = p;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(246,238,224,0.86)';
      ctx.font = '500 24px Karla, sans-serif';
      ctx.fillText('a little world made for Shreya', W / 2, H * 0.52);
      ctx.restore();
    } else if (t < INTRO + totalScenes * SCENE) {
      const local = t - INTRO;
      const idx = Math.min(totalScenes - 1, Math.floor(local / SCENE));
      const p = (local - idx * SCENE) / SCENE;
      const item = items[idx];
      const pal = PALETTES[item.id] || PALETTES.gift;
      const enter = easeOut(clamp(p / 0.28, 0, 1));
      const leave = easeInOut(clamp((p - 0.78) / 0.22, 0, 1));
      const alpha = enter * (1 - leave);
      const x = lerp(W * 0.56, W * 0.5, enter) + lerp(0, -W * 0.06, leave);
      const scale = lerp(0.86, 1, enter);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, H * 0.5);
      ctx.scale(scale, scale);
      ctx.translate(-x, -H * 0.5);
      drawRibbonGift(ctx, x, H * 0.5, 150, pal, t + idx, item.title, `wish ${idx + 1} of ${totalScenes}`);
      ctx.restore();
    } else {
      const local = t - (INTRO + totalScenes * SCENE);
      const p = clamp(local / FINALE, 0, 1);
      const enter = easeOut(clamp(p / 0.2, 0, 1));
      ctx.save();
      ctx.globalAlpha = enter;
      drawMusicBox(ctx, W * 0.5, H * 0.5, 150, t, t * 2.4);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = easeOut(clamp((p - 0.45) / 0.25, 0, 1));
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(246,238,224,0.84)';
      ctx.font = '500 22px Karla, sans-serif';
      ctx.fillText('i love you... always', W / 2, H - 72);
      ctx.restore();
    }

    if (t >= duration) {
      stopped = true;
      rec.stop();
      return;
    }
    requestAnimationFrame(frame);
  }

  rec.start(250);
  requestAnimationFrame(frame);

  const blob = await done;
  audioStop();
  try { master.disconnect(); } catch {}
  if (ownCtx) {
    try { await audioCtx.close(); } catch {}
  }
  return { blob, mimeType, duration };
}
