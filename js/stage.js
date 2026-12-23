// The 3D stage: camera, light, skies, flying pieces and the swipe trail.
import * as THREE from '../vendor/three.min.js';
import { RoomEnvironment } from '../vendor/three.min.js';
import { THEMES } from './themes.js';
import * as W from './worlds.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const $ = i => document.getElementById(i), DOWN = -8.8, HALF = 5;
let renderer, scene, camera, roomEnv, lights, wide = 10, dpr = 1, shadows = true, theme = 'toy-box', keep = [], calm = false;
export const setCalm = c => { calm = c; };

export function init() {
  renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
  renderer.localClippingEnabled = true; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  dpr = Math.min(devicePixelRatio || 1, 2);
  W.useRenderer(renderer); scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(28, 1, 1, 60); camera.position.z = HALF / Math.tan(THREE.MathUtils.degToRad(14));
  roomEnv = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  lights = new THREE.Group(); scene.add(sky, lights, crumbs, specks, streaks); resize(); addEventListener('resize', resize);
}
export function resize() {
  renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); wide = 10 * camera.aspect;
  const k = (camera.position.z + 12) / camera.position.z; sky.scale.setScalar(Math.max(wide * k / 16, 10 * k / 9) * 1.03);
  const t = $('trail'); t.width = innerWidth * dpr; t.height = innerHeight * dpr;
}
export const gameWidth = () => 1000 * innerWidth / innerHeight;
export const toGame = (x, y) => [x / innerHeight * 1000, y / innerHeight * 1000];
const place = (x, y) => V(x / 100 - wide / 2, HALF - y / 100, 0);
export const toScreen = p => [(p.x / wide + .5) * innerWidth, (.5 - p.y / 10) * innerHeight];

// ---------- Themes and skies ----------
export async function setTheme(t, progress) {
  theme = t; W.useTheme(t); await W.loadPool(t, progress);
  clearAll(); lights.clear();
  const lamp = (c, i, x, y, z) => { const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); lights.add(l, l.target); return l; };
  const T = THEMES[t], kind = T.light; scene.environment = null;
  if (T.mat === 'gloss') { scene.environment = roomEnv; scene.environmentIntensity = kind === 'sea' ? .4 : .5; }
  if (kind === 'studio') {
    lights.add(new THREE.HemisphereLight('#ffffff', T.mat === 'paper' ? '#e8b48a' : '#ff9d5c', T.mat === 'paper' ? 1.7 : .9));
    const k = lamp('#fff3dc', T.mat === 'paper' ? 2.5 : 2.1, -6, 9, 11); k.castShadow = shadows; k.shadow.mapSize.set(1024, 1024); k.shadow.radius = 4; k.shadow.bias = -.0008; k.shadow.normalBias = .035;
    Object.assign(k.shadow.camera, { left: -11, right: 11, top: 7, bottom: -7, near: 1, far: 34 });
  } else if (kind === 'space') { lights.add(new THREE.HemisphereLight('#8f9bff', '#8a2f9e', 1.5)); lamp('#ffe9cf', 5.2, -8, 6, 9); lamp('#a04bff', 1.6, 9, -5, -3); }
  else if (kind === 'real') { lights.add(new THREE.AmbientLight('#8fa6d8', .55)); lamp('#fff4e2', 4.6, -9, 5, 8); lamp('#5f86d8', .7, 9, -4, 2); }
  else if (kind === 'sea') { lights.add(new THREE.HemisphereLight('#c8fbff', '#2a4fb0', 1.7)); lamp('#eaffff', 2.6, -2, 11, 8); }
  else if (kind === 'warm') { lights.add(new THREE.HemisphereLight('#fff0d0', '#6a4a9a', 1.7)); lamp('#ffe2ad', 3.4, -6, 7, 9); }
  else { lights.add(new THREE.AmbientLight('#ffffff', 1.1)); lamp('#ffffff', 2.2, -6, 8, 9); }
  specks.material.opacity = t === 'comic-ink' ? .35 : T.baked ? .3 : .55; specks.material.color.set(T.motifs ? '#ffcf5a' : '#ffffff'); specks.userData.up = T.bubbles ? -1 : 1;
  setSky(0, true); warm();
}
const cache = {};
function skyTexture(i) {
  const key = theme + i; if (cache[key]) return cache[key];
  const c = document.createElement('canvas'), w = c.width = 1600, h = c.height = 900, g = c.getContext('2d'), base = THEMES[theme].skies[i], night = i === 3;
  let seed = 7 + i * 31; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mix = (hex, to, k) => '#' + new THREE.Color(hex).lerp(new THREE.Color(to), k).getHexString(), disc = (x, y, s) => { g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); };
  const star = (x, y, s) => { g.beginPath(); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, q = k % 2 ? s * .38 : s; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); };
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  const kind = THEMES[theme].sky;
  if (kind === 'discs') {
    [.62, .47, .33].forEach((s, k) => { g.fillStyle = mix(base, '#ffffff', (night ? .05 : .11) * (k + 1)); disc(w * .5, h * .5, h * s); });
    g.fillStyle = mix(base, '#ffffff', night ? .55 : .5); for (let k = 0; k < 34; k++) star(r() * w, r() * h, lerp(4, night ? 15 : 10, r()));
  } else if (kind === 'dots') {
    g.fillStyle = mix(base, '#ffffff', .27);
    for (let y = 0, k = 0; y < h + 20; y += 17, k++) for (let x = (k % 2) * 10; x < w + 20; x += 20) { const s = clamp(10.4 - Math.hypot(x - w * .5, (y - h * .5) * 1.2) / 58, 0, 9.2); if (s > .5) disc(x, y, s); }
    if (night) { g.fillStyle = '#fff'; for (let k = 0; k < 30; k++) star(r() * w, r() * h, lerp(5, 14, r())); }
  } else if (kind === 'hills') {        // layers of cut paper, each with its own shadow
    g.fillStyle = mix(base, '#fffaf0', .45); g.shadowColor = 'rgba(50,20,20,.35)'; g.shadowBlur = 22; g.shadowOffsetY = 8; disc(w * .74, h * .27, 92);
    for (let k = 0; k < 5; k++) { const x = r() * w, y = 80 + r() * h * .4; g.fillStyle = mix(base, '#fffaf0', .72); g.beginPath(); for (const [a, b, s] of [[0, 0, 44], [48, 8, 34], [-48, 10, 32], [90, 18, 20]]) { g.moveTo(x + a + s, y + b); g.arc(x + a, y + b, s, 0, 7); } g.fill(); }
    g.shadowOffsetY = -7; for (let k = 0; k < 5; k++) { g.fillStyle = mix(base, k % 2 ? '#fffaf0' : '#3a2030', k % 2 ? .22 : .1 + k * .035); const y = h * (.56 + k * .1), a = 26 + r() * 26, f = 150 + r() * 160, o = r() * 9; g.beginPath(); g.moveTo(-40, h + 60); for (let x = -40; x <= w + 40; x += 20) g.lineTo(x, y + Math.sin(x / f + o) * a + Math.sin(x / f * 2.3 + o) * a * .35); g.lineTo(w + 40, h + 60); g.fill(); }
    g.shadowColor = 'transparent'; for (let k = 0; k < 9000; k++) { g.fillStyle = k % 2 ? 'rgba(255,255,255,.07)' : 'rgba(60,30,20,.05)'; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r()); }
  } else if (kind === 'water') {        // light from above, and bubbles
    const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, mix(base, '#d8fff4', .42)); q.addColorStop(.5, base); q.addColorStop(1, mix(base, '#04123a', .62)); g.fillStyle = q; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 9; k++) { const x = r() * w, a = 40 + r() * 110, l = g.createLinearGradient(0, 0, 0, h * .85); l.addColorStop(0, 'rgba(235,255,250,.17)'); l.addColorStop(1, 'rgba(235,255,250,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + a, 0); g.lineTo(x + a * 2.2 - 170, h); g.lineTo(x - 210, h); g.fill(); }
    g.fillStyle = mix(base, '#04123a', .7); for (let x = -20; x < w + 40; x += 46) { const t = 40 + r() * 120, b = 12 + r() * 14; g.beginPath(); g.moveTo(x, h); g.bezierCurveTo(x - 30, h - t * .5, x + 34, h - t * .7, x + (r() - .5) * 40, h - t); g.bezierCurveTo(x + 40 + b, h - t * .6, x - 10 + b, h - t * .4, x + b * 1.6, h); g.fill(); }
    for (let k = 0; k < 70; k++) { const x = r() * w, y = r() * h, s = 2 + r() ** 3 * 22; g.strokeStyle = 'rgba(235,255,255,.34)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, s, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,255,255,.4)'; disc(x - s * .35, y - s * .35, s * .18); }
  } else if (kind === 'gingham') {      // tablecloth check with scattered sprinkles
    g.fillStyle = mix(base, '#ffffff', .2); g.globalAlpha = .62; for (let x = 0; x < w; x += 100) g.fillRect(x, 0, 50, h); for (let y = 0; y < h; y += 100) g.fillRect(0, y, w, 50); g.globalAlpha = 1; g.lineCap = 'round'; g.lineWidth = 7;
    for (let k = 0; k < 90; k++) { const x = r() * w, y = r() * h, a = r() * 6; g.strokeStyle = ['#ffffff', mix(base, '#e0284f', .45), mix(base, '#fff3b0', .8), mix(base, '#5f62d8', .35)][k % 4]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 15, y + Math.sin(a) * 15); g.stroke(); }
  } else if (kind === 'batik') {        // cloud and petal motifs, faint enough to play over
    const line = mix(base, '#f1dfb8', .1), soft = mix(base, '#f1dfb8', .035), s = 128; g.lineWidth = 2.5;
    for (let y = -s; y < h + s; y += s) for (let x = -s; x < w + s; x += s) { g.save(); g.translate(x + s / 2, y + s / 2); for (let k = 0; k < 4; k++) { g.save(); g.rotate(Math.PI / 4 + k * Math.PI / 2); g.fillStyle = soft; g.strokeStyle = line; g.beginPath(); g.ellipse(s * .355, 0, s * .29, s * .13, 0, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.ellipse(s * .355, 0, s * .15, s * .035, 0, 0, 7); g.stroke(); g.restore(); } g.fillStyle = mix(base, '#ffcf5a', .4); disc(0, 0, 5); g.restore(); }
    const v = g.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, h * .9); v.addColorStop(0, base + 'e0'); v.addColorStop(1, base + '00'); g.fillStyle = v; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 90; k++) { g.fillStyle = k % 3 ? '#ffcf5a' : '#fff3d6'; g.globalAlpha = .35 + r() * .6; star(r() * w, r() * h, 2 + r() ** 2 * 11); } g.globalAlpha = 1;
  } else if (kind === 'milky') {        // a real night sky: dark, sharp stars and a dusty band
    const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, mix(base, '#1c2a4a', .5)); q.addColorStop(.5, base); q.addColorStop(1, mix(base, '#000000', .45)); g.fillStyle = q; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 260; k++) { const u = r(), x = u * w, d = (r() + r() + r() - 1.5) * 190, y = h * (.95 - .85 * u) + d, s = 40 + r() * 130, a = g.createRadialGradient(x, y, 0, x, y, s), c = ['150,160,205', '205,170,140', '120,110,170'][k % 3]; a.addColorStop(0, `rgba(${c},${.035 * (1 - Math.abs(d) / 320)})`); a.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = a; g.fillRect(x - s, y - s, s * 2, s * 2); }
    for (let k = 0; k < 2600; k++) { const u = r(), band = k % 2, x = u * w, y = band ? h * (.95 - .85 * u) + (r() + r() + r() - 1.5) * 210 : r() * h; g.globalAlpha = .15 + r() ** 2 * .85; g.fillStyle = ['#ffffff', '#cfdcff', '#ffe6c8', '#ffd2b0'][k % 4]; disc(x, y, r() ** 9 * 2.1 + .45); }
  } else {
    const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, mix(base, '#4a5cff', .18)); q.addColorStop(.6, mix(base, '#000014', .35)); q.addColorStop(1, mix(base, '#c03a9a', .22)); g.fillStyle = q; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter'; const tint = new THREE.Color(base).lerp(new THREE.Color('#8a6bff'), .4), rgb = [tint.r, tint.g, tint.b].map(v => Math.round(Math.sqrt(v) * 255)).join();
    for (let k = 0; k < 60; k++) { const u = r(), x = u * w, y = h * (.85 - .7 * u) + (r() - .5) * 340, s = 90 + r() * 210, a = g.createRadialGradient(x, y, 0, x, y, s); a.addColorStop(0, `rgba(${rgb},.09)`); a.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = a; g.fillRect(x - s, y - s, s * 2, s * 2); }
    for (let k = 0; k < 700; k++) { g.globalAlpha = .25 + r() * .75; g.fillStyle = ['#fff', '#cfe0ff', '#ffe3c0'][k % 3]; disc(r() * w, r() * h, r() ** 6 * 2.6 + .6); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (cache[key] = t);
}
const sky = new THREE.Mesh(new THREE.PlaneGeometry(16, 9), new THREE.ShaderMaterial({ depthWrite: false, depthTest: false,
  uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 }, lens: { value: new THREE.Vector4(0, 0, 0, 0) }, dim: { value: 0 }, fast: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform sampler2D a,b;uniform float k,dim,fast;uniform vec4 lens;varying vec2 u;void main(){vec2 s=vec2(1.7778,1.),d=(u-lens.xy)*s;float r2=max(dot(d,d),1e-5);vec2 v=lens.z>0.?lens.xy+d*(1.-min(lens.z*lens.z/r2,2.4)*(1.-smoothstep(.12,.34,sqrt(r2))))/s:u;' +
    'if(fast>0.){vec2 q=(v-.5)*s;v=.5+q*(1.-.16*fast*dot(q,q))/s;}vec3 c=mix(texture2D(a,v).rgb,texture2D(b,v).rgb,k);if(fast>0.){float e=length((u-.5)*s);c*=mix(vec3(1.),mix(vec3(.75,1.,1.75),vec3(1.65,.62,.55),smoothstep(.25,.95,e)),fast);}c*=1.-.93*dim;gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' }));
sky.position.z = -12; sky.renderOrder = -10;
export function setSky(i, now = false) {   // fades from the current sky to the next one
  const u = sky.material.uniforms, t = skyTexture(i); u.a.value = now ? t : u.b.value; u.b.value = t; u.k.value = now ? 1 : 0;
}

// ---------- Crumbs and drifting specks ----------
const CR = 150, crumbs = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: .6 }), CR);
crumbs.frustumCulled = false; crumbs.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CR * 3), 3);
const bits = Array.from({ length: CR }, () => ({ life: 0, p: V(), v: V(), a: 0, s: 0 })); let nextBit = 0; const tint = new THREE.Color();
function burst(p, r, dir, colors, n = 26) {
  for (let i = 0; i < (calm ? 8 : n); i++) {
    const k = nextBit++ % CR, o = bits[k], along = (Math.random() * 2 - 1) * r; o.life = .8 + Math.random() * .7;
    o.p.copy(p).add(V(dir.y * along, -dir.x * along, .4)); o.v.copy(dir).multiplyScalar((Math.random() < .5 ? -1 : 1) * lerp(.6, 4, Math.random())).add(V((Math.random() - .5) * 2, Math.random() * 3, Math.random() * 2));
    o.s = r * lerp(.02, .085, Math.random()); o.a = Math.random() * 6; crumbs.setColorAt(k, tint.set(colors[i % colors.length]));
  }
  crumbs.instanceColor.needsUpdate = true;
}
const SP = 70, specks = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: '#fff', size: .07, transparent: true, opacity: .55, depthWrite: false }));
specks.geometry.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: SP * 3 }, (_, i) => (i % 3 === 0 ? (Math.random() - .5) * 26 : i % 3 === 1 ? (Math.random() - .5) * 13 : -2 - Math.random() * 6)), 3)); specks.frustumCulled = false;
export let drift = { speed: .3 };

// ---------- Bodies in play ----------
const views = new Map(); let pieces = [], suns = [], loose = [];
const bridges = new Map(); let event = null, bossView = null, dark = 0, flung = [], cuts = [];
export function spawn(k) {
  const v = k.sun ? W.sun() : k.ship ? W.ship(k.ship) : k.power ? W.power(k.power) : W.planet(k.boss ? k.look : k.kind, { gold: k.gold, angle: -k.a, boss: k.boss }); v.size = k.r / 100;
  v.root.position.copy(place(k.x, k.y)); v.root.scale.setScalar(v.size); scene.add(v.root); views.set(k.id, v);
  if (k.boss) bossView = v;
  if (k.hidden) { v.peek = 0; if (k.kind === 'rogue') { v.root.children.forEach(c => { c.visible = false; }); v.ghost = W.ghost(); v.root.add(v.ghost.root); } else v.band.visible = false; }
  if (k.probe) { v.probe = W.probe(); v.root.add(v.probe.root); }
  if (k.link && !k.sun && !bridges.has(k.link)) { const b = W.bridge(); scene.add(b.root); bridges.set(k.link, b); }
}
export function drop(k) { const v = views.get(k.id); v?.ghost?.dispose(); v?.probe?.dispose(); v?.dispose(); views.delete(k.id); if (k.boss) bossView = null; }
export const peek = k => { const v = views.get(k.id); if (!v) return; if (v.ghost) { v.ghost.dispose(); v.ghost = null; v.root.children.forEach(c => { c.visible = true; }); } v.band.visible = true; };
export function openScene(d) {
  closeScene(); const v = event = { d, t: 0, ...{ hole: W.hole, pulsar: W.pulsar, wormhole: W.wormhole, eclipse: W.eclipse }[d.type]() }; v.root.position.z = d.type === 'pulsar' ? -.9 : -1.8; scene.add(v.root);
}
export function closeScene() { event?.dispose(); event = null; sky.material.uniforms.lens.value.z = 0; }
function sceneStep(dt) {
  const v = event, u = sky.material.uniforms; dark += ((v?.d.type === 'eclipse' && v.d.t < v.d.life - 1 ? 1 : 0) - dark) * Math.min(1, dt * 2.6); if (dark < .004) dark = 0;
  u.dim.value = dark; lights.children.forEach(l => { if (l.isLight) { l.userData.full ??= l.intensity; l.intensity = l.userData.full * (1 - .93 * dark); } }); scene.environmentIntensity = (THEMES[theme].light === 'sea' ? .4 : .5) * (1 - .9 * dark);
  if (!v) return;
  v.t += dt; const d = v.d, k = clamp(Math.min(v.t * 1.8, (d.life - d.t) * 1.8), 0, 1), e = 1 - (1 - k) ** 3, r = d.r / 100; v.step(dt, k);
  if (d.type === 'wormhole') { v.mouths[0].position.copy(place(d.x, d.y)); v.mouths[1].position.copy(place(d.x2, d.y2)); v.mouths.forEach(o => o.scale.setScalar(Math.max(.001, r * 3.4 * e))); return; }
  v.root.position.copy(place(d.x, d.type === 'eclipse' ? 210 : d.y)).setZ(d.type === 'pulsar' ? -.9 : -1.8);
  if (d.type === 'pulsar') { v.root.scale.setScalar(Math.max(.001, r * e)); v.reach(1500 / d.r, .1); v.beams.rotation.z = -d.a; v.beams.visible = d.t > .5; }
  else v.root.scale.setScalar(Math.max(.001, (d.type === 'eclipse' ? .85 : r) * e));
  if (d.type === 'hole') { const z = (camera.position.z + 12) / (camera.position.z + 1.8), p = v.root.position, S = sky.scale.x; u.lens.value.set(.5 + p.x * z / 16 / S, .5 + p.y * z / 9 / S, r * z * 2 * e / 9 / S, 0); }
}
const WARP = new THREE.Matrix4(), ROT = new THREE.Matrix4();
function stretch(v, k) {               // tides pull a planet long and thin, pointing at the hole
  const h = event?.d, n = k.near || 0; if (!h || h.type !== 'hole' || n < .25) { if (v.bent) { v.bent = false; v.root.matrixAutoUpdate = true; } return; }
  const f = (n - .25) / .75, a = Math.atan2(-(h.y - k.y), h.x - k.x), long = 1 + f * f * 1.7, thin = 1 / Math.sqrt(long); v.bent = true; v.root.matrixAutoUpdate = false;
  v.root.matrix.makeTranslation(v.root.position.x, v.root.position.y, 0).multiply(ROT.makeRotationZ(a)).multiply(WARP.makeScale(v.size * long, v.size * thin, v.size * thin)).multiply(ROT.makeRotationZ(-a)); v.root.matrixWorldNeedsUpdate = true;
}
export function follow(rocks, dt) {
  const linked = new Set();
  for (const k of rocks) {
    const v = views.get(k.id); if (!v) continue; v.root.position.copy(place(k.x, k.y)); v.turn(-k.a); v.spin.rotation.y += dt * (k.sun ? 1.2 : k.boss ? .25 : k.power ? 1.6 : .7);
    if (k.hover) { v.size = k.r / 100 * (1 + Math.sin(time * (6 + k.swell * 26)) * .03 * k.swell); v.root.scale.setScalar(v.size); }
    if (k.ship) { v.root.rotation.z = k.ship === 'rescue' ? 0 : clamp(((v.px ?? k.x) - k.x) * .004, -.4, .4); v.px = k.x; v.spin.rotation.set(.18, k.ship === 'rescue' ? (k.vx > 0 ? -.35 : Math.PI + .35) : time * .6, 0); if (v.ray) { v.ray.visible = !!k.holding; if (k.holding) { const l = (k.target.y - k.y) / k.r; v.ray.scale.set(k.target.r / k.r * 1.7, l, 1); v.ray.position.y = -l / 2 - .2; v.ray.material.uniforms.t.value += dt; } } }
    if (v.probe) { const a = time * 2.6 + k.id; v.probe.root.position.set(Math.cos(a) * 1.75, Math.sin(a * 1) * .5, Math.sin(a) * 1.5); v.probe.root.rotation.y = -a; }
    if (v.shine) v.shine(dark * .9); stretch(v, k);
    if (k.boss) { v.rings.forEach((_, i) => v.turnRing(i, -k.rings[i].a, k.step, time)); const h = v.hurt = Math.max(0, (v.hurt || 0) - dt * 2.4); v.root.scale.setScalar(v.size * (1 + Math.sin(h * 14) * h * .07)); }
    if (v.peek !== undefined && v.band.visible && v.peek < 1) { v.peek = Math.min(1, v.peek + dt * 5); v.band.scale.setScalar(.4 + .6 * v.peek); }
    if (k.link) linked.add(k.link);
  }
  for (const [l, b] of bridges) { if (!linked.has(l) || rocks.filter(k => k.link === l).length < 2) { b.dispose(); bridges.delete(l); continue; } b.root.position.copy(place(l.x, l.y)); b.root.rotation.z = -l.a; b.root.scale.set(l.d / 100 * .95, l.d / 100 * 1.1, l.d / 100 * 1.1); }
}
export function split(k, angle, grade, fast = false) {
  const v = views.get(k.id); if (!v) return V(); views.delete(k.id); if (v.bent) { v.root.matrixAutoUpdate = true; v.root.updateMatrixWorld(true); }
  if (v.ghost) { v.ghost.dispose(); v.ghost = null; v.root.children.forEach(c => { c.visible = true; }); }
  if (v.probe) { if (grade !== 'rough') { const w = v.probe; w.root.position.multiplyScalar(v.size).add(v.root.position); w.root.scale.multiplyScalar(v.size); scene.add(w.root); flung.push({ o: w, v: V(w.root.position.x > v.root.position.x ? 9 : -9, 6, 3), t: 0 }); } else v.probe.dispose(); v.probe = null; }
  while (pieces.length > 26) pieces.shift().dispose(); if (k.boss) bossView = null;
  const a = -angle, p = v.root.position.clone(), r = v.size, vel = V(k.vx / 100, -k.vy / 100, 0);
  for (const h of v.open(a)) { h.outer.position.copy(p).addScaledVector(h.n, r * .06); h.outer.scale.setScalar(r); scene.add(h.outer); pieces.push({ ...h, r, t: 0, v: vel.clone().multiplyScalar(.45).addScaledVector(h.n, k.boss ? 2.2 : fast ? 5.2 : grade === 'rough' ? 1.7 : 2.7).add(V(0, k.boss ? 3.4 : 1.6, 0)), roll: (Math.random() - .5) * (fast ? 3 : .9), g: fast ? 2 : 1 }); }
  loose.push({ o: v.band, t: 0, r, p, vel, clean: grade !== 'rough', host: v }); v.spin.visible = false; v.root.children.forEach((c, i) => { if (i && c !== v.rings?.[2].g) c.visible = false; }); if (v.rings) { v.rings[2].g.visible = v.rings[2].live.visible = true; v.rings[2].idle.visible = false; }
  burst(p, r, V(-Math.sin(a), Math.cos(a), 0), [...v.parts.layers, ...v.parts.colors.slice(0, 3)], k.boss || k.hover ? 70 : fast ? 14 : grade === 'perfect' ? 34 : 22);
  if (fast) slash(p, a, r * 6.5, .09 * r);
  return p;
}
// ---------- Blade flashes, explosions and Lightspeed streaks ----------
const bladeGeo = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, 0, -.5, 0, .5, 0, 0, -.5, 0, 0, .5, 0, 0, 0, .5, 0], 3)); return g; })();
export function slash(p, a, len, wide = .1, life = .16) { const o = new THREE.Mesh(bladeGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthTest: false, depthWrite: false })); o.renderOrder = 9; o.position.copy(p).setZ(1.5); o.rotation.z = a; scene.add(o); cuts.push({ o, len, wide, life, t: 0 }); }
export const skySlash = a => slash(V(0, 0, 0), a, wide * 2.6, .34, .5);
const waves = [], waveGeo = new THREE.RingGeometry(.86, 1, 72);
export function boom(k) {              // a supernova: flash, two shells and a lot of star stuff
  const p = place(k.x, k.y), v = views.get(k.id); burst(p, 1.4, V(0, 1, 0), ['#ffc04a', '#ffe88a', '#6fc4ff', '#ff4a1f', '#a8ecb8'], 60); burst(p, 1.4, V(1, 0, 0), ['#ffffff', '#ffae3f', '#8f86ff'], 50); drop(k); if (v) v.gone = true;
  for (const [c, d] of [['#ffffff', 0], ['#ffb34a', .1], ['#7fc8ff', .22]]) { const o = new THREE.Mesh(waveGeo, new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, side: THREE.DoubleSide })); o.position.copy(p).setZ(.6); o.scale.setScalar(.001); scene.add(o); waves.push({ o, t: -d }); }
}
export function shipHit(k, bad) { const v = views.get(k.id); if (!v) return V(); const p = v.root.position.clone(); burst(p, v.size * 1.5, V(0, 1, 0), bad ? ['#ffffff', '#2fc46f', '#7fdcff'] : ['#f0a52e', '#4a4458', '#ffe27a'], 34); views.delete(k.id); flung.push({ o: v, v: V((Math.random() - .5) * 6, 4, 2), t: 0, spin: 7 }); return p; }
export const at = k => place(k.x, k.y);
let hurry = 0; export const setSpeed = v => { hurry = v; };
const SK = 110, streaks = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .75, depthWrite: false }), SK); streaks.frustumCulled = false; streaks.visible = false;
const rays = Array.from({ length: SK }, () => ({ a: Math.random() * 6.283, r: Math.random() * 11, v: .5 + Math.random() }));
function rush(dt) {
  const u = sky.material.uniforms.fast; u.value += (hurry - u.value) * Math.min(1, dt * 4); if (u.value < .004) u.value = 0; streaks.visible = u.value > 0 && !calm; if (!streaks.visible) return; const q = u.value;
  rays.forEach((s, i) => { s.r += dt * s.v * (1 + s.r * .5) * (2 + 22 * q * q); if (s.r > 12) { s.r = .8 + Math.random() * 2; s.a = Math.random() * 6.283; } const l = .06 + s.r * .4 * q * q; streaks.setMatrixAt(i, M.compose(S.set(Math.cos(s.a) * (s.r + l / 2), Math.sin(s.a) * (s.r + l / 2), -4), Q.setFromAxisAngle(AX, s.a), G3.set(l, .018 + .022 * s.r / 6, 1))); }); streaks.instanceMatrix.needsUpdate = true;
}
const AX = V(0, 0, 1), G3 = V();
export function bossRing(k, angle) { const v = views.get(k.id); if (!v) return V(); v.hurt = 1; const a = -angle; burst(v.root.position, v.size * 1.5, V(-Math.sin(a), Math.cos(a), 0), [THEMES[theme].bright, THEMES[theme].ring, '#ffffff'], 40); return v.root.position.clone().add(V(0, v.size * .9, 0)); }
export function catchPower(k) { const v = views.get(k.id); if (!v) return V(); const p = v.root.position.clone(); burst(p, v.size * 1.4, V(0, 1, 0), [W.POWER[k.power], '#ffffff'], 26); drop(k); return p; }
export function nova(k) { const v = views.get(k.id); if (!v) return V(); views.delete(k.id); suns.push({ v, t: 0 }); burst(v.root.position, v.size * 1.6, V(0, 1, 0), ['#ffe27a', '#ff8a2a', '#ff4b2e'], 44); return v.root.position.clone(); }
let shake = 0; export const quake = s => { if (!calm) shake = Math.max(shake, s); };

// A find drifts to the middle, turns once and shrinks away.
let prize = null;
export function showFind(name, from) { if (prize) endPrize(); const o = W.find(name); o.position.copy(from); scene.add(o); prize = { o, t: 0, from: from.clone() }; }
function endPrize() { prize.o.traverse(m => m.material?.dispose()); prize.o.removeFromParent(); prize = null; }

export function clearAll() {
  for (const v of views.values()) { v.ghost?.dispose(); v.probe?.dispose(); v.dispose(); } views.clear(); pieces.forEach(p => p.dispose()); pieces = []; suns.forEach(s => s.v.dispose()); suns = []; loose.forEach(l => l.host.dispose()); loose = [];
  bridges.forEach(b => b.dispose()); bridges.clear(); closeScene(); bossView = null; dark = 0; hurry = 0; sky.material.uniforms.fast.value = 0; flung.forEach(f => f.o.dispose()); flung = []; cuts.forEach(c => { c.o.material.dispose(); c.o.removeFromParent(); }); cuts = []; waves.splice(0).forEach(w => { w.o.material.dispose(); w.o.removeFromParent(); });
  if (prize) endPrize(); bits.forEach(b => (b.life = 0)); heroOff();
}

// ---------- Menu planets: they split themselves, or you can ---------- 
let heroes = null;
const HERO_KINDS = ['meadow', 'isles', 'frost', 'gas', 'candy', 'shy'];
function heroSpots() {
  const a = innerWidth / innerHeight;
  if (a > 1) return [{ x: .7, y: .5, r: .2 }, { x: .93, y: .2, r: .07 }, { x: .46, y: .82, r: .06 }].slice(0, innerHeight < 500 ? 2 : 3);
  return a > .52 && innerHeight < 700 ? [{ x: .5, y: .295, r: .066 }] : [{ x: .5, y: .335, r: Math.min(.118, .22 * a) }];
}
export function heroOn() { heroOff(); heroTurn = 0; heroes = heroSpots().map((_, i) => newHero(i, i ? i : 0)); heroWait = 1.1; }
export function heroOff() { if (heroes) heroes.forEach(h => { h.v.dispose(); h.halves?.forEach(q => q.dispose()); }); heroes = null; }
let heroWait = 1, heroTurn = 0;
function newHero(i, kind = (heroTurn++ % HERO_KINDS.length)) {
  const v = W.planet(HERO_KINDS[kind], { angle: [-.32, .5, .3][i] }); scene.add(v.root); return { v, i, t: 0, cut: 0 };
}
function cutHero(h, a) { h.halves = h.v.open(a); h.v.spin.visible = false; h.v.root.children.forEach((c, i) => { if (i) c.visible = false; }); h.halves.forEach(q => scene.add(q.outer)); h.cut = 0; burst(h.v.root.position, h.v.size, V(-Math.sin(a), Math.cos(a), 0), [...h.v.parts.layers, ...h.v.parts.colors.slice(0, 2)], 34); onHero(); }
let onHero = () => {}; export const whenHeroCut = f => { onHero = f; };
export function sliceHero(a, b) {      // a, b in screen pixels
  if (!heroes) return; const A = V((a.x / innerWidth - .5) * wide, (.5 - a.y / innerHeight) * 10), B = V((b.x / innerWidth - .5) * wide, (.5 - b.y / innerHeight) * 10), d = B.clone().sub(A), L = d.lengthSq(); if (L < 1e-5) return;
  for (const h of heroes) { if (h.halves) continue; const f = h.v.root.position.clone().sub(A), u = clamp(f.dot(d) / L, 0, 1); if (f.addScaledVector(d, -u).length() < h.v.size * .7 && Math.sqrt(L) > .12) { cutHero(h, Math.atan2(d.y, d.x)); heroWait = 4; } }
}
function heroStep(dt, time) {
  const spots = heroSpots(); if (spots.length !== heroes.length) return heroOn();
  if ((heroWait -= dt) < 0) { heroWait = 6.2; const h = heroes[0]; if (!h.halves) { const q = toScreen(h.v.root.position), c = Math.cos(h.v.angle), s = Math.sin(h.v.angle), R = h.v.size / 10 * innerHeight, now = performance.now(); trail.length = 0; if (!calm) for (let k = -1.9; k <= 1.9; k += .2) trail.push({ x: q[0] + c * k * R, y: q[1] - s * k * R, t: now + (k + 1.9) * 40 }); cutHero(h, h.v.angle); } }
  heroes.forEach((h, i) => {
    const s = spots[i]; h.t += dt; const rise = calm ? 0 : Math.max(0, 1 - h.t * 1.3), R = h.v.size = s.r * 10;
    h.v.root.position.set((s.x - .5) * wide, (.5 - s.y) * 10 - rise * rise * 10 + (calm ? 0 : Math.sin(time * .9 + i * 2) * .09), i ? -2 : 0); h.v.root.scale.setScalar(R); if (!calm) h.v.spin.rotation.y += dt * .22;
    if (!h.halves) return; h.cut += dt;
    const x = clamp(h.cut * 1.1, 0, 1), o = 1 - Math.exp(-8 * x) * Math.cos(x * 7), away = calm ? 0 : Math.max(0, h.cut - 4.4), k = clamp(h.cut * 1.4, 0, 1);
    for (const q of h.halves) { q.outer.position.copy(h.v.root.position).addScaledVector(q.n, o * .7 * R).add(V(0, -away * away * 9, 0)); q.outer.quaternion.setFromAxisAngle(q.axis, o * 1.02 + Math.sin(time * .8 + q.side) * .05 + away * q.side); q.outer.scale.setScalar(R * (1 - .24 * clamp(o, 0, 1))); q.clip(); }
    h.v.band.scale.setScalar(1 + k * .9); fade(h.v.band, 1 - k);
    if (away > .9 || (calm && h.cut > 5)) { h.v.dispose(); h.halves.forEach(q => q.dispose()); heroes[i] = newHero(i); }
  });
}
const fade = (o, k) => { o.visible = k > .01; o.traverse(m => { if (m.material) m.material.opacity = k; }); };

// ---------- Swipe trail ----------
export const trail = []; let trailStyle = 'classic'; export const useTrail = t => { trailStyle = t; };
const FLAKES = { bubbles: ['#ffffff', '#bff4ff', '#e6dcff'], petals: ['#ff9cc4', '#ffc7dc', '#ff7fae'], fire: ['#ffd23a', '#ff8a1f', '#ff4b1f'], stars: ['#ffffff', '#ffe27a', '#bfe8ff'] }; let flakes = [], lastFlake = 0;
function ribbon(c, pts, style) {
  const n = pts.length; c.lineCap = 'round';
  const layers = style === 'rainbow' ? [[19, '#ffffff'], [13, null]] : style === 'fire' ? [[24, 'rgba(255,75,31,.55)'], [15, '#ff9a1f'], [7, '#fff0a0']] : style === 'bubbles' ? [[14, 'rgba(190,244,255,.5)'], [4, '#ffffff']] : style === 'petals' ? [[13, '#ff9cc4'], [5, '#ffffff']] : style === 'stars' ? [[20, 'rgba(255,226,122,.35)'], [5, '#ffffff']] : THEMES[theme].trail;
  for (const [w, s] of layers) for (let i = 1; i < n; i++) { c.strokeStyle = s || `hsl(${i / n * 300} 95% 60%)`; c.lineWidth = w * i / n; c.beginPath(); c.moveTo(pts[i - 1].x, pts[i - 1].y); c.lineTo(pts[i].x, pts[i].y); c.stroke(); }
}
function flake(c, f, style) {
  const k = Math.min(1, f.life * 2.4), s = f.s * k; c.fillStyle = c.strokeStyle = f.c; c.save(); c.translate(f.x, f.y); c.rotate(f.a); c.beginPath();
  if (style === 'bubbles') { c.lineWidth = 2; c.arc(0, 0, s, 0, 7); c.stroke(); } else if (style === 'petals') { c.ellipse(0, 0, s, s * .5, 0, 0, 7); c.fill(); } else if (style === 'stars') { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, r = i % 2 ? s * .35 : s * 1.2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); } else { c.arc(0, 0, s * .8, 0, 7); c.fill(); }
  c.restore();
}
const newFlake = (p, style) => ({ x: p.x + (Math.random() - .5) * 18, y: p.y + (Math.random() - .5) * 18, vx: (Math.random() - .5) * 60, vy: style === 'bubbles' || style === 'fire' ? -40 - Math.random() * 70 : 30 + Math.random() * 60, s: 4 + Math.random() * 7, a: Math.random() * 6, life: .5 + Math.random() * .5, c: FLAKES[style][Math.floor(Math.random() * 3)] });
function drawTrail(now, dt = .016) {
  const c = $('trail').getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, innerWidth, innerHeight);
  while (trail.length && now - trail[0].t > 170) trail.shift();
  if (FLAKES[trailStyle] && !calm && trail.length && now - lastFlake > 14 && now - trail[trail.length - 1].t < 40) { lastFlake = now; flakes.push(newFlake(trail[trail.length - 1], trailStyle), newFlake(trail[trail.length >> 1], trailStyle)); if (flakes.length > 90) flakes.splice(0, 10); }
  if (trail.length > 1) ribbon(c, trail, trailStyle);
  flakes = flakes.filter(f => { f.life -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += dt * 3; if (f.life <= 0) return false; flake(c, f, trailStyle); return true; });
}
export function sampleTrail(canvas, style) {  // a still picture of a trail for the Styles panel
  const c = canvas.getContext('2d'), w = canvas.width, h = canvas.height, pts = Array.from({ length: 34 }, (_, i) => ({ x: w * (.1 + .8 * i / 33), y: h * (.62 - .28 * Math.sin(i / 33 * 3.6 - .3)) })); c.clearRect(0, 0, w, h); ribbon(c, pts, style);
  if (FLAKES[style]) for (let i = 0; i < 12; i++) flake(c, { ...newFlake(pts[6 + i * 2], style), life: 1 }, style);
}

// ---------- Every frame ----------
let time = 0; const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = V();
export function step(dt, real = dt) {
  time += dt;
  if (heroes) heroStep(dt, time);
  sceneStep(dt); rush(dt);
  cuts = cuts.filter(c => { c.t += real; const k = c.t / c.life; if (k >= 1) { c.o.material.dispose(); c.o.removeFromParent(); return false; } c.o.scale.set(c.len * Math.min(1, k * 4), c.wide * (1 - k), 1); return true; });
  for (let i = waves.length - 1; i >= 0; i--) { const w = waves[i]; w.t += dt; const k = clamp(w.t / 1.1, 0, 1); w.o.scale.setScalar(Math.max(.001, 13 * (1 - (1 - k) ** 2))); w.o.material.opacity = (1 - k) * .85; if (k >= 1) { w.o.material.dispose(); w.o.removeFromParent(); waves.splice(i, 1); } }
  flung = flung.filter(f => { f.t += dt; f.o.root.position.addScaledVector(f.v, dt); f.o.root.rotation.z += dt * (f.spin || 3); if (f.spin) f.v.y -= 9 * dt; if (f.t < 2) return true; f.o.dispose(); return false; });
  pieces = pieces.filter(p => {
    p.t += dt; p.v.y += DOWN * dt * (p.g || 1); p.outer.position.addScaledVector(p.v, dt); const o = 1 - Math.exp(-9 * p.t);
    p.outer.quaternion.setFromAxisAngle(p.axis, o * 1.05); p.outer.quaternion.premultiply(Q.setFromAxisAngle(S.set(0, 0, 1), p.roll * p.t)); p.clip();
    if (p.outer.position.y > -HALF - p.r * 1.6) return true; p.dispose(); return false;
  });
  loose = loose.filter(l => { l.t += dt; const k = clamp(l.t * 2.2, 0, 1); l.host.root.position.addScaledVector(l.vel, dt * .4).y -= l.clean ? 0 : k * dt * 6; l.o.scale.setScalar(l.clean ? 1 + k * 1.1 : 1 - k * .25); fade(l.o, 1 - k); if (k < 1) return true; l.host.dispose(); return false; });
  suns = suns.filter(s => { s.t += dt; const k = s.t; s.v.root.scale.setScalar(Math.max(.001, s.v.size * (k < .14 ? 1 + k * 11 : 2.6 - (k - .14) * 9))); if (k < .42) return true; s.v.dispose(); return false; });
  if (prize) { const p = prize; p.t += real; const a = clamp(p.t * 1.8, 0, 1), e = 1 - (1 - a) ** 3, out = clamp((p.t - 1.6) * 3, 0, 1); p.o.position.lerpVectors(p.from, S.set(0, 2.3, 3), e); p.o.scale.setScalar(Math.max(.001, lerp(.2, .78, e) * (1 - out) * (1 + (1 - a) * .3))); p.o.rotation.set(.16, -.5 + p.t * (calm ? .3 : 1.7), 0); if (out >= 1) endPrize(); }
  bits.forEach((o, i) => { if (o.life > 0) { o.life -= dt; o.v.y -= 7 * dt; o.p.addScaledVector(o.v, dt); } const s = o.life > 0 ? o.s * Math.min(1, o.life * 2.5) : 0; crumbs.setMatrixAt(i, M.compose(o.p, Q.setFromEuler(E.set(o.a + o.life * 5, o.a, 0)), S.set(s, s, s))); }); crumbs.instanceMatrix.needsUpdate = true;
  if (!calm) { const p = specks.geometry.attributes.position; for (let i = 0; i < SP; i++) { let y = p.getY(i) - dt * drift.speed * (1 + (i % 5) * .3) * (specks.userData.up || 1); if (y < -7) y += 14; else if (y > 7) y -= 14; p.setY(i, y); } p.needsUpdate = true; }
  const fadeSky = sky.material.uniforms.k; fadeSky.value = Math.min(1, fadeSky.value + real / 1.6);
  shake = Math.max(0, shake - real * 1.6); camera.position.x = (Math.random() - .5) * shake * .5; camera.position.y = (Math.random() - .5) * shake * .5;
}
let before = 0; export function render(now) { renderer.render(scene, camera); drawTrail(now, Math.min(.05, (now - before) / 1000)); before = now; }

let slow = 0;                          // step quality down on slow phones: sharpness first, then shadows
export function watch(raw) {
  slow = raw > .024 ? slow + raw : Math.max(0, slow - raw); if (slow < 2) return; slow = 0;
  if (dpr > 1.3) { dpr = Math.max(1.25, dpr - .5); resize(); } else if (shadows) { shadows = false; lights.children.forEach(l => { if (l.isLight) l.castShadow = false; }); } else if (dpr > .8) { dpr = Math.max(.8, dpr - .25); resize(); }
}
// Draw one of everything while loading, so the first cut in play does not stutter.
function warm() {
  keep.forEach(g => g.removeFromParent()); keep = [];
  const g = new THREE.Group(); g.scale.setScalar(.01); scene.add(g);
  for (const k of ['meadow', 'gas', 'candy']) { const v = W.planet(k, { gold: k === 'gas' }); g.add(v.root); for (const h of v.open(.2)) { g.add(h.outer); h.clip(); } }
  g.add(W.planet('isles', { boss: true }).root, W.planet('shy').root, W.power('comet').root, W.hole().root, W.pulsar().root, W.wormhole().root, W.eclipse().root, W.ship('rescue').root, W.ship('miner').root, W.bridge().root);
  for (const k of ['giant', 'ocean', 'diamond', 'rogue']) { const v = W.planet(k); g.add(v.root); const h = v.open(.4)[0]; g.add(h.outer); h.clip(); }
  g.add(W.sun().root, W.find('owl')); renderer.render(scene, camera); g.visible = false; keep.push(g);
}

// ---------- Pictures for the album and the Styles panel ----------
let small;
function studio() {
  if (small) return small;
  const c = document.createElement('canvas'); c.width = c.height = 220; const r = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(220, 220, false); const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, .1, 20); cam.position.set(0, .5, 5.1); cam.lookAt(0, -.02, 0); s.add(new THREE.HemisphereLight('#fff', '#ffd0a0', 1.9)); const l = new THREE.DirectionalLight('#fff', 2.4); l.position.set(-3, 5, 5); s.add(l);
  return (small = { c, r, s, cam });
}
function picture(canvas, objects) { const { c, r, s, cam } = studio(); s.add(...objects); r.render(s, cam); s.remove(...objects); const x = canvas.getContext('2d'); x.clearRect(0, 0, 220, 220); x.drawImage(c, 0, 0); }
export function drawAlbum(cards) {     // cards: [{ canvas, id, found }]
  for (const k of cards) { const m = k.found ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, side: THREE.DoubleSide }) : new THREE.MeshBasicMaterial({ color: '#2a1f4a', side: THREE.DoubleSide }), o = new THREE.Mesh(W.findGeometry(k.id), m); o.rotation.y = -.5; picture(k.canvas, [o]); m.dispose(); }
}
const pearl = new THREE.SphereGeometry(.55, 32, 22);
export function drawRing(canvas, style) {
  const T = THEMES[theme], a = new THREE.MeshStandardMaterial({ color: T.sea, roughness: .5 }), b = new THREE.MeshStandardMaterial({ color: T.ring, roughness: .4 }), o = new THREE.Mesh(pearl, a), g = new THREE.Mesh(W.ringOf(style), b); g.scale.setScalar(.6); g.rotation.set(.35, 0, .3); picture(canvas, [o, g]); a.dispose(); b.dispose();
}
// ---------- Pictures for How to play, taken with the game's own light and sky ----------
const lensCam = new THREE.PerspectiveCamera(28, 320 / 220, 1, 80), HALO = '#1b1033';
const POSE = {                         // each returns the things to draw, how much height to show, and anything to clean up
  along: () => one(W.planet('meadow', { angle: .42 })), across: () => one(W.planet('meadow', { angle: .42 })), planet: () => one(W.planet('isles', { angle: -.3 })), gold: () => one(W.planet('meadow', { gold: true, angle: .3 })),
  diamond: () => one(W.planet('diamond', { angle: .35 })), giant: () => one(W.planet('giant', { angle: -.35 }), 4.1), sun: () => one(W.sun(), 4.6), boss: () => { const v = W.planet('gas', { boss: true }); [.35, 1.4, 2.45].forEach((a, i) => v.turnRing(i, a, 0, 0)); return one(v, 4.7); },
  shy: () => one(W.planet('shy', { angle: .3 })), rogue: () => { const v = W.planet('rogue', { angle: .3 }), h = W.ghost(); v.root.position.x = 1.45; h.root.position.x = -1.75; h.root.scale.setScalar(1.9); return { all: [v, h], tall: 4.6 }; },
  frost: () => { const v = W.planet('frost', { angle: .2 }), a = W.planet('moon', { angle: .8 }), b = W.planet('moon', { angle: -.7 }); a.root.scale.setScalar(.46); b.root.scale.setScalar(.46); v.root.position.y = -.45; a.root.position.set(-1.95, 1.35, 0); b.root.position.set(1.95, 1.35, 0); return { all: [v, a, b], tall: 4.7 }; },
  twins: () => { const l = W.planet('isles', { angle: .22 }), r = W.planet('meadow', { angle: .22 }), b = W.bridge(), d = 1.95; for (const [v, s] of [[l, -1], [r, 1]]) { v.root.position.set(s * d * Math.cos(.22), s * d * Math.sin(.22), 0); v.root.scale.setScalar(.92); } b.root.rotation.z = .22; b.root.scale.set(d, d, d); return { all: [l, r, b], tall: 5.4 }; },
  probe: () => { const v = W.planet('gas', { angle: -.25 }), p = W.probe(); p.root.scale.setScalar(.62); p.root.position.set(1.65, 1.05, .9); return { all: [v, p], tall: 4.5 }; },
  binary: () => { const a = W.sun(), b = W.sun(); a.root.position.set(-1.25, .55, 0); b.root.position.set(1.25, -.55, 0); a.root.scale.setScalar(.8); b.root.scale.setScalar(.8); return { all: [a, b], tall: 4.8 }; },
  comet: () => one(W.power('comet'), 3.4), magnet: () => one(W.power('magnet'), 3.4), shield: () => one(W.power('shield'), 3.4),
  rescue: () => { const v = W.ship('rescue'); v.spin.rotation.set(.18, -.35, 0); return one(v, 3.7); },
  miner: () => { const v = W.ship('miner'), p = W.planet('isles', { angle: .2 }); v.spin.rotation.set(.18, .5, 0); v.root.scale.setScalar(.85); v.root.position.y = 1.55; v.ray.visible = true; v.ray.scale.set(2.1, 2.1, 1); v.ray.position.y = -1.25; p.root.position.y = -1.05; p.root.scale.setScalar(.95); return { all: [v, p], tall: 5.2 }; },
  hole: () => { const h = W.hole(); h.step(2, 1); return { all: [h], tall: 5.2, lens: 1 }; },
  wormhole: () => { const h = W.wormhole(), p = W.planet('meadow', { angle: .3 }); h.step(2, 1); h.mouths[0].position.x = -1.9; h.mouths[1].position.x = 1.9; h.mouths.forEach(o => o.scale.setScalar(3.6)); p.root.scale.setScalar(.6); p.root.position.set(1.9, .1, .5); return { all: [h, p], tall: 5 }; },
  pulsar: () => { const h = W.pulsar(); h.step(1, 1); h.root.scale.setScalar(.6); h.reach(14, .13); h.beams.rotation.z = .5; return { all: [h], tall: 4.4 }; },
  eclipse: () => { const h = W.eclipse(), p = W.planet('gas', { angle: .3 }); h.step(1, 1); h.root.scale.setScalar(.95); h.root.position.set(-1.35, .5, -1); p.root.scale.setScalar(.72); p.root.position.set(1.55, -.75, 0); p.shine(.9); return { all: [h, p], tall: 4.8, dark: 1 }; },
  boom: () => { const g = new THREE.Group(), own = []; for (const [r, c, a] of [[2.7, '#ffffff', .75], [1.9, '#ffb34a', .9], [1.15, '#7fc8ff', .95]]) { const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: a, side: THREE.DoubleSide }), o = new THREE.Mesh(waveGeo, m); o.scale.setScalar(r); own.push(m); g.add(o); } const h = W.glow('#fff3c4', 3.4, 1, false); own.push(h.material); g.add(h); const p = W.planet('isles', { angle: .7 }), q = W.planet('meadow', { angle: -.6 }); p.root.scale.setScalar(.5); q.root.scale.setScalar(.5); p.root.position.set(-2.5, .8, .5); q.root.position.set(2.4, -.9, .5); return { all: [{ root: g, dispose() { own.forEach(m => m.dispose()); g.removeFromParent(); } }, p, q], tall: 5 }; },
};
const one = (v, tall = 4) => ({ all: [v], tall });
function arrow(c, a, color, mid) {     // a swipe across the picture: where it starts, where it ends
  const X = Math.cos(a) * 122, Y = -Math.sin(a) * 122; c.save(); c.translate(160, 110); c.lineCap = c.lineJoin = 'round';
  for (const [w, s] of [[17, HALO], [9, color]]) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); c.moveTo(-X, -Y); c.lineTo(X, Y); const t = Math.atan2(Y, X); for (const d of [2.5, -2.5]) { c.moveTo(X, Y); c.lineTo(X + Math.cos(t + d) * 25, Y + Math.sin(t + d) * 25); } c.stroke(); }
  c.translate(276 - 160, 38 - 110); c.fillStyle = HALO; c.beginPath(); c.arc(0, 0, 25, 0, 7); c.fill(); c.strokeStyle = color; c.lineWidth = 7; c.beginPath(); if (mid) { c.moveTo(-11, 1); c.lineTo(-3, 9); c.lineTo(12, -9); } else { c.moveTo(-9, -9); c.lineTo(9, 9); c.moveTo(9, -9); c.lineTo(-9, 9); } c.stroke(); c.restore();
}
function plate(c, name) {              // the two pictures that show the display rather than a planet
  c.fillStyle = THEMES[theme].skies[0]; c.fillRect(0, 0, 320, 220); c.fillStyle = HALO; c.lineCap = 'round';
  if (name === 'light') { c.beginPath(); c.roundRect(26, 82, 268, 56, 28); c.fill(); c.fillStyle = c.strokeStyle = '#ffd23a'; c.lineWidth = 5; c.beginPath(); c.arc(60, 110, 10, 0, 7); c.fill(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; c.beginPath(); c.moveTo(60 + Math.cos(a) * 15.5, 110 + Math.sin(a) * 15.5); c.lineTo(60 + Math.cos(a) * 19, 110 + Math.sin(a) * 19); c.stroke(); } c.fillStyle = '#ffffff40'; c.beginPath(); c.roundRect(90, 99, 186, 22, 11); c.fill(); c.fillStyle = '#ffd23a'; c.beginPath(); c.roundRect(90, 99, 118, 22, 11); c.fill(); }
  else [1, 2, 3, 4].forEach(i => { const x = 40 + i * 48; c.beginPath(); c.arc(x, 158, 19, 0, 7); c.fill(); c.strokeStyle = '#8dff9f'; c.lineWidth = 6; c.beginPath(); c.moveTo(x - 9, 159); c.lineTo(x - 2, 166); c.lineTo(x + 10, 150); c.stroke(); });
  if (name === 'streak') { c.font = '800 84px Figtree,system-ui,sans-serif'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 16; c.strokeStyle = HALO; c.strokeText('×2', 160, 108); c.fillStyle = '#ffe27a'; c.fillText('×2', 160, 108); }
}
export function portrait(canvas, name) {
  const c = canvas.getContext('2d'); if (!POSE[name]) return plate(c, name);
  const p = POSE[name](), group = new THREE.Group(), u = sky.material.uniforms, was = scene.children.map(o => [o, o.visible]), old = { dim: u.dim.value, fast: u.fast.value, lens: u.lens.value.clone(), size: sky.scale.x }, lamps = lights.children.filter(l => l.isLight).map(l => [l, l.intensity]);
  was.forEach(([o]) => { if (o !== sky && o !== lights) o.visible = false; }); p.all.forEach(v => { if (v.spin && v.parts) v.spin.rotation.y = 2.2; group.add(v.root); }); scene.add(group);
  const far = p.tall / 2 / Math.tan(THREE.MathUtils.degToRad(14)); lensCam.position.z = far; const fill = (far + 12) / far * p.tall / 9 * 1.04; sky.scale.setScalar(fill); u.dim.value = p.dark ? .93 : 0; u.fast.value = 0; u.lens.value.set(.5, .5, p.lens ? (far + 12) / far * 2 / 9 / fill : 0, 0);
  lamps.forEach(([l]) => { l.intensity = (l.userData.full ?? l.intensity) * (p.dark ? .1 : 1); }); const env = scene.environmentIntensity; if (p.dark) scene.environmentIntensity *= .1;
  const w = Math.min(320, innerWidth), h = w * 220 / 320; renderer.setViewport(0, 0, w, h); renderer.render(scene, lensCam); const v = renderer.domElement; c.drawImage(v, 0, v.height - h * dpr, w * dpr, h * dpr, 0, 0, 320, 220);
  renderer.setViewport(0, 0, innerWidth, innerHeight); lamps.forEach(([l, i]) => { l.intensity = i; }); scene.environmentIntensity = env; sky.scale.setScalar(old.size); u.dim.value = old.dim; u.fast.value = old.fast; u.lens.value.copy(old.lens); was.forEach(([o, s]) => { o.visible = s; });
  p.all.forEach(o => o.dispose()); group.removeFromParent();
  if (name === 'along') arrow(c, .42, '#8dff9f', true); if (name === 'across') arrow(c, -.95, '#ff9d8f', false);
}
export const stats = () => ({ ...renderer.info.render, ...renderer.info.memory, views: views.size, pieces: pieces.length, dpr });
