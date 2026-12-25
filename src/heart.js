const N = 48;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function resample(points, n) {
  const lengths = [];
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const d = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    lengths.push(d);
    total += d;
  }
  if (total <= 0) return points.slice(0, n);
  const out = [];
  let seg = 0;
  let walked = 0;
  for (let k = 0; k < n; k += 1) {
    const target = (k / n) * total;
    while (seg < lengths.length - 1 && walked + lengths[seg] < target) {
      walked += lengths[seg];
      seg += 1;
    }
    const span = lengths[seg] || 1;
    const f = clamp((target - walked) / span, 0, 1);
    const a = points[seg];
    const b = points[seg + 1] || a;
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return out;
}

function normalize(points) {
  const n = points.length;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < n; i += 1) {
    cx += points[i][0];
    cy += points[i][1];
  }
  cx /= n;
  cy /= n;
  let rms = 0;
  for (let i = 0; i < n; i += 1) {
    rms += (points[i][0] - cx) ** 2 + (points[i][1] - cy) ** 2;
  }
  rms = Math.sqrt(rms / n) || 1;
  return points.map(([x, y]) => [(x - cx) / rms, (y - cy) / rms]);
}

function canonicalHeart() {
  const pts = [];
  for (let i = 0; i <= 180; i += 1) {
    const t = (i / 180) * Math.PI * 2;
    pts.push([16 * Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]);
  }
  return pts;
}

function roundedHeart(r, depth, bend) {
  const pts = [];
  const arc = 40;
  for (let i = 0; i <= arc; i += 1) {
    const a = -(i / arc) * Math.PI;
    pts.push([-r + Math.cos(a) * r, Math.sin(a) * r]);
  }
  const side = (from, to) => {
    const nx = -(to[1] - from[1]);
    const ny = to[0] - from[0];
    const l = Math.hypot(nx, ny) || 1;
    for (let i = 1; i <= 24; i += 1) {
      const t = i / 24;
      const b = Math.sin(t * Math.PI) * bend * l;
      pts.push([from[0] + (to[0] - from[0]) * t + (nx / l) * b, from[1] + (to[1] - from[1]) * t + (ny / l) * b]);
    }
  };
  side([-2 * r, 0], [0, depth]);
  side([0, depth], [2 * r, 0]);
  for (let i = 1; i <= arc; i += 1) {
    const a = -(i / arc) * Math.PI;
    pts.push([r + Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

const TEMPLATES = [
  canonicalHeart(),
  roundedHeart(60, 60 * 1.45, 0.08),
  roundedHeart(60, 60 * 1.75, 0.05),
  roundedHeart(65, 65 * 1.3, 0.12),
].map((pts) => normalize(resample(pts, N)));

const ANGLES = [-30, -20, -10, 0, 10, 20, 30];

function bestFit(shape) {
  const n = shape.length;
  let best = null;
  for (let t = 0; t < TEMPLATES.length; t += 1) {
    const template = TEMPLATES[t];
    for (const dir of [1, -1]) {
      for (const deg of ANGLES) {
        const a = (deg * Math.PI) / 180;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const turned = new Array(n);
        for (let i = 0; i < n; i += 1) {
          const p = shape[dir === 1 ? i : (n - i) % n];
          turned[i] = [p[0] * ca - p[1] * sa, p[0] * sa + p[1] * ca];
        }
        for (let shift = 0; shift < n; shift += 1) {
          let err = 0;
          for (let i = 0; i < n; i += 1) {
            const q = template[(i + shift) % n];
            const dx = turned[i][0] - q[0];
            const dy = turned[i][1] - q[1];
            err += dx * dx + dy * dy;
          }
          err /= n;
          if (!best || err < best.err) best = { err, turned, shift };
        }
      }
    }
  }
  const v = new Array(n);
  for (let j = 0; j < n; j += 1) v[j] = best.turned[(j - best.shift + n * 10) % n];
  return { err: best.err, v };
}

function angleBetween(a, b) {
  const la = Math.hypot(a[0], a[1]) || 1;
  const lb = Math.hypot(b[0], b[1]) || 1;
  return (Math.acos(clamp((a[0] * b[0] + a[1] * b[1]) / (la * lb), -1, 1)) * 180) / Math.PI;
}

export function isHeartStroke(raw) {
  if (!raw || raw.length < 14) return false;
  let len = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < raw.length; i += 1) {
    const p = raw[i];
    if (p[0] < minX) minX = p[0];
    if (p[0] > maxX) maxX = p[0];
    if (p[1] < minY) minY = p[1];
    if (p[1] > maxY) maxY = p[1];
    if (i > 0) len += Math.hypot(p[0] - raw[i - 1][0], p[1] - raw[i - 1][1]);
  }
  if (len < 110 || Math.max(maxX - minX, maxY - minY) < 44) return false;
  const first = raw[0];
  const last = raw[raw.length - 1];
  if (Math.hypot(last[0] - first[0], last[1] - first[1]) > len * 0.16) return false;

  const { err, v } = bestFit(normalize(resample(raw, N)));
  if (err > 0.034) return false;

  const r = v.map((p) => Math.hypot(p[0], p[1]));
  const mean = (lo, hi) => {
    let sum = 0;
    for (let i = lo; i <= hi; i += 1) sum += r[i];
    return sum / (hi - lo + 1);
  };
  const lobe = (mean(5, 12) + mean(N - 12, N - 5)) / 2;
  const notchDepth = 1 - r[0] / lobe;
  if (notchDepth < 0.42) return false;

  const tipTurn = angleBetween([v[24][0] - v[20][0], v[24][1] - v[20][1]], [v[28][0] - v[24][0], v[28][1] - v[24][1]]);
  return tipTurn > 30;
}
