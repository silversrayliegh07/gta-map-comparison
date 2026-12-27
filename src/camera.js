// One smooth camera move, built from a few key poses.
// Each pose is: time (s), camera position, point it looks at, field of view.
export const FPS = 30;
export const DURATION = 22;

const POSES = [
  [0, [-0.95, 0.4, 0.25], [0.12, 0.14, -1.75], 46],
  [3, [0.28, 0.66, 1.12], [0.1, 0.02, -1.15], 47],
  [5.2, [0.9, 3.7, 4.3], [1.2, 0, -2.3], 45],
  [8, [3.4, 9.4, 8.2], [4.1, 0, -4.5], 38.5],
  [12, [16.9, 27, 15.2], [16.1, 0, -5.3], 39.5],
  [14.8, [17.1, 27.2, 14.8], [16.4, 0, -5.4], 39.5],
  [18.2, [20.6, 29.6, 12.2], [20.2, 0, -5.1], 39],
  [22, [20.8, 27.8, 11.4], [20.4, 0, -5.2], 38.6],
];

// Store each pose as look point + log(distance) + angles, so the zoom feels even.
function toPolar([, pos, look, fov]) {
  const d = pos.map((v, i) => v - look[i]);
  const r = Math.hypot(...d);
  return [...look, Math.log(r), Math.asin(d[1] / r), Math.atan2(d[0], d[2]), fov];
}

// Monotone cubic interpolation (PCHIP): smooth, and never overshoots a pose.
function pchip(xs, ys) {
  const n = xs.length;
  const h = xs.slice(1).map((x, i) => x - xs[i]);
  const m = h.map((v, i) => (ys[i + 1] - ys[i]) / v);
  const end = (h0, h1, m0, m1) => {
    const d = ((2 * h0 + h1) * m0 - h0 * m1) / (h0 + h1);
    if (Math.sign(d) !== Math.sign(m0)) return 0;
    if (Math.sign(m0) !== Math.sign(m1) && Math.abs(d) > 3 * Math.abs(m0)) return 3 * m0;
    return d;
  };
  const s = xs.map((_, i) => {
    if (i === 0) return end(h[0], h[1], m[0], m[1]);
    if (i === n - 1) return end(h[n - 2], h[n - 3], m[n - 2], m[n - 3]);
    if (m[i - 1] * m[i] <= 0) return 0;
    const a = 2 * h[i] + h[i - 1];
    const b = h[i] + 2 * h[i - 1];
    return (a + b) / (a / m[i - 1] + b / m[i]);
  });
  return (x) => {
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const t = (x - xs[i]) / h[i];
    const u = 1 - t;
    return (
      ys[i] * (1 + 2 * t) * u * u +
      s[i] * h[i] * t * u * u +
      ys[i + 1] * t * t * (3 - 2 * t) -
      s[i + 1] * h[i] * t * t * u
    );
  };
}

// Returns one [px, py, pz, lookX, lookY, lookZ, fov] per frame.
export function buildCameraPath() {
  const times = POSES.map((p) => p[0]);
  const polar = POSES.map(toPolar);
  const curves = polar[0].map((_, k) =>
    pchip(
      times,
      polar.map((p) => p[k]),
    ),
  );
  const total = FPS * DURATION;
  const sigma = FPS * 0.5;
  const reach = Math.round(sigma * 4);
  const weights = [];
  for (let j = -reach; j <= reach; j++) weights.push(Math.exp((-j * j) / (2 * sigma * sigma)));
  const sum = weights.reduce((a, b) => a + b);
  const at = (i) => Math.min(DURATION, Math.max(0, i / FPS));
  const frames = [];
  for (let i = 0; i < total; i++) {
    // Blur the path over time so there are no sudden speed changes.
    const [lx, ly, lz, logR, el, az, fov] = curves.map(
      (c) => weights.reduce((a, w, j) => a + w * c(at(i + j - reach)), 0) / sum,
    );
    const r = Math.exp(logR);
    frames.push([
      lx + r * Math.cos(el) * Math.sin(az),
      ly + r * Math.sin(el),
      lz + r * Math.cos(el) * Math.cos(az),
      lx,
      ly,
      lz,
      fov,
    ]);
  }
  return frames;
}
