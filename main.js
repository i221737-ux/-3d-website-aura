import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/* ================= PRODUCT SETTINGS (edit here) ================= */
const PRODUCT = { name: 'AURA Legacy Perfume (50ml)', price: 3499, whatsapp: '923070058110' };
/* =============================================================== */

const GOLD = '#d8b062', GOLD2 = '#f6dc9c', NAVY = '#0f1d47';

// ---------- small UI bits ----------
document.getElementById('yr').textContent = new Date().getFullYear();
let qty = 1;
const fmt = n => 'Rs ' + n.toLocaleString('en-PK');
function updateOrder() {
  document.getElementById('qty').textContent = qty;
  document.getElementById('total').textContent = fmt(qty * PRODUCT.price);
  const msg = `Hi! I'd like to order ${qty} x ${PRODUCT.name} — Total ${fmt(qty * PRODUCT.price)}. My name & address:`;
  document.getElementById('orderBtn').href = `https://wa.me/${PRODUCT.whatsapp}?text=${encodeURIComponent(msg)}`;
}
document.getElementById('plus').onclick = () => { qty = Math.min(20, qty + 1); updateOrder(); };
document.getElementById('minus').onclick = () => { qty = Math.max(1, qty - 1); updateOrder(); };
updateOrder();

// ---------- wait for fonts so canvas text looks right ----------
await Promise.race([
  Promise.all(['600 80px Cinzel', 'italic 40px "Cormorant Garamond"', '400 40px Cinzel'].map(f => document.fonts.load(f))),
  new Promise(r => setTimeout(r, 2500)),
]);

// ---------- canvas texture helpers ----------
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function goldGrad(ctx, y0, y1) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, GOLD2); g.addColorStop(.5, GOLD); g.addColorStop(1, '#9a7330');
  return g;
}
function smoke(ctx, x, h, amp, phase, width = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    for (let y = 0; y <= h; y += 4) {
      const xx = x + Math.sin(y / 70 + phase + k * .6) * amp + Math.sin(y / 23 + k) * amp * .25;
      y === 0 ? ctx.moveTo(xx, y) : ctx.lineTo(xx, y);
    }
    ctx.strokeStyle = `rgba(240,190,100,${.35 - k * .09})`;
    ctx.lineWidth = (3 + k * 5) * width;
    ctx.shadowColor = '#ffb84d'; ctx.shadowBlur = 25;
    ctx.stroke();
  }
  ctx.restore();
}
function logo(ctx, cx, cy, r) {
  ctx.save();
  ctx.strokeStyle = goldGrad(ctx, cy - r, cy + r); ctx.lineWidth = r * .05;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = goldGrad(ctx, cy - r, cy + r);
  ctx.font = `600 ${r * 1.45}px Cinzel, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('A', cx, cy + r * .08);
  // swirl of smoke through the logo
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(255,200,110,.55)'; ctx.lineWidth = r * .04; ctx.shadowColor = '#ffb84d'; ctx.shadowBlur = r * .3;
  ctx.beginPath();
  ctx.moveTo(cx - r * 1.1, cy + r * .1);
  ctx.bezierCurveTo(cx - r * .4, cy - r * .6, cx + r * .2, cy + r * .5, cx + r * 1.1, cy - r * .3);
  ctx.stroke();
  ctx.restore();
}
function divider(ctx, cx, y, w) {
  ctx.save(); ctx.strokeStyle = GOLD; ctx.fillStyle = GOLD; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - w, y); ctx.lineTo(cx - 14, y); ctx.moveTo(cx + 14, y); ctx.lineTo(cx + w, y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, y - 8); ctx.lineTo(cx + 6, y); ctx.lineTo(cx, y + 8); ctx.lineTo(cx - 6, y); ctx.fill();
  ctx.restore();
}
function text(ctx, s, x, y, font, fill, spacing = 0) {
  ctx.save(); ctx.font = font; ctx.fillStyle = fill; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (ctx.letterSpacing !== undefined) ctx.letterSpacing = spacing + 'px';
  ctx.fillText(s, x, y); ctx.restore();
}
function navyBg(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, '#08102b'); g.addColorStop(.5, NAVY); g.addColorStop(1, '#08102b');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // subtle paper grain
  for (let i = 0; i < 6000; i++) { ctx.fillStyle = `rgba(255,255,255,${Math.random() * .025})`; ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
}

// Box wrap: front of the cylinder is the horizontal centre of the canvas
const boxTex = canvasTex(2048, 1024, (ctx, w, h) => {
  navyBg(ctx, w, h);
  [.3, .7, .05, .95].forEach((p, i) => smoke(ctx, w * p, h, 30, i * 1.7, i < 2 ? 1 : .7));
  const cx = w / 2;
  logo(ctx, cx, 250, 130);
  text(ctx, 'AURA', cx, 470, '600 120px Cinzel, serif', goldGrad(ctx, 420, 520), 22);
  text(ctx, 'By Ayaan', cx, 575, 'italic 50px "Cormorant Garamond", serif', GOLD2);
  divider(ctx, cx, 625, 190);
  text(ctx, 'Where Elegance Lingers', cx, 680, 'italic 48px "Cormorant Garamond", serif', GOLD2);
  divider(ctx, cx, 735, 190);
  text(ctx, 'LEGACY', cx, 880, '600 64px Cinzel, serif', goldGrad(ctx, 850, 910), 8);
  text(ctx, 'PERFUME', cx, 940, '400 26px Cinzel, serif', GOLD, 10);
  text(ctx, 'MADE IN PAKISTAN', cx - 330, 900, '400 22px Inter, sans-serif', GOLD, 2);
  text(ctx, '50ML', cx + 330, 900, '400 22px Inter, sans-serif', GOLD, 2);
  // back side text (u = 0 / 1 edges)
  text(ctx, 'BE UNFORGETTABLE.', 0, 400, '400 30px Cinzel', GOLD2, 4); text(ctx, 'BE UNFORGETTABLE.', w, 400, '400 30px Cinzel', GOLD2, 4);
  text(ctx, 'BE AUTHENTIC.', 0, 450, '400 30px Cinzel', GOLD2, 4); text(ctx, 'BE AUTHENTIC.', w, 450, '400 30px Cinzel', GOLD2, 4);
});
const lidBandTex = canvasTex(2048, 256, (ctx, w, h) => { navyBg(ctx, w, h); });
const lidTopTex = canvasTex(1024, 1024, (ctx, w, h) => {
  const g = ctx.createRadialGradient(w / 2, h / 2, 50, w / 2, h / 2, w / 2);
  g.addColorStop(0, '#16285e'); g.addColorStop(1, '#070d24');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  logo(ctx, w / 2, h / 2 - 80, 190);
  text(ctx, 'AURA', w / 2, h / 2 + 230, '600 110px Cinzel', goldGrad(ctx, h / 2 + 180, h / 2 + 280), 20);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 14, 0, 7); ctx.stroke();
});
const labelTex = canvasTex(1024, 1400, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  smoke(ctx, w * .5, h * .45, 60, 1, .8);
  logo(ctx, w / 2, 330, 190);
  text(ctx, 'AURA', w / 2, 640, '600 150px Cinzel', goldGrad(ctx, 580, 700), 22);
  text(ctx, 'By Ayaan', w / 2, 770, 'italic 64px "Cormorant Garamond"', GOLD2);
  text(ctx, 'Where Elegance Lingers', w / 2, 860, 'italic 62px "Cormorant Garamond"', GOLD2);
  divider(ctx, w / 2, 930, 220);
  text(ctx, 'LEGACY', w / 2, 1080, '600 90px Cinzel', goldGrad(ctx, 1040, 1120), 8);
  text(ctx, '50 ML', w / 2, 1180, '400 40px Cinzel', GOLD, 6);
});

// ---------- renderer / scene ----------
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
// Photo-studio environment: dark room + bright softbox strips → realistic glossy streaks on glass & gold
function studioEnv() {
  const env = new RoomEnvironment(renderer);
  env.children.forEach(c => { if (c.material && c.material.color) c.material.color.multiplyScalar(.35); });
  const strip = (w, h, x, y, z, ry, col, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.y = ry; env.add(m);
  };
  strip(1.2, 9, -6, 3, 2, Math.PI / 2, 0xffffff, 9);   // tall left softbox
  strip(1.2, 9, 6, 3, 2, -Math.PI / 2, 0xffe2b0, 7);   // warm right softbox
  strip(10, 1, 0, 9, 0, 0, 0xffffff, 5); env.children.at(-1).rotation.x = Math.PI / 2; // overhead
  strip(4, 3, 0, 3, 8, Math.PI, 0xffffff, 3);           // front fill
  return pmrem.fromScene(env, 0.03).texture;
}
scene.environment = studioEnv();

const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
camera.position.set(2.2, 2.0, 5.6);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false; controls.enableZoom = false; // keep page scrolling smooth
controls.minDistance = 3; controls.maxDistance = 9;
controls.maxPolarAngle = Math.PI * .49;
controls.target.set(0, .75, 0);
controls.autoRotate = true; controls.autoRotateSpeed = .6;

// lights
scene.add(new THREE.HemisphereLight(0x8899ff, 0x110a00, .35));
const key = new THREE.DirectionalLight(0xfff1d6, 2.2);
key.position.set(3, 5, 4); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); key.shadow.camera.left = key.shadow.camera.bottom = -3; key.shadow.camera.right = key.shadow.camera.top = 3;
key.shadow.radius = 6; key.shadow.bias = -0.0005;
scene.add(key);
const rim = new THREE.PointLight(0xffb44d, 9, 10); rim.position.set(-3, 2.5, -2.5); scene.add(rim);
const rim2 = new THREE.PointLight(0x4d6bff, 10, 10); rim2.position.set(3, 1, -3); scene.add(rim2);

// materials
const gold = new THREE.MeshStandardMaterial({ color: 0xd9ab55, metalness: 1, roughness: .22 });
const navyMat = new THREE.MeshPhysicalMaterial({ map: boxTex, roughness: .55, clearcoat: .3, clearcoatRoughness: .5 });
const velvet = new THREE.MeshStandardMaterial({ color: 0x050507, roughness: 1, side: THREE.BackSide });
const glass = new THREE.MeshPhysicalMaterial({ color: 0x020203, metalness: 0, roughness: .03, clearcoat: 1, clearcoatRoughness: .02, ior: 1.5, specularIntensity: 1, envMapIntensity: 1.1 });
// matte cap with fine grain bump for a soft-touch feel
const grainTex = canvasTex(256, 256, (ctx, w, h) => { const d = ctx.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const v = 110 + Math.random() * 40; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } ctx.putImageData(d, 0, 0); });
grainTex.colorSpace = THREE.NoColorSpace; grainTex.wrapS = grainTex.wrapT = THREE.RepeatWrapping; grainTex.repeat.set(3, 3);
const matte = new THREE.MeshPhysicalMaterial({ color: 0x0c0c0e, roughness: .62, metalness: .1, bumpMap: grainTex, bumpScale: .4, sheen: .4, sheenColor: 0x333344 });
const silver = new THREE.MeshStandardMaterial({ color: 0xc8c8cc, metalness: 1, roughness: .18 });
gold.roughness = .18;

// ---------- pedestal (dark marble) ----------
const marbleTex = canvasTex(1024, 1024, (ctx, w, h) => {
  ctx.fillStyle = '#0d0d10'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) {
    ctx.beginPath(); let x = Math.random() * w, y = Math.random() * h; ctx.moveTo(x, y);
    for (let j = 0; j < 12; j++) { x += (Math.random() - .3) * 90; y += (Math.random() - .5) * 90; ctx.lineTo(x, y); }
    ctx.strokeStyle = Math.random() < .25 ? 'rgba(200,150,80,.35)' : 'rgba(255,255,255,.06)'; ctx.lineWidth = Math.random() * 2.5; ctx.stroke();
  }
});
const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.2, .18, 96), new THREE.MeshPhysicalMaterial({ map: marbleTex, roughness: .45, clearcoat: .5, clearcoatRoughness: .3, envMapIntensity: .15 }));
pedestal.position.y = -.09; pedestal.receiveShadow = true; scene.add(pedestal);
const pedRing = new THREE.Mesh(new THREE.TorusGeometry(2.1, .012, 8, 160), gold); pedRing.rotation.x = Math.PI / 2; scene.add(pedRing);

// ---------- box (units: 1 = 100mm) ----------
const R = .425, BODY_H = 1.3, LID_H = .38, LID_R = R + .018;
const box = new THREE.Group(); scene.add(box);

const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, BODY_H, 128, 1, true, -Math.PI), navyMat);
body.position.y = BODY_H / 2; body.castShadow = true; box.add(body);
const inner = new THREE.Mesh(new THREE.CylinderGeometry(R - .012, R - .012, BODY_H - .02, 64, 1, true), velvet);
inner.position.y = BODY_H / 2 + .01; box.add(inner);
const floor = new THREE.Mesh(new THREE.CircleGeometry(R - .01, 64), new THREE.MeshStandardMaterial({ color: 0x050507, roughness: 1 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = .02; box.add(floor);
const topRing = new THREE.Mesh(new THREE.RingGeometry(R - .014, R, 128), gold); topRing.rotation.x = -Math.PI / 2; topRing.position.y = BODY_H; box.add(topRing);
const bottomRim = new THREE.Mesh(new THREE.CylinderGeometry(R + .012, R + .012, .07, 128), gold); bottomRim.position.y = .035; box.add(bottomRim);

// lid
const lid = new THREE.Group(); box.add(lid);
const LID_BASE_Y = BODY_H + .08 - LID_H; // lid overlaps the body
const lidSide = new THREE.Mesh(new THREE.CylinderGeometry(LID_R, LID_R, LID_H, 128, 1, true), new THREE.MeshPhysicalMaterial({ map: lidBandTex, roughness: .55, clearcoat: .3, side: THREE.DoubleSide }));
lidSide.position.y = LID_H / 2; lidSide.castShadow = true; lid.add(lidSide);
const lidTop = new THREE.Mesh(new THREE.CircleGeometry(LID_R, 128), new THREE.MeshPhysicalMaterial({ map: lidTopTex, roughness: .5, clearcoat: .4 }));
lidTop.rotation.x = -Math.PI / 2; lidTop.position.y = LID_H; lid.add(lidTop);
const lidUnder = new THREE.Mesh(new THREE.CircleGeometry(LID_R - .005, 64), velvet.clone()); lidUnder.material.side = THREE.FrontSide;
lidUnder.rotation.x = Math.PI / 2; lidUnder.position.y = LID_H - .005; lid.add(lidUnder);
[0.025, LID_H - .02].forEach(y => { const t = new THREE.Mesh(new THREE.CylinderGeometry(LID_R + .006, LID_R + .006, .045, 128, 1, true), gold); t.position.y = y; lid.add(t); });
const lidTorus = new THREE.Mesh(new THREE.TorusGeometry(LID_R, .012, 12, 128), gold); lidTorus.rotation.x = Math.PI / 2; lidTorus.position.y = LID_H; lid.add(lidTorus);
lid.position.y = LID_BASE_Y;

// ---------- bottle ----------
const bottle = new THREE.Group(); box.add(bottle);
const BW = .58, BH = .82, BD = .22, CH = .11; // width, height, depth, chamfer
const shape = new THREE.Shape();
shape.moveTo(-BW / 2 + CH, 0); shape.lineTo(BW / 2 - CH, 0); shape.lineTo(BW / 2, CH); shape.lineTo(BW / 2, BH - CH * 1.4);
shape.lineTo(BW / 2 - CH * 1.4, BH); shape.lineTo(-BW / 2 + CH * 1.4, BH); shape.lineTo(-BW / 2, BH - CH * 1.4); shape.lineTo(-BW / 2, CH); shape.closePath();
const bGeo = new THREE.ExtrudeGeometry(shape, { depth: BD, bevelEnabled: true, bevelThickness: .035, bevelSize: .025, bevelSegments: 4, curveSegments: 1 });
bGeo.translate(0, 0, -BD / 2);
const bBody = new THREE.Mesh(bGeo, glass); bBody.castShadow = true; bottle.add(bBody);
const label = new THREE.Mesh(new THREE.PlaneGeometry(.46, .63), new THREE.MeshStandardMaterial({ map: labelTex, transparent: true, metalness: .6, roughness: .35 }));
label.position.set(0, BH / 2, BD / 2 + .036); bottle.add(label);
const neck = new THREE.Mesh(new THREE.CylinderGeometry(.07, .08, .09, 32), glass); neck.position.y = BH + .045 + .02; bottle.add(neck);
const collar = new THREE.Mesh(new THREE.CylinderGeometry(.085, .085, .03, 32), silver); collar.position.y = BH + .1; bottle.add(collar);
// spray pump (hidden under the cap until it opens)
const stem = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .05, 16), silver); stem.position.y = BH + .135; bottle.add(stem);
const actuator = new THREE.Mesh(new THREE.CylinderGeometry(.05, .052, .07, 32), silver); actuator.position.y = BH + .19; bottle.add(actuator);
const actTop = new THREE.Mesh(new THREE.SphereGeometry(.05, 32, 8, 0, Math.PI * 2, 0, Math.PI / 2), silver); actTop.scale.y = .3; actTop.position.y = BH + .225; bottle.add(actTop);
const hole = new THREE.Mesh(new THREE.CircleGeometry(.009, 16), new THREE.MeshBasicMaterial({ color: 0x000000 })); hole.position.set(0, BH + .195, .0525); bottle.add(hole);
// cap
const cap = new THREE.Mesh(new RoundedBoxGeometry(.36, .22, .26, 6, .035), matte); cap.castShadow = true; bottle.add(cap);
const CAP_Y = BH + .22; cap.position.y = CAP_Y;
const bevelBody = bBody; bevelBody.geometry.computeVertexNormals();
const BOTTLE_IN_Y = .04;
bottle.position.y = BOTTLE_IN_Y;

// ---------- floating gold dust ----------
const N = 350, pos = new Float32Array(N * 3), spd = new Float32Array(N);
for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - .5) * 7; pos[i * 3 + 1] = Math.random() * 4; pos[i * 3 + 2] = (Math.random() - .5) * 7; spd[i] = .05 + Math.random() * .15; }
const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
const dotTex = canvasTex(64, 64, (ctx) => { const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,220,150,1)'); g.addColorStop(1, 'rgba(255,200,100,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64); });
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: .05, map: dotTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
scene.add(dust);

// ---------- perfume mist ----------
const M = 160, mPos = new Float32Array(M * 3), mVel = new Float32Array(M * 3), mAge = new Float32Array(M).fill(99);
const mistGeo = new THREE.BufferGeometry(); mistGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
const mistTex = canvasTex(64, 64, (ctx) => { const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,245,225,.9)'); g.addColorStop(1, 'rgba(255,240,220,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64); });
const mistMat = new THREE.PointsMaterial({ size: .07, map: mistTex, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending });
const mist = new THREE.Points(mistGeo, mistMat); mist.frustumCulled = false; scene.add(mist);
let mistIdx = 0; const nozzleW = new THREE.Vector3(), nozzleDir = new THREE.Vector3();
function emitMist(n) {
  hole.getWorldPosition(nozzleW);
  nozzleDir.set(0, 0, 1).applyQuaternion(bottle.getWorldQuaternion(new THREE.Quaternion()));
  for (let k = 0; k < n; k++) {
    const i = mistIdx++ % M;
    mPos.set([nozzleW.x, nozzleW.y, nozzleW.z], i * 3);
    const s = .5 + Math.random() * .6;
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

// ---------- scroll-driven story ----------
// The hero section is tall; while it is pinned, scrolling moves `target` from 0 → 1.
const scrolly = document.getElementById('top');
let progress = 0, target = 0;
function readScroll() {
  const r = scrolly.getBoundingClientRect();
  const total = scrolly.offsetHeight - innerHeight;
  target = THREE.MathUtils.clamp(-r.top / total, 0, 1);
}
addEventListener('scroll', readScroll, { passive: true }); readScroll();
function scrollToProgress(p) { window.scrollTo({ top: scrolly.offsetTop + p * (scrolly.offsetHeight - innerHeight), behavior: 'smooth' }); }
const openBtn = document.getElementById('openBtn');
openBtn.onclick = () => scrollToProgress(target < .95 ? 1 : 0);
function toggle() { scrollToProgress(target < .5 ? .62 : 0); }

// captions that fade in/out with scroll
const caps = [...document.querySelectorAll('.cap')].map(el => ({ el, a: +el.dataset.a, b: +el.dataset.b }));
const heroCopy = document.querySelector('.hero-copy'), hint = document.getElementById('hint');
function updateUI(p) {
  caps.forEach(c => {
    const o = THREE.MathUtils.clamp(Math.min((p - c.a) / .05, (c.b - p) / .05), 0, 1);
    c.el.style.opacity = o; c.el.style.transform = `translateY(${(1 - o) * 20}px)`;
  });
  const h = THREE.MathUtils.clamp(1 - p / .08, 0, 1);
  heroCopy.style.opacity = h; heroCopy.style.pointerEvents = h > .3 ? 'auto' : 'none';
  hint.style.opacity = h;
  document.getElementById('bar').style.transform = `scaleX(${p})`;
  openBtn.textContent = '↓ Scroll to Unbox';
}

const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const seg = (p, a, b) => ease(THREE.MathUtils.clamp((p - a) / (b - a), 0, 1));
const lerp = THREE.MathUtils.lerp;

// timeline over the whole scroll: box opens 0→.6, cap comes off .66→.86, spray after .9
function applyAnimation(s) {
  const p = THREE.MathUtils.clamp(s / .6, 0, 1);
  const c = seg(s, .66, .86);
  cap.position.set(lerp(0, .32, seg(s, .74, .86)), CAP_Y + Math.sin(Math.min(c * 1.4, 1) * Math.PI / 2) * .3 - seg(s, .78, .86) * .12, 0);
  cap.rotation.z = -c * .45; cap.rotation.y = c * .6;
  if (s > .99) { /* settled */ }
  applyBox(p);
}
function applyBox(p) {
  // 1) lid lifts straight up, 2) swings to the right and rests on the pedestal
  const up = seg(p, 0, .35), away = seg(p, .3, .65);
  lid.position.set(lerp(0, 1.05, away), lerp(LID_BASE_Y, LID_BASE_Y + .9, up) * (1 - away) + .0 * away, lerp(0, .15, away));
  lid.rotation.z = Math.sin(away * Math.PI) * -.5;
  // 3) bottle rises out of the box, 4) glides to the front-left and lands
  const rise = seg(p, .45, .75), land = seg(p, .72, 1);
  bottle.position.set(lerp(0, -.75, land), lerp(BOTTLE_IN_Y, 1.6, rise) * (1 - land) + .0 * land + Math.sin(land * Math.PI) * .3, lerp(0, .55, land));
  bottle.rotation.y = rise * Math.PI * 2 * (1 - land) + land * .35;
}

// ---------- click on box ----------
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
let downAt = null;
renderer.domElement.addEventListener('pointerdown', e => downAt = [e.clientX, e.clientY]);
renderer.domElement.addEventListener('pointerup', e => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return; // was a drag
  const r = renderer.domElement.getBoundingClientRect();
  mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  if (ray.intersectObject(box, true).length) toggle();
});

// ---------- resize (keep product to the right of the text on desktop) ----------
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  if (w > 800) camera.setViewOffset(w, h, -w * .17, 0, w, h);
  else camera.setViewOffset(w, h, 0, h * .2, w, h);
  camera.fov = w > 800 ? 32 : 58;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---------- loop ----------
const clock = new THREE.Clock();
const tmp = new THREE.Vector3(), baseDist = camera.position.distanceTo(controls.target);
let first = true, mistTimer = 1.8;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
  progress = lerp(progress, target, 1 - Math.exp(-dt * 5)); // smooth follow of scroll
  applyAnimation(progress);
  updateUI(progress);
  // camera glides in toward the bottle as the cap comes off
  const zoom = seg(progress, .6, .9);
  bottle.getWorldPosition(tmp);
  controls.target.set(lerp(0, tmp.x, zoom), lerp(.75, tmp.y + .55, zoom), lerp(0, tmp.z, zoom));
  const dist = lerp(baseDist, baseDist * .5, zoom);
  camera.position.sub(controls.target).setLength(dist).add(controls.target);
  controls.autoRotate = progress < .02;
  if (progress > .9) { mistTimer += dt; if (mistTimer > 2.2) { mistTimer = 0; emitMist(70); } } // a spritz every couple of seconds
  updateMist(dt);
  const a = dustGeo.attributes.position.array;
  for (let i = 0; i < N; i++) { a[i * 3 + 1] += spd[i] * dt; if (a[i * 3 + 1] > 4) a[i * 3 + 1] = 0; }
  dustGeo.attributes.position.needsUpdate = true;
  dust.rotation.y = t * .02;
  controls.update();
  renderer.render(scene, camera);
  if (first) { first = false; const l = document.getElementById('loader'); l.style.opacity = 0; setTimeout(() => l.remove(), 900); }
});
