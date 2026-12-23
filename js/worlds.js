// Builds everything 3D from code: planets, their insides, rings, suns and album finds.
import * as THREE from '../vendor/three.min.js';
import { mergeGeometries, mergeVertices } from '../vendor/three.min.js';
import { THEMES, INSIDES, SPECIAL } from './themes.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const UP = V(0, 1, 0), TAU = Math.PI * 2, INK = '#15102e';
export let id = 'toy-box', T = THEMES[id], ringStyle = 'classic';
export const useRing = r => { ringStyle = r; };
let gpu; export const useRenderer = r => { gpu = r; };
let shared = {};                       // materials every whole planet can use
export function useTheme(t) { id = t; T = THEMES[t]; shared = {}; }

function rngFrom(s) { return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const h3 = (x, y, z, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ s; h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x, y, z, s) {
  const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - a), v = f(y - b), w = f(z - c), g = (i, j, k) => h3(a + i, b + j, c + k, s);
  return lerp(lerp(lerp(g(0,0,0), g(1,0,0), u), lerp(g(0,1,0), g(1,1,0), u), v), lerp(lerp(g(0,0,1), g(1,0,1), u), lerp(g(0,1,1), g(1,1,1), u), v), w);
}
const fbm = (d, f, s) => noise(d.x*f+9, d.y*f+9, d.z*f+9, s)*.6 + noise(d.x*f*2.1+5, d.y*f*2.1+5, d.z*f*2.1+5, s+7)*.28 + noise(d.x*f*4.3, d.y*f*4.3, d.z*f*4.3, s+13)*.12;
const cols = {}, col = h => (cols[h] ||= new THREE.Color(h));
const darker = h => (T.dark ? '#' + col(h).clone().lerp(col('#1a0f3a'), T.dark).getHexString() : h);

function paint(geo, hex) {             // one flat colour, ready to merge
  const n = geo.attributes.position.count, a = new Float32Array(n * 3), c = col(hex);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); geo.deleteAttribute('uv');
  return geo.index ? geo.toNonIndexed() : geo;
}
const toon = (() => { const t = new THREE.DataTexture(new Uint8Array([125, 205, 255]), 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
})();
export function glow(hex, size, opacity = 1, add = true) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: hex, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false, transparent: true, opacity }));
  s.scale.setScalar(size); return s;
}

// ---------- Materials ----------
const NOISE = 'float H(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float N(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(H(i),H(i+vec3(1,0,0)),f.x),mix(H(i+vec3(0,1,0)),H(i+vec3(1,1,0)),f.x),f.y),mix(mix(H(i+vec3(0,0,1)),H(i+vec3(1,0,1)),f.x),mix(H(i+vec3(0,1,1)),H(i+vec3(1,1,1)),f.x),f.y),f.z);}';
// Adds small shader edits to a material. `key` keeps differently edited materials apart.
function patch(m, key, edit) {
  const prev = m.onBeforeCompile, was = m.userData.key || ''; m.userData.key = was + '|' + key;
  m.onBeforeCompile = (s, r) => { if (was) prev.call(m, s, r); edit(s); }; m.customProgramCacheKey = () => m.userData.key; return m;
}
const frag = (s, at, code) => { s.fragmentShader = s.fragmentShader.replace(at, code); };
function skin(planes = null, extra = {}) {
  const o = { vertexColors: true, side: THREE.DoubleSide, clippingPlanes: planes, ...extra };
  if (T.mat === 'toon') return new THREE.MeshToonMaterial({ ...o, gradientMap: toon });
  if (T.mat === 'paper') return new THREE.MeshStandardMaterial({ ...o, roughness: 1, flatShading: true, clipShadows: true });
  const m = T.mat === 'gloss' ? new THREE.MeshPhysicalMaterial({ ...o, roughness: .38, clearcoat: .7, clearcoatRoughness: .25, clipShadows: !!T.shadow }) : new THREE.MeshStandardMaterial({ ...o, roughness: T.baked ? .95 : .7, metalness: T.baked ? 0 : .05 });
  if (T.lamps) patch(m, 'lamps', s => frag(s, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_COLOR\nif(vColor.r>.9&&vColor.b<.3) totalEmissiveRadiance+=vColor.rgb*.7;\n#endif'));
  if (T.rim) { const c = col(T.rim); patch(m, 'rim', s => frag(s, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)})*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.6)*.8;`)); }
  return m;
}
function ink(planes = null, w = .032) {
  return patch(new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide, clippingPlanes: planes }), 'ink' + w, s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${w.toFixed(4)};`); });
}
// Surface colours are chosen per pixel, so coastlines and patterns stay sharp close up.
const GRID = n => `vec2 g=vec2(atan(vP.z,vP.x)/6.2831853*${n}.,asin(clamp(vP.y/length(vP),-1.,1.))/3.1415927*${n / 2}.);`;
const PATTERN = {
  land: 'float aa=fwidth(vLand)*.7;vec3 k=mix(uC[0]*(1.-smoothstep(.0,.12,-vLand)*.28),uC[1],smoothstep(-aa,aa,vLand));k=mix(k,uC[2],smoothstep(-aa,aa,vLand-.022));k=mix(k,uC[3],smoothstep(-aa,aa,vLand-.145));k=mix(k,uC[4],smoothstep(-aa,aa,vLand-.2));',
  gas: 'float w=.35*sin(vP.x*4.+vP.y*5.)+.25*sin(vP.z*6.-vP.y*3.);float a=sin(vP.y*9.+w),b=sin(vP.y*15.+w*1.6+1.),fa=fwidth(a),fb=fwidth(b);vec3 k=mix(uC[0],uC[1],smoothstep(-fa,fa,a));k=mix(k,uC[2],smoothstep(.55-fb,.55+fb,b));float d=length((vP-normalize(vec3(.75,-.25,.6)))*vec3(1.,1.9,1.)),fd=fwidth(d);k=mix(k,uC[1],1.-smoothstep(.34-fd,.34+fd,d));k=mix(k,uC[3],1.-smoothstep(.25-fd,.25+fd,d));',
  candy: 'float s=sin(atan(vP.z,vP.x)*6.+vP.y*6.),f=fwidth(s);f=min(f,.6);vec3 k=mix(uC[0],uC[1],smoothstep(-f,f,s));',
  plain: 'float n=N(vP*7.),f=fwidth(n);vec3 k=mix(uC[0],uC[1],smoothstep(-.7,.9,vP.y));k=mix(k,uC[1],smoothstep(.74-f,.74+f,n)*.8);',
  ice: 'float a=abs(N(vP*2.3+2.)-.5),b=abs(N(vP*3.9+9.)-.5),n=N(vP*3.);vec3 k=mix(uC[0],uC[1],smoothstep(.3,.7,n));k=mix(k,uC[2],(1.-smoothstep(.006,.03,a))*.9);k=mix(k,uC[2],(1.-smoothstep(.004,.02,b))*.6);',
  facet: 'vec3 q=vec3(vP.x+vP.y*.6,vP.y-vP.z*.5,vP.z+vP.x*.4)*3.6;float n=H(floor(q)),m=H(floor(q*1.9)+7.);vec3 k=mix(uC[0],uC[1],n);k=mix(k,uC[2],smoothstep(.8,.82,m));',
  giant: 'float n=N(vP*3.4)*.6+N(vP*7.5)*.4,f=fwidth(n);vec3 k=mix(uC[2],uC[0],smoothstep(.3,.46,n));k=mix(k,uC[1],smoothstep(.54-f,.6+f,n));',
  // Batik: rolling clouds, slanted waves, scattered stars and four-petal flowers.
  mega: 'float h=N(vP*1.9+3.)*.7+N(vP*3.7)*.3,q=h*9.,c=fract(q),f=min(fwidth(q),.4),i=mod(floor(q),4.);vec3 k=i<1.?uC[0]:i<2.?uC[1]:i<3.?uC[2]:uC[3];k=mix(k,uC[4],1.-smoothstep(.1,.1+f,min(c,1.-c)));',
  parang: GRID(10) + 'float s=(g.x+g.y*1.)*1.,w=s+.13*sin(6.2831853*(g.x*2.-g.y*2.)),c=fract(w),f=min(fwidth(w),.3);vec3 k=mix(uC[0],uC[1],smoothstep(.1,.1+f,c)*(1.-smoothstep(.52,.52+f,c)));float t=fract(w-.02);k=mix(k,uC[2],smoothstep(.18,.18+f,t)*(1.-smoothstep(.4,.4+f,t)));vec2 e=vec2(fract(s*1.)-.78,fract(g.x*2.-g.y*2.)-.5);float d=abs(e.x)*2.4+abs(e.y),fd=min(fwidth(d),.2);k=mix(k,uC[1],1.-smoothstep(.3,.3+fd,d));k=mix(k,uC[3],1.-smoothstep(.14,.14+fd,d));',
  truntum: GRID(16) + 'g.x+=.5*mod(floor(g.y),2.);vec2 e=fract(g)-.5;float r=length(e),a=atan(e.y,e.x),p=.2+.17*cos(a*8.),f=.05;vec3 k=mix(uC[0],uC[1],1.-smoothstep(p-f,p+f,r));k=mix(k,uC[2],1.-smoothstep(.11,.14,r));vec2 o=abs(fract(g+.5)-.5);k=mix(k,uC[3],1.-smoothstep(.05,.08,length(o)));',
  kawung: GRID(10) + 'vec2 e=abs(fract(g)-.5);float u=(e.x+e.y)*.7071,v=(e.x-e.y)*.7071,d=length(vec2((u-.36)/.31,v/.155)),f=min(fwidth(d),.3);vec3 k=mix(uC[0],uC[1],1.-smoothstep(1.,1.+f,d));k=mix(k,uC[0],1.-smoothstep(.62,.62+f,d));k=mix(k,uC[2],1.-smoothstep(.5,.5+f,d));float c=length(e);k=mix(k,uC[4],1.-smoothstep(.06,.08,c));',
};
function surface(parts, planes = null) {
  if (parts.map) return skin(planes, { vertexColors: false, side: THREE.FrontSide, map: parts.map, bumpMap: parts.bump ? parts.map : null, bumpScale: parts.bump || 1 });
  const m = skin(planes, { vertexColors: false, side: THREE.FrontSide }), u = parts.colors.map(col);
  while (u.length < 5) u.push(u[0]);
  return patch(m, id + parts.pattern, s => {
    s.uniforms.uC = { value: u };
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float land;varying float vLand;varying vec3 vP;void main() { vLand=land;vP=position;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vLand;varying vec3 vP;uniform vec3 uC[5];' + NOISE + 'void main() {').replace('#include <color_fragment>', PATTERN[parts.pattern] + 'diffuseColor.rgb=k;');
    if (parts.pattern === 'giant') frag(s, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.55;');
  });
}
// Texture for the cut face: rock, corrugated card, cake crumb or wax crackle.
const GRAIN = {
  rock: 'float n=N(vec3(vCut*6.,1.))*.5+N(vec3(vCut*15.,2.))*.3+N(vec3(vCut*40.,3.))*.2;diffuseColor.rgb*=.6+.8*n;',
  card: 'float r=length(vCut),z=sin(atan(vCut.y,vCut.x)*64.);diffuseColor.rgb*=1.-.3*step(.53,r)*step(r,.73)*smoothstep(-.2,.2,z)-.1*N(vec3(vCut*50.,1.));',
  sponge: 'float n=N(vec3(vCut*17.,1.)),r=length(vCut);diffuseColor.rgb*=1.-.3*smoothstep(.66,.74,n)*step(.74,r);diffuseColor.rgb*=.95+.1*N(vec3(vCut*45.,2.));',
  wax: 'float n=N(vec3(vCut*7.,1.)),a=abs(n-.5),b=abs(N(vec3(vCut*11.,4.))-.5);diffuseColor.rgb*=1.-.4*(1.-smoothstep(.0,.022,min(a,b)));',
};
function capMat() {
  const m = T.lit ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }) : T.mat === 'gloss' ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .4, clearcoat: T.sweets ? 0 : .5, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide });
  return T.grain ? patch(m, 'grain' + T.grain, s => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec2 cut;varying vec2 vCut;void main() { vCut=cut;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec2 vCut;' + NOISE + 'void main() {').replace('#include <color_fragment>', '#include <color_fragment>\n' + GRAIN[T.grain]);
  }) : m;
}

// ---------- Real planets: each surface is painted once by the graphics card, then reused ----------
const PAINT = {
  meadow: [0, 'float c=F(d*1.7+4.,6),l=c+.10*F(d*6.,5)-.05,lat=abs(d.y);vec3 sea=mix(vec3(.01,.045,.16),vec3(.03,.17,.33),smoothstep(.38,.53,l));float dry=F(d*3.+9.,5);vec3 g=mix(vec3(.05,.14,.035),vec3(.10,.17,.05),dry),s=mix(vec3(.38,.28,.14),vec3(.24,.16,.08),dry);vec3 ld=mix(g,s,smoothstep(.45,.62,dry+.25*(1.-smoothstep(.0,.38,abs(lat-.3)*2.))-.12));ld=mix(ld,vec3(.32,.28,.24),smoothstep(.64,.74,l));k=mix(sea,ld,smoothstep(.535,.545,l));k=mix(k,vec3(.85,.9,.95),smoothstep(.84,.88,lat+.12*F(d*5.,4)));vec3 w=d+.35*vec3(F(d*2.5,4),F(d*2.5+7.,4),F(d*2.5+3.,4));float cl=F(w*3.4*vec3(1.,1.9,1.),6);k=mix(k,vec3(.95),smoothstep(.52,.68,cl)*.92);'],
  isles: [0, 'float y=d.y+.03*F(d*4.,4);k=mix(vec3(.05,.17,.62),vec3(.10,.33,.82),smoothstep(-.9,.9,sin(y*9.)+.6*F(d*vec3(2.,9.,2.),4)));float w=F(d*vec3(4.,26.,4.)+3.,5);k=mix(k,vec3(.72,.86,1.),smoothstep(.6,.74,w)*.6);float s=length((d-normalize(vec3(.6,-.3,.7)))*vec3(1.,2.,1.));k=mix(k,vec3(.02,.07,.34),1.-smoothstep(.16,.27,s));'],
  frost: [.8, 'float n=F(d*3.,6);k=mix(vec3(.62,.70,.76),vec3(.88,.91,.92),n+.15);float r=0.;for(int i=0;i<4;i++){float q=float(i);vec3 e=d*(1.6+q*1.1)+q*5.+.25*F(d*3.+q,4);float c=abs(N(e)-.5);r=max(r,(1.-smoothstep(.0,.022-q*.003,c))*(1.-q*.15));}k=mix(k,vec3(.42,.22,.13),r*.75);k=mix(k,vec3(.5,.36,.28),smoothstep(.56,.75,F(d*2.+20.,5))*.45);'],
  gas: [0, 'float t=.045*(F(d*vec3(5.,12.,5.),6)-.5)+.02*sin(atan(d.z,d.x)*9.+d.y*30.);float y=d.y+t;float a=.5+.5*sin(y*17.),b=.5+.5*sin(y*41.+1.);k=mix(vec3(.62,.40,.22),vec3(.86,.76,.60),smoothstep(.25,.75,a));k=mix(k,vec3(.42,.20,.10),smoothstep(.55,.95,b)*(1.-a)*.8);k=mix(k,vec3(.88,.82,.72),smoothstep(.6,.8,F(d*vec3(6.,30.,6.)+t*30.,5))*.55);k*=1.-.35*smoothstep(.6,1.,abs(d.y));vec3 o=normalize(vec3(.65,-.34,.68));float s=length((d-o)*vec3(1.,1.75,1.))+.02*F(d*20.,4);k=mix(k,vec3(.84,.70,.54),1.-smoothstep(.22,.30,s));k=mix(k,mix(vec3(.62,.20,.09),vec3(.74,.36,.20),.5+.5*sin(s*70.)),1.-smoothstep(.15,.20,s));'],
  candy: [1.4, 'float n=F(d*2.2,6),m=F(d*7.,6);k=mix(vec3(.42,.14,.05),vec3(.66,.31,.13),n*.6+m*.4);k=mix(k,vec3(.16,.07,.045),smoothstep(.5,.66,F(d*1.8+vec3(3.),6))*.75);vec2 c=C(d,4.,.33);k*=1.+c.y*.4-c.x*.3;float v=abs(d.y+.12+.05*F(d*5.,4)-.04);k=mix(k,vec3(.11,.045,.03),(1.-smoothstep(.012,.035,v))*smoothstep(.1,.5,d.x));k=mix(k,vec3(.9,.9,.92),smoothstep(.88,.91,abs(d.y)+.07*F(d*6.,5)));'],
  shy: [0, 'vec3 w=d+.5*vec3(F(d*1.6+2.,5),F(d*1.6+8.,5),F(d*1.6,5));float n=F(w*vec3(2.,5.,2.),6);k=mix(vec3(.60,.42,.20),vec3(.90,.80,.58),smoothstep(.32,.66,n));k=mix(k,vec3(.94,.88,.74),smoothstep(.6,.76,F(w*4.+5.,5))*.6);'],
  ocean: [.5, 'float n=F(d*2.6,6);k=mix(vec3(.55,.72,.82),vec3(.90,.95,.97),n+.1);for(int i=0;i<3;i++){float q=float(i);float c=abs(N(d*(2.+q*1.4)+q*3.+.3*F(d*3.+q,4))-.5);k=mix(k,vec3(.05,.33,.52),(1.-smoothstep(.0,.024-q*.005,c))*(.8-q*.2));}k=mix(k,vec3(.97),smoothstep(.72,.8,d.y+.1*n)*.8);'],
  diamond: [1.2, 'float n=F(d*4.,6);k=mix(vec3(.03,.035,.05),vec3(.13,.15,.20),n);float g=H(floor(d*46.));k=mix(k,vec3(.55,.85,1.),step(.965,g)*smoothstep(.4,.6,n));vec2 c=C(d,4.5,.35);k*=1.+c.y*1.4-c.x*.4;'],
  rogue: [.8, 'float n=F(d*2.4,6),y=d.y+.08*F(d*4.,5);k=mix(vec3(.022,.014,.035),vec3(.085,.05,.12),n);k=mix(k,vec3(.13,.07,.11),smoothstep(.3,.9,.5+.5*sin(y*14.))*.5);'],
  moon: [1.8, 'float n=F(d*3.,6),m=F(d*1.5+6.,5);k=vec3(.36,.355,.345)*(.75+.5*n);k=mix(k,vec3(.13,.128,.13),smoothstep(.5,.6,m)*.8);for(int i=0;i<3;i++){float q=pow(2.1,float(i));vec2 c=C(d+float(i),2.6*q,.42);k*=1.+c.y*.75-c.x*.42;}'],
};
const bakeKit = {};
function bake(kind, seed) {
  if (!bakeKit.scene) { bakeKit.scene = new THREE.Scene(); bakeKit.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); bakeKit.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); bakeKit.scene.add(bakeKit.quad); }
  const rt = new THREE.WebGLRenderTarget(1024, 512, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, anisotropy: 4 });
  const m = new THREE.ShaderMaterial({ uniforms: { z: { value: seed % 97 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'precision highp float;varying vec2 u;uniform float z;' + NOISE + `float F(vec3 p,int o){float a=.5,s=0.,t=0.;for(int i=0;i<7;i++){if(i>=o)break;s+=a*N(p+z);t+=a;a*=.5;p=p*2.03+1.7;}return clamp((s/t-.5)*1.45+.5,0.,1.);}
    vec2 C(vec3 d,float f,float a){vec3 p=d*f+z,i=floor(p);float b=9.,h=0.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int w=-1;w<2;w++){vec3 c=i+vec3(x,y,w);float e=H(c+.5);if(e<a){vec3 o=c+.25+.5*vec3(H(c+1.3),H(c+2.7),H(c+4.1));float r=.16+.3*H(c+7.),l=length(p-o)/r;if(l<b){b=l;h=1.;}}}return h*vec2(1.-smoothstep(.55,.95,b),smoothstep(.75,.98,b)*(1.-smoothstep(1.,1.35,b)));}
    void main(){float a=u.x*6.2831853,t=(1.-u.y)*3.1415927;vec3 d=vec3(-cos(a)*sin(t),cos(t),sin(a)*sin(t)),k=vec3(0.);{${PAINT[kind][1]}}gl_FragColor=vec4(k,1.);}` });
  const mapping = gpu.toneMapping; gpu.toneMapping = THREE.NoToneMapping; bakeKit.quad.material = m; gpu.setRenderTarget(rt); gpu.render(bakeKit.scene, bakeKit.cam); gpu.setRenderTarget(null); gpu.toneMapping = mapping; m.dispose(); return rt.texture;
}

// ---------- Planets ----------
const SPEC = {
  meadow: { pattern: 'land', sea: .52, freq: 1.7, amp: .5, coast: 'sand', base: 'grass', trees: 40, houses: 16, clouds: 5, tree: 'pine' },
  isles:  { pattern: 'land', sea: .59, freq: 2.0, amp: .42, coast: 'sand', base: 'grass', trees: 24, houses: 6, clouds: 5, tree: 'round' },
  frost:  { pattern: 'land', sea: .42, freq: 1.5, amp: .6, coast: 'snow', base: 'ice', trees: 26, houses: 6, clouds: 3, tree: 'snowy' },
  moon:   { pattern: 'land', sea: .36, freq: 3.1, amp: .12, coast: 'm1', base: 'm1' },
  gas:    { pattern: 'gas', clouds: 5 },
  candy:  { pattern: 'candy', sprinkles: true },
  shy:    { pattern: 'plain', clouds: 2 },
  ocean: { pattern: 'ice' }, diamond: { pattern: 'facet' }, rogue: { pattern: 'gas' }, giant: { pattern: 'giant' },
};
const MOTIFS = { meadow: 'mega', isles: 'parang', frost: 'truntum', gas: 'mega', candy: 'kawung', moon: 'truntum' };
const VARIANTS = { meadow: 3, isles: 2, frost: 2, gas: 1, candy: 1, moon: 1, shy: 1, ocean: 1, diamond: 1, rogue: 1, giant: 1 };
const lump = n => { const g = new THREE.IcosahedronGeometry(1, n); g.deleteAttribute('uv'); g.deleteAttribute('normal'); return mergeVertices(g, 1e-4); };
const ball = lump(25), fold = lump(6), globe = new THREE.SphereGeometry(1, 72, 44);

function build(kind, seed) {
  const X = SPECIAL[kind];
  if (T.baked && PAINT[kind]) { const c = [T.rims[kind], T.rims[kind], T.rims[kind]]; return { kind, seed, pattern: 'baked', colors: c, land: () => 1, height: () => 1, crust: () => c[0], surface: globe, decor: null, clouds: null, map: bake(kind, seed), bump: PAINT[kind][0], layers: T.insides[kind] || X.inside }; }
  const S = { ...SPEC[kind] }, r = rngFrom(seed); if (T.motifs && MOTIFS[kind]) S.pattern = MOTIFS[kind];
  const isLand = S.pattern === 'land';
  const land = isLand ? d => fbm(d, S.freq, seed) - S.sea : () => 1;
  const height = isLand ? d => { const l = land(d), k = clamp(l / .02, 0, 1); return 1 + (l < 0 ? 0 : k * k * (3 - 2 * k) * .022 + Math.min(.2, l * S.amp)); } : () => 1;
  const hue = k => (k === 'm1' ? T.moon[1] : T[k]);
  const colors = X ? X.colors : T.kinds[kind] ? T.kinds[kind] : S.pattern === 'plain' ? T.shy : S.pattern === 'gas' ? T.gas : S.pattern === 'candy' ? T.candy : kind === 'moon' ? [T.moon[0], T.moon[1], T.moon[1], T.moon[2], T.moon[2]] : [T.sea, hue(S.coast), hue(S.base), T.rock, T.snow];
  const crust = l => (isLand ? (l < 0 ? colors[0] : l < .022 ? colors[1] : colors[2]) : null);

  const g = (T.folded ? fold : ball).clone(), p = g.attributes.position, n = p.count, la = new Float32Array(n), nor = new Float32Array(n * 3), d = V(), t = V(), b = V(), q = V(), e = .02;
  for (let i = 0; i < n; i++) {
    d.fromBufferAttribute(p, i).normalize();
    const h = height(d); la[i] = land(d); p.setXYZ(i, d.x * h, d.y * h, d.z * h);
    q.copy(d);
    if (isLand && la[i] > -.03) {
      t.crossVectors(Math.abs(d.y) < .9 ? UP : V(1, 0, 0), d).normalize(); b.crossVectors(d, t);
      const h1 = height(V().copy(d).addScaledVector(t, e).normalize()), h2 = height(V().copy(d).addScaledVector(b, e).normalize());
      q.addScaledVector(t, clamp((h - h1) / e, -1, 1)).addScaledVector(b, clamp((h - h2) / e, -1, 1)).normalize();
    }
    nor.set([q.x, q.y, q.z], i * 3);
  }
  g.setAttribute('land', new THREE.BufferAttribute(la, 1)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));

  const items = [], random = () => { for (;;) { const v = V(r()*2-1, r()*2-1, r()*2-1), l = v.length(); if (l < 1 && l > .1) return v.normalize(); } };
  const spot = test => { for (let i = 0; i < 40; i++) { const v = random(); if (test(land(v))) return v; } };
  const place = (geo, v, s) => items.push(geo.clone().applyMatrix4(new THREE.Matrix4().compose(v.clone().multiplyScalar(height(v) - .008), new THREE.Quaternion().setFromUnitVectors(UP, v).multiply(new THREE.Quaternion().setFromAxisAngle(UP, r() * 6)), V(s, s, s))));
  if (S.trees && isLand) {
    const cone = (w, h, y, c) => paint(new THREE.ConeGeometry(w, h, 8).translate(0, y, 0), c);
    const lolly = [paint(new THREE.CylinderGeometry(.01, .01, .13, 6).translate(0, .065, 0), T.trunk), paint(new THREE.SphereGeometry(.062, 12, 8).translate(0, .17, 0), S.tree === 'round' ? T.gem[1] : S.tree === 'snowy' ? T.rock : T.leaf), paint(new THREE.TorusGeometry(.045, .012, 6, 14).translate(0, .17, .042), '#ffffff')];
    const reef = S.tree === 'round' ? [paint(new THREE.TorusKnotGeometry(.045, .017, 30, 6, 2, 3).translate(0, .07, 0), T.roof)] : [[0, .2, 0], [.5, .15, .03], [-.55, .14, -.03]].map(([a, h, x]) => paint(new THREE.CapsuleGeometry(.017, h, 3, 6).translate(0, h / 2, 0).rotateZ(a).translate(x * .5, .01, 0), S.tree === 'snowy' ? T.rock : T.leaf));
    const tree = mergeGeometries(T.sweets ? lolly : T.bubbles ? reef : [paint(new THREE.CylinderGeometry(.016, .02, .07, 6).translate(0, .035, 0), T.trunk), ...(S.tree === 'round' ? [paint(new THREE.IcosahedronGeometry(.066, 2).translate(0, .12, 0), T.leaf)] : [cone(.066, .12, .11, T.leaf), cone(.048, .1, .175, S.tree === 'snowy' ? T.snow : T.leaf)])]);
    const house = T.bubbles ? mergeGeometries([paint(new THREE.SphereGeometry(.07, 12, 8, 0, TAU, 0, 1.6), T.wall), paint(new THREE.ConeGeometry(.03, .08, 8).translate(0, .09, 0), T.roof)]) : mergeGeometries([paint(new THREE.BoxGeometry(.09, .08, .075).translate(0, .035, 0), T.wall), paint(new THREE.ConeGeometry(.08, .065, 4).rotateY(Math.PI / 4).translate(0, .105, 0), T.roof)]);
    const tower = mergeGeometries([paint(new THREE.BoxGeometry(.06, .2, .06).translate(0, .1, 0), T.wall), paint(new THREE.ConeGeometry(.056, .06, 4).rotateY(Math.PI / 4).translate(0, .23, 0), T.roof)]);
    for (let i = 0; i < S.trees; i++) { const v = spot(l => l > .025 && l < .14); if (v) place(tree, v, lerp(.85, 1.4, r())); }
    const town = spot(l => l > .04 && l < .12) || UP;
    for (let i = 0; i < S.houses; i++) { const v = town.clone().add(V(r()-.5, r()-.5, r()-.5).multiplyScalar(kind === 'meadow' ? .8 : 1.4)).normalize(), l = land(v); if (l > .024 && l < .15) place(kind === 'meadow' && i % 3 === 0 ? tower : house, v, lerp(.9, 1.35, r())); }
  }
  if (S.sprinkles && !T.motifs) for (let i = 0; i < 34; i++) place(paint(new THREE.CapsuleGeometry(.022, .07, 3, 6).rotateZ(1.57).translate(0, .015, 0), T.gem[i % 3]), random(), 1.25);
  const puffs = [];
  for (let i = 0; i < (S.clouds || 0); i++) {
    const v = V(r()*2-1, (r()*2-1)*.8, r()*2-1).normalize(), rot = new THREE.Quaternion().setFromUnitVectors(UP, v), s = lerp(.75, 1.25, r());
    for (const [x, z, k] of [[0, 0, .1], [.1, .01, .07], [-.1, -.01, .075]]) puffs.push(paint(new THREE.IcosahedronGeometry(k, T.folded ? 0 : 2), T.cloud).scale(1, T.bubbles ? 1 : .62, 1).translate(x, 0, z).scale(s, s, s).applyQuaternion(rot).translate(...v.clone().multiplyScalar(1.22).toArray()));
  }
  const inside = T.insides?.[kind] || X?.inside || T.insides?.['*'] || INSIDES[kind];
  return { kind, seed, pattern: S.pattern, colors, land, height, crust, surface: g, decor: items.length ? mergeGeometries(items) : null, clouds: puffs.length ? mergeGeometries(puffs) : null, layers: inside.map((h, i) => (i < 2 && !X ? darker(h) : h)), steps: X?.steps };
}
const pools = {};
export async function loadPool(theme, progress = () => {}) {
  if (pools[theme]) return pools[theme];
  const jobs = Object.entries(VARIANTS).flatMap(([k, n]) => Array.from({ length: n }, (_, i) => [k, 131 * (i * 7 + k.length * 13 + k.charCodeAt(0))])), out = {};
  for (let i = 0; i < jobs.length; i++) {
    (out[jobs[i][0]] ||= []).push(build(...jobs[i])); progress((i + 1) / jobs.length);
    await new Promise(r => setTimeout(r));
  }
  return (pools[theme] = out);
}
export const anyOf = kind => { const p = pools[id][kind]; return p[Math.floor(Math.random() * p.length)]; };

const foam = (planes = null) => new THREE.MeshPhysicalMaterial({ color: '#dffbff', roughness: .1, clearcoat: 1, transparent: true, opacity: .5, clippingPlanes: planes, depthWrite: false });
function shell(parts, planes) {        // the outside of a planet: whole, or clipped to one half
  const out = new THREE.Group(), cast = !!T.shadow;
  const add = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = cast; out.add(o); };
  const fur = planes ? skin(planes) : (shared.skin ||= skin());
  add(parts.surface, planes ? surface(parts, planes) : (shared[parts.kind + parts.seed] ||= surface(parts)));
  if (parts.decor) add(parts.decor, fur);
  if (parts.clouds) add(parts.clouds, T.bubbles ? (planes ? foam(planes) : (shared.foam ||= foam())) : fur);
  if (T.ink) {
    const thick = planes ? ink(planes) : (shared.ink ||= ink()), thin = planes ? ink(planes, .012) : (shared.ink2 ||= ink(null, .012));
    out.add(new THREE.Mesh(parts.surface, thick));
    if (parts.clouds) out.add(new THREE.Mesh(parts.clouds, thick));
    if (parts.decor) out.add(new THREE.Mesh(parts.decor, thin));
  }
  return out;
}

const CORE = .33, STEP = [1, .9, .74, .52, CORE], SIDES = 96;
function capGeometry(parts, u, v, n) {
  const steps = parts.steps || STEP, B = steps.length - 1; // the cut face: rings that follow the real coastline
  const pos = [], cc = [], nn = [], uu = [], dir = a => u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
  const line = steps.map((k, i) => Array.from({ length: SIDES + 1 }, (_, j) => { const a = (j % SIDES) / SIDES * TAU, d = dir(a); return d.multiplyScalar(i ? k * (1 + (i < B ? (B > 4 ? .012 : .035) * Math.sin(a * (3 + i) + parts.seed + i) + .02 * Math.sin(a * 7 + i * 2) : 0)) : parts.height(d) * .998); }));
  const tri = (a, b, c, hex) => { const k = col(hex); for (const q of [a, b, c]) pos.push(q.x, q.y, q.z), cc.push(k.r, k.g, k.b), nn.push(n.x, n.y, n.z), uu.push(q.dot(u), q.dot(v)); };
  const band = (f, g, pick) => { for (let j = 0; j < SIDES; j++) { const h = pick(j); tri(f[j], f[j + 1], g[j], h); tri(f[j + 1], g[j + 1], g[j], h); } };
  for (let i = 0; i < B; i++) band(line[i], line[i + 1], j => (i ? parts.layers[i - 1] : parts.crust(parts.land(dir(j / SIDES * TAU))) || parts.colors[Math.floor(j / 8) % Math.min(parts.colors.length, parts.kind === 'gas' ? 3 : 2)]));
  if (T.ink) line.forEach((l, i) => { const w = i ? .011 : .03, lift = n.clone().multiplyScalar(.004); band(l.map(q => q.clone().multiplyScalar(1 + w * .3).add(lift)), l.map(q => q.clone().multiplyScalar(1 - w / q.length()).add(lift)), () => INK); });
  const g = new THREE.BufferGeometry();
  for (const [k, a] of [['position', pos], ['color', cc], ['normal', nn]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
  g.setAttribute('cut', new THREE.Float32BufferAttribute(uu, 2)); return g;
}
const coreBall = new THREE.SphereGeometry(CORE * .96, 32, 22), coreBowl = new THREE.SphereGeometry(CORE, 32, 22);

function half(parts, n, solid) {       // keeps the side n points to; its cut face looks along -n
  const g = new THREE.Group(), local = new THREE.Plane(n.clone(), 0), plane = new THREE.Plane(), comic = T.ink, toy = !T.lit, own = [];
  g.add(shell(parts, [plane]));
  const face = n.clone().negate(), u = V().crossVectors(Math.abs(n.y) < .9 ? UP : V(1, 0, 0), n).normalize(), v = V().crossVectors(face, u);
  const cg = capGeometry(parts, u, v, face); own.push(cg);
  g.add(new THREE.Mesh(cg, capMat()));
  const hot = parts.layers.at(-1), deep = parts.layers.at(-2), size = (parts.steps?.at(-1) || CORE) / CORE;
  if (solid) {
    g.add(new THREE.Mesh(coreBall, toy ? new THREE.MeshPhysicalMaterial({ color: hot, roughness: .25, clearcoat: 1, emissive: hot, emissiveIntensity: .4 }) : comic ? new THREE.MeshToonMaterial({ color: hot, gradientMap: toon }) : new THREE.MeshBasicMaterial({ color: hot })));
    if (comic) g.add(new THREE.Mesh(coreBall, ink()));
    g.children.slice(2).forEach(o => o.scale.setScalar(size));
  } else {
    const c = col(deep).clone().multiplyScalar(.62), m = toy ? new THREE.MeshStandardMaterial({ color: c, roughness: .5, emissive: c, emissiveIntensity: .4 }) : new THREE.MeshBasicMaterial({ color: c });
    m.side = THREE.BackSide; m.clippingPlanes = [plane]; const bowl = new THREE.Mesh(coreBowl, m); bowl.scale.setScalar(size); g.add(bowl);
  }
  if (!comic) { const s = glow(hot, toy ? 1.5 : T.baked ? 1.7 : 2.2, toy ? .55 : T.baked ? .3 : .5, !toy); s.position.copy(face).multiplyScalar(.36); s.material.depthTest = toy; s.renderOrder = 5; g.add(s); }
  const r = rngFrom(parts.seed + (solid ? 1 : 2)), gems = [], rich = parts.kind === 'diamond';
  for (let i = 0; i < (rich ? 34 : 10); i++) { const a = r() * TAU, k = lerp(.56, .86, r()), s = lerp(.025, .055, r()) * (rich ? 1.9 : 1); gems.push(paint(new THREE.OctahedronGeometry(s), rich ? ['#ffffff', '#c8f6ff', '#8fe4ff'][i % 3] : T.gem[i % 3]).rotateX(r() * 3).translate(...u.clone().multiplyScalar(Math.cos(a) * k).addScaledVector(v, Math.sin(a) * k).toArray())); }
  const gg = mergeGeometries(gems); own.push(gg); g.add(new THREE.Mesh(gg, T.lit && !comic ? new THREE.MeshBasicMaterial({ vertexColors: true }) : skin()));
  g.userData = { own, clip() { g.updateWorldMatrix(true, false); plane.copy(local).applyMatrix4(g.matrixWorld); } };
  return g;
}

const ringGeo = new THREE.TorusGeometry(1.5, .105, 12, 96).rotateX(Math.PI / 2).scale(1, .32, 1);
const discGeo = (() => { const g = new THREE.RingGeometry(1.36, 1.76, 110, 1), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) - 1.36) / .4, .5); return g.rotateX(Math.PI / 2); })();
const discTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 1; const x = c.getContext('2d'), r = rngFrom(4); for (let i = 0; i < 256; i++) { x.fillStyle = `rgba(255,255,255,${(Math.sin(i / 256 * 3.14) ** .5) * lerp(.55, 1, r()) * (i % 60 < 5 ? .1 : 1)})`; x.fillRect(i, 0, 1, 1); } return new THREE.CanvasTexture(c); })();
const around = (n, make) => mergeGeometries(Array.from({ length: n }, (_, i) => make(i / n * TAU)));
const RINGS = {
  double: () => mergeGeometries([1.4, 1.62].map(r => paint(new THREE.TorusGeometry(r, .055, 10, 90).rotateX(Math.PI / 2), '#fff'))),
  dashes: () => around(14, a => paint(new THREE.TorusGeometry(1.5, .085, 10, 8, TAU / 24).rotateX(Math.PI / 2).rotateY(a), '#fff')),
  beads: () => around(24, a => paint(new THREE.SphereGeometry(.115, 12, 9).translate(1.5 * Math.cos(a), 0, 1.5 * Math.sin(a)), '#fff')),
  rope: () => mergeGeometries([0, Math.PI].map(o => paint(new THREE.TubeGeometry(new (class extends THREE.Curve { getPoint(t, p = V()) { const a = t * TAU, b = a * 18 + o; return p.set((1.5 + .07 * Math.cos(b)) * Math.cos(a), .07 * Math.sin(b), (1.5 + .07 * Math.cos(b)) * Math.sin(a)); } })(), 220, .058, 7, true), '#fff'))),
  crystals: () => around(20, a => paint(new THREE.OctahedronGeometry(.13).scale(.8, 1.5, .8).rotateY(-a).translate(1.5 * Math.cos(a), 0, 1.5 * Math.sin(a)), '#fff')),
}, ringShape = {};
export const ringOf = style => (style === 'classic' ? ringGeo : (ringShape[style] ||= RINGS[style]()));
function ring(gold, color) {
  const g = new THREE.Group(), c = color || (gold ? T.gold : T.ring);
  if (T.disc && ringStyle === 'classic') g.add(new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ map: discTex, color: c, transparent: true, side: THREE.DoubleSide, depthWrite: false })));
  else {
    const geo = ringOf(ringStyle), m = skin(null, { vertexColors: false }); m.color.set(c); m.transparent = true; if ((gold || color) && m.emissive) { m.emissive.set(c); m.emissiveIntensity = .35; }
    const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = !!T.shadow; g.add(o);
    if (T.ink) { const i = ink(); i.transparent = true; g.add(new THREE.Mesh(geo, i)); }
  }
  if (gold) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, s = new THREE.Mesh(gemGeo, T.lit ? new THREE.MeshBasicMaterial({ color: '#fff3b0' }) : new THREE.MeshStandardMaterial({ color: '#fff3b0', emissive: '#ffd23a', emissiveIntensity: .5 })); s.position.set(Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5); s.material.transparent = true; g.add(s); }
  return g;
}
const gemGeo = new THREE.OctahedronGeometry(.13);
const airGeo = new THREE.SphereGeometry(1.2, 40, 26);
const AIR = { ocean: '.5,.8,1.', meadow: '.4,.66,1.', isles: '.3,.5,1.', shy: '1.,.85,.55', candy: '.9,.5,.35' }, airs = {};
const airMat = tint => (airs[tint] ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
  vertexShader: 'varying vec3 n,e;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
  fragmentShader: `varying vec3 n,e;void main(){float k=pow(clamp(-dot(n,e),0.,1.),2.2);float s=clamp(dot(n,normalize(vec3(-.7,.6,.35)))+.45,.15,1.);gl_FragColor=vec4(vec3(${tint})*k*s*1.7,1.);}` }));

// Faces always look at the player. Real planets do not get one.
const faceGeo = {};
function face(mood) {
  const geo = (faceGeo[mood] ||= mergeGeometries(mood === 'shy'
    ? [...[-.3, .3].flatMap(x => [s(.15, W, x, .1, .96, 1, 1.15, .6), s(.085, K, x * .93, .08, 1.05, 1, 1.15, .6), s(.03, W, x * .93 + .03, .13, 1.1)]), s(.13, '#ff7fa8', -.52, -.14, .84, 1, .6, .4), s(.13, '#ff7fa8', .52, -.14, .84, 1, .6, .4), t(.07, .02, K, 0, -.13, 1.0, 0, 0, Math.PI, Math.PI)]
    : [...[-.34, .34].flatMap(x => [s(.21, W, x, .12, 1.08, 1, 1, .6), s(.1, K, x * .86, .08, 1.2, 1, 1, .5), s(.035, W, x * .86 + .04, .13, 1.25), b(.42, .1, .1, K, x, .36, 1.16, x > 0 ? .38 : -.38)]), t(.15, .034, K, 0, -.36, 1.13, 0, 0, Math.PI)]));
  const g = new THREE.Group(); g.add(new THREE.Mesh(geo, (shared.skin ||= skin()))); if (T.ink) g.add(new THREE.Mesh(geo, (shared.ink2 ||= ink(null, .012)))); return g;
}

// A whole planet. `angle` is the ring's angle on screen, counted anticlockwise.
export function planet(kind, { gold = false, angle = 0, boss = false } = {}) {
  const parts = anyOf(kind), root = new THREE.Group(), tilt = new THREE.Group(), spin = new THREE.Group();
  spin.add(shell(parts)); spin.rotation.y = Math.random() * 6;
  const band = ring(gold); tilt.add(spin, band); root.add(tilt); const lit = []; band.traverse(o => { if (o.material?.emissive && !gold) { o.material.emissive.copy(o.material.color); o.material.emissiveIntensity = 0; lit.push(o.material); } });
  const air = T.air ? '.4,.66,1.' : T.baked ? AIR[kind] : null; if (air) { const a = new THREE.Mesh(airGeo, airMat(air)); if (T.baked) a.scale.setScalar(.92); root.add(a); }
  if (kind === 'shy' && T.faces) root.add(face('shy'));
  const lean = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), .24), Z = V(0, 0, 1), q = new THREE.Quaternion();
  const cutOpen = a => {               // cut along screen angle a; returns two halves to animate
      const n = V(-Math.sin(a), Math.cos(a), 0); spin.updateWorldMatrix(true, false); spin.getWorldQuaternion(q);
      const local = n.clone().applyQuaternion(q.clone().invert());
      return [1, -1].map(side => {
        const outer = new THREE.Group(), h = half(parts, local.clone().multiplyScalar(side), side > 0); h.quaternion.copy(q); outer.add(h);
        const face = n.clone().multiplyScalar(-side);
        return { outer, side, n: n.clone().multiplyScalar(side), axis: V().crossVectors(face, Z).normalize(), clip: h.userData.clip,
          dispose() { h.userData.own.forEach(g => g.dispose()); h.traverse(m => m.material?.dispose()); outer.removeFromParent(); } };
      });
  };
  if (boss) {                          // three rings, turned one by one; only the next one glows
    band.traverse(m => m.material?.dispose()); band.removeFromParent(); if (T.faces) root.add(face('boss'));
    const rings = [0, 1, 2].map(i => { const live = ring(false, T.bright), idle = ring(false), g = new THREE.Group(); g.add(live, idle); g.scale.setScalar(.92 + i * .14); root.add(g); return { g, live, idle }; });
    return { root, spin, band: rings[2].live, parts, rings, angle: 0, turn() {}, open: a => cutOpen(a), dispose() { rings.forEach(r => r.g.traverse(m => m.material?.dispose())); root.removeFromParent(); },
      turnRing(i, a, step, time) { const r = rings[i]; r.g.visible = i >= step; r.live.visible = i === step; r.idle.visible = i > step; r.g.quaternion.setFromAxisAngle(Z, a).multiply(lean); if (i === step) r.live.scale.setScalar(1 + .025 * Math.sin(time * 7)); r.idle.traverse(m => { if (m.material) m.material.opacity = T.disc ? .4 : .5; }); } };
  }
  const o = { root, spin, band, parts, shine(k) { for (const m of lit) m.emissiveIntensity = k; }, turn(a) { o.angle = a; tilt.quaternion.setFromAxisAngle(Z, a).multiply(lean); },
    dispose() { band.traverse(m => m.material?.dispose()); root.removeFromParent(); },
    open: a => cutOpen(a) };
  o.turn(angle); return o;
}

const sunGeo = {};
const flare = (() => { let tex; return () => { if (tex) return tex; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = rngFrom(8); g.translate(128, 128); for (let i = 0; i < 46; i++) { g.rotate(TAU / 46); const l = lerp(74, 126, r()), q = g.createLinearGradient(44, 0, l, 0); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(44, -6); g.lineTo(l, 0); g.lineTo(44, 6); g.fill(); } return (tex = new THREE.CanvasTexture(c)); }; })();
export function sun() {
  const root = new THREE.Group(), spin = new THREE.Group(), N = 26, own = [];
  if (T.baked) {                       // a real, boiling star with a ragged crown of flares
    spin.add(new THREE.Mesh(globe, (shared.star ||= patch(new THREE.MeshBasicMaterial({ color: '#fff' }), 'star', s => { s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vP;void main() { vP=position;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vP;' + NOISE + 'void main() {').replace('#include <color_fragment>', 'float n=N(vP*5.)*.5+N(vP*11.)*.3+N(vP*24.)*.2;diffuseColor.rgb=mix(vec3(.9,.12,.0),mix(vec3(1.,.42,.02),vec3(1.,.86,.4),smoothstep(.45,.75,n)),smoothstep(.2,.5,n));'); }))));
    const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: flare(), color: '#ff6a14', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); f.scale.setScalar(5.4); f.position.z = -.3; root.add(f); own.push(f.material);
  } else {
    const geo = (sunGeo[id] ||= mergeGeometries([paint(new THREE.SphereGeometry(1, 32, 24), T.sun), ...Array.from({ length: N }, (_, k) => { const y = 1 - 2 * (k + .5) / N, a = k * 2.39996, w = Math.sqrt(1 - y * y); return paint(new THREE.ConeGeometry(T.bubbles ? .13 : .24, T.bubbles ? .95 : .62, 10).translate(0, 1.18, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, V(w * Math.cos(a), y, w * Math.sin(a)))), T.spike); })]));
    spin.add(new THREE.Mesh(geo, T.lamps ? (shared.sun ||= new THREE.MeshBasicMaterial({ vertexColors: true })) : (shared.skin ||= skin())));
    if (T.ink) spin.add(new THREE.Mesh(geo, (shared.ink3 ||= ink(null, .07))));
  }
  if (!T.ink) { const add = !!(T.lamps || T.baked), h = glow(add ? '#ff8a2a' : T.spike, add ? 6 : 4.2, add ? .8 : .4, add); h.position.z = -.6; root.add(h); own.push(h.material); }
  root.add(spin);
  return { root, spin, turn() {}, dispose() { own.forEach(m => m.dispose()); root.removeFromParent(); } };
}

// ---------- Power-ups in bubbles, the black hole, and the bridge between twins ----------
export const POWER = { comet: '#7fd8ff', magnet: '#ff6f8f', shield: '#8dff9f' };
export function power(kind) {
  const root = new THREE.Group(), spin = new THREE.Group(), o = find(kind); o.scale.setScalar(.95); spin.add(o); root.add(spin);
  const shellMat = new THREE.MeshPhysicalMaterial({ color: POWER[kind], transparent: true, opacity: .28, roughness: .05, clearcoat: 1, depthWrite: false }), bub = new THREE.Mesh(bubbleGeo, shellMat); bub.renderOrder = 4; root.add(bub);
  const h = glow(POWER[kind], 4, .7, !!T.lit && !T.ink); h.position.z = -.8; root.add(h);
  return { root, spin, turn() {}, dispose() { o.traverse(m => m.material?.dispose()); shellMat.dispose(); h.material.dispose(); root.removeFromParent(); } };
}
const bubbleGeo = new THREE.SphereGeometry(1.15, 32, 22);
const flat = new THREE.PlaneGeometry(1, 1);
const board = (frag, uniforms, size) => { const m = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, k: { value: 1 }, ...uniforms }, transparent: true, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float t,k;' + NOISE + frag + '\n' }), o = new THREE.Mesh(flat, m); o.scale.setScalar(size); return o; };
const END = 'gl_FragColor=vec4(c,a*k);\n#include <colorspace_fragment>\n}';
export function hole() {               // the far side of the disk is seen over the top, because light bends around the hole
  const root = new THREE.Group(), o = board(`void main(){vec2 p=u*4.4;p=mat2(.97,-.24,.24,.97)*p;float r=length(p),an=atan(p.y,p.x);
    float side=1.-.62*p.x/max(r,.01);vec3 hot=vec3(1.,.93,.78),mid=vec3(1.,.55,.16),cold=vec3(.62,.12,.10);
    vec2 q=vec2(p.x,p.y/.2);float d=length(q),da=atan(q.y,q.x),s=N(vec3(cos(da-t*1.6)*3.,sin(da-t*1.6)*3.,d*3.4))*.6+N(vec3(d*9.,da*1.5-t,1.))*.4;
    float disk=smoothstep(1.32,1.55,d)*(1.-smoothstep(2.7,4.,d))*(.45+.85*s);float front=step(p.y,0.);disk*=r<1.03?front:1.;vec3 dc=mix(hot,mix(mid,cold,smoothstep(2.2,3.7,d)),smoothstep(1.5,2.3,d));
    float up=smoothstep(-.25,.5,p.y),w=mix(.2,.62,up),arc=smoothstep(1.02,1.1,r)*(1.-smoothstep(1.1+w*.5,1.12+w,r))*mix(.4,1.,up)*(.55+.6*N(vec3(cos(an+t)*4.,sin(an+t)*4.,r*6.)));
    float ph=exp(-pow((r-1.05)/.035,2.));float black=1.-smoothstep(.99,1.02,r),halo=.62*exp(-max(r-1.,0.)*1.5)*(1.-smoothstep(3.4,4.3,r));
    vec3 g=dc*disk*side*1.35+mix(hot,mid,smoothstep(1.1,1.7,r))*arc*side*1.2+hot*ph;float a=clamp(max(max(black,halo),max(disk*.97,max(arc,ph))),0.,1.);vec3 c=g/max(a,.35);if(r<1.&&disk<.02)c=vec3(0.);${END}`, {}, 8.8);
  root.add(o); return { root, step(dt, k) { o.material.uniforms.t.value += dt; o.material.uniforms.k.value = k; }, dispose() { o.material.dispose(); root.removeFromParent(); } };
}
export function wormhole() {           // two mouths, each showing the sky on the other side
  const root = new THREE.Group(), mouths = [['.25,.95,.85', '.10,.16,.42'], ['1.,.45,.80', '.30,.08,.34']].map(([rim, sky]) => { const o = board(`void main(){vec2 p=u*1.7;float r=length(p),a0=atan(p.y,p.x);float tw=a0*3.+r*7.-t*3.;float sw=N(vec3(cos(a0)*2.+t*.3,sin(a0)*2.,r*4.-t*2.));
    vec2 b=p*(1.+1.6*smoothstep(.3,1.,r));vec3 st=vec3(${sky})*(.7+.8*N(vec3(b*3.,t*.2)));float z=H(floor(vec3(b*13.,3.)));st+=step(.955,z)*vec3(1.,.95,.85);
    float in1=1.-smoothstep(.93,.98,r),ring=exp(-pow((r-1.)/.085,2.)),glow=exp(-max(r-1.,0.)*4.5)*(.35+.4*sin(tw)*sw)*(1.-smoothstep(1.3,1.65,r));vec3 rc=vec3(${rim});vec3 c=mix(rc,st,in1);c+=rc*ring*.9+rc*in1*smoothstep(.45,1.,r)*(.3+.5*sin(tw))*sw;float a=clamp(in1+ring+max(glow,0.),0.,1.);${END}`, {}, 3.4); root.add(o); return o; });
  return { root, mouths, step(dt, k) { for (const o of mouths) { o.material.uniforms.t.value += dt; o.material.uniforms.k.value = k; } }, dispose() { mouths.forEach(o => o.material.dispose()); root.removeFromParent(); } };
}
export function pulsar() {             // a city-sized star with two beams, like a lighthouse
  const root = new THREE.Group(), own = [], use = m => (own.push(m), m), beams = new THREE.Group();
  const beam = `void main(){float x=u.x*.5+.5,w=x*.96+.02,y=abs(u.y)/w,e=1.-smoothstep(.55,1.,y),core=1.-smoothstep(0.,.35,y);float n=.75+.35*N(vec3(x*26.-t*14.,u.y*3.,t));vec3 c=mix(vec3(.30,.78,1.),vec3(.94,1.,1.),core);float a=e*(.36+.5*core)*n*(1.-.35*x);${END}`;
  const two = [0, Math.PI].map(a => { const g = new THREE.Group(), o = board(beam, {}, 1); use(o.material); o.position.x = .5; g.add(o); g.rotation.z = a; beams.add(g); return o; });
  root.add(beams); const h = glow('#7fd4ff', 6, .8, !!T.lit && !T.ink); use(h.material); root.add(h);
  const star = new THREE.Mesh(coreStar, use(new THREE.MeshBasicMaterial({ color: '#f2fdff' }))); root.add(star); if (T.ink) root.add(new THREE.Mesh(coreStar, use(ink(null, .12))));
  return { root, beams, star, reach(len, half) { for (const o of two) o.scale.set(len, len * Math.tan(half) * 2, 1), o.position.x = len / 2; }, step(dt, k) { two.forEach(o => { o.material.uniforms.t.value += dt; o.material.uniforms.k.value = k; }); star.rotation.y += dt * 20; }, dispose() { own.forEach(m => m.dispose()); root.removeFromParent(); } };
}
const coreStar = new THREE.SphereGeometry(1, 28, 20);
export function eclipse() {            // the Moon in front of the Sun: a black disc and its white crown
  const root = new THREE.Group(), o = board(`void main(){vec2 p=u*4.;float r=length(p),an=atan(p.y,p.x);float f=N(vec3(cos(an)*3.,sin(an)*3.,t*.15))*.6+N(vec3(cos(an)*9.,sin(an)*9.,t*.2))*.4;float cr=exp(-max(r-1.,0.)*(1.1+2.6*(1.-f)))*smoothstep(.97,1.02,r)*(1.-smoothstep(3.2,3.95,r));float bead=exp(-pow(length(p-vec2(.72,.72))/.17,2.));vec3 c=mix(vec3(.86,.92,1.),vec3(1.),cr)*step(.99,r);c=mix(c,vec3(1.,.97,.9),bead);float a=max(max(1.-smoothstep(.99,1.02,r),cr),bead);${END}`, {}, 8);
  root.add(o); return { root, step(dt, k) { o.material.uniforms.t.value += dt; o.material.uniforms.k.value = k; }, dispose() { o.material.dispose(); root.removeFromParent(); } };
}
// Ships. `lean` tips them with their movement; the miner has a pulling beam.
export function ship(type) {
  const root = new THREE.Group(), spin = new THREE.Group(), body = find(type === 'rescue' ? 'rescueShip' : 'minerShip'), own = []; body.scale.setScalar(1.35); spin.add(body); root.add(spin); let ray = null;
  if (type === 'miner') { ray = board(`void main(){float y=.5-u.y*.5,w=.3+.7*y,x=abs(u.x)/w,e=1.-smoothstep(.75,1.,x);float a=e*(.32+.22*sin(y*26.-t*13.))*(1.-.25*y);vec3 c=vec3(1.,.86,.35);${END}`, {}, 1); ray.visible = false; ray.position.z = -.4; own.push(ray.material); root.add(ray); }
  else { const h = glow('#7dffb0', 3.6, .55, !!T.lit && !T.ink); h.position.z = -.7; own.push(h.material); root.add(h); }
  return { root, spin, body, ray, turn() {}, dispose() { body.traverse(m => m.material?.dispose()); own.forEach(m => m.dispose()); root.removeFromParent(); } };
}
export function probe() { const o = find('probe'); o.scale.setScalar(.34); return { root: o, dispose() { o.traverse(m => m.material?.dispose()); o.removeFromParent(); } }; }
export const ghost = () => { const o = board('void main(){float r=length(u);float a=(smoothstep(.8,.97,r)*(1.-smoothstep(.97,1.,r))*.5+(1.-smoothstep(.96,1.,r))*.13);vec3 c=vec3(.05,.02,.1);if(r>.8)c=vec3(.72,.62,.95);' + END, {}, 2.1); return { root: o, dispose() { o.material.dispose(); o.removeFromParent(); } }; };

let bridgeGeo; export function bridge() {
  bridgeGeo ||= mergeGeometries([-.07, .07].map(z => paint(new THREE.CylinderGeometry(.03, .03, 1, 8).rotateZ(Math.PI / 2).translate(0, .05, z), '#fff')).concat(Array.from({ length: 9 }, (_, i) => paint(new THREE.BoxGeometry(.06, .025, .2), '#fff').translate(-.44 + i * .11, 0, 0))));
  const m = skin(null, { vertexColors: false }); m.color.set(T.baked ? '#b8ab92' : T.wall); const g = new THREE.Group(); g.add(new THREE.Mesh(bridgeGeo, m)); let i; if (T.ink) g.add(new THREE.Mesh(bridgeGeo, i = ink(null, .012)));
  return { root: g, dispose() { m.dispose(); i?.dispose(); g.removeFromParent(); } };
}

// ---------- Album finds: small models made of simple shapes ----------
const B = {
  s: (r, h, x, y, z, sx = 1, sy = 1, sz = 1) => paint(new THREE.SphereGeometry(r, 22, 16), h).scale(sx, sy, sz).translate(x, y, z),
  b: (w, hh, d, h, x, y, z, rz = 0, ry = 0) => paint(new THREE.BoxGeometry(w, hh, d), h).rotateZ(rz).rotateY(ry).translate(x, y, z),
  c: (a, b, hh, h, x, y, z, rz = 0, rx = 0, n = 20) => paint(new THREE.CylinderGeometry(a, b, hh, n), h).rotateZ(rz).rotateX(rx).translate(x, y, z),
  t: (r, w, h, x, y, z, rx = 0, ry = 0, arc = TAU, rz = 0) => paint(new THREE.TorusGeometry(r, w, 10, 28, arc), h).rotateZ(rz).rotateX(rx).rotateY(ry).translate(x, y, z),
};
const { s, b, c, t } = B, H = Math.PI / 2, W = '#ffffff', K = '#2a1f3d';
const eyes = (x, y, z, r = .06, gap = .2) => [s(r, K, x - gap, y, z), s(r, K, x + gap, y, z), s(r * .35, W, x - gap + r * .3, y + r * .4, z + r * .8), s(r * .35, W, x + gap + r * .3, y + r * .4, z + r * .8)];
const MODELS = {
  rescueShip: () => [s(.5, '#ffffff', 0, 0, 0, 1.5, .72, .8), s(.36, '#7fdcff', .34, .17, .06, 1.1, .75, .9), t(.42, .07, '#2fc46f', -.12, 0, 0, 0, H), b(.5, .1, 1.5, '#2fc46f', -.32, -.05, 0), c(.13, .17, .42, '#e9eef6', -.4, -.06, .72, H), c(.13, .17, .42, '#e9eef6', -.4, -.06, -.72, H), c(.17, .1, .2, '#4a5570', -.82, 0, 0, H), c(.03, .22, .42, '#ffb03a', -1.1, 0, 0, -H), b(.34, .11, .05, '#2fc46f', -.05, .02, .41), b(.11, .34, .05, '#2fc46f', -.05, .02, .41), b(.3, .34, .07, '#2fc46f', -.62, .36, 0, .35), s(.06, '#ff5f5f', -.7, .56, 0)],
  minerShip: () => [c(.72, .5, .34, '#f0a52e', 0, .1, 0, 0, 0, 12), c(.5, .72, .16, '#c9791c', 0, .34, 0, 0, 0, 12), s(.34, '#9fe8ff', 0, .42, .05, 1, .85, 1), c(.3, .18, .2, '#4a4458', 0, -.16, 0), ...[0, 1, 2, 3].flatMap(i => { const a = i * H + .78, x = Math.cos(a), z = Math.sin(a); return [c(.06, .06, .46, '#4a4458', x * .56, -.2, z * .56, x * .5), s(.11, '#e85535', x * .66, -.44, z * .66)]; }), ...Array.from({ length: 6 }, (_, i) => s(.065, i % 2 ? '#fff0a0' : '#ff6f5a', Math.cos(i * 1.047) * .71, .12, Math.sin(i * 1.047) * .71)), c(.025, .025, .36, '#4a4458', .2, .82, 0, -.2), s(.06, '#ff5f5f', .24, 1.0, 0)],
  comet: () => [s(.46, '#ffffff', .3, .3, 0), s(.5, '#7fd8ff', .22, .22, -.05), ...[[0, .8], [.24, .55], [-.24, .55]].map(([o, l]) => c(0, .17, l * 1.5, o ? '#a08cff' : '#5f9bff', -.3 - l * .3 + o, -.3 - l * .3 - o, 0, Math.PI * .75))],
  magnet: () => [t(.42, .17, '#ff4f6f', 0, .1, 0, 0, 0, Math.PI), c(.17, .17, .42, '#ff4f6f', -.42, -.1, 0), c(.17, .17, .42, '#ff4f6f', .42, -.1, 0), c(.175, .175, .24, W, -.42, -.42, 0), c(.175, .175, .24, W, .42, -.42, 0)],
  shield: () => { const h = new THREE.Shape(); h.moveTo(0, .8); h.quadraticCurveTo(.35, .6, .68, .58); h.quadraticCurveTo(.72, -.35, 0, -.82); h.quadraticCurveTo(-.72, -.35, -.68, .58); h.quadraticCurveTo(-.35, .6, 0, .8); const e = (k, d, z, c) => paint(new THREE.ExtrudeGeometry(h, { depth: d, bevelSize: .04, bevelThickness: .04, bevelSegments: 2 }).scale(k, k, 1).translate(0, 0, z), c); return [e(1, .16, -.08, '#2fae5e'), e(.72, .1, .08, '#eaffef')]; },
  gnome: () => [s(.42, '#3f7fd0', 0, -.42, 0, 1, .95, .9), s(.3, '#ffd2b0', 0, .05, .05), c(0, .36, .85, '#e8402f', 0, .55, 0, .08), s(.32, W, 0, -.2, .22, .95, 1.15, .55), s(.08, '#ff9f80', 0, .06, .36), s(.04, K, -.12, .14, .32), s(.04, K, .12, .14, .32), t(.42, .05, '#5a3320', 0, -.5, 0, H), s(.16, '#5a3320', -.17, -.8, .12, 1, .6, 1.4), s(.16, '#5a3320', .17, -.8, .12, 1, .6, 1.4)],
  snail: () => [s(.3, '#ffcf9a', -.05, -.6, 0, 2.6, .5, .9), s(.24, '#ffcf9a', .62, -.32, 0, 1, 1.4, .9), t(.3, .2, '#ff7f6a', -.12, -.06, 0), s(.3, '#ffb08a', -.12, -.06, 0, 1, 1, .8), s(.13, '#ff7f6a', -.12, -.06, .24), c(.03, .03, .34, '#ffcf9a', .58, .08, .1, -.15), c(.03, .03, .34, '#ffcf9a', .72, .08, -.1, -.3), s(.08, W, .6, .28, .1), s(.08, W, .78, .26, -.1), s(.045, K, .65, .28, .14), s(.045, K, .83, .26, -.06), b(.3, .03, .5, '#4f8fe0', -.62, .12, 0, .6)],
  bottle: () => [c(.34, .34, .8, '#8fe0c4', -.15, 0, 0, H), s(.34, '#8fe0c4', -.55, 0, 0, .5, 1, 1), s(.34, '#8fe0c4', .25, 0, 0, .9, 1, 1), c(.13, .13, .4, '#8fe0c4', .68, 0, 0, H), c(.12, .12, .2, '#b9793f', .94, 0, 0, H), b(.6, .34, .02, '#fff4d8', -.15, .02, .35), b(.4, .03, .02, '#b08a5a', -.15, .1, .365), b(.3, .03, .02, '#b08a5a', -.2, 0, .365), s(.6, '#ffe3a8', 0, -.42, 0, 1.5, .2, .9)],
  crab: () => [s(.5, '#ff6b4a', 0, -.15, 0, 1.35, .75, 1), ...[-1, 1].flatMap(d => [s(.24, '#ff6b4a', d * .82, .42, .1, .9, 1.2, .7), s(.1, '#ffd9c4', d * .82, .52, .2), c(.07, .07, .45, '#ff6b4a', d * .7, .08, .1, d * -.4), c(.05, .05, .4, '#ff6b4a', d * .24, .3, .15), s(.1, W, d * .24, .54, .15), s(.055, K, d * .24, .55, .23), ...[0, 1, 2].map(i => c(.045, .03, .45, '#e85535', d * (.6 + i * .06), -.45, .3 - i * .28, d * .7))]), t(.13, .025, K, 0, -.12, .5, 0, 0, Math.PI, Math.PI)],
  igloo: () => [paint(new THREE.SphereGeometry(.75, 24, 12, 0, TAU, 0, H), '#eaf6ff').translate(0, -.4, 0), ...[0, 1, 2].map(i => t([.75, .66, .45][i], .018, '#a9cdec', 0, [-.36, -.04, .2][i], 0, H)), c(.3, .3, .5, '#d6ebfc', 0, -.4, .72, 0, H), c(.21, .21, .04, '#2f4f8a', 0, -.4, .98, 0, H), s(.9, W, 0, -.5, .1, 1.1, .12, 1.15), b(.05, .5, .05, '#b9793f', .5, .3, 0), b(.26, .16, .02, '#ff5f7a', .64, .46, 0)],
  mammoth: () => [s(.55, '#a8683f', -.12, -.05, 0, 1.2, 1, .95), s(.42, '#a8683f', .5, .25, 0), s(.24, '#7d4a2b', .42, .62, 0, 1.2, .7, 1.1), ...[[-.5, .25], [-.5, -.25], [.25, .25], [.25, -.25]].map(([x, z]) => c(.16, .18, .5, '#8a5432', x, -.58, z)), ...[0, 1, 2, 3].map(i => s(.13 - i * .014, '#a8683f', .88 + [0, .06, .08, .16][i], .12 - i * .16, 0)), t(.28, .05, '#fff6df', .74, -.02, .2, 0, .5, 2, -2), t(.28, .05, '#fff6df', .74, -.02, -.2, 0, -.5, 2, -2), s(.22, '#94583a', .34, .28, .38, .9, 1.2, .3), s(.22, '#94583a', .34, .28, -.38, .9, 1.2, .3), s(.05, K, .8, .36, .2), s(.05, K, .8, .36, -.2)],
  umbrella: () => [...Array.from({ length: 8 }, (_, i) => paint(new THREE.SphereGeometry(.8, 5, 10, i / 8 * TAU, TAU / 8, 0, 1.45), i % 2 ? '#ffd23a' : '#ff5f8f').scale(1, .75, 1).translate(0, .05, 0)), c(.03, .03, 1.25, '#8a4b2f', 0, -.15, 0), s(.05, '#8a4b2f', 0, .7, 0), t(.13, .035, '#8a4b2f', .13, -.78, 0, 0, 0, Math.PI, Math.PI)],
  icecream: () => [c(.36, .04, .95, '#e0a35a', 0, -.5, 0, 0, 0, 16), ...[0, 1, 2].map(i => t(.31 - i * .09, .015, '#b9793f', 0, -.15 - i * .24, 0, H)), s(.36, '#ff9cc4', 0, .1, 0), t(.3, .08, '#ff9cc4', 0, -.03, 0, H), s(.31, '#fff1c9', .03, .48, 0), s(.26, '#8fe0c0', -.02, .8, 0), s(.09, '#e8203f', 0, 1.06, 0), b(.05, .4, .05, '#8a4b2f', .24, .98, 0, -.4)].map(g => g.scale(.86, .86, .86).translate(0, -.08, 0)),
  letter: () => [b(1.3, .85, .08, '#fff4e4', 0, 0, 0), b(.86, .05, .1, '#f0c9b0', -.33, .16, .02, -.56), b(.86, .05, .1, '#f0c9b0', .33, .16, .02, .56), s(.14, '#ff3f6f', -.09, .02, .1, 1, 1, .5), s(.14, '#ff3f6f', .09, .02, .1, 1, 1, .5), c(0, .2, .26, '#ff3f6f', 0, -.13, .1, Math.PI).scale(1, 1, 1), s(.1, '#ff8fb0', .62, .62, 0), s(.1, '#ff8fb0', .76, .62, 0), c(0, .16, .2, '#ff8fb0', .69, .5, 0, Math.PI)],
  teddy: () => [s(.48, '#b9793f', 0, -.4, 0, 1, 1, .9), s(.32, '#f0cf9e', 0, -.4, .22, 1, 1, .7), s(.4, '#b9793f', 0, .28, .05), s(.15, '#b9793f', -.32, .58, 0), s(.15, '#b9793f', .32, .58, 0), s(.09, '#f0cf9e', -.32, .58, .09), s(.09, '#f0cf9e', .32, .58, .09), s(.18, '#f0cf9e', 0, .18, .36, 1.1, .85, .8), s(.06, K, 0, .24, .5), s(.055, K, -.16, .36, .4), t(.05, .018, '#4f8fe0', .16, .36, .41), s(.17, '#b9793f', -.5, -.3, .1, 1, 1.4, 1), s(.17, '#b9793f', .5, -.3, .1, 1, 1.4, 1), s(.2, '#b9793f', -.3, -.76, .28), s(.2, '#b9793f', .3, -.76, .28), s(.1, '#f0cf9e', -.3, -.76, .43), s(.1, '#f0cf9e', .3, -.76, .43), b(.3, .16, .06, '#e8402f', 0, -.06, .38)],
  telescope: () => { const g = [c(.26, .26, .6, '#d99a2f', .42, 0, 0, H), c(.3, .3, .08, '#ffcf5a', .74, 0, 0, H), c(.25, .25, .02, '#9fe0ff', .79, 0, 0, H), c(.2, .2, .5, '#8a4b2f', -.08, 0, 0, H), c(.23, .23, .06, '#ffcf5a', -.02, 0, 0, H), c(.14, .14, .4, '#d99a2f', -.48, 0, 0, H), c(.17, .17, .08, '#ffcf5a', -.7, 0, 0, H)].map(q => q.rotateZ(.45).translate(0, .3, 0)); return [...g, ...[0, 1, 2].map(i => c(.04, .03, 1, '#8a4b2f', Math.cos(i * 2.09) * .26, -.36, Math.sin(i * 2.09) * .26).translate(0, 0, 0)), s(.1, '#ffcf5a', 0, .14, 0)]; },
  clock: () => [c(.72, .72, .24, '#d99a2f', 0, 0, 0, 0, H, 40), c(.6, .6, .04, '#fff6df', 0, 0, .13, 0, H, 40), ...Array.from({ length: 12 }, (_, i) => s(i % 3 ? .03 : .055, '#8a4b2f', Math.sin(i / 12 * TAU) * .49, Math.cos(i / 12 * TAU) * .49, .16)), b(.05, .4, .03, K, .1, .14, .18, -.6), b(.05, .28, .03, K, -.1, .06, .18, .9), s(.06, '#e8402f', 0, 0, .19), s(.22, '#ffcf5a', -.42, .74, 0, 1, .8, 1), s(.22, '#ffcf5a', .42, .74, 0, 1, .8, 1), c(.05, .05, .3, '#8a4b2f', -.45, -.7, 0, -.5), c(.05, .05, .3, '#8a4b2f', .45, -.7, 0, .5)],
  star: () => { const h = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + H, r = i % 2 ? .36 : .78; h[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } h.closePath(); return [paint(new THREE.ExtrudeGeometry(h, { depth: .16, bevelSize: .09, bevelThickness: .1, bevelSegments: 3 }).translate(0, 0, -.08), '#ffd23a'), ...eyes(0, .06, .2, .065, .16), s(.07, '#ff9f5a', -.3, -.08, .17, 1, .6, .4), s(.07, '#ff9f5a', .3, -.08, .17, 1, .6, .4), t(.07, .02, K, 0, -.06, .2, 0, 0, Math.PI, Math.PI)]; },
  probe: () => [b(.42, .5, .42, '#d8b04a', 0, -.05, 0), b(.44, .1, .44, '#8f8f98', 0, .08, 0), c(.5, .12, .22, '#f0f0f2', 0, .48, 0), c(.03, .03, .3, '#8f8f98', 0, .7, 0), s(.06, '#ff5f4a', 0, .87, 0), ...[-1, 1].flatMap(d => [b(.7, .42, .03, '#2f4f9f', d * .68, -.05, 0), b(.72, .025, .04, '#c9d2e8', d * .68, .03, 0), b(.72, .025, .04, '#c9d2e8', d * .68, -.13, 0), b(.025, .44, .04, '#c9d2e8', d * .68, -.05, 0)]), c(.02, .02, .7, '#8f8f98', .1, -.6, .1, .3), c(.12, .16, .16, '#6f6f78', -.08, -.38, 0)],
  crane: () => { const f = (p, h) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(p.flatMap(() => [0, 0]), 2)); g.computeVertexNormals(); return paint(g, h); }, two = (p, h) => [f(p, h), f([p[0], p[2], p[1]].map(q => q.map((v, i) => v - (i === 2 ? .004 : 0))), h)]; return [...two([[-.35, -.3, 0], [.35, -.3, 0], [0, .12, .16]], '#ff7f8f'), ...two([[-.35, -.3, 0], [.35, -.3, 0], [0, .12, -.16]], '#e8606f'), ...two([[-.28, -.12, .05], [.28, -.12, .05], [-.1, .7, .85]], '#ff97a5'), ...two([[-.28, -.12, -.05], [.28, -.12, -.05], [-.1, .7, -.85]], '#ff97a5'), ...two([[.2, -.3, .04], [.3, -.12, -.04], [.95, .55, 0]], '#ff7f8f'), ...two([[.95, .55, 0], [.82, .42, .03], [1.12, .32, 0]], '#ffd23a'), ...two([[-.2, -.3, .04], [-.3, -.12, -.04], [-1, .5, 0]], '#e8606f')]; },
  shell: () => [...[-1, 1].flatMap(d => Array.from({ length: 9 }, (_, i) => { const a = (i - 4) * .3; return s(.13, i % 2 ? '#ffb3cf' : '#ff8fb5', 0, 0, 0, .75, 3.2, .8).translate(0, .4, 0).rotateZ(a).rotateX(d > 0 ? -.35 : 1.75).translate(0, -.45, d > 0 ? -.12 : .05); })), s(.23, '#fffdf5', 0, -.2, .3), s(.07, W, -.07, -.12, .48), s(.16, '#e87fa5', 0, -.5, -.08, 1.8, .7, .8)],
  ginger: () => { const g = '#c9803f', w = '#fff6ea'; return [s(.36, g, 0, .48, 0, 1, 1, .4), s(.36, g, 0, -.12, 0, 1, 1.15, .4), s(.15, g, -.48, .06, 0, 1.8, .9, .85), s(.15, g, .48, .06, 0, 1.8, .9, .85), s(.17, g, -.22, -.62, 0, .95, 1.7, .8), s(.17, g, .22, -.62, 0, .95, 1.7, .8), s(.045, K, -.12, .55, .15), s(.045, K, .12, .55, .15), t(.12, .022, w, 0, .44, .15, 0, 0, Math.PI, Math.PI), s(.055, '#e8203f', 0, .08, .16), s(.055, '#4fc765', 0, -.12, .16), s(.055, '#ffd23a', 0, -.32, .15), ...[[-.62, .06], [.62, .06], [-.22, -.78], [.22, -.78]].map(([x, y]) => t(.09, .02, w, x, y, .11, 0, 0))]; },
  angklung: () => { const h = '#e0b45f', d = '#a8702f'; return [b(1.4, .08, .1, d, 0, -.62, 0), b(1.4, .06, .08, d, 0, .3, 0), ...[-.66, 0, .66].map((x, i) => b(.06, [1.45, 1.2, .95][i], .08, d, x, [.1, -.02, -.15][i], 0)), ...[[-.34, 1.1, .1], [.34, .8, .085]].flatMap(([x, l, r]) => [c(r, r, l, h, x, -.5 + l / 2, 0), t(r, .02, d, x, -.5 + l * .3, 0, H), t(r, .02, d, x, -.5 + l * .7, 0, H), c(r * .75, r * .75, .02, '#5a3418', x, -.5 + l + .002, 0), c(.05, .05, .3, h, x, -.6, 0, H)]), s(.07, '#d8402f', -.66, .85, 0), s(.06, '#d8402f', 0, .6, 0), s(.06, '#d8402f', .66, .35, 0)]; },
  dragon: () => [s(.55, '#4fc7a0', 0, -.25, 0, 1.15, .8, 1), s(.4, '#ffe6a8', 0, -.33, .22, 1, .8, .9), s(.36, '#4fc7a0', .15, .25, .35), s(.2, '#7fe0bf', .15, .16, .63, 1.2, .75, 1), c(.015, .015, .16, K, .02, .32, .68, H), c(.015, .015, .16, K, .3, .32, .68, H), c(0, .07, .22, '#ffb03a', 0, .62, .25, .2), c(0, .07, .22, '#ffb03a', .32, .62, .25, -.2), t(.6, .12, '#4fc7a0', 0, -.5, 0, H, 0, 3.6, .4), c(0, .14, .3, '#ffb03a', -.62, -.5, .28, .6), b(.5, .34, .05, '#ff8f6b', -.5, .15, -.2, .5, .3), b(.5, .34, .05, '#ff8f6b', .62, .15, -.25, -.5, -.3)],
  mushroom: () => [c(.3, .38, .75, '#fff1dc', 0, -.35, 0), s(.72, '#f0504f', 0, .05, 0, 1, .72, 1), c(.6, .6, .06, '#ffe3c4', 0, .0, 0), s(.13, W, .3, .38, .4), s(.1, W, -.35, .4, .3), s(.12, W, 0, .55, .1), s(.1, W, .55, .2, .2), c(.13, .13, .08, '#8a4b2f', 0, -.42, .33, 0, H), b(.26, .28, .08, '#8a4b2f', 0, -.58, .33), c(.09, .09, .06, '#ffd23a', .2, -.18, .27, 0, H), b(.14, .3, .14, '#a97bd6', -.35, .55, -.1)],
  chest: () => [b(1.1, .5, .7, '#a8622f', 0, -.3, 0), c(.35, .35, 1.1, '#a8622f', 0, .1, -.16, H), b(.1, .54, .74, '#ffc93a', -.4, -.3, 0), b(.1, .54, .74, '#ffc93a', .4, -.3, 0), c(.37, .37, .1, '#ffc93a', -.4, .1, -.16, H), c(.37, .37, .1, '#ffc93a', .4, .1, -.16, H), b(.2, .22, .08, '#ffe27a', 0, -.12, .38), s(.12, '#ff5fa2', -.2, .02, .25), s(.13, '#ffd23a', .02, .04, .26), s(.11, '#3fc7ff', .22, .02, .25), s(.1, '#ffd23a', -.02, .0, .38)],
  submarine: () => [s(.5, '#2fb5a8', 0, -.1, 0, 1.55, .9, .9), b(.42, .32, .34, '#2fb5a8', 0, .4, 0), c(.05, .05, .4, '#ffb35a', .1, .7, 0), b(.22, .1, .1, '#ffb35a', .17, .9, 0), ...[-.4, 0, .4].flatMap(x => [t(.13, .035, '#ffb35a', x, -.05, .43), s(.12, '#fff2c9', x, -.05, .38)]), b(.06, .6, .12, '#ffb35a', -.86, -.1, 0), b(.06, .12, .6, '#ffb35a', -.86, -.1, 0), b(.3, .06, 1, '#ffb35a', .1, -.2, 0)],
  bones: () => { const w = '#fff6df'; return [s(.27, w, .72, .42, 0, 1.25, .85, .8), b(.34, .1, .24, w, .92, .22, 0, -.1), s(.07, K, .76, .5, .19), s(.05, K, 1, .48, .1), ...Array.from({ length: 11 }, (_, i) => s(.085, w, .5 - i * .14, .28 - Math.sin(i / 10 * 2.6) * .22 + (i > 7 ? (i - 7) * .06 : 0), 0)), ...[0, 1, 2, 3].map(i => t(.24 - i * .02, .035, w, .26 - i * .15, -.08, 0, 0, H, TAU)), c(.05, .05, .5, w, -.28, -.4, .16, .15), c(.05, .05, .5, w, -.28, -.4, -.16, .15), c(.035, .035, .3, w, .36, -.25, .14, -.5), c(.035, .035, .3, w, .36, -.25, -.14, -.5), s(.09, w, -.24, -.66, .16, 1.6, .6, 1), s(.09, w, -.24, -.66, -.16, 1.6, .6, 1)]; },
  owl: () => [s(.55, W, 0, -.15, 0, 1, 1.15, .92), s(.42, W, 0, .42, .04), s(.17, '#d9e6ff', -.17, .46, .32, 1, 1, .5), s(.17, '#d9e6ff', .17, .46, .32, 1, 1, .5), s(.09, '#ffc21a', -.17, .46, .41), s(.09, '#ffc21a', .17, .46, .41), s(.05, K, -.17, .46, .48), s(.05, K, .17, .46, .48), c(0, .06, .15, '#ff9a3c', 0, .34, .45, 0, 2.6), s(.25, '#c9d8ff', -.5, -.15, 0, .5, 1.6, 1), s(.25, '#c9d8ff', .5, -.15, 0, .5, 1.6, 1), ...[[-.12, 0], [.12, 0], [0, -.16], [-.2, -.2], [.2, -.2]].map(([x, y]) => s(.04, '#9fb4e6', x, y, .5)), s(.09, '#ff9a3c', -.16, -.78, .16, 1, .5, 1.5), s(.09, '#ff9a3c', .16, -.78, .16, 1, .5, 1.5)],
  balloon: () => [...Array.from({ length: 8 }, (_, i) => paint(new THREE.SphereGeometry(.62, 6, 20, i / 8 * TAU, TAU / 8), i % 2 ? '#fff4e0' : '#ff5d7a').scale(1, 1.1, 1).translate(0, .28, 0)), c(.3, .16, .24, '#ff5d7a', 0, -.36, 0), ...[[-.13, -.13], [.13, -.13], [-.13, .13], [.13, .13]].map(([x, z]) => c(.015, .015, .3, '#8a4b2f', x, -.58, z)), b(.34, .24, .34, '#b9793f', 0, -.82, 0), b(.38, .05, .38, '#8a4b2f', 0, -.7, 0)],
  whale: () => [s(.6, '#6fa8ff', .1, 0, 0, 1.35, .9, 1), s(.56, '#eaf3ff', .16, -.14, 0, 1.25, .75, .97), s(.2, '#6fa8ff', -.72, .1, 0, 1.6, .8, .7), s(.2, '#6fa8ff', -.98, .26, .2, 1, .4, 1.3), s(.2, '#6fa8ff', -.98, .26, -.2, 1, .4, 1.3), s(.06, K, .62, .02, .45), s(.06, K, .62, .02, -.45), s(.18, '#5a90ee', .2, -.28, .58, .9, .4, 1.4), s(.18, '#5a90ee', .2, -.28, -.58, .9, .4, 1.4), s(.14, W, .2, .7, 0), s(.1, W, .06, .8, 0), s(.1, W, .34, .82, 0), c(.03, .03, .2, W, .2, .58, 0)],
  cupcake: () => [...[c(.5, .36, .55, '#6fd3e8', 0, -.45, 0, 0, 0, 14)], ...Array.from({ length: 14 }, (_, i) => c(.03, .022, .56, '#d9f8ff', Math.cos(i / 14 * TAU) * .43, -.45, Math.sin(i / 14 * TAU) * .43)), t(.38, .2, '#ff8fc0', 0, -.12, 0, H), s(.42, '#ff8fc0', 0, -.12, 0, 1, .6, 1), t(.24, .17, '#ffa9d0', 0, .14, 0, H), s(.26, '#ffc2de', 0, .32, 0, 1, .9, 1), s(.14, '#f0304f', 0, .62, 0), c(.012, .012, .2, '#4a8a3a', .04, .78, 0, -.3), ...Array.from({ length: 12 }, (_, i) => b(.1, .035, .035, ['#ffd23a', '#fff', '#7de3ff'][i % 3], Math.cos(i * 2.4) * .5, -.04 + (i % 3) * .08, Math.sin(i * 2.4) * .5, i, i))],
  robot: () => [b(.7, .6, .5, '#6fc6d9', 0, -.25, 0), b(.56, .42, .44, '#8fe0ef', 0, .34, 0), b(.46, .24, .04, K, 0, .36, .22), s(.07, '#ffe27a', -.12, .36, .24), s(.07, '#ffe27a', .12, .36, .24), c(.02, .02, .2, '#8a86b0', 0, .64, 0), s(.07, '#ff5f7a', 0, .77, 0), c(.08, .08, .5, '#8a86b0', -.46, -.25, 0, .3), c(.08, .08, .5, '#8a86b0', .46, -.25, 0, -.3), s(.11, '#ff9a3c', -.54, -.5, 0), s(.11, '#ff9a3c', .54, -.5, 0), b(.2, .22, .28, '#ff9a3c', -.18, -.68, .03), b(.2, .22, .28, '#ff9a3c', .18, -.68, .03), s(.07, '#ff5f7a', -.15, -.15, .25), s(.07, '#ffe27a', .02, -.15, .25), c(.04, .04, .24, '#ffc93a', .1, -.2, -.36, 0, H), t(.12, .04, '#ffc93a', -.02, -.2, -.5), t(.12, .04, '#ffc93a', .22, -.2, -.5)],
  rabbit: () => [s(.5, '#fff7ee', 0, -.35, 0, 1, .95, 1), s(.4, '#fff7ee', 0, .2, .1), s(.12, '#fff7ee', -.17, .74, 0, .85, 2.6, .6), s(.12, '#fff7ee', .2, .7, 0, .85, 2.4, .6), s(.07, '#ffb3cc', -.17, .74, .06, .8, 2.8, .4), s(.07, '#ffb3cc', .2, .7, .06, .8, 2.6, .4), ...eyes(0, .24, .46, .055, .15), s(.045, '#ff7fa6', 0, .14, .5), s(.07, '#ffc9da', -.24, .12, .42, 1, .7, .5), s(.07, '#ffc9da', .24, .12, .42, 1, .7, .5), s(.13, '#fff7ee', -.2, -.72, .32, 1, .7, 1.5), s(.13, '#fff7ee', .2, -.72, .32, 1, .7, 1.5), s(.18, '#ffe27a', 0, -.3, .5), s(.16, W, 0, -.5, -.5)],
  crown: () => [c(.6, .54, .34, '#ffc21a', 0, -.35, 0, 0, 0, 40), t(.56, .06, '#ffdf6b', 0, -.52, 0, H), t(.6, .05, '#ffdf6b', 0, -.2, 0, H), ...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * TAU + .52, x = Math.cos(a) * .56, z = Math.sin(a) * .56; return [c(0, .19, .55, '#ffc21a', x, .06, z), s(.09, ['#ff4f7a', '#4fc7ff', '#7be06a'][i % 3], x, .37, z), s(.08, ['#4fc7ff', '#7be06a', '#ff4f7a'][i % 3], x * 1.04, -.35, z * 1.04)]; }).flat(), s(.46, '#c0305a', 0, -.1, 0, 1, .7, 1)],
};
const findGeo = {};
export function find(name) {
  const geo = (findGeo[name] ||= mergeGeometries(MODELS[name]())), g = new THREE.Group();
  const m = skin(null, { side: THREE.FrontSide }); g.add(new THREE.Mesh(geo, m));
  if (T.ink) g.add(new THREE.Mesh(geo, ink(null, .024)));
  return g;
}
export const findGeometry = name => (findGeo[name] ||= mergeGeometries(MODELS[name]()));
