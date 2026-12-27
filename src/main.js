// Same-scale map comparison. All map data is loaded from /data (see README).
import * as T from 'three';
import { TTFLoader } from 'three/addons/loaders/TTFLoader.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { buildCameraPath, FPS, DURATION } from './camera.js';
const SHADOW = 4096;
const R = new T.WebGLRenderer({ antialias: true });
document.body.append(R.domElement);
R.shadowMap.enabled = true;
R.shadowMap.type = T.PCFShadowMap;
R.toneMapping = T.NoToneMapping;
const S = new T.Scene();
S.background = new T.Color('#a9e4ff');
S.fog = new T.Fog('#a9e4ff', 28, 120);
const K = 1 / 1000,
  EX = { iii: 1.5, vc: 1.5, iv: 1.5, sa: 1.7, v: 1.8, vi: 2.2 },
  BX = { iii: 1.5, vc: 1.5, iv: 1.5, sa: 1.7, v: 2, vi: 2.4 };
// Stop with a clear message if a data file is missing.
const get = async (f) => {
  const q = await fetch('data/' + f);
  if (!q.ok)
    throw new Error('Missing data/' + f + '. Run "npm run demo" first, or add your own data (see README).');
  return q;
};
const bin = async (f) => new Float32Array(await (await get(f)).arrayBuffer());
const tex = async (f) => {
  const t = await new T.TextureLoader().loadAsync('data/' + f);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
};
const M = await (await get('meta.json')).json();
S.add(new T.HemisphereLight('#dff3ff', '#c9b48a', 1.55));
const sun = new T.DirectionalLight('#fff1d6', 3.35);
sun.castShadow = true;
sun.shadow.mapSize.set(SHADOW, SHADOW);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.012;
sun.shadow.radius = 2.5;
S.add(sun, sun.target);
// sea
const VIS = { value: [0, 1, 2, 3, 4, 5].map(() => new T.Vector4(1, 0, 0, 0)) },
  BOXS = {
    value: Object.values(M).map(
      (m) => new T.Vector4(m.pos[0], m.pos[1], (m.w * m.cell) / 2000 + 0.35, (m.h * m.cell) / 2000 + 0.35),
    ),
  };
const gridify = (m, isMap) => {
  m.onBeforeCompile = (s) => {
    s.uniforms.uV = VIS;
    s.uniforms.uB = BOXS;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vG;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vG;uniform vec4 uV[6];uniform vec4 uB[6];float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}`,
      )
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n' +
          `{vec2 q=vG.xz;${isMap ? `for(int i=0;i<6;i++){vec2 e=abs(q-uB[i].xy)-uB[i].zw;float o=max(e.x,e.y);float k=1.-smoothstep(.25,1.6,o);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.0030,.1878,.6239),k*(1.-uV[i].x));float fo=smoothstep(.02,.35,diffuseColor.r)*uV[i].y*k;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),fo*.75);}` : ''}float sw=ns(q*.22+3.)*.6+ns(q*.6)*.4;diffuseColor.rgb*=.86+.28*sw;
float fw0=max(fwidth(q.x),fwidth(q.y));float wv=ns(vec2(q.x*9.+ns(q*5.)*3.,q.y*26.));diffuseColor.rgb+=vec3(.16,.22,.22)*smoothstep(.80,.93,wv)*(1.-smoothstep(.01,.035,fw0));
vec2 a=abs(fract(q-.5)-.5);vec2 f=fwidth(q);vec2 l=1.-smoothstep(vec2(.011),vec2(.011)+f*1.3,a);l*=min(vec2(1.),.03/f);float g=max(l.x,l.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),g*.27*exp(-length(vG-cameraPosition)*.012));}`,
      );
  };
  return m;
};
const st = await tex('sea.png');
const sea = new T.Mesh(
  new T.PlaneGeometry(50, 32),
  gridify(new T.MeshStandardMaterial({ map: st, roughness: 0.6 }), true),
);
sea.rotation.x = -Math.PI / 2;
sea.position.set(16, 0, -7);
sea.receiveShadow = true;
S.add(sea);
const far = new T.Mesh(
  new T.PlaneGeometry(400, 400),
  gridify(new T.MeshStandardMaterial({ color: '#0a78cf', roughness: 0.6 })),
);
far.rotation.x = -Math.PI / 2;
far.position.y = -0.02;
S.add(far);
const box = new T.BoxGeometry(1, 1, 1);
box.translate(0, 0.5, 0);
const win = (m) => {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vN2;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvec4 wp=instanceMatrix*vec4(transformed,1.);vW=(modelMatrix*wp).xyz*1000.;vN2=normal;',
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vN2;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 if(abs(vN2.y)<.5){float u=abs(vN2.x)>.5?vW.z:vW.x;vec2 q=vec2(u/9.,vW.y/8.);vec2 fw=fwidth(q);float a=1.-smoothstep(.25,.7,max(fw.x,fw.y));vec2 f=fract(q);float w=step(.24,f.x)*step(f.x,.78)*step(.28,f.y)*step(f.y,.8);
 float r=fract(sin(dot(floor(q),vec2(12.98,78.2)))*43758.5);vec3 g=mix(vec3(.13,.30,.46),vec3(.36,.68,.86),r);diffuseColor.rgb=mix(diffuseColor.rgb,g,w*a*.8+(1.-a)*.07);}`,
      );
  };
  return m;
};
const PAL = {
  iii: ['#ffedcf', '#f0935f', '#8fb4e6', '#ffd68f', '#e0694b'],
  vc: ['#ff9ccb', '#fff6e8', '#7fe9ea', '#ffd27d', '#ff6fae'],
  sa: ['#fff2d2', '#ffb469', '#ffe0a6', '#ff9a5c', '#cfe6f2'],
  iv: ['#f4f7ff', '#eaa184', '#b9cbec', '#ffeed6', '#93abd8'],
  v: ['#fff6de', '#cfe2fb', '#ffc27a', '#9fc3ee', '#ffffff'],
  vi: ['#ffffff', '#ffe0ea', '#c4f6f2', '#ffedc2', '#ff94c4'],
};
const G = {},
  LOD = {},
  ISL = {},
  LAB = {};
const O = new T.Object3D(),
  C = new T.Color();
for (const n in M) {
  const m = M[n],
    g = new T.Group();
  g.position.set(m.pos[0], 0, m.pos[1]);
  S.add(g);
  G[n] = [g];
  ISL[n] = g;
  const h = await bin(n + '.h'),
    b = await bin(n + '.b'),
    t = await bin(n + '.t');
  const geo = new T.PlaneGeometry(m.w * m.cell * K, m.h * m.cell * K, m.w - 1, m.h - 1);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  const zf = (v) => (v > 9 ? (9 + (v - 9) * EX[n]) * K : v * K);
  for (let i = 0; i < p.count; i++) p.setY(i, zf(h[i]));
  geo.computeVertexNormals();
  if (n == 'v') {
    const a = geo.index.array,
      o = [];
    for (let i = 0; i < a.length; i += 3) {
      if (Math.max(p.getY(a[i]), p.getY(a[i + 1]), p.getY(a[i + 2])) > 0.0003)
        o.push(a[i], a[i + 1], a[i + 2]);
    }
    geo.setIndex(o);
  }
  const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ map: await tex(n + '.png'), roughness: 0.95 }));
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  if (['iii', 'vc', 'iv', 'sa'].includes(n)) {
    const W2 = m.w,
      o = [];
    const X = Math.floor((m.w - 1) / 2),
      Y = Math.floor((m.h - 1) / 2);
    for (let y = 0; y < Y; y++)
      for (let x = 0; x < X; x++) {
        const a = y * 2 * W2 + x * 2,
          b = a + 2,
          c2 = a + 2 * W2,
          d = c2 + 2;
        o.push(a, c2, b, c2, d, b);
      }
    const g2 = new T.BufferGeometry();
    for (const k in geo.attributes) g2.setAttribute(k, geo.attributes[k]);
    g2.setIndex(o);
    const lo = new T.Mesh(g2, mesh.material);
    lo.castShadow = lo.receiveShadow = true;
    g.add(lo);
    LOD[n] = [mesh, lo];
    lo.visible = false;
  }
  const im = new T.InstancedMesh(box, win(new T.MeshStandardMaterial({ roughness: 0.7 })), m.n);
  let s = 1;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < m.n; i++) {
    const a = i * 6;
    O.position.set(b[a] * K, zf(b[a + 5]) - 0.002, b[a + 1] * K);
    O.scale.set(b[a + 2] * K, b[a + 4] * BX[n] * K + 0.002, b[a + 3] * K);
    O.rotation.set(0, 0, 0);
    O.updateMatrix();
    im.setMatrixAt(i, O.matrix);
    C.set(PAL[n][(rnd() * 5) | 0]);
    im.setColorAt(i, C);
  }
  im.castShadow = im.receiveShadow = true;
  g.add(im);
  const tg = new T.IcosahedronGeometry(0.5, ['iii'].includes(n) ? 1 : 0);
  tg.scale(1, 1.15, 1);
  tg.translate(0, 0.5, 0);
  const tm = new T.InstancedMesh(tg, new T.MeshStandardMaterial({ roughness: 1 }), m.nt);
  for (let i = 0; i < m.nt; i++) {
    const a = i * 4;
    O.position.set(t[a] * K, zf(t[a + 2]), t[a + 1] * K);
    const q = t[a + 3] * K;
    O.scale.set(q, q, q);
    O.updateMatrix();
    tm.setMatrixAt(i, O.matrix);
    C.set(['#2f9a4d', '#48b355', '#1f8450', '#6cc452'][(rnd() * 4) | 0]);
    tm.setColorAt(i, C);
  }
  tm.castShadow = tm.receiveShadow = true;
  g.add(tm);
}
// type
const font = new FontLoader().parse(
  await new TTFLoader().loadAsync('node_modules/@fontsource/poppins/files/poppins-latin-900-normal.woff'),
);
const txt = (s, size, col, side, x, z, dep) => {
  const g = new TextGeometry(s, {
    font,
    size,
    depth: dep || size * 0.22,
    curveSegments: 8,
    bevelEnabled: true,
    bevelSize: size * 0.012,
    bevelThickness: size * 0.012,
    bevelSegments: 2,
  });
  g.computeBoundingBox();
  const bb = g.boundingBox;
  g.translate(-(bb.max.x + bb.min.x) / 2, 0, 0);
  g.rotateX(-Math.PI / 2);
  const m = new T.Mesh(g, [
    new T.MeshStandardMaterial({ color: col, roughness: 0.5, emissive: col, emissiveIntensity: 0.18 }),
    new T.MeshStandardMaterial({ color: side, roughness: 0.6 }),
  ]);
  m.position.set(x, 0.01, z);
  m.castShadow = m.receiveShadow = true;
  S.add(m);
  return m;
};
const L = (n, a, b, s, x, z, c, d) => {
  const q = [txt(a, s, c, d, x, z), txt(b, s * 0.56, '#ffffff', '#07509a', x, z + s * 0.95)];
  G[n].push(...q);
  LAB[n] = { m: q, d: s * 0.27 };
};
// Names and areas come from data/meta.json: size, x, z, face colour, side colour
const STYLE = {
  iii: [0.34, 0.1, -0.1, '#ffffff', '#07509a'],
  vc: [0.6, 0, -5.35, '#ff4fa0', '#a0145c'],
  iv: [0.8, 6.4, 0.8, '#ffffff', '#07509a'],
  sa: [0.78, 6.4, -5.6, '#ffab1f', '#b0560a'],
  v: [1.3, 15.2, 1.25, '#8df25f', '#1f8a35'],
  vi: [2.15, 27.4, 2.4, '#ffd21f', '#d1157a'],
};
for (const n in M) L(n, M[n].label, M[n].area.toFixed(1) + ' km²', ...STYLE[n]);
// clouds
let cloud;
const cl = new T.Group();
S.add(cl);
{
  let q = 11;
  const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const gm = new T.IcosahedronGeometry(1, 4),
    mt = new T.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 1,
      emissive: '#cfe9ff',
      emissiveIntensity: 0.5,
    });
  cloud = (x, y, z, s) => {
    const g = new T.Group();
    for (let i = 0; i < 9; i++) {
      const m = new T.Mesh(gm, mt);
      const a = (i - 4) / 4;
      const k = (1 - a * a * 0.62) * (0.55 + 0.4 * r());
      m.scale.set(k * 1.15, k * 0.8, k);
      m.position.set(a * 2.1, k * 0.45 + r() * 0.1, (r() - 0.5) * 0.9);
      m.castShadow = true;
      g.add(m);
    }
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    cl.add(g);
  };
}
// Solid base under map 5, only seen while it is lifted
let slab;
{
  const sl = await (await get('v_slab.json')).json();
  const sh = sl.map((p) => new T.Shape(p.map(([x, z]) => new T.Vector2(x, -z))));
  const g = new T.ExtrudeGeometry(sh, { depth: 0.34, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, -0.345, 0);
  const m = new T.Mesh(g, [
    new T.MeshStandardMaterial({ color: '#2fc4e0', roughness: 0.6 }),
    new T.MeshStandardMaterial({
      color: '#ffd21f',
      roughness: 0.6,
      emissive: '#ffb000',
      emissiveIntensity: 0.25,
    }),
  ]);
  m.castShadow = m.receiveShadow = true;
  ISL.v.add(m);
  slab = m;
}
const BIG = [
  txt((M.vi.area / M.v.area).toFixed(1) + 'x', 4.9, '#ffd21f', '#d1157a', 13.2, -7.4),
  txt(M.v.label + '’S LAND', 1.32, '#ffffff', '#07509a', 13.2, -5.0),
];
const CAM = buildCameraPath();
const ez = (t, a, b) => {
    let x = Math.min(1, Math.max(0, (t - a) / (b - a)));
    return 1 - Math.pow(1 - x, 3);
  },
  io = (t, a, b) => {
    let x = Math.min(1, Math.max(0, (t - a) / (b - a)));
    return x * x * x * (x * (x * 6 - 15) + 10);
  };
const RISE = {
    iii: [-2, -1, 0.3],
    vc: [3.7, 5.0, 0.6],
    sa: [5.0, 6.5, 0.9],
    iv: [6.3, 7.7, 0.65],
    v: [8.3, 10.1, 1.5],
    vi: [10.3, 12.7, 1.75],
  },
  LR = { iii: [0.9, 1.9], vc: [4.5, 5.4], sa: [6.0, 6.9], iv: [7.1, 8.0], v: [9.5, 10.5], vi: [12.0, 13.1] };
[
  [-7, 3.0, -19, 0.95],
  [4.6, 3.3, -22, 1.2],
  [13.5, 2.4, -25, 1.2],
  [-15, 3.2, -28, 1.5],
  [32.5, 2.2, -22, 1.2],
  [26, 2.4, -27, 1.3],
].forEach((c) => cloud(...c));
const CX = cl.children.map((c) => c.position.x);
function frame(i) {
  const t = i / FPS,
    c = CAM[i];
  Object.keys(M).forEach((n, k) => {
    const r = RISE[n],
      e = ez(t, r[0], r[1]);
    const small = n != 'v' && n != 'vi',
      dl = { sa: 0.0, iv: 0.15, vc: 0.3, iii: 0.45 }[n] || 0,
      sk = small ? io(t, 15.5 + dl, 16.9 + dl) : 0,
      ll = n == 'v' ? 1 - io(t, 14.5, 15.3) : small ? 1 - io(t, 15.3 + dl, 16.1 + dl) : 1;
    const g = ISL[n];
    g.visible = e > 0 && sk < 1;
    g.position.y = -(1 - e) * r[2] - sk * r[2];
    VIS.value[k].x = io(t, r[0] - 0.1, r[1] - 0.2) * (1 - io(t, 16.0 + dl, 17.1 + dl) * (small ? 1 : 0));
    VIS.value[k].y = e > 0 && e < 1 ? Math.sin(Math.PI * Math.min(1, (t - r[0]) / (r[1] - r[0]))) : 0;
    const l = LAB[n],
      q = ez(t, ...LR[n]) * ll;
    l.m.forEach((m, j) => {
      const w = j ? ez(t, LR[n][0] + 0.18, LR[n][1] + 0.18) * ll : q;
      m.visible = w > 0.001;
      m.position.y = 0.01 - (1 - w) * l.d;
      if (n == 'iii') {
        const s = 1 + 0.75 * io(t, 6.2, 10);
        m.scale.setScalar(s);
        m.position.z = (j ? -0.1 + 0.34 * 0.95 : -0.1) + (s - 1) * (j ? 0.75 : 0.32);
      }
    });
  });
  // Map 5 lifts off and lands on map 6
  const up = io(t, 14.8, 16.6),
    mv = io(t, 15.4, 17.6),
    dn = io(t, 16.8, 17.9),
    v = ISL.v;
  if (up > 0) {
    v.position.x = 15.2 + (27.75 - 15.2) * mv;
    v.position.z = -6.4 + (-9.9 + 6.4) * mv;
    v.position.y = up * 2.6 - dn * 1.25;
    v.scale.setScalar(1 - 0.045 * up);
    VIS.value[Object.keys(M).indexOf('v')].x = 1 - io(t, 14.9, 16.0);
  } else {
    v.position.x = 15.2;
    v.position.z = -6.4;
    v.scale.setScalar(1);
  }
  slab.visible = up > 0;
  BIG.forEach((m, j) => {
    const w = ez(t, 17.7 + j * 0.35, 18.7 + j * 0.35);
    m.visible = w > 0.001;
    m.position.y = 0.01 - (1 - w) * 1.4;
  });
  cl.children.forEach((k, j) => (k.position.x = CX[j] + t * 0.04));
  const near = t < 6.2;
  for (const n in LOD) {
    const f = n == 'iii' ? near : false;
    LOD[n][0].visible = f;
    LOD[n][1].visible = !f;
  }
  cam.fov = c[6];
  cam.position.set(c[0], c[1], c[2]);
  cam.lookAt(c[3], c[4], c[5]);
  cam.updateProjectionMatrix();
  const D = Math.hypot(c[0] - c[3], c[1] - c[4], c[2] - c[5]);
  const R2 = Math.min(27.5, Math.max(3.6, D * 1.0 + 1.6));
  const q = Math.pow(2, Math.ceil(Math.log2(R2) * 4) / 4),
    sc = sun.shadow.camera;
  sc.left = sc.bottom = -q;
  sc.right = sc.top = q;
  sc.near = 1;
  sc.far = 120;
  sc.updateProjectionMatrix();
  const st = q / 16;
  const sx = Math.round(c[3] / st) * st,
    sz = Math.round((c[5] - D * 0.06) / st) * st;
  sun.target.position.set(sx, 0, sz);
  sun.position.set(sx - 26, 34, sz + 13);
  R.render(S, cam);
}
const cam = new T.PerspectiveCamera(40, 16 / 9, 0.05, 300);
// Player: keeps a 16:9 picture, space = pause, R = restart, arrows = step
const total = FPS * DURATION;
let i = 0,
  playing = true,
  last = 0;
const resize = () => {
  const w = Math.min(innerWidth, (innerHeight * 16) / 9);
  R.setSize(w, (w * 9) / 16);
  frame(Math.floor(i));
};
addEventListener('resize', resize);
addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    playing = !playing;
  } else if (e.code === 'KeyR') {
    i = 0;
    playing = true;
  } else if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
    playing = false;
    i = Math.min(total - 1, Math.max(0, i + (e.code === 'ArrowRight' ? 1 : -1)));
    frame(Math.floor(i));
  }
});
document.getElementById('status').remove();
resize();
R.setAnimationLoop((now) => {
  if (!last) last = now;
  if (playing && i < total - 1) {
    i = Math.min(total - 1, i + ((now - last) / 1000) * FPS);
    frame(Math.floor(i));
  }
  last = now;
});
