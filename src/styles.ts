// Draft only: whole-screen art styles drawn over the same scene, to compare looks. Not wired into the shipped game.
import * as THREE from 'three';

export type ArtStyle = 'none' | 'toon' | 'watercolor' | 'pixel' | 'woodcut';
const MODE: Record<ArtStyle, number> = { none: 0, toon: 1, watercolor: 2, pixel: 3, woodcut: 4 };

/** Swap lit materials for banded (toon) ones, once per material, so light falls in a few flat steps. */
const toonCache = new Map<string, THREE.Material>();
const ramps = new Map<number, THREE.DataTexture>();
function toon(m: THREE.Material, steps: number) {
  const key = m.uuid + steps;
  const hit = toonCache.get(key);
  if (hit) return hit;
  const src = m as THREE.MeshLambertMaterial;
  if (!('color' in src) || (m as THREE.ShaderMaterial).isShaderMaterial || (m as THREE.MeshBasicMaterial).isMeshBasicMaterial) { toonCache.set(key, m); return m; }
  let ramp = ramps.get(steps);
  if (!ramp) {
    const px = new Uint8Array(steps * 4);
    for (let i = 0; i < steps; i++) px.set([0, 0, 0, 255].map((v, k) => (k < 3 ? 150 + (105 * i) / (steps - 1) : 255)), i * 4);
    ramp = new THREE.DataTexture(px, steps, 1);
    ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
    ramp.needsUpdate = true;
    ramps.set(steps, ramp);
  }
  const t = new THREE.MeshToonMaterial({ color: src.color, map: src.map ?? null, vertexColors: src.vertexColors, gradientMap: ramp,
    transparent: src.transparent, opacity: src.opacity, side: src.side });
  toonCache.set(key, t);
  return t;
}

const QUAD_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const QUAD_FRAG = `
precision highp float;
uniform sampler2D tColor, tNormal, tDepth; uniform vec2 res; uniform int mode; uniform float px;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float edgeAt(vec2 uv, float w) {
  vec2 o = w / res;
  vec3 n0 = texture2D(tNormal, uv).xyz;
  float d0 = texture2D(tDepth, uv).x, e = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 k = i == 0 ? vec2(o.x, 0) : i == 1 ? vec2(-o.x, 0) : i == 2 ? vec2(0, o.y) : vec2(0, -o.y);
    e = max(e, length(texture2D(tNormal, uv + k).xyz - n0) * 1.1);
    e = max(e, abs(texture2D(tDepth, uv + k).x - d0) * 160.0);
  }
  return smoothstep(0.35, 0.8, e);
}
vec3 sat(vec3 c, float s) { return mix(vec3(lum(c)), c, s); }
// a fixed palette of earth, grass, sea and cloth: the pixel style snaps every colour to the nearest
const int NP = 20;
vec3 pal(int i) {
  vec3 p[20];
  p[0]=vec3(.09,.08,.10); p[1]=vec3(.24,.20,.19); p[2]=vec3(.42,.36,.30); p[3]=vec3(.62,.55,.46); p[4]=vec3(.88,.84,.72);
  p[5]=vec3(.18,.32,.16); p[6]=vec3(.30,.50,.20); p[7]=vec3(.48,.68,.26); p[8]=vec3(.72,.82,.40);
  p[9]=vec3(.10,.22,.38); p[10]=vec3(.16,.42,.62); p[11]=vec3(.32,.66,.78); p[12]=vec3(.66,.88,.86);
  p[13]=vec3(.84,.78,.58); p[14]=vec3(.66,.46,.26); p[15]=vec3(.62,.18,.16); p[16]=vec3(.86,.36,.22);
  p[17]=vec3(.96,.78,.30); p[18]=vec3(.70,.68,.58); p[19]=vec3(.98,.98,.94);
  return p[i];
}
float bayer(vec2 p) { int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0)); int i = x + y * 4;
  float m[16]; m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.;
  for (int k = 0; k < 16; k++) if (k == i) return m[k] / 16.0 - 0.5; return 0.0; }
void main() {
  vec2 uv = vUv; vec2 fc = uv * res;
  vec3 col;
  if (mode == 1) { // toon: banded light, strong colour, a thick ink line round every shape
    col = sat(texture2D(tColor, uv).rgb, 1.2);
    col = floor(col * 5.0 + 0.5) / 5.0 * 0.85 + col * 0.15; // few flat tones
    float e = edgeAt(uv, 2.2 * px);
    col = mix(col, vec3(0.10, 0.07, 0.06), e);
  } else if (mode == 2) { // watercolour: soft wobbling washes on rough paper, pigment pooled at the edges, broken brown lines
    vec2 wob = (vec2(noise(fc / 30.0), noise(fc / 30.0 + 7.3)) - 0.5) * 7.0 / res;
    vec3 c = vec3(0.0);
    for (int i = 0; i < 8; i++) { float a = float(i) * 0.785; c += texture2D(tColor, uv + wob + vec2(cos(a), sin(a)) * 3.0 * px / res).rgb; }
    c = sat(c / 8.0, 0.8);
    float dens = noise(fc / 55.0) * 0.6 + noise(fc / 13.0) * 0.4; // uneven pigment
    vec3 paper = vec3(0.97, 0.94, 0.86);
    col = mix(paper, c, 0.72 + 0.28 * dens);
    float e = edgeAt(uv + wob, 1.2 * px);
    col *= 1.0 - e * 0.22;
    col = mix(col, vec3(0.38, 0.27, 0.18), e * 0.6 * step(0.42, noise(fc / 5.0)));
    float grain = noise(fc / 1.5) * 0.5 + noise(fc / 4.0) * 0.5;
    col *= 0.92 + 0.1 * grain;
    float v = length(uv - 0.5); col = mix(col, col * vec3(0.85, 0.78, 0.66), smoothstep(0.42, 0.78, v));
  } else if (mode == 3) { // pixel art: big pixels, a small palette, ordered dither, one-pixel outlines
    float s = 3.0 * px;
    vec2 cell = floor(fc / s); vec2 cuv = (cell + 0.5) * s / res;
    vec3 c = sat(texture2D(tColor, cuv).rgb, 1.15);
    c += bayer(cell) * 0.05;
    float best = 1e9; vec3 pick = c;
    for (int i = 0; i < NP; i++) { vec3 d = pal(i) - c; float dd = dot(d, d); if (dd < best) { best = dd; pick = pal(i); } }
    col = pick;
    float e = edgeAt(cuv, s * 0.9);
    col = mix(col, pal(0) * 0.8 + col * 0.2, step(0.5, e));
  } else { // woodcut print: cream paper, brown-black ink, shade cut as hatching, a touch of colour left on cloth and sea
    vec3 c = texture2D(tColor, uv).rgb;
    float l = lum(c);
    vec3 paper = vec3(0.94, 0.89, 0.77), ink = vec3(0.16, 0.11, 0.08);
    float w = 5.0 * px;
    float h1 = step(fract((fc.x + fc.y) / w), 0.42), h2 = step(fract((fc.x - fc.y) / w), 0.42), h3 = step(fract(fc.y / (w * 0.8)), 0.5);
    float inked = l < 0.1 ? 1.0 : l < 0.2 ? max(h1, max(h2, h3)) : l < 0.3 ? max(h1, h2) : l < 0.42 ? h1 : 0.0;
    float chroma = length(c - vec3(l));
    vec3 tint = mix(paper, sat(c, 1.4) * 1.1, smoothstep(0.08, 0.3, chroma) * 0.6);
    col = mix(tint, ink, inked * 0.92);
    float e = edgeAt(uv, 1.4 * px);
    col = mix(col, ink, e);
    col *= 0.94 + 0.08 * noise(fc / 2.0);
  }
  gl_FragColor = vec4(col, 1.0);
}`;

/** Draws the scene through one of the styles. Returns a render function to use in place of renderer.render. */
export function stylePass(style: ArtStyle) {
  const mode = MODE[style];
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    vertexShader: QUAD_VERT, fragmentShader: QUAD_FRAG, depthTest: false, depthWrite: false,
    uniforms: { tColor: { value: null }, tNormal: { value: null }, tDepth: { value: null }, res: { value: new THREE.Vector2() }, mode: { value: mode }, px: { value: 1 } },
  }));
  const qScene = new THREE.Scene(); qScene.add(quad);
  const qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const normals = new THREE.MeshNormalMaterial();
  let color: THREE.WebGLRenderTarget | null = null, nrm: THREE.WebGLRenderTarget | null = null;
  return (r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera) => {
    const size = r.getDrawingBufferSize(new THREE.Vector2());
    if (!color || color.width !== size.x || color.height !== size.y) {
      color?.dispose(); nrm?.dispose();
      color = new THREE.WebGLRenderTarget(size.x, size.y);
      nrm = new THREE.WebGLRenderTarget(size.x, size.y, { depthTexture: new THREE.DepthTexture(size.x, size.y) });
    }
    const steps = mode === 1 ? 3 : mode === 4 ? 4 : 0; // banded light for toon and print; washes and pixels keep the soft light
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const orig = (m.userData.orig ??= m.material) as THREE.Material | THREE.Material[];
      m.material = !steps ? orig : Array.isArray(orig) ? orig.map((x) => toon(x, steps)) : toon(orig, steps);
    });
    if (!mode) { r.render(scene, cam); return; }
    r.setRenderTarget(color); r.render(scene, cam);
    // the outline pass leaves out scattered grass, flowers and stones: lines round every tuft read as noise
    const hidden: THREE.Object3D[] = [];
    scene.traverse((o) => { const im = o as THREE.InstancedMesh; if (im.isInstancedMesh && im.count > 40 && im.visible) { im.visible = false; hidden.push(im); } });
    const bg = scene.background; scene.background = new THREE.Color('#8080ff'); scene.overrideMaterial = normals;
    r.setRenderTarget(nrm); r.render(scene, cam);
    scene.overrideMaterial = null; scene.background = bg;
    for (const o of hidden) o.visible = true;
    r.setRenderTarget(null);
    const u = (quad.material as THREE.ShaderMaterial).uniforms;
    u.tColor.value = color.texture; u.tNormal.value = nrm!.texture; u.tDepth.value = nrm!.depthTexture; u.res.value.copy(size); u.px.value = r.getPixelRatio();
    r.render(qScene, qCam);
  };
}

/** A soft, hazy diorama look: pale muted colours, strong sky light, a still grey-green sea. Changes the live scene in place. */
export function diorama(r: THREE.WebGLRenderer, scene: THREE.Scene) {
  const haze = new THREE.Color('#b7c4c0');
  scene.background = haze;
  r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.15;
  const hsl = { h: 0, s: 0, l: 0 }, c = new THREE.Color();
  const soft = (col: THREE.Color, s: number, l: number) => { col.getHSL(hsl); return col.setHSL(hsl.h, hsl.s * s, hsl.l + (l - hsl.l) * 0.45); };
  const top = new THREE.Color('#e6d8c6'), foot = new THREE.Color('#9c94a6'), foam = new THREE.Color('#f4efe2'), sea = new THREE.Color('#9db3b0');
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if ((o as THREE.Light).isLight) {
      const l = o as THREE.HemisphereLight & THREE.DirectionalLight;
      if (l.isHemisphereLight) { l.color.set('#fff6ea'); l.groundColor.set('#a49cb4'); l.intensity = 2.2; }
      if (l.isDirectionalLight) { l.color.set('#ffe9d2'); l.intensity = 1.1; l.shadow.radius = 6; }
      return;
    }
    if (!m.isMesh) return;
    const mat = m.material as THREE.MeshLambertMaterial;
    const geo = m.geometry as THREE.BufferGeometry;
    if (geo.type === 'CircleGeometry') { mat.color.copy(m.position.y > -0.3 ? sea : sea.clone().multiplyScalar(0.92)); mat.opacity = 1; mat.transparent = false; return; }
    if (geo.type === 'PlaneGeometry' && geo.attributes.color && !m.userData.dio) { // the ground
      m.userData.dio = true;
      const pos = geo.attributes.position, nrm = geo.attributes.normal, col = geo.attributes.color;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        c.fromBufferAttribute(col as THREE.BufferAttribute, i);
        soft(c, 0.36, 0.64);
        if (nrm.getY(i) < 0.75 && y > -0.2) c.copy(foot).lerp(top, Math.min(1, (y + 0.2) / 1.2)); // rock faces: pale at the lip, cool at the foot
        if (y > -0.26 && y < -0.12) c.lerp(foam, 0.75); // a pale ring where land meets water
        if (y <= -0.26) c.copy(sea).multiplyScalar(0.97);
        col.setXYZ(i, c.r, c.g, c.b);
      }
      col.needsUpdate = true;
      return;
    }
    const im = m as THREE.InstancedMesh;
    if (!im.isInstancedMesh || m.userData.dio) return; // figures keep their colours, so they stand out
    m.userData.dio = true;
    if (im.instanceColor) {
      for (let i = 0; i < im.count; i++) { im.getColorAt(i, c); im.setColorAt(i, soft(c, 0.55, 0.6)); }
      im.instanceColor.needsUpdate = true;
    }
    for (const x of Array.isArray(m.material) ? m.material : [m.material]) {
      const mm = x as THREE.MeshLambertMaterial;
      if (mm.color && !mm.userData.dio && mm.color.getHex() !== 0xffffff) { mm.userData.dio = true; soft(mm.color, 0.6, 0.6); }
    }
  });
}
