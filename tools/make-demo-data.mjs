// Makes six made-up islands, so the scene runs without any real map data.
// Nothing here is traced from a game.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';

if (existsSync('data/meta.json') && !process.argv.includes('--force')) {
  console.log('data/ already has files. Run "npm run demo -- --force" to replace them.');
  process.exit(0);
}
mkdirSync('data', { recursive: true });
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function png(file, w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  const chunk = (type, body) => {
    const out = Buffer.alloc(body.length + 12);
    out.writeUInt32BE(body.length, 0);
    out.write(type, 4, 'latin1');
    body.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, body.length + 8)), body.length + 8);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head[8] = 8;
  head[9] = 2;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  writeFileSync(file, Buffer.concat([sig, chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}

// id: [name, x, z, half width km, half height km, hill height m]
const MAPS = {
  vi: ['MAP 6', 27.4, -9.3, 5.2, 7.6, 380],
  v: ['MAP 5', 15.2, -6.4, 3.6, 5.4, 600],
  iv: ['MAP 4', 6.4, -2.1, 2.2, 1.4, 40],
  sa: ['MAP 3', 6.4, -10.2, 2.8, 2.8, 260],
  vc: ['MAP 2', 0, -8.4, 1.1, 1.5, 15],
  iii: ['MAP 1', 0, -1.9, 1.5, 1.1, 60],
};
const meta = {};
const shapes = [];
for (const [id, [label, x, z, rx, rz, hill]] of Object.entries(MAPS)) {
  const waves = [2, 3, 5, 8].map((k) => [k, 0.11 / Math.sqrt(k), rnd() * 6.28]);
  const edge = (a) => 1 + waves.reduce((s, [k, amp, ph]) => s + amp * Math.sin(k * a + ph), 0);
  const cell = Math.max(8, (rx * 2600) / 280);
  const w = Math.round((rx * 2700) / cell);
  const h = Math.round((rz * 2700) / cell);
  const signed = (px, pz) => (edge(Math.atan2(pz / rz, px / rx)) - Math.hypot(px / rx, pz / rz)) * Math.min(rx, rz) * 1000;
  const heights = new Float32Array(w * h);
  const rgb = Buffer.alloc(w * h * 3);
  let land = 0;
  const put = (o, c) => c.forEach((v, k) => (rgb[o * 3 + k] = v));
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const px = ((i - w / 2) * cell) / 1000;
      const pz = ((j - h / 2) * cell) / 1000;
      const d = signed(px, pz);
      const o = j * w + i;
      const bump = Math.max(0, Math.sin(px * 1.7 + 1) * Math.cos(pz * 1.3 - 0.6));
      const inland = Math.min(1, Math.max(0, (d - 250) / 900));
      const north = pz < rz * 0.1 ? 1 : 0.1;
      heights[o] = d > 0 ? Math.min(9, d * 0.3) + hill * bump * inland * north : Math.max(-27, d * 0.3);
      if (d > 0) land++;
      const m = 0.9 + 0.1 * Math.sin(px * 9) * Math.sin(pz * 11);
      put(o, d < 70 ? [255, 227, 161] : [79 * m + 30 * bump, 175 * m + 20 * bump, 76 * m]);
    }
  const b = [];
  const t = [];
  const at = (px, pz) => {
    const i = Math.min(w - 1, Math.max(0, Math.round((px * 1000) / cell + w / 2)));
    const j = Math.min(h - 1, Math.max(0, Math.round((pz * 1000) / cell + h / 2)));
    return heights[j * w + i];
  };
  // A city on a street grid in the south, trees everywhere else.
  const cz = rz * 0.42;
  const cr = Math.min(rx, rz) * 0.42;
  const step = 0.075;
  for (let px = -cr; px <= cr; px += step)
    for (let pz = cz - cr; pz <= cz + cr; pz += step) {
      const c = Math.hypot(px, pz - cz) / cr;
      if (c > 1 || signed(px, pz) < 90) continue;
      b.push(px * 1000, pz * 1000, 38 + rnd() * 14, 38 + rnd() * 14, 14 + rnd() * 20 + 190 * rnd() * Math.exp(-c * c * 7), at(px, pz));
    }
  for (let k = 0; k < rx * rz * 420; k++) {
    const px = (rnd() * 2 - 1) * rx;
    const pz = (rnd() * 2 - 1) * rz;
    if (signed(px, pz) < 120 || Math.hypot(px, pz - cz) < cr * 1.05) continue;
    t.push(px * 1000, pz * 1000, at(px, pz), 16 + rnd() * 16);
  }
  writeFileSync(`data/${id}.h`, heights);
  writeFileSync(`data/${id}.b`, new Float32Array(b));
  writeFileSync(`data/${id}.t`, new Float32Array(t));
  png(`data/${id}.png`, w, h, rgb);
  meta[id] = { label, area: +((land * cell * cell) / 1e6).toFixed(2), pos: [x, z], w, h, cell, n: b.length / 6, nt: t.length / 4 };
  shapes.push({ x, z, rx, rz, signed });
  if (id === 'v') {
    const ring = [];
    for (let a = 0; a < 6.283; a += 0.02) ring.push([Math.cos(a) * rx * edge(a), Math.sin(a) * rz * edge(a)]);
    writeFileSync('data/v_slab.json', JSON.stringify([ring]));
  }
}
writeFileSync('data/meta.json', JSON.stringify(meta, null, 2));

// Sea colour: bright near the shore, deep blue far out. Covers x -9..41 km, z -23..9 km.
const SW = 2000;
const SH = 1280;
const sea = Buffer.alloc(SW * SH * 3);
const stops = [[-260, [23, 136, 196]], [-70, [47, 198, 220]], [0, [198, 255, 240]], [60, [92, 236, 220]], [260, [31, 192, 226]], [800, [12, 142, 219]], [1500, [10, 120, 207]]];
for (let j = 0; j < SH; j++)
  for (let i = 0; i < SW; i++) {
    const X = -9 + (i / SW) * 50;
    const Z = -23 + (j / SH) * 32;
    let d = 3000;
    for (const s of shapes) d = Math.min(d, -s.signed(X - s.x, Z - s.z));
    let k = 0;
    while (k < stops.length - 2 && d > stops[k + 1][0]) k++;
    const f = Math.min(1, Math.max(0, (d - stops[k][0]) / (stops[k + 1][0] - stops[k][0])));
    for (let c = 0; c < 3; c++) sea[(j * SW + i) * 3 + c] = stops[k][1][c] * (1 - f) + stops[k + 1][1][c] * f;
  }
png('data/sea.png', SW, SH, sea);
console.log('Made six demo islands in data/. Now run: npm start');
