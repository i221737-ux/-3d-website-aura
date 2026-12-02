import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// phones / low-core devices render at a lower resolution
const LOW = matchMedia('(max-width: 800px)').matches || (navigator.hardwareConcurrency || 8) <= 4;

/* ================= PRODUCT SETTINGS (edit here) ================= */
const PRODUCTS = {
  loveSpell: {
    name: 'AURA Love Spell Perfume (50ml)',
    variant: 'LOVE SPELL',
    price: 3499,
    whatsapp: '923070055110',
    phoneOnBox: '03070055110',
    volume: '50ML',
    packageColor: '#3e1316',
    packageDark: '#2c0d10',
    bottleColor: 0xfff0f4,
    liquidColor: 0xf6e2b8,
    glass: 'frosted',
    cap: 'crystal',
    sceneColors: ['#3a1418', '#1a080b', '#070405'],
  },
  legacy: {
    name: 'AURA Legacy Perfume',
    variant: 'LEGACY',
    price: 3499,
    whatsapp: '923070055110',
    phoneOnBox: '03070055110',
    volume: '60ML',
    packageColor: '#071a36',
    packageDark: '#041022',
    bottleColor: 0x10131a,
    liquidColor: 0x4c3019,
    glass: 'dark',
    cap: 'black',
    sceneColors: ['#102441', '#081325', '#04070d'],
  },
  oudRoyale: {
    name: 'AURA Oud Royale Perfume (50ml)',
    variant: 'OUD ROYALE',
    price: 3499,
    whatsapp: '923070055110',
    phoneOnBox: '03070055110',
    volume: '50ML',
    packageColor: '#101011',
    packageDark: '#080809',
    bottleColor: 0x09090b,
    liquidColor: 0x40200c,
    glass: 'dark',
    cap: 'black',
    sceneColors: ['#302015', '#140d0a', '#050505'],
  },
};
const PRODUCT = PRODUCTS[document.body.dataset.product || 'loveSpell'];
/* =============================================================== */

const MAROON = PRODUCT.packageColor;
const FOIL = ['#ffe27a', '#f7b733', '#ee7a1f', '#d9481a']; // printed gold → orange bands
const GOLDTXT = ['#ffe9a0', '#f3c24a', '#d9902a'];

// ---------- small UI bits ----------
document.getElementById('yr').textContent = new Date().getFullYear();
let qty = 1;
const fmt = n => 'Rs ' + n.toLocaleString('en-PK');
function updateOrder() {
  document.getElementById('qty').textContent = qty;
  document.getElementById('total').textContent = fmt(qty * PRODUCT.price);
  const msg = `Hi! I'd like to order ${qty} x ${PRODUCT.name} — Total ${fmt(qty * PRODUCT.price)}. My name & address:`;
  document.getElementById('orderBtn').href = `https://wa.me/${PRODUCT.whatsapp}?text=${encodeURIComponent(msg)}`;
  document.getElementById('revealOrder').href = `https://wa.me/${PRODUCT.whatsapp}?text=${encodeURIComponent(`Hi! I'd like to order 1 x ${PRODUCT.name} — ${fmt(PRODUCT.price)}. My name & address:`)}`;
}
document.getElementById('plus').onclick = () => { qty = Math.min(20, qty + 1); updateOrder(); };
document.getElementById('minus').onclick = () => { qty = Math.max(1, qty - 1); updateOrder(); };
updateOrder();

await Promise.race([
  Promise.all(['500 80px Cinzel', 'italic 600 40px "Cormorant Garamond"', '500 40px Inter'].map(f => document.fonts.load(f))),
  new Promise(r => setTimeout(r, 2500)),
]);

// ================= canvas helpers =================
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const vgrad = (ctx, y0, y1, stops) => { const g = ctx.createLinearGradient(0, y0, 0, y1); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); return g; };
function text(ctx, s, x, y, font, fill, spacing = 0) {
  ctx.save(); ctx.font = font; ctx.fillStyle = fill; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px';
  ctx.fillText(s, x, y); ctx.restore();
}
function divider(ctx, cx, y, w, col = '#f3c24a') {
  ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx - w, y); ctx.lineTo(cx - 16, y); ctx.moveTo(cx + 16, y); ctx.lineTo(cx + w, y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, y - 13); ctx.lineTo(cx + 4, y); ctx.lineTo(cx, y + 13); ctx.lineTo(cx - 4, y); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx - 9, y); ctx.lineTo(cx, y - 3); ctx.lineTo(cx + 9, y); ctx.lineTo(cx, y + 3); ctx.fill();
  ctx.restore();
}
function wisp(ctx, pts, width = 1) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (let k = 0; k < 4; k++) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) { const xc = (pts[i][0] + pts[i + 1][0]) / 2, yc = (pts[i][1] + pts[i + 1][1]) / 2; ctx.quadraticCurveTo(pts[i][0], pts[i][1], xc, yc); }
    ctx.lineTo(...pts.at(-1));
    ctx.strokeStyle = ['rgba(255,236,150,.9)', 'rgba(255,190,60,.5)', 'rgba(240,120,30,.28)', 'rgba(200,70,20,.15)'][k];
    ctx.lineWidth = [2, 6, 14, 28][k] * width; ctx.shadowColor = '#ff9a2e'; ctx.shadowBlur = 18 * width;
    ctx.stroke();
    pts = pts.map(([x, y], i) => [x + Math.sin(i + k) * 6, y + Math.cos(i * 1.3 + k) * 5]);
  }
  ctx.restore();
}
function vineWisp(ctx, x, y0, y1, amp, ph) {
  const pts = []; for (let y = y0; y <= y1; y += 40) pts.push([x + Math.sin(y / 90 + ph) * amp + Math.sin(y / 31) * amp * .3, y]);
  wisp(ctx, pts, .6);
}
function flameDrop(ctx, x, y, s) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,180,60,.75)'; ctx.lineWidth = 3; ctx.shadowColor = '#ff8a1e'; ctx.shadowBlur = 14;
  for (const k of [1, .7, .42]) {
    ctx.beginPath(); ctx.moveTo(x, y - s * k);
    ctx.bezierCurveTo(x + s * .55 * k, y - s * .2 * k, x + s * .5 * k, y + s * .55 * k, x, y + s * .6 * k);
    ctx.bezierCurveTo(x - s * .5 * k, y + s * .55 * k, x - s * .55 * k, y - s * .2 * k, x, y - s * k);
    ctx.stroke();
  }
  ctx.restore();
}
function logo(ctx, cx, cy, r) {
  ctx.save();
  ctx.strokeStyle = vgrad(ctx, cy - r, cy + r, ['#ffd85a', '#f7a531', '#e8582a']); ctx.lineWidth = r * .035;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  text(ctx, 'A', cx, cy + r * .1, `500 ${r * 1.55}px Cinzel, serif`, vgrad(ctx, cy - r, cy + r, ['#ffe9a0', '#f5c440', '#e9a22a']));
  wisp(ctx, [[cx - r * 1.45, cy - r * .45], [cx - r * 1.0, cy - r * .15], [cx - r * .4, cy + r * .1], [cx + .1 * r, cy - r * .2], [cx + r * .6, cy + r * .2], [cx + r * 1.2, cy + r * .5], [cx + r * 1.5, cy + r * .55]], r / 160);
}
function paper(ctx, w, h, base = MAROON) {
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 14; d[i] += n; d[i + 1] += n * .7; d[i + 2] += n * .7; }
  ctx.putImageData(img, 0, 0);
}
const band = (ctx, y, h, w) => { ctx.fillStyle = vgrad(ctx, y, y + h, FOIL); ctx.fillRect(0, y, w, h); };

// ================= textures =================
// COVER wrap. u = 0.5 front, 0.25 left side, 0.75 right side, 0/1 back seam.
const coverTex = canvasTex(2048, 1000, (ctx, w, h) => {
  paper(ctx, w, h);
  band(ctx, 0, 24, w);
  [.33, .67, .1, .9].forEach((p, i) => vineWisp(ctx, w * p, 60, h - 40, 26, i * 2));
  [[180, 40], [380, 52], [520, 36], [700, 46]].forEach(([y, s]) => { flameDrop(ctx, 8, y, s); flameDrop(ctx, w - 8, y, s); });
  const cx = w / 2;
  logo(ctx, cx, 230, 150);
  text(ctx, 'AURA', cx, 495, '500 132px Cinzel, serif', vgrad(ctx, 440, 550, GOLDTXT), 26);
  text(ctx, 'By Ayaan', cx, 640, 'italic 600 52px "Cormorant Garamond", serif', '#f3c24a');
  divider(ctx, cx, 690, 190);
  text(ctx, 'Where Elegance Lingers', cx, 750, 'italic 600 50px "Cormorant Garamond", serif', '#f3c24a');
  divider(ctx, cx, 810, 190);
  const lx = w * .25;
  text(ctx, 'AURA', lx, 180, '500 60px Cinzel', '#f3c24a', 10);
  text(ctx, 'Where Elegance Lingers', lx, 240, 'italic 600 34px "Cormorant Garamond"', '#f3c24a');
  divider(ctx, lx, 285, 120);
  text(ctx, 'BE UNFORGETTABLE.', lx, 350, '500 30px Inter', '#f3c24a', 2);
  text(ctx, 'BE AUTHENTIC.', lx, 400, '500 30px Inter', '#f3c24a', 2);
  divider(ctx, lx, 460, 120);
  text(ctx, 'CONTACT INFO:', lx, 700, '600 32px Inter', '#f3c24a', 2);
  text(ctx, PRODUCT.phoneOnBox, lx, 745, '500 30px Inter', '#f3c24a', 1);
  const rx = w * .75;
  text(ctx, 'AURA', rx, 180, '500 60px Cinzel', '#f3c24a', 10);
  text(ctx, 'Where Elegance Lingers', rx, 240, 'italic 600 34px "Cormorant Garamond"', '#f3c24a');
  divider(ctx, rx, 285, 120);
  ['AURA is more than a fragrance;', "it's an unforgettable presence.", 'Crafted for those who leave a', 'lasting impression.'].forEach((l, i) => text(ctx, l, rx, 340 + i * 34, '400 24px Inter', '#f3c24a'));
  divider(ctx, rx, 500, 120);
  text(ctx, 'CAUTION:', rx, 640, '700 28px Inter', '#f3c24a', 1);
  ['Flammable. Keep away from', 'heat or flame. For external use', 'only. Avoid contact with eyes.', 'Keep out of reach of children.'].forEach((l, i) => text(ctx, l, rx, 680 + i * 30, '400 22px Inter', '#f3c24a'));
  // silver line + thin foil line at the bottom edge of the cover
  ctx.fillStyle = vgrad(ctx, h - 40, h - 30, ['#8a8a90', '#eeeef2', '#77777d']); ctx.fillRect(0, h - 40, w, 6);
  band(ctx, h - 10, 10, w);
});
const baseTex = canvasTex(2048, 240, (ctx, w, h) => {
  paper(ctx, w, h);
  band(ctx, 0, 10, w);
  band(ctx, h - 24, 24, w);
  text(ctx, PRODUCT.variant, w / 2, 92, '500 66px Cinzel, serif', vgrad(ctx, 60, 125, ['#ffe9b0', '#f3c24a']), 4);
  ctx.save(); ctx.strokeStyle = '#f3c24a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(w / 2 - 170, 152); ctx.lineTo(w / 2 - 110, 152); ctx.moveTo(w / 2 + 110, 152); ctx.lineTo(w / 2 + 170, 152); ctx.stroke(); ctx.restore();
  text(ctx, 'PERFUME', w / 2, 152, '600 26px Inter', '#f3c24a', 8);
  text(ctx, 'MADE IN PAKISTAN', w * .75, 120, '600 24px Inter', '#f3c24a', 3);
  text(ctx, PRODUCT.volume, w * .25, 120, '600 24px Inter', '#f3c24a', 3);
});
const topTex = canvasTex(1024, 1024, (ctx, w, h) => {
  paper(ctx, w, h);
  ctx.strokeStyle = vgrad(ctx, 0, h, FOIL); ctx.lineWidth = 22; ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 11, 0, 7); ctx.stroke();
});
const plainTex = canvasTex(512, 256, (ctx, w, h) => paper(ctx, w, h, PRODUCT.packageDark));
const labelTex = canvasTex(1024, 1400, (ctx, w, h) => {
  const cx = w / 2;
  ctx.save(); ctx.strokeStyle = vgrad(ctx, 150, 530, ['#f5d27a', '#c99a3a']); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, 340, 190, 0, 7); ctx.stroke(); ctx.restore();
  text(ctx, 'A', cx, 360, '500 300px Cinzel', vgrad(ctx, 180, 520, ['#f9de8a', '#d6a640', '#b8862c']));
  ctx.save(); ctx.lineCap = 'round';
  const rib = (dy, col, lw) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(cx - 300, 240 + dy); ctx.bezierCurveTo(cx - 150, 280 + dy, cx - 60, 470 + dy, cx + 60, 400 + dy); ctx.bezierCurveTo(cx + 160, 340 + dy, cx + 230, 480 + dy, cx + 330, 520 + dy); ctx.stroke(); };
  rib(0, '#8a5a14', 30); rib(-4, '#e7b84e', 18); rib(-8, '#fff0b0', 6);
  ctx.restore();
  text(ctx, 'AURA', cx, 700, '500 150px Cinzel', vgrad(ctx, 640, 760, ['#f9de8a', '#d6a640']), 24);
  text(ctx, 'By Ayaan', cx, 810, 'italic 600 52px "Cormorant Garamond"', '#c8963a');
  divider(ctx, cx, 850, 200, '#c8963a');
  text(ctx, 'Where Elegance Lingers', cx, 900, 'italic 600 52px "Cormorant Garamond"', '#c8963a');
  divider(ctx, cx, 950, 200, '#c8963a');
  text(ctx, PRODUCT.variant, cx, 1130, '500 84px Cinzel', vgrad(ctx, 1090, 1170, ['#e9c070', '#b8862c']), 4);
  text(ctx, PRODUCT.volume.replace('ML', ' ML'), cx, 1220, '500 36px Cinzel', '#c8963a', 6);
});

// ================= renderer / scene =================
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
let pixelRatio = Math.min(devicePixelRatio, LOW ? 1.25 : 1.75);
renderer.setPixelRatio(pixelRatio);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
// background lives in the scene so the frosted glass can see it through transmission
scene.background = canvasTex(512, 512, (ctx, w, h) => {
  const g = ctx.createRadialGradient(w * .62, h * .42, 10, w * .62, h * .42, w * .8);
  g.addColorStop(0, PRODUCT.sceneColors[0]); g.addColorStop(.45, PRODUCT.sceneColors[1]); g.addColorStop(1, PRODUCT.sceneColors[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
});

const pmrem = new THREE.PMREMGenerator(renderer);
function studioEnv() {
  const env = new RoomEnvironment(renderer);
  env.children.forEach(c => { if (c.material && c.material.color) c.material.color.multiplyScalar(.45); });
  const strip = (w, h, x, y, z, ry, rx, col, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m);
  };
  strip(1.4, 9, -6, 3, 2, Math.PI / 2, 0, 0xffffff, 8);
  strip(1.4, 9, 6, 3, 2, -Math.PI / 2, 0, 0xffe2b0, 6);
  strip(10, 1.2, 0, 9, 0, 0, Math.PI / 2, 0xffffff, 4);
  strip(5, 3, 0, 3, 8, Math.PI, 0, 0xffffff, 3);
  strip(3, 3, -4, 5, 5, Math.PI * .75, -.4, 0xffffff, 5);      // big key softbox (front-left, high)
  strip(.5, 6, 4.5, 2, -4, -Math.PI * .25, 0, 0xffb070, 10);   // warm back kicker → amber edge glints
  strip(.4, 4, -2, 1.5, -6, 0, 0, 0xffffff, 6);                // thin back strip → glass edge line
  return pmrem.fromScene(env, 0.02).texture;
}
scene.environment = studioEnv();

const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
camera.position.set(2.2, 2.0, 5.6);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.enablePan = false; controls.enableZoom = false;
controls.maxPolarAngle = Math.PI * .49;
controls.target.set(0, .75, 0);
controls.autoRotate = false; // revolving turned off

scene.add(new THREE.HemisphereLight(0xffeedd, 0x1a0805, .5));
const key = new THREE.DirectionalLight(0xfff1de, 2.4);
key.position.set(3, 5, 4); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); key.shadow.camera.left = key.shadow.camera.bottom = -2.6; key.shadow.camera.right = key.shadow.camera.top = 2.6;
key.shadow.camera.near = 1; key.shadow.camera.far = 14;
key.shadow.radius = 6; key.shadow.bias = -0.0004; key.shadow.normalBias = .02;
scene.add(key);
key.shadow.autoUpdate = true;
const rim = new THREE.PointLight(0xffa64d, 8, 10); rim.position.set(-3, 2.5, -2.5); scene.add(rim);
const fill = new THREE.PointLight(0xffffff, 4, 10); fill.position.set(2.5, 1.2, 3); scene.add(fill);

// ================= materials =================
const grain = canvasTex(512, 512, (ctx, w, h) => { const d = ctx.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const v = 100 + Math.random() * 60; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } ctx.putImageData(d, 0, 0); }, false);
grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(6, 6);
// Real printed card: the gold/orange foil is shiny metal and slightly raised, the maroon card is matte with fibre grain.
// We read the artwork's own pixels to work out where the foil is, and build a "surface" map from it:
//   R = height (bump), G = roughness, B = metalness.
function surfaceFrom(tex) {
  const src = tex.image, w = src.width, h = src.height;
  const s = src.getContext('2d').getImageData(0, 0, w, h).data;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'), out = ctx.createImageData(w, h), d = out.data;
  for (let i = 0; i < s.length; i += 4) {
    const f = Math.min(1, Math.max(0, (s[i + 1] - 45) / 70));          // foil amount (gold has high green, maroon doesn't)
    const fibre = Math.random() * 30;                                  // paper fibre noise
    d[i] = 90 + f * 120 + fibre * (1 - f);                             // foil sits slightly proud of the card
    d[i + 1] = 222 - f * 160 + (Math.random() - .5) * 20;              // roughness: card ~.85, foil ~.25
    d[i + 2] = f * 255;                                                // metalness
    d[i + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
const paperMat = (map, side = THREE.FrontSide) => {
  if (side === THREE.BackSide) return new THREE.MeshStandardMaterial({ map, side, roughness: .95 });
  const surf = surfaceFrom(map);
  return new THREE.MeshPhysicalMaterial({
    map, side, roughness: 1, metalness: 1, roughnessMap: surf, metalnessMap: surf, bumpMap: surf, bumpScale: 1.2,
    sheen: .35, sheenRoughness: .9, sheenColor: 0x6a3a3a, // velvety soft-touch lamination on the maroon card
  });
};
// Frosted (acid-etched) glass: rough on the surface so light scatters, but light still passes through.
// A faint micro-pitting normal texture breaks up reflections the way real etched glass does.
const etch = canvasTex(256, 256, (ctx, w, h) => { const d = ctx.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = 128 + (Math.random() - .5) * 40; d.data[i + 1] = 128 + (Math.random() - .5) * 40; d.data[i + 2] = 255; d.data[i + 3] = 255; } ctx.putImageData(d, 0, 0); }, false);
etch.wrapS = etch.wrapT = THREE.RepeatWrapping; etch.repeat.set(8, 8);
const frosted = PRODUCT.glass === 'frosted'
  ? new THREE.MeshPhysicalMaterial({
    color: PRODUCT.bottleColor, emissive: 0x221a1e, roughness: .36, transmission: .97, thickness: .45, ior: 1.5,
    attenuationColor: PRODUCT.bottleColor, attenuationDistance: 2, specularIntensity: 1, envMapIntensity: 1.5,
    normalMap: etch, normalScale: new THREE.Vector2(.12, .12),
    clearcoat: .15, clearcoatRoughness: .5,
  })
  : new THREE.MeshPhysicalMaterial({
    color: PRODUCT.bottleColor, roughness: .19, metalness: .22, transmission: .08, thickness: .35, ior: 1.5,
    attenuationColor: PRODUCT.bottleColor, attenuationDistance: 1.5, specularIntensity: 1, envMapIntensity: 2,
    clearcoat: 1, clearcoatRoughness: .12,
  });
const crystal = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .02, transmission: 1, thickness: .15, ior: 1.55, dispersion: 3, specularIntensity: 1, emissive: 0x1c1c22, clearcoat: 1, envMapIntensity: 3, flatShading: true });
const blackCap = new THREE.MeshPhysicalMaterial({ color: 0x111216, roughness: .22, metalness: .2, clearcoat: 1, clearcoatRoughness: .14, envMapIntensity: 1.8 });
// brushed champagne metal collar: anisotropic highlights stretch around it like real spun metal
const champagne = new THREE.MeshPhysicalMaterial({ color: 0xf1c97a, metalness: 1, roughness: .14, anisotropy: .5, anisotropyRotation: Math.PI / 2, envMapIntensity: 1.4 });
const goldMetal = new THREE.MeshStandardMaterial({ color: 0xe4c27a, metalness: 1, roughness: .16 });
const silver = new THREE.MeshStandardMaterial({ color: 0xd0d0d4, metalness: 1, roughness: .2 });

// ================= pedestal =================
const marbleTex = canvasTex(1024, 1024, (ctx, w, h) => {
  ctx.fillStyle = '#100a0b'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) {
    ctx.beginPath(); let x = Math.random() * w, y = Math.random() * h; ctx.moveTo(x, y);
    for (let j = 0; j < 12; j++) { x += (Math.random() - .3) * 90; y += (Math.random() - .5) * 90; ctx.lineTo(x, y); }
    ctx.strokeStyle = Math.random() < .25 ? 'rgba(200,140,80,.3)' : 'rgba(255,255,255,.05)'; ctx.lineWidth = Math.random() * 2.5; ctx.stroke();
  }
});
const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.2, .18, 96), new THREE.MeshPhysicalMaterial({ map: marbleTex, roughness: .45, clearcoat: .5, clearcoatRoughness: .3, envMapIntensity: .15 }));
pedestal.position.y = -.09; pedestal.receiveShadow = true; scene.add(pedestal);
const pedRing = new THREE.Mesh(new THREE.TorusGeometry(2.1, .012, 8, 160), goldMetal); pedRing.rotation.x = Math.PI / 2; scene.add(pedRing);
// soft contact shadows (cheap): dark blurred patches right where objects touch the stand
const blobTex = canvasTex(128, 128, (ctx) => { const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(.55, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128); });
const blob = (sx, sz) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .002; scene.add(m); return m; };
const boxShadow = blob(1.15, 1.15);
const bottleShadow = blob(.85, .5);
const coverShadow = blob(1.6, .7); coverShadow.material.opacity = 0;

// ================= the tube box (1 unit = 100 mm) =================
// Short open BASE at the bottom; tall COVER sits on top and lifts off; bottle stands in the base.
const R = .425, BASE_H = .3, COVER_H = 1.3, T = .012; // T = card thickness
const box = new THREE.Group(); scene.add(box);
const cyl = (r, h, mat, segs = 128) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, segs, 1, true, -Math.PI), mat);
const cardEdge = new THREE.MeshStandardMaterial({ color: 0xc9a88a, roughness: .9 });
const innerMat = paperMat(plainTex, THREE.BackSide);

const base = cyl(R, BASE_H, paperMat(baseTex)); base.position.y = BASE_H / 2; base.castShadow = base.receiveShadow = true; box.add(base);
const baseIn = cyl(R - T, BASE_H, innerMat); baseIn.position.y = BASE_H / 2; box.add(baseIn);
const baseRim = new THREE.Mesh(new THREE.RingGeometry(R - T, R, 128), cardEdge); baseRim.rotation.x = -Math.PI / 2; baseRim.position.y = BASE_H; box.add(baseRim);
const baseFloor = new THREE.Mesh(new THREE.CircleGeometry(R - T, 64), new THREE.MeshStandardMaterial({ map: plainTex, roughness: .95 })); baseFloor.rotation.x = -Math.PI / 2; baseFloor.position.y = .015; baseFloor.receiveShadow = true; box.add(baseFloor);

const cover = new THREE.Group(); box.add(cover);
const coverSide = cyl(R, COVER_H, paperMat(coverTex)); coverSide.position.y = COVER_H / 2; coverSide.castShadow = true; cover.add(coverSide);
const coverIn = cyl(R - T, COVER_H, innerMat); coverIn.position.y = COVER_H / 2; cover.add(coverIn);
const coverRim = new THREE.Mesh(new THREE.RingGeometry(R - T, R, 128), cardEdge); coverRim.rotation.x = Math.PI / 2; cover.add(coverRim);
const coverTop = new THREE.Mesh(new THREE.CircleGeometry(R, 128), paperMat(topTex)); coverTop.rotation.x = -Math.PI / 2; coverTop.position.y = COVER_H; cover.add(coverTop);
const coverUnder = new THREE.Mesh(new THREE.CircleGeometry(R - T, 64), new THREE.MeshStandardMaterial({ map: plainTex, roughness: 1 })); coverUnder.rotation.x = Math.PI / 2; coverUnder.position.y = COVER_H - .004; cover.add(coverUnder);
const topEdge = new THREE.Mesh(new THREE.TorusGeometry(R, .005, 8, 128), new THREE.MeshStandardMaterial({ color: 0xf2a33a, roughness: .5 })); topEdge.rotation.x = Math.PI / 2; topEdge.position.y = COVER_H; cover.add(topEdge);
const COVER_Y = BASE_H; cover.position.y = COVER_Y;

// ================= the bottle =================
const bottle = new THREE.Group(); box.add(bottle);
const BW = .55, BH = .78, BD = .27, CH = .1;
function octShape(w, h, ch) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + ch, 0); s.lineTo(w / 2 - ch, 0); s.lineTo(w / 2, ch); s.lineTo(w / 2, h - ch * 1.3);
  s.lineTo(w / 2 - ch * 1.3, h); s.lineTo(-w / 2 + ch * 1.3, h); s.lineTo(-w / 2, h - ch * 1.3); s.lineTo(-w / 2, ch); s.closePath();
  return s;
}
const bGeo = new THREE.ExtrudeGeometry(octShape(BW, BH, CH), { depth: BD, bevelEnabled: true, bevelThickness: .03, bevelSize: .022, bevelSegments: 5, curveSegments: 1 });
bGeo.translate(0, 0, -BD / 2);
const bBody = new THREE.Mesh(bGeo, frosted); bBody.castShadow = true; bottle.add(bBody);
const liqGeo = new THREE.ExtrudeGeometry(octShape(BW - .08, BH * .82, CH * .8), { depth: BD - .07, bevelEnabled: false });
liqGeo.translate(0, .045, -(BD - .07) / 2);
const liquid = new THREE.Mesh(liqGeo, new THREE.MeshStandardMaterial({ color: PRODUCT.liquidColor, transparent: true, opacity: .25, roughness: .2, depthWrite: false }));
bottle.add(liquid);
// hot-stamped gold foil: mirror-like metal that catches the studio lights as the bottle turns
const foil = new THREE.MeshPhysicalMaterial({ map: labelTex, emissiveMap: labelTex, emissive: 0x5a4024, transparent: true, alphaTest: .15, metalness: 1, roughness: .2, envMapIntensity: 1.6, polygonOffset: true, polygonOffsetFactor: -2 });
const label = new THREE.Mesh(new THREE.PlaneGeometry(.42, .575), foil); label.position.set(0, BH * .5, BD / 2 + .031); bottle.add(label);
// thin dip tube running from the pump to the bottom, faintly visible through the frosted glass
const dip = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, BH - .06, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .35, roughness: .3 }));
dip.position.y = BH / 2 + .03; bottle.add(dip);
// thick glass base, like a real perfume bottle (slightly denser band at the bottom)
const heel = new THREE.Mesh(new THREE.ExtrudeGeometry(octShape(BW - .02, .05, CH * .9), { depth: BD - .02, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .18, roughness: .5, depthWrite: false }));
heel.geometry.translate(0, .005, -(BD - .02) / 2); bottle.add(heel);
// champagne-metal collar (tall, smooth with fine ridges)
const collarPts = [[.07, 0], [.088, .004], [.09, .02], [.09, .12], [.086, .135], [.06, .14]].map(([x, y]) => new THREE.Vector2(x, y));
const collar = new THREE.Mesh(new THREE.LatheGeometry(collarPts, 64), champagne); collar.position.y = BH + .025; collar.castShadow = true; bottle.add(collar);
const actuator = new THREE.Mesh(new THREE.CylinderGeometry(.045, .047, .06, 32), silver); actuator.position.y = BH + .195; bottle.add(actuator);
const hole = new THREE.Mesh(new THREE.CircleGeometry(.008, 16), new THREE.MeshBasicMaterial({ color: 0x000000 })); hole.position.set(0, BH + .2, .0475); bottle.add(hole);
// octagonal crystal cap with chamfered top & bottom edges
const capProfile = [[0, 0], [.1, 0], [.15, .045], [.155, .13], [.115, .19], [0, .19]].map(([x, y]) => new THREE.Vector2(x, y));
const capGeo = PRODUCT.cap === 'black' ? new THREE.BoxGeometry(.31, .19, .31) : new THREE.LatheGeometry(capProfile, 8, Math.PI / 8);
if (PRODUCT.cap === 'black') capGeo.translate(0, .095, 0);
const cap = new THREE.Mesh(capGeo, PRODUCT.cap === 'black' ? blackCap : crystal); cap.castShadow = true; bottle.add(cap);
const CAP_Y = BH + .165; cap.position.y = CAP_Y;
const BOTTLE_IN_Y = .016; bottle.position.y = BOTTLE_IN_Y;

// ================= gold dust =================
const N = 300, pos = new Float32Array(N * 3), spd = new Float32Array(N);
for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - .5) * 7; pos[i * 3 + 1] = Math.random() * 4; pos[i * 3 + 2] = (Math.random() - .5) * 7; spd[i] = .05 + Math.random() * .15; }
const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
const dotTex = canvasTex(64, 64, (ctx) => { const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,210,140,1)'); g.addColorStop(1, 'rgba(255,170,90,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64); });
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: .04, map: dotTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
scene.add(dust);

// ================= mist =================
const M = 160, mPos = new Float32Array(M * 3).fill(-50), mVel = new Float32Array(M * 3), mAge = new Float32Array(M).fill(99);
const mistGeo = new THREE.BufferGeometry(); mistGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
const mistTex = canvasTex(64, 64, (ctx) => { const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,245,230,.9)'); g.addColorStop(1, 'rgba(255,240,220,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64); });
const mist = new THREE.Points(mistGeo, new THREE.PointsMaterial({ size: .07, map: mistTex, transparent: true, opacity: .45, depthWrite: false, blending: THREE.AdditiveBlending }));
mist.frustumCulled = false; scene.add(mist);
let mistIdx = 0; const nozzleW = new THREE.Vector3(), nozzleDir = new THREE.Vector3(), q = new THREE.Quaternion();
function emitMist(n) {
  hole.getWorldPosition(nozzleW); nozzleDir.set(0, 0, 1).applyQuaternion(bottle.getWorldQuaternion(q));
  for (let k = 0; k < n; k++) {
    const i = mistIdx++ % M, s = .5 + Math.random() * .6;
    mPos.set([nozzleW.x, nozzleW.y, nozzleW.z], i * 3);
    mVel.set([nozzleDir.x * s + (Math.random() - .5) * .25, (Math.random() - .3) * .2, nozzleDir.z * s + (Math.random() - .5) * .25], i * 3);
    mAge[i] = 0;
  }
}
function updateMist(dt) {
  for (let i = 0; i < M; i++) {
    mAge[i] += dt;
    if (mAge[i] > 2) { mPos[i * 3 + 1] = -50; continue; }
    for (let a = 0; a < 3; a++) { mPos[i * 3 + a] += mVel[i * 3 + a] * dt; mVel[i * 3 + a] *= .97; }
    mPos[i * 3 + 1] += .04 * dt;
  }
  mistGeo.attributes.position.needsUpdate = true;
}

// ================= scroll-driven story =================
const scrolly = document.getElementById('top');
let progress = 0, target = 0;
function readScroll() {
  const r = scrolly.getBoundingClientRect();
  target = THREE.MathUtils.clamp(-r.top / (scrolly.offsetHeight - innerHeight), 0, 1);
}
addEventListener('scroll', readScroll, { passive: true }); readScroll();
const scrollToProgress = p => window.scrollTo({ top: scrolly.offsetTop + p * (scrolly.offsetHeight - innerHeight), behavior: 'smooth' });
const openBtn = document.getElementById('openBtn');
openBtn.onclick = () => scrollToProgress(target < .95 ? 1 : 0);
const toggle = () => scrollToProgress(target < .5 ? .62 : 0);

const caps = [...document.querySelectorAll('.cap')].map(el => ({ el, a: +el.dataset.a, b: +el.dataset.b }));
const heroCopy = document.querySelector('.hero-copy'), hint = document.getElementById('hint'), bar = document.getElementById('bar');
const reveal = document.getElementById('reveal');
let viewShift = -.17, appliedShift = null;
function updateUI(p) {
  caps.forEach(c => {
    const o = THREE.MathUtils.clamp(Math.min((p - c.a) / .05, (c.b - p) / .05), 0, 1);
    c.el.style.opacity = o; c.el.style.setProperty("--dy", ((1 - o) * 20) + "px"); c.el.style.visibility = o > .001 ? "visible" : "hidden";
  });
  const h = THREE.MathUtils.clamp(1 - p / .08, 0, 1);
  heroCopy.style.opacity = h; heroCopy.style.pointerEvents = h > .3 ? 'auto' : 'none';
  hint.style.opacity = h; bar.style.transform = `scaleX(${p})`;
  // final reveal fades in over the 3D scene
  const r = seg(p, .86, .95);
  reveal.style.opacity = r; reveal.style.visibility = r > .01 ? 'visible' : 'hidden';
  reveal.querySelector('.reveal-in').style.transform = `translateY(${(1 - r) * 40}px) scale(${.97 + r * .03})`;
  // on desktop, slide the product away from whichever side the info panel is on
  const side = seg(p, .3, .42) - seg(p, .57, .65);
  viewShift = -.17 + .32 * side;
}

const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const seg = (p, a, b) => ease(THREE.MathUtils.clamp((p - a) / (b - a), 0, 1));
const lerp = THREE.MathUtils.lerp;

function applyAnimation(s) {
  const p = THREE.MathUtils.clamp(s / .6, 0, 1);
  // 1) cover lifts straight up until it is well clear of the bottle
  const up = seg(p, 0, .3);
  // 2) glides to the right while still high, 3) lowers & tips onto its side on the stand
  const slide = seg(p, .26, .48), lay = seg(p, .44, .7), away = lay;
  const HIGH = COVER_Y + 1.02; // just enough to clear the bottle cap, stays in frame
  cover.position.set(lerp(0, .78, slide), lerp(lerp(COVER_Y, HIGH, up), R, lay), lerp(0, .25, slide));
  cover.rotation.set(0, -lay * .5, -lay * Math.PI / 2);
  // 4) bottle rises out of the base (one gentle full turn), 5) floats to the front-left and lands
  const rise = seg(p, .6, .84), land = seg(p, .8, 1);
  bottle.position.set(lerp(0, -.75, land), lerp(BOTTLE_IN_Y, 1.0, rise) * (1 - land) + BOTTLE_IN_Y * land + Math.sin(land * Math.PI) * .2, lerp(0, .55, land));
  bottle.rotation.y = rise * Math.PI * 2 + land * .35;   // keeps turning the same way (no snap-back)
  // 6) crystal cap: lifts up → moves sideways clear of the collar → lowers onto the stand
  const lift = seg(s, .64, .71), side = seg(s, .7, .77), drop = seg(s, .76, .85);
  const capTop = CAP_Y + .26, capRest = -BOTTLE_IN_Y;
  cap.position.set(lerp(0, .42, side), lerp(lerp(CAP_Y, capTop, lift), capRest, drop), lerp(0, .06, side));
  cap.rotation.z = -Math.sin(side * Math.PI) * .25;
  // contact shadows follow whatever is touching the stand
  boxShadow.scale.setScalar(lerp(1, .8, up));
  bottleShadow.position.set(bottle.position.x, .003, bottle.position.z); bottleShadow.rotation.z = bottle.rotation.y;
  bottleShadow.material.opacity = Math.pow(land, 4);
  cover.localToWorld(tmpV.set(0, COVER_H / 2, 0)); coverShadow.position.set(tmpV.x, .002, tmpV.z);
  coverShadow.rotation.z = cover.rotation.y; coverShadow.material.opacity = Math.pow(away, 4);
}
const tmpV = new THREE.Vector3();

const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
let downAt = null;
renderer.domElement.addEventListener('pointerdown', e => downAt = [e.clientX, e.clientY]);
renderer.domElement.addEventListener('pointerup', e => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
  const r = renderer.domElement.getBoundingClientRect();
  mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  if (ray.intersectObject(box, true).length) toggle();
});

function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(w, h);
  camera.aspect = w / h;
  if (w > 800) camera.setViewOffset(w, h, w * viewShift, 0, w, h);
  else camera.setViewOffset(w, h, 0, h * .2, w, h);
  camera.fov = w > 800 ? 32 : 58;
  camera.updateProjectionMatrix();
}
let lastSize = '';
addEventListener('resize', () => { readScroll(); const k = stage.clientWidth + 'x' + stage.clientHeight; if (k !== lastSize) { lastSize = k; resize(); } });
resize();

// ================= loop =================
const clock = new THREE.Clock();
const tmp = new THREE.Vector3(), baseDist = camera.position.distanceTo(controls.target);
let first = true, mistTimer = 1.8, pinned = null, frameAvg = 1 / 60, slowFor = 0;
window.__setP = v => { pinned = v; }; // testing helper
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
  if (!first && (scrolly.getBoundingClientRect().bottom < 0 || target > .97 && progress > .97)) return; // 3D hidden (scrolled past, or covered by the reveal) → skip rendering
  progress = pinned ?? lerp(progress, target, 1 - Math.exp(-dt * 6));
  applyAnimation(progress);
  updateUI(progress);
  if (stage.clientWidth > 800 && Math.abs(viewShift - (appliedShift ?? 99)) > .0005) {
    appliedShift = viewShift; const w = stage.clientWidth, h = stage.clientHeight;
    camera.setViewOffset(w, h, w * viewShift, 0, w, h); camera.updateProjectionMatrix();
  }
  const zoom = seg(progress, .6, .9);
  bottle.getWorldPosition(tmp);
  controls.target.set(lerp(0, tmp.x, zoom), lerp(.75, tmp.y + .48, zoom), lerp(0, tmp.z, zoom));
  camera.position.sub(controls.target).setLength(lerp(baseDist, baseDist * .62, zoom)).add(controls.target);
  // auto-rotate disabled
  if (progress > .84) { mistTimer += dt; if (mistTimer > 2.2) { mistTimer = 0; emitMist(70); } }
  updateMist(dt);
  const a = dustGeo.attributes.position.array;
  for (let i = 0; i < N; i++) { a[i * 3 + 1] += spd[i] * dt; if (a[i * 3 + 1] > 4) a[i * 3 + 1] = 0; }
  dustGeo.attributes.position.needsUpdate = true;
  dust.rotation.y = t * .02;
  controls.update();
  renderer.render(scene, camera);
  // auto quality: if the device struggles (< ~35 fps for 2s), lower the resolution a step
  frameAvg = lerp(frameAvg, dt, .05); slowFor = frameAvg > .028 ? slowFor + dt : 0;
  if (slowFor > 2 && pixelRatio > 1) { pixelRatio = Math.max(1, pixelRatio - .25); slowFor = 0; resize(); }
  if (first) { first = false; const l = document.getElementById('loader'); l.style.opacity = 0; setTimeout(() => l.remove(), 900); }
});
