// 他の魔導師の姿(精霊の子)。精霊から生まれた、まだ形の定まらない子。
//   体は一つの、角の取れた「かたまり」(頭も胴も分かれていない)。黒い粒の目が二つ(ときどき瞬く)。細い腕で大きな魔導書を抱え、短い脚でよちよち歩く。
//   体の形は皆同じ。違いは、色と、身に着ける物で出す(頭・目もと・首・服・背中・手・足の七つの枠)。
// 姿は LOOK_PARTS の組み合わせで決まる。持ち主が「姿を変える」画面で選び、短い文字列にして仲間へ送る。
//   着る物を足す時は LOOK_PARTS の names に名前を足し(必ず後ろへ。途中へ入れると保存済みの姿がずれる)、下の「着る物」の所に形を足す
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const LOOK_PARTS = [
  { key: 'eyes', label: '目', names: ['粒', 'まんまる', 'ほそめ', 'はなれ目', 'たて長'] },
  { key: 'head', label: '頭', names: ['なし', 'つの', 'とんがり帽', '冠', '芽', 'かぶと', 'ずきん'] },
  { key: 'face', label: '目もと', names: ['なし', '丸めがね', '片めがね', '目かくし', '口布'] },
  { key: 'neck', label: '首', names: ['なし', '襟巻き', '鈴', '蝶むすび'] },
  { key: 'wear', label: '服', names: ['なし', '前掛け', '帯', 'すそ布', '胸当て', 'たすき'] },
  { key: 'back', label: '背中', names: ['なし', '羽', '背負い箱', '外套', '尾'] },
  { key: 'hands', label: '手', names: ['素手', '手袋', '腕輪'] },
  { key: 'feet', label: '足', names: ['素足', '長靴'] },
  { key: 'mark', label: '腹の紋', names: ['輪と線', '三角', '菱', '渦', '三つ星', '波', 'なし'] },
  { key: 'halo', label: '光の輪', names: ['一重', '二重', '三つ玉', 'なし'] },
  { key: 'top', label: '頭の上', names: ['結晶', '玉', '三角錐', '立方', '輪', 'なし'] },
  { key: 'tone', label: '色合い', names: ['ふつう', 'あわい', 'こい', 'くすみ'] },
];
export const DEFAULT_LOOK = { hue: 28, hue2: 220, ...Object.fromEntries(LOOK_PARTS.map(p => [p.key, 0])) };
const clampI = (v, n) => { v = Math.floor(+v); return v >= 0 && v < n ? v : 0; };
const wrapHue = h => ((Math.round(h) % 360) + 360) % 360;
// 姿 ⇔ 文字列(仲間へ送る・保存する)。体の色相、着る物の色相、その後に LOOK_PARTS の順で番号が並ぶ。頭の「w」は並びの版
export const lookToStr = l => 'w' + [wrapHue(l.hue), wrapHue(l.hue2), ...LOOK_PARTS.map(p => l[p.key] | 0)].join('.');
export function parseLook(s) {
  const str = String(s || ''), a = str.replace(/^w/, '').split('.').map(Number), l = { ...DEFAULT_LOOK };
  if (a.length < 2 || !a.every(Number.isFinite)) return null;
  l.hue = wrapHue(a[0]);
  if (!str.startsWith('w') || a.length !== LOOK_PARTS.length + 2) { l.hue2 = (l.hue + 190) % 360; return l; }     // 並びが違う版の姿: 色だけ引き継ぐ
  l.hue2 = wrapHue(a[1]);
  LOOK_PARTS.forEach((p, i) => { l[p.key] = clampI(a[i + 2] ?? 0, p.names.length); });
  return l;
}
export function randomLook() {
  const l = { hue: Math.floor(Math.random() * 360), hue2: Math.floor(Math.random() * 360) };
  for (const p of LOOK_PARTS) l[p.key] = Math.floor(Math.random() * p.names.length);
  if (l.mark === 6 && Math.random() < 0.7) l.mark = 0;
  return l;
}
// 色だけ分かっている時(古い版の仲間など)の姿
export function lookFromColor(c) { const h = {}; new THREE.Color(c).getHSL(h); const hue = Math.round(h.h * 360); return { ...DEFAULT_LOOK, hue, hue2: (hue + 190) % 360 }; }
const TONES = [[0.55, 0.46], [0.4, 0.58], [0.72, 0.36], [0.26, 0.42]];      // [彩度, 明るさ]
export function lookColor(l) { const [s, li] = TONES[l.tone] || TONES[0]; return new THREE.Color().setHSL(l.hue / 360, s, li); }

// 体の形(皆同じ): [幅, 高さ, 奥行き, 丸み, 上のすぼまり, 傾き]
const BODY = [0.66, 0.9, 0.5, 0.5, 0.2, 0.06];
// 角の取れた、上へ少しすぼまった塊
function blockRaw(w, h, d, round, taper, lean, seg = 8) {
  let g = new THREE.BoxGeometry(2, 2, 2, seg, seg, seg);
  g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4);
  const p = g.attributes.position, v = new THREE.Vector3(), s = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); s.copy(v).normalize().multiplyScalar(1.18);
    v.lerp(s, round);
    const k = 1 - taper * (v.y + 1) / 2;
    p.setXYZ(i, v.x * k * w / 2 + lean * (v.y + 1) * w / 2, v.y * h / 2, v.z * k * d / 2);
  }
  g.computeVertexNormals();
  return g;
}
// 体: 上が明るく、下へ行くほど濃い
function bodyGeo() {
  const g = blockRaw(...BODY), p = g.attributes.position, h = BODY[1], col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / h + 0.5, n = Math.sin(p.getX(i) * 31 + p.getY(i) * 17) * Math.sin(p.getZ(i) * 29 + p.getY(i) * 11);
    const k = 0.5 + 0.62 * Math.pow(Math.max(0, Math.min(1, y)), 0.8) + n * 0.035;
    col[i * 3] = k; col[i * 3 + 1] = k; col[i * 3 + 2] = k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
// 体に沿う布: 体と同じ形を少し膨らませ、keep(面の中心) が真の面だけ残す。flare > 0 なら下へ行くほど広がる
let SHELL_SRC = null;
function shell(keep, inflate = 0.02, flare = 0) {
  SHELL_SRC ||= blockRaw(...BODY, 22);
  const p = SHELL_SRC.attributes.position, n = SHELL_SRC.attributes.normal, idx = SHELL_SRC.index, out = [], c = new THREE.Vector3(), hh = BODY[1] / 2;
  const a = []; for (let k = 0; k < 6; k++) a.push(new THREE.Vector3());
  // 面は四角(三角二枚)ごとに残すか決める。三角ごとに決めると、縁がのこぎりの歯のようにぎざぎざになる
  for (let i = 0; i + 5 < idx.count; i += 6) {
    c.set(0, 0, 0);
    for (let k = 0; k < 6; k++) { const j = idx.getX(i + k); a[k].set(p.getX(j) + n.getX(j) * inflate, p.getY(j) + n.getY(j) * inflate, p.getZ(j) + n.getZ(j) * inflate); c.add(a[k]); }
    c.multiplyScalar(1 / 6);
    if (!keep(c)) continue;
    for (let k = 0; k < 6; k++) { const f = 1 + flare * Math.max(0, (0.1 - a[k].y) / hh); out.push(a[k].x * f, a[k].y, a[k].z * f); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  return mergeSmooth(g);
}
// 縁以外をなめらかに見せる(同じ位置の頂点をまとめてから、面の向きを計算する)
function mergeSmooth(g) { const m = mergeVertices(g, 1e-4); m.computeVertexNormals(); return m; }
// 体の表面で、前(dir = -1)か後ろ(dir = 1)の (x, y) にいちばん近い所
function surfAt(geo, x, y, dir = -1) {
  const p = geo.attributes.position; let best = 1e9; const out = new THREE.Vector3(x, y, dir * 0.25);
  for (let i = 0; i < p.count; i++) { if (p.getZ(i) * dir <= 0) continue; const d = (p.getX(i) - x) ** 2 + (p.getY(i) - y) ** 2; if (d < best) { best = d; out.set(x, y, p.getZ(i)); } }
  return out;
}
// 腹の紋の絵
function markTex(kind, seed) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; g.translate(64, 64);
  let r = seed * 9301 + 49297; const rnd = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
  const ring = (rad, w, dash) => { g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); g.arc(0, 0, rad, 0, 6.2832); g.stroke(); g.setLineDash([]); };
  if (kind === 0) { ring(50, 5); ring(40, 2, [3, 7]); g.lineWidth = 6; const n = 3 + Math.floor(rnd() * 2), rot = rnd() * 6.28; for (let i = 0; i < n; i++) { const a = rot + i / n * 6.2832, r0 = rnd() < 0.5 ? 0 : 12, r1 = 22 + rnd() * 12; g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); g.stroke(); } g.beginPath(); g.arc(0, 0, 5, 0, 6.2832); g.fill(); }
  else if (kind === 1) { for (const [k, w] of [[50, 6], [26, 4]]) { g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 3; i++) { const a = -Math.PI / 2 + i / 3 * 6.2832; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k + 6); } g.stroke(); } }
  else if (kind === 2) { for (const [k, w] of [[52, 6], [30, 4]]) { g.lineWidth = w; g.beginPath(); g.moveTo(0, -k); g.lineTo(k * 0.7, 0); g.lineTo(0, k); g.lineTo(-k * 0.7, 0); g.closePath(); g.stroke(); } g.beginPath(); g.arc(0, 0, 6, 0, 6.2832); g.fill(); }
  else if (kind === 3) { g.lineWidth = 6; g.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * 6.2832 * 2.6, rad = 6 + i / 90 * 46; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rad, Math.sin(a) * rad); } g.stroke(); }
  else if (kind === 4) { for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i / 3 * 6.2832; g.beginPath(); g.arc(Math.cos(a) * 30, Math.sin(a) * 30, 11, 0, 6.2832); g.fill(); } ring(54, 3, [2, 9]); }
  else if (kind === 5) { g.lineWidth = 6; for (const dy of [-26, 0, 26]) { g.beginPath(); for (let x = -46; x <= 46; x += 4) g[x === -46 ? 'moveTo' : 'lineTo'](x, dy + Math.sin(x / 46 * Math.PI * 2) * 9); g.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// 属性で変わる、体そのものの肌(材質に差し込む GLSL)。cells = 細胞模様: x … 境目からの近さ, y … 細胞ごとの乱数, z … 細胞の芯からの距離
const BODY_FX_HEAD = `uniform vec3 elCol; uniform float uT; uniform float uCk; varying vec3 vOP;
vec3 h3(vec3 p) { p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453); }
vec3 cells(vec3 p, float cheb) {
  vec3 i = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0, id = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(float(x), float(y), float(z)), o = h3(i + g), r = g + o - f;
    float d = mix(length(r), max(abs(r.x), max(abs(r.y), abs(r.z))), cheb);
    if (d < d1) { d2 = d1; d1 = d; id = o.x; } else if (d < d2) d2 = d;
  }
  return vec3(d2 - d1, id, d1);
}
`;
// dif = 色を決める所に足す / emi = 光を決める所に足す
const BODY_FX = {
  stone: { dif: '', emi: '' },
  // 火: 黒い岩の体に、溶けた割れ目が走る。下ほど熱い
  fire: {
    dif: 'vec3 cl = cells(vOP * 4.6, 0.0); float ln = 1.0 - smoothstep(0.0, 0.075, cl.x); diffuseColor.rgb *= 1.0 - ln * 0.7;',
    emi: 'float heat = 0.75 + 0.35 * sin(uT * 2.2 + cl.y * 6.28 + vOP.y * 3.0) + uCk * 0.9; totalEmissiveRadiance += (elCol * ln * ln * 1.5 + vec3(1.0, 0.8, 0.4) * pow(ln, 6.0) * 0.5) * heat * (1.15 - vOP.y * 0.9);',
  },
  // 氷: 面の立った結晶の体。面ごとに色が違い、内から淡く光る
  ice: {
    dif: 'vec3 cl = cells(vOP * 3.4, 0.0); float ln = 1.0 - smoothstep(0.0, 0.03, cl.x); diffuseColor.rgb = mix(diffuseColor.rgb * (0.6 + cl.y * 0.6), vec3(1.0), ln * 0.8);',
    emi: 'totalEmissiveRadiance += vec3(0.25, 0.6, 1.0) * (0.05 + 0.22 * cl.y) * (0.6 + 0.4 * sin(uT * 1.3 + cl.y * 20.0)) + elCol * ln * 0.22 * (1.0 + uCk * 1.5);',
  },
  // 雷: 黒鉄の体に、角張った光の回路。光が脈を打って走る
  thunder: {
    dif: 'vec3 cl = cells(vOP * 5.2, 1.0); float ln = 1.0 - smoothstep(0.0, 0.045, cl.x); diffuseColor.rgb *= 1.0 - ln * 0.5;',
    emi: 'float pu = pow(0.5 + 0.5 * sin(uT * 5.0 + cl.y * 40.0 - vOP.y * 6.0), 6.0); totalEmissiveRadiance += elCol * ln * (0.22 + pu * 1.7 + uCk * 1.2);',
  },
  // 聖: 白磁の体に、金の継ぎ目。光が下から上へ渡る
  holy: {
    dif: 'vec3 cl = cells(vOP * 2.7, 0.0); float ln = 1.0 - smoothstep(0.0, 0.026, cl.x); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.56, 0.2), ln);',
    emi: 'float sw = pow(0.5 + 0.5 * sin(vOP.y * 5.0 - uT * 1.4), 4.0); totalEmissiveRadiance += vec3(1.0, 0.76, 0.34) * ln * (0.45 + sw * 0.9 + uCk * 0.9);',
  },
  // 闇: 夜空の体。黒い肌に星が瞬く
  void: {
    dif: 'vec3 cl = cells(vOP * 8.5, 0.0); diffuseColor.rgb *= 0.5;',
    emi: 'float star = pow(1.0 - smoothstep(0.0, 0.26, cl.z), 2.0) * step(0.2, cl.y) * (0.45 + 0.55 * sin(uT * (1.0 + cl.y * 3.0) + cl.y * 50.0)); totalEmissiveRadiance += mix(elCol, vec3(1.0), 0.55) * star * (5.0 + uCk * 3.0) + elCol * 0.09 * (0.5 + 0.5 * sin(vOP.y * 4.0 + vOP.x * 3.0 + uT * 0.5));',
  },
  // 風: 風の筋が流れる体。裾は千切れて、風にほどける
  wind: {
    dif: 'vec3 cl = cells(vOP * vec3(7.0, 3.2, 7.0) - vec3(0.0, uT * 0.5, 0.0), 0.0); float fade = smoothstep(-0.47, -0.02, vOP.y); if (cl.y > fade * 1.5) discard; float streak = smoothstep(0.72, 1.0, sin(vOP.y * 22.0 + sin(vOP.x * 5.0 + uT * 1.5) * 2.0 + vOP.z * 6.0 - uT * 3.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), streak * 0.5);',
    emi: 'totalEmissiveRadiance += elCol * (streak * 0.45 * (1.0 + uCk) + (1.0 - fade) * 0.55);',
  },
};

// 属性の色(持つものと、漂う粒)
const EL_COL = { fire: 0xff7a2a, ice: 0xa8e0ff, thunder: 0xffe36a, holy: 0xfff0b8, void: 0x8a4ae0, wind: 0x9af0c8 };
// look = 姿。色の数値だけ渡してもよい。el = 誓った属性(無ければ誓う前の姿)
// gear = 身に着けた装備(equipment.js の gearLook が作る文字列)
export function makeCompanion(lookOrColor, el = null, gear = null) {
  const look = typeof lookOrColor === 'object' && lookOrColor ? { ...DEFAULT_LOOK, ...lookOrColor } : lookFromColor(lookOrColor ?? 0xd8a060);
  const g = new THREE.Group();
  const main = lookColor(look), lightC = main.clone().lerp(new THREE.Color(0xffffff), 0.65);
  const style = EL_COL[el] ? el : 'stone', elC = new THREE.Color(EL_COL[el] ?? lightC), anim = [], fx = BODY_FX[style], uT = { value: 0 }, uCk = { value: 0 };
  const bodyM = new THREE.MeshStandardMaterial({ color: main, roughness: 0.6, metalness: 0, emissive: main, emissiveIntensity: 0.04, vertexColors: true });   // 精霊の子は、内側からほのかに光る
  // 輪郭の光: 視線と直交する面ほど明るくなり、丸みが分かる
  const rimCol = { value: main.clone().lerp(new THREE.Color(0xffffff), 0.6) };
  bodyM.onBeforeCompile = sh => {
    sh.uniforms.rimCol = rimCol; sh.uniforms.elCol = { value: elC }; sh.uniforms.uT = uT; sh.uniforms.uCk = uCk;
    sh.vertexShader = 'varying vec3 vOP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vOP = position;');
    const rim = `#include <emissivemap_fragment>
  totalEmissiveRadiance += rimCol * pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.6) * 0.26;
  ${fx.emi}`;
    sh.fragmentShader = `uniform vec3 rimCol;
` + BODY_FX_HEAD + sh.fragmentShader.replace('#include <emissivemap_fragment>', rim).replace('#include <color_fragment>', '#include <color_fragment>\n  ' + fx.dif);
  };
  bodyM.customProgramCacheKey = () => 'companion-' + style;   // 属性ごとに別の描き方
  const darkM = new THREE.MeshStandardMaterial({ color: main.clone().multiplyScalar(0.34), roughness: 0.8 });
  const eyeM = new THREE.MeshStandardMaterial({ color: 0x0c0a10, roughness: 0.25 });
  const shineM = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const crystalM = new THREE.MeshStandardMaterial({ color: main, emissive: main, emissiveIntensity: 2, roughness: 0.2, flatShading: true });
  const glowM = () => new THREE.MeshBasicMaterial({ color: lightC, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });
  // 着る物の材質: 布(着る物の色)・濃い布・金物・金
  const cloth = new THREE.Color().setHSL(look.hue2 / 360, 0.5, 0.4);
  const clothM = new THREE.MeshStandardMaterial({ color: cloth, roughness: 0.85, side: THREE.DoubleSide });
  const cloth2M = new THREE.MeshStandardMaterial({ color: cloth.clone().multiplyScalar(0.55), roughness: 0.85, side: THREE.DoubleSide });
  const metalM = new THREE.MeshStandardMaterial({ color: 0x8e9098, roughness: 0.4, metalness: 0.75, side: THREE.DoubleSide });
  const goldM = new THREE.MeshStandardMaterial({ color: 0xd8b050, roughness: 0.35, metalness: 0.8 });
  const blackM = new THREE.MeshStandardMaterial({ color: 0x15131a, roughness: 0.5, side: THREE.DoubleSide });
  const sh = m => { m.castShadow = true; return m; };
  const M = (geo, mat, x = 0, y = 0, z = 0) => { const m = sh(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); return m; };

  const [bw, bh, bd] = BODY, hh = bh / 2, CY = 0.87, lean = BODY[5] * bw * 0.6;     // CY = 体の中心の高さ
  const rig = new THREE.Group(); g.add(rig);                       // 歩く時に揺れる全体
  const geo = bodyGeo();
  const body = sh(new THREE.Mesh(geo, bodyM)); body.position.y = CY; rig.add(body);
  const EY = 0.2;                                                  // 目の高さ(体の中心から)
  // 目: 黒い粒。前(-Z)の少し上に置く
  const E = [[0.125, 0.038, 1, 1.25], [0.13, 0.055, 1, 1], [0.13, 0.05, 1, 0.38], [0.2, 0.034, 1, 1.2], [0.11, 0.034, 0.8, 2.1]][look.eyes] || [0.125, 0.038, 1, 1.25];   // [左右の離れ, 大きさ, 横, 縦]
  const eyes = [], eyeAt = [];
  for (const sx of [-1, 1]) {
    const at = surfAt(geo, sx * E[0] + lean, EY); eyeAt.push(at);
    const e = new THREE.Group(); e.position.set(at.x, at.y, at.z - 0.004);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(E[1], 14, 10), eyeM); ball.scale.set(E[2], E[3], 0.45); e.add(ball);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(E[1] * 0.24, 8, 6), shineM); shine.position.set(-E[1] * 0.3, E[1] * 0.45 * Math.min(1.3, E[3]), -E[1] * 0.42); e.add(shine);
    e.userData.open = 1; body.add(e); eyes.push(e);
  }
  // 脚: 短い棒と平たい足
  const legTop = CY - hh + 0.05, legLen = Math.max(0.12, legTop - 0.06), legs = [];
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(sx * 0.15, legTop, 0);
    leg.add(M(new THREE.CylinderGeometry(0.045, 0.04, legLen, 8), darkM, 0, -legLen / 2, 0));
    const boots = look.feet === 1;
    const foot = M(new THREE.SphereGeometry(boots ? 0.1 : 0.085, 12, 8), boots ? cloth2M : darkM, 0, -legLen - 0.01, -0.035); foot.scale.set(1, boots ? 0.62 : 0.5, 1.45); leg.add(foot);
    if (boots) { leg.add(M(new THREE.CylinderGeometry(0.07, 0.064, legLen * 0.62, 10), cloth2M, 0, -legLen + legLen * 0.3, 0)); const cuff = M(new THREE.TorusGeometry(0.072, 0.014, 6, 16), clothM, 0, -legLen + legLen * 0.62, 0); cuff.rotation.x = Math.PI / 2; leg.add(cuff); }
    rig.add(leg); legs.push(leg);
  }
  // 大きな魔導書(体の前に浮かせて抱える)と、手・細い腕
  const bz = -bd / 2 - 0.19, BY = 0.66;      // 本は低めに抱える(腹の紋や服が隠れないように)
  const book = new THREE.Group(); book.position.set(0, BY, bz); book.rotation.x = 0.55; rig.add(book);
  book.add(M(new THREE.BoxGeometry(0.46, 0.014, 0.3), new THREE.MeshStandardMaterial({ color: 0x5a1a20, roughness: 0.7 })));
  for (const sx of [-1, 1]) { const pg = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.016, 0.27), new THREE.MeshStandardMaterial({ color: 0xe8dcbc, roughness: 0.9 })); pg.position.set(sx * 0.108, 0.013, 0); pg.rotation.z = sx * 0.1; book.add(pg); }
  // 本を持つもの: 手の形はしていない。誓った属性によって、持ち方そのものが違う(一人称の fphand.js と同じ考え)
  //   誓う前 … 刻印のある石片 / 火 … 炭の欠片と炎 / 氷 … 氷の柱 / 雷 … 金属片と、肩から走る稲妻 / 聖 … 白い板と光の輪 / 闇 … 震える黒い欠片と長い尾 / 風 … 風の筋だけ(本は浮く)
  const runeM = new THREE.MeshBasicMaterial({ color: lightC });
  const elGlowM = new THREE.MeshBasicMaterial({ color: elC, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const pieceM = new THREE.MeshStandardMaterial({ flatShading: true, ...({
    stone: { color: main.clone().multiplyScalar(0.16).add(new THREE.Color(0x35323a)), roughness: 0.92 },
    fire: { color: 0x1e1410, roughness: 0.95, emissive: 0x4a1202 },
    ice: { color: 0xc4e8ff, roughness: 0.12, transparent: true, opacity: 0.82, emissive: 0x10283a },
    thunder: { color: 0x6a6a82, roughness: 0.3, metalness: 0.6 },
    holy: { color: 0xe6dfcc, roughness: 0.5, emissive: 0x1a160c },
    void: { color: 0x08060c, roughness: 0.3, metalness: 0.4 },
    wind: { color: 0x4a4650 },
  })[style] });
  const shard = (pts, th) => { const g2 = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: th, bevelEnabled: false }); g2.translate(0, 0, -th / 2); g2.rotateX(-Math.PI / 2); return g2; };   // 平たく寝かせた、いびつな板
  const prism = (r0, r1, len) => { const g2 = new THREE.CylinderGeometry(r1, r0, len, 6); g2.translate(0, len / 2, 0); return g2; };
  const HX = 0.25, hds = [];
  for (const sx of [-1, 1]) {
    const hd = new THREE.Group(); hd.position.set(sx * HX, 0, 0); hd.scale.set(sx * 1.6, 1.6, 1.6); book.add(hd); hds.push(hd);   // 離れて見ても分かる大きさに
    const put = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = M(geo, mat, x, y, z); m.rotation.set(rx, ry, rz); hd.add(m); return m; };
    const bob = (m, ph, amp = 0.007) => { const y0 = m.position.y; anim.push(t => { m.position.y = y0 + Math.sin(t * 1.6 + ph) * amp; }); return m; };
    const shoulder = new THREE.Vector3(sx * (bw / 2 - 0.05) + lean * 0.5, CY - 0.02, 0);
    if (style === 'wind') {
      // 何も触れない。風の筋が本の端を巡る
      for (let i = 0; i < 2; i++) { const r = put(new THREE.TorusGeometry(0.08 + i * 0.035, 0.006, 5, 28, Math.PI * 1.25), elGlowM, 0, 0, 0); r.castShadow = false; anim.push(t => r.rotation.set(Math.PI / 2 + Math.sin(t * 1.3 + i * 2 + sx) * 0.45, 0, t * (2.4 + i) * (i ? -1 : 1) + sx)); }
    } else if (style === 'ice') {
      // 氷の柱が本の端から生えて、上下から挟む
      [[0.03, 0.012, -0.06, 0.02, 0.006, 0.15, 0.2, 0.55], [0.04, 0.012, 0.05, 0.017, 0.005, 0.11, -0.3, 0.8], [0.06, 0.0, 0, 0.014, 0.004, 0.09, 0, -0.5],
        [0.03, -0.012, 0.03, 0.02, 0.006, 0.13, 0.2, Math.PI - 0.6], [0.04, -0.012, -0.05, 0.016, 0.005, 0.1, -0.2, Math.PI - 0.9]].forEach(([x, y, z, r0, r1, len, rx, rz]) => put(prism(r0, r1, len), pieceM, x, y, z, rx, 0, rz));
    } else {
      // 欠片(板)が三つ: 上・下・外。繋がっておらず、浮いている
      const up = bob(put(shard([[-0.07, -0.05], [0.05, -0.06], [0.075, 0], [0.04, 0.06], [-0.05, 0.05]], 0.02), pieceM, 0.02, 0.06, 0, 0, 0, 0.25), sx);
      const lo = bob(put(shard([[-0.05, -0.04], [0.045, -0.035], [0.05, 0.03], [-0.01, 0.05], [-0.055, 0.015]], 0.018), pieceM, 0.01, -0.055, 0.01, 0, 0, -0.2), sx + 2);
      const out = bob(put(shard([[-0.03, -0.03], [0.03, -0.025], [0.02, 0.035], [-0.03, 0.02]], 0.014), pieceM, 0.105, 0, -0.03, 0, 0, 1.3), sx + 4);
      if (style === 'stone' || style === 'holy') [[-0.012, 0, 0.3, 0.06], [0.02, -0.012, -0.7, 0.04], [-0.03, 0.02, 1.2, 0.028]].forEach(([x, z, ry, len]) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.002, len), runeM); l.position.set(x, 0.0105, z); l.rotation.y = ry; up.add(l); });   // 刻印
      if (style === 'fire') [[0.07, 0.07, -0.03], [0.05, 0.07, 0.045]].forEach(([x, y, z], i) => { const f = put(new THREE.ConeGeometry(0.014, 0.05, 5).translate(0, 0.025, 0), elGlowM, x, y, z); f.castShadow = false; anim.push(t => { f.scale.y = 0.65 + Math.abs(Math.sin(t * 9 + i * 2.1 + sx)) * 0.7; }); });   // 縁から立つ炎
      if (style === 'holy') { const r = put(new THREE.TorusGeometry(0.105, 0.005, 5, 40), elGlowM, 0.02, 0, 0); r.castShadow = false; anim.push(t => r.rotation.set(Math.PI / 2 + Math.sin(t * 0.8 + sx) * 0.3, 0, t * 0.9 * sx)); }   // 光の輪
      if (style === 'void') for (const m of [up, lo, out]) { const p0 = m.position.clone(); anim.push(() => m.position.set(p0.x + (Math.random() - 0.5) * 0.012, m.position.y + (Math.random() - 0.5) * 0.006, p0.z + (Math.random() - 0.5) * 0.012)); }   // 震える
      // 下へ点々と連なって消えていくかけら(闇は長い尾)
      const n = style === 'void' ? 6 : style === 'stone' ? 3 : 0;
      for (let i = 0; i < n; i++) { const c = put(new THREE.OctahedronGeometry(0.03, 0), pieceM, 0.03 + (i % 2) * 0.02, -0.13 - i * 0.075, 0.03 + i * 0.02); const s = 1 - i / (n + 1); c.scale.set(s * 0.7, s * 1.3, s * 0.7); c.rotation.set(i * 0.7, i * 1.3, i * 0.4); bob(c, i * 1.1, 0.012); }
      if (style === 'thunder') {
        // 欠片から体のまわりへ、稲妻が弾ける
        // 線では細すぎて見えないので、細い棒を折れ線に繋ぐ
        const segs = [], pts = [], UP = new THREE.Vector3(0, 1, 0), vb = new THREE.Vector3();
        for (let i = 0; i < 7; i++) pts.push(new THREE.Vector3());
        for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 4), elGlowM); s.frustumCulled = false; rig.add(s); segs.push(s); }
        let next = 0;
        anim.push((t, ck, by) => {
          if (t < next) return; next = t + 0.05 + Math.random() * 0.09;
          const strike = Math.random() < 0.3;   // たまに一瞬だけ走る
          const ex = sx * (0.4 + Math.random() * 0.2), ey = CY - 0.3 + Math.random() * 0.95, ez = -0.3 + Math.random() * 0.5, x0 = sx * (HX + 0.1);
          for (let i = 0; i < 7; i++) { const k = i / 6, j = i && i < 6 ? 0.12 : 0; pts[i].set(x0 + (ex - x0) * k + (Math.random() - 0.5) * j, by + (ey - by) * k + (Math.random() - 0.5) * j, bz + (ez - bz) * k + (Math.random() - 0.5) * j); }
          segs.forEach((s, i) => { vb.subVectors(pts[i + 1], pts[i]); const len = vb.length() || 0.001; s.position.copy(pts[i]).addScaledVector(vb, 0.5); s.quaternion.setFromUnitVectors(UP, vb.normalize()); s.scale.set(1, len, 1); s.visible = strike; });
        });
      }
    }
  }
  // 腹の紋: 精霊のしるし
  let mark = null;
  if (look.mark !== 6 && ![1, 3, 4].includes(look.wear)) {                              // 前を覆う服の時は、紋は隠れる
    const at = surfAt(geo, lean * 0.4, -bh * 0.2);
    mark = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ map: markTex(look.mark, look.hue + 1), color: lightC, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    mark.position.set(at.x, at.y, at.z - 0.012); mark.rotation.set(-0.06, Math.PI, 0); body.add(mark);
  }

  // ===== 着る物(すべて体の子にして、体と一緒に息をする) =====
  const add = m => { body.add(m); return m; };
  const topY = hh + 0.0, tx = lean * 1.6;                          // 頭のてっぺん(体は上へ行くほど少し傾く)
  let topUp = 0;                                                   // 頭に物を載せた分、頭上の飾りを上へ逃がす
  // --- 頭 ---
  if (look.head === 1) { for (const sx of [-1, 1]) { const h = add(M(new THREE.ConeGeometry(0.06, 0.2, 10), cloth2M, tx + sx * 0.17, topY - 0.02, 0)); h.rotation.z = -sx * 0.45; } topUp = 0.1; }
  if (look.head === 2) { const hat = new THREE.Group(); hat.position.set(tx, topY - 0.07, 0); hat.rotation.z = -0.1; const brim = M(new THREE.CylinderGeometry(0.4, 0.42, 0.025, 28), clothM); const cone = M(new THREE.ConeGeometry(0.26, 0.52, 20), clothM, 0, 0.27, 0); const band = M(new THREE.CylinderGeometry(0.262, 0.268, 0.05, 20, 1, true), goldM, 0, 0.04, 0); hat.add(brim, cone, band); add(hat); topUp = 0.5; }
  if (look.head === 3) { const cr = new THREE.Group(); cr.position.set(tx, topY - 0.03, 0); cr.add(M(new THREE.CylinderGeometry(0.2, 0.19, 0.08, 20, 1, true), goldM)); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832; cr.add(M(new THREE.ConeGeometry(0.035, 0.09, 4), goldM, Math.cos(a) * 0.195, 0.08, Math.sin(a) * 0.195)); } goldM.side = THREE.DoubleSide; add(cr); topUp = 0.14; }
  if (look.head === 4) { const leafM = new THREE.MeshStandardMaterial({ color: 0x5a9a3a, roughness: 0.7, side: THREE.DoubleSide }); const sp = new THREE.Group(); sp.position.set(tx, topY - 0.01, 0); sp.add(M(new THREE.CylinderGeometry(0.012, 0.016, 0.16, 6), leafM, 0, 0.08, 0)); for (const sx of [-1, 1]) { const l = M(new THREE.SphereGeometry(0.07, 10, 8), leafM, sx * 0.065, 0.17, 0); l.scale.set(1, 0.22, 0.55); l.rotation.z = sx * 0.5; sp.add(l); } add(sp); topUp = 0.2; }
  if (look.head === 5) { add(M(shell(c => c.y > 0.3, 0.02), metalM)); add(M(new THREE.BoxGeometry(0.03, 0.1, 0.3), metalM, tx, topY + 0.04, 0)); topUp = 0.1; }
  if (look.head === 6) add(M(shell(c => c.y > 0.02 && !(c.z < -0.02 && c.y < 0.37 && Math.abs(c.x - lean) < 0.27), 0.03), clothM));
  // --- 目もと ---
  if (look.face === 1 || look.face === 2) {
    if (look.face === 1) add(M(shell(c => Math.abs(c.y - EY) < 0.035, 0.012), blackM));                                    // 留め帯
    eyeAt.forEach((at, i) => { if (look.face === 2 && i === 0) return; const rimR = Math.max(0.075, E[1] * 1.6); const rim = add(M(new THREE.TorusGeometry(rimR, 0.016, 8, 24), look.face === 1 ? metalM : goldM, at.x, at.y, at.z - 0.03)); const glass = add(M(new THREE.CircleGeometry(rimR, 24), new THREE.MeshStandardMaterial({ color: 0x9ad0e8, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.28, side: THREE.DoubleSide }), at.x, at.y, at.z - 0.03)); rim.castShadow = glass.castShadow = false; });
  }
  if (look.face === 3) { add(M(shell(c => Math.abs(c.y - EY) < 0.075 && c.z < 0.08, 0.016), blackM)); for (const e of eyes) e.visible = false; }
  if (look.face === 4) add(M(shell(c => c.y > -0.13 && c.y < EY - 0.09 && c.z < 0.1, 0.018), clothM));
  // --- 首(目の下あたり) ---
  if (look.neck === 1) { add(M(shell(c => c.y > -0.07 && c.y < 0.05, 0.035), clothM)); const tail = add(M(new THREE.BoxGeometry(0.09, 0.26, 0.03), clothM, lean + 0.15, -0.17, -bd / 2 - 0.05)); tail.rotation.z = -0.12; }
  if (look.neck === 2) { add(M(shell(c => c.y > -0.03 && c.y < 0.02, 0.014), cloth2M)); const at = surfAt(geo, lean * 0.6, -0.04); add(M(new THREE.SphereGeometry(0.04, 12, 10), goldM, at.x, at.y - 0.01, at.z - 0.035)); }
  if (look.neck === 3) { const at = surfAt(geo, lean * 0.6, -0.02); for (const sx of [-1, 1]) { const b = add(M(new THREE.ConeGeometry(0.055, 0.11, 4), clothM, at.x + sx * 0.055, at.y, at.z - 0.03)); b.rotation.z = sx * Math.PI / 2; b.scale.z = 0.5; } add(M(new THREE.SphereGeometry(0.025, 8, 6), cloth2M, at.x, at.y, at.z - 0.04)); }
  // --- 服 ---
  if (look.wear === 1) { add(M(shell(c => c.z < -0.02 && c.y < -0.06 && Math.abs(c.x - lean * 0.3) < 0.26, 0.022), clothM)); add(M(shell(c => Math.abs(c.y + 0.08) < 0.022, 0.016), cloth2M)); }   // 前掛けと、その紐
  if (look.wear === 2) { add(M(shell(c => Math.abs(c.y + 0.26) < 0.045, 0.02), cloth2M)); const at = surfAt(geo, 0, -0.26); add(M(new THREE.BoxGeometry(0.09, 0.07, 0.02), goldM, at.x, at.y, at.z - 0.03)); }
  if (look.wear === 3) { add(M(shell(c => c.y < -0.14, 0.022, 0.32), clothM)); add(M(shell(c => Math.abs(c.y + 0.14) < 0.03, 0.03), cloth2M)); }
  if (look.wear === 4) { add(M(shell(c => c.z < -0.03 && c.y < 0.06 && c.y > -0.34, 0.024), metalM)); }
  if (look.wear === 5) { add(M(shell(c => Math.abs(c.y - (c.x * 1.0 - 0.14)) < 0.055, 0.02), clothM)); }
  // --- 背中 ---
  let wings = null;
  if (look.back === 1) { wings = []; const sgeo = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.34, 0.16), new THREE.Vector2(0.3, -0.04), new THREE.Vector2(0.2, -0.12), new THREE.Vector2(0.04, -0.14)])); for (const sx of [-1, 1]) { const w = new THREE.Group(); w.position.set(sx * 0.1, 0.04, bd / 2 - 0.02); const m = new THREE.Mesh(sgeo, new THREE.MeshStandardMaterial({ color: cloth, emissive: cloth, emissiveIntensity: 0.25, roughness: 0.6, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })); m.scale.x = sx; w.add(m); w.userData.sx = sx; add(w); wings.push(w); } }
  if (look.back === 2) { const at = surfAt(geo, 0, -0.05, 1); add(M(new THREE.BoxGeometry(0.34, 0.36, 0.17), cloth2M, at.x, at.y, at.z + 0.085)); add(M(new THREE.BoxGeometry(0.36, 0.05, 0.19), clothM, at.x, at.y + 0.19, at.z + 0.085)); for (const sx of [-1, 1]) add(M(shell(c => Math.abs(c.x - sx * 0.16) < 0.028 && c.y > -0.25 && c.y < 0.2, 0.014), cloth2M)); }
  if (look.back === 3) add(M(shell(c => c.z > -0.03 && c.y < 0.1, 0.03, 0.38), clothM));
  if (look.back === 4) { const at = surfAt(geo, 0, -0.3, 1); [[0, 0.075], [0.09, 0.06], [0.17, 0.045], [0.23, 0.03]].forEach(([d, r], i) => add(M(new THREE.SphereGeometry(r, 10, 8), darkM, at.x, at.y + i * 0.025, at.z + d))); }

  // 腰のまわりの光: 輪(一重・二重)か、回る三つの玉
  const HR = Math.max(bw, bd) / 2 + (look.wear === 3 || look.back === 3 ? 0.26 : 0.14), halos = [], orbs = [];
  if (look.halo === 0 || look.halo === 1) for (let i = 0; i <= look.halo; i++) { const h = new THREE.Mesh(new THREE.TorusGeometry(HR + i * 0.05, 0.007, 5, 56), glowM()); h.position.y = 0.72; h.userData.k = i ? -1 : 1; rig.add(h); halos.push(h); }
  if (look.halo === 2) for (let i = 0; i < 3; i++) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), glowM()); o.material.opacity = 0.95; rig.add(o); orbs.push(o); }
  const motes = [];
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 5), glowM()); m.userData = { a: Math.random() * 6.28, r: HR - 0.05 + Math.random() * 0.14, h: 0.5 + Math.random() * 0.8, w: 0.5 + Math.random() * 0.7 }; rig.add(m); motes.push(m); }
  // 頭の上の飾り(詠唱すると強く光る)
  const TOPY = CY + hh + 0.28 + topUp;
  const topGeo = [() => new THREE.OctahedronGeometry(0.07, 0), () => new THREE.SphereGeometry(0.065, 14, 10), () => new THREE.ConeGeometry(0.075, 0.13, 3), () => new THREE.BoxGeometry(0.095, 0.095, 0.095), () => new THREE.TorusGeometry(0.07, 0.02, 6, 20)][look.top];
  const crystal = new THREE.Mesh(topGeo ? topGeo() : new THREE.OctahedronGeometry(0.001, 0), crystalM);
  if (look.top === 0) crystal.scale.y = 1.5;
  if (look.top === 3) crystal.rotation.set(0.6, 0, 0.6);
  crystal.visible = look.top !== 5; crystal.position.set(tx, TOPY, 0); rig.add(crystal);

  // ===== 属性の姿: 漂う粒・輪郭の光・腰の輪が属性の色になり、背に属性ごとの「紋章」が浮かぶ(詠唱すると広がる) =====
  //   火 … 炭の刃が扇に並ぶ「燃える弧」 / 氷 … 下を向いて浮かぶ「氷の槍」 / 雷 … 体を巡る、途切れた「雷環」
  //   聖 … 幾何の「光背」 / 闇 … 黒い円盤と光の縁の「蝕」 / 風 … 後ろへたなびく「風の帯」(脚は無く、浮く)
  const V2 = (x, y) => new THREE.Vector2(x, y);
  const blade = (len, w, th = 0.012) => { const g2 = new THREE.ExtrudeGeometry(new THREE.Shape([V2(0, 0), V2(w / 2, len * 0.28), V2(0, len), V2(-w / 2, len * 0.28)]), { depth: th, bevelEnabled: false }); g2.translate(0, 0, -th / 2); return g2; };   // 細長い菱形の刃(+Y へ伸びる)
  const crest = new THREE.Group(); crest.position.set(lean, CY + 0.1, bd / 2 + 0.14); rig.add(crest);
  const C = (geo, mat, x = 0, y = 0, z = 0, rz = 0, parent = crest) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.z = rz; parent.add(m); return m; };
  if (style !== 'stone') {
    for (const m of motes) m.material.color.copy(elC);
    rimCol.value.copy(elC).multiplyScalar(1.6); for (const h of halos) h.material.color.copy(elC); for (const o of orbs) o.material.color.copy(elC); crystalM.color.copy(elC); crystalM.emissive.copy(elC);
    anim.push((t, ck) => crest.scale.setScalar(1 + ck * 0.14));
  }
  // 体そのもの: 属性ごとに肌が違う(模様は BODY_FX)。暗い体では、目が属性の色に灯る
  const tint = (hex, k) => bodyM.color.copy(main).multiplyScalar(k).add(new THREE.Color(hex));
  const litEyes = () => { eyeM.color.copy(elC).multiplyScalar(0.5); eyeM.emissive = elC.clone(); eyeM.emissiveIntensity = 1.1; };
  if (style === 'fire') { tint(0x15100e, 0.03); bodyM.roughness = 0.85; bodyM.emissive.copy(elC); bodyM.emissiveIntensity = 0.03; darkM.color.set(0x15100e); litEyes(); }
  if (style === 'ice') { bodyM.color.lerp(new THREE.Color(0x8fcfff), 0.78); bodyM.roughness = 0.12; bodyM.metalness = 0.12; bodyM.flatShading = true; darkM.color.set(0x5f95b4); darkM.roughness = 0.2; }
  if (style === 'thunder') { tint(0x24262f, 0.04); bodyM.roughness = 0.34; bodyM.metalness = 0.5; darkM.color.set(0x24262f); darkM.metalness = 0.5; darkM.roughness = 0.4; rimCol.value.copy(elC).multiplyScalar(0.55); litEyes(); }
  if (style === 'holy') { bodyM.color.lerp(new THREE.Color(0xf4ecda), 0.74); bodyM.roughness = 0.28; darkM.color.set(0x9a7636); darkM.metalness = 0.6; darkM.roughness = 0.4; }
  if (style === 'void') { tint(0x05030a, 0.012); bodyM.roughness = 0.4; darkM.color.set(0x05030a); rimCol.value.copy(elC).multiplyScalar(1.3); litEyes(); }
  if (style === 'wind') { bodyM.color.lerp(new THREE.Color(0xdff6ee), 0.5); bodyM.side = THREE.DoubleSide; }
  if (style === 'fire') {
    for (let i = -3; i <= 3; i++) {
      const an = i * 0.38, len = 0.36 - Math.abs(i) * 0.04, R = 0.42;
      const bl = C(blade(len, 0.095, 0.018), pieceM, Math.sin(an) * R, Math.cos(an) * R, 0, -an);
      const gl = C(blade(len * 0.62, 0.032, 0.024), elGlowM, 0, len * 0.14, 0, 0, bl);
      anim.push(t => { gl.scale.y = 0.75 + Math.abs(Math.sin(t * 5 + i * 1.3)) * 0.45; bl.position.set(Math.sin(an) * (R + Math.sin(t * 1.3 + i) * 0.015), Math.cos(an) * (R + Math.sin(t * 1.3 + i) * 0.015), 0); });
    }
  }
  if (style === 'ice') {
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
      const g2 = new THREE.Group(); g2.position.set(sx * (0.42 + i * 0.14), 0.34 - i * 0.13, i * 0.03); g2.rotation.z = Math.PI + sx * 0.1 * (i + 1); crest.add(g2);
      C(prism(0.024, 0.002, 0.6 - i * 0.08), pieceM, 0, 0, 0, 0, g2); C(prism(0.024, 0.004, 0.13), pieceM, 0, 0, 0, Math.PI, g2);
      const y0 = g2.position.y; anim.push(t => { g2.position.y = y0 + Math.sin(t * 1.3 + i * 0.9 + sx) * 0.025; });
    }
  }
  if (style === 'thunder') {
    const ring = new THREE.Group(); ring.position.set(lean * 0.5, CY + 0.06, 0); rig.add(ring);
    const sparks = [];
    for (let i = 0; i < 6; i++) {
      const sg = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.016, 4, 8, Math.PI / 3 * 0.62), pieceM); sg.rotation.z = i * Math.PI / 3; ring.add(sg);
      const an = i * Math.PI / 3 - Math.PI / 3 * 0.19, sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.03, 0), elGlowM); sp.position.set(Math.cos(an) * 0.72, Math.sin(an) * 0.72, 0); sp.scale.set(0.5, 0.5, 2.2); sp.rotation.z = an + Math.PI / 2; ring.add(sp); sparks.push(sp);
    }
    anim.push((t, ck) => { ring.rotation.set(Math.PI / 2 - 0.5 + Math.sin(t * 0.6) * 0.05, 0.1, t * (0.5 + ck * 2)); for (const sp of sparks) sp.visible = Math.random() < 0.3 + ck * 0.5; });
  }
  if (style === 'holy') {
    const wheel = new THREE.Group(); crest.add(wheel);
    C(new THREE.TorusGeometry(0.5, 0.007, 5, 64), elGlowM, 0, 0, 0, 0, wheel); C(new THREE.TorusGeometry(0.38, 0.005, 5, 48), elGlowM, 0, 0, 0, 0, wheel);
    for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4; C(blade(0.12, 0.022, 0.006), elGlowM, Math.sin(an) * 0.38, Math.cos(an) * 0.38, 0, -an, wheel); }
    for (let i = 0; i < 4; i++) { const an = i * Math.PI / 2 + Math.PI / 4; C(blade(0.3, 0.06, 0.014), pieceM, Math.sin(an) * 0.5, Math.cos(an) * 0.5, 0, -an, wheel); }
    anim.push(t => { wheel.rotation.z = t * 0.14; });
  }
  if (style === 'void') {
    C(new THREE.CircleGeometry(0.45, 48), new THREE.MeshBasicMaterial({ color: 0x030205, side: THREE.DoubleSide }));
    const rim = C(new THREE.TorusGeometry(0.455, 0.011, 5, 64), elGlowM), orbit = new THREE.Group(); crest.add(orbit);
    for (let i = 0; i < 6; i++) { const an = i * Math.PI / 3; C(blade(0.17, 0.055, 0.014), pieceM, Math.sin(an) * 0.54, Math.cos(an) * 0.54, 0, -an - Math.PI / 2, orbit); }
    anim.push(t => { orbit.rotation.z = -t * 0.3; rim.scale.setScalar(1 + Math.sin(t * 1.8) * 0.015); });
  }
  if (style === 'wind') {
    for (const l of legs) l.visible = false;
    for (let i = 0; i < 2; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.22 - i * 0.07, 0.004, 5, 32, Math.PI * 1.2), elGlowM); r.position.y = 0.34 - i * 0.1; rig.add(r); anim.push(t => r.rotation.set(Math.PI / 2 + Math.sin(t * 1.1 + i) * 0.12, 0, t * (1.2 + i * 0.5) * (i % 2 ? -1 : 1))); }   // 脚の代わりに、ゆっくり巡る風の筋
    for (const k of [-1, 0, 1]) {
      const N = 16, rb = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 1, 1, N), elGlowM); rb.frustumCulled = false; rig.add(rb);
      const p = rb.geometry.attributes.position, x0 = lean + k * 0.2, y0 = CY + 0.22 - Math.abs(k) * 0.06, z0 = bd / 2 - 0.02, L = k ? 1.05 : 0.8;
      anim.push(t => {
        for (let j = 0; j <= N; j++) {
          const u = j / N, w = 0.034 * (1 - u * 0.75);
          const x = x0 + k * 0.16 * u + Math.sin(t * 2.2 + u * 5 + k * 2) * 0.07 * u, y = y0 + 0.3 * u - u * u * 0.34 + Math.sin(t * 1.7 + u * 4 + k) * 0.07 * u, z = z0 + u * L * 0.75;
          p.setXYZ(j * 2, x, y + w, z); p.setXYZ(j * 2 + 1, x, y - w, z);
        }
        p.needsUpdate = true;
      });
    }
  }

  // ===== 身に着けた装備(誰が何を着けているか、見て分かる)。黒鉄の地に、品の属性の色(無ければ格の色)が光る =====
  const RAR_COL = [0xd8d0c0, 0x7fb8ff, 0xc38bff, 0xffc94a, 0xff7a4a], EL_KEY = { f: 'fire', i: 'ice', t: 'thunder', h: 'holy', v: 'void', w: 'wind' }, worn = {};
  ['cover', 'bookmark', 'ring', 'cloak', 'necklace', 'gloves'].forEach((s, i) => { const r = gear?.[i * 2], e = gear?.[i * 2 + 1]; if (r >= '0' && r <= '4') worn[s] = { r: +r, c: new THREE.Color(EL_COL[EL_KEY[e]] ?? RAR_COL[+r]) }; });
  const steelM = new THREE.MeshStandardMaterial({ color: 0x2a2832, roughness: 0.35, metalness: 0.85, flatShading: true, side: THREE.DoubleSide });
  const trimM = w => new THREE.MeshStandardMaterial({ color: w.c, emissive: w.c, emissiveIntensity: 1.1 + w.r * 0.35, roughness: 0.3, flatShading: true });          // 光る飾り
  const darkClothM = w => new THREE.MeshStandardMaterial({ color: w.c.clone().multiplyScalar(0.3).add(new THREE.Color(0x0c0b10)), roughness: 0.8, emissive: w.c, emissiveIntensity: 0.04 + w.r * 0.02, side: THREE.DoubleSide });
  const rod = (p0, p1, r, mat) => { const d = p1.clone().sub(p0), m = M(new THREE.CylinderGeometry(r, r, d.length(), 5), mat); m.position.copy(p0).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m; };
  if (worn.cover) {   // 装丁: 黒鉄で綴じた表紙。縁に光の線、前に留め金と石
    const w = worn.cover, tm = trimM(w);
    book.children[0].material = darkClothM(w);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const cp = M(new THREE.CylinderGeometry(0.05, 0.05, 0.026, 3), steelM, sx * 0.205, 0, sz * 0.125); cp.rotation.y = (sz > 0 ? Math.PI : 0) + sx * sz * 0.52; book.add(cp); }
    book.add(M(new THREE.BoxGeometry(0.47, 0.006, 0.006), tm, 0, -0.004, -0.152), M(new THREE.BoxGeometry(0.006, 0.006, 0.3), tm, -0.232, -0.004, 0), M(new THREE.BoxGeometry(0.006, 0.006, 0.3), tm, 0.232, -0.004, 0));
    book.add(M(new THREE.BoxGeometry(0.07, 0.04, 0.02), steelM, 0, 0.006, -0.158)); const gem = M(new THREE.OctahedronGeometry(0.022, 0), tm, 0, 0.006, -0.172); gem.scale.set(1, 1.4, 0.6); book.add(gem);
  }
  if (worn.bookmark) {   // 栞: 長さの違う二本の細い帯と、刃の形の飾り
    const tm = trimM(worn.bookmark), bm = new THREE.Group(); bm.position.set(0.1, 0, -0.155); bm.rotation.x = -0.55;
    bm.add(M(new THREE.BoxGeometry(0.02, 0.3, 0.005), darkClothM(worn.bookmark), -0.014, -0.15, 0), M(new THREE.BoxGeometry(0.02, 0.2, 0.005), darkClothM(worn.bookmark), 0.014, -0.1, 0));
    const ch = M(new THREE.OctahedronGeometry(0.022, 0), tm, -0.014, -0.34, 0); ch.scale.set(1, 2.4, 0.5); const ch2 = M(new THREE.OctahedronGeometry(0.016, 0), tm, 0.014, -0.225, 0); ch2.scale.set(1, 2, 0.5); bm.add(ch, ch2);
    book.add(bm); anim.push(t => { bm.rotation.z = Math.sin(t * 1.8) * 0.12; });
  }
  if (worn.ring) {   // 指輪: 本の上に斜めに浮かぶ、細い輪と光る石
    const rg = new THREE.Group(); rg.add(M(new THREE.TorusGeometry(0.042, 0.006, 6, 28), steelM), M(new THREE.OctahedronGeometry(0.02, 0), trimM(worn.ring), 0, 0.05, 0));
    rg.position.set(-0.17, 0.15, 0.02); book.add(rg); anim.push(t => { rg.rotation.set(0.5, t * 1.2, 0.3); rg.position.y = 0.15 + Math.sin(t * 2.2) * 0.012; });
  }
  if (worn.cloak) {   // 外套: 裾が二つに割れた長い外套。風になびく。高い襟と、肩の留め石
    const w = worn.cloak, NX = 10, NY = 12, cg = new THREE.PlaneGeometry(1, 1, NX, NY), cp = cg.attributes.position, base = new Float32Array(cp.count * 3);
    for (let iy = 0; iy <= NY; iy++) for (let ix = 0; ix <= NX; ix++) {
      const k = iy * (NX + 1) + ix, u = ix / NX * 2 - 1, v = iy / NY, au = Math.abs(u), len = 0.6 + 0.26 * Math.sin(Math.min(1, au * 1.25) * Math.PI * 0.62);   // 裾は真ん中が短く、左右が長く尖る
      base[k * 3] = u * (0.33 + 0.16 * v) + lean * (1 - v); base[k * 3 + 1] = CY + 0.17 - v * len; base[k * 3 + 2] = bd / 2 + 0.05 + (1 - u * u) * 0.05 - u * u * 0.26 * (1 - v) + v * 0.2;
    }
    const cape = new THREE.Mesh(cg, darkClothM(w)); cape.castShadow = true; cape.frustumCulled = false; rig.add(cape);
    anim.push(t => { for (let k = 0; k < cp.count; k++) { const v = Math.floor(k / (NX + 1)) / NY, u = (k % (NX + 1)) / NX * 2 - 1; cp.setXYZ(k, base[k * 3] + Math.sin(t * 1.6 + v * 3 + u) * 0.02 * v, base[k * 3 + 1], base[k * 3 + 2] + Math.sin(t * 2 + v * 4 + u * 2) * 0.045 * v * v); } cp.needsUpdate = true; cg.computeVertexNormals(); });
    add(M(shell(c => c.z > -0.1 && c.y > 0.08 && c.y < 0.2, 0.05, 0), darkClothM(w)));
    const tm = trimM(w); for (const sx of [-1, 1]) { const at = surfAt(geo, lean + sx * 0.24, 0.12); const g2 = add(M(new THREE.OctahedronGeometry(0.03, 0), tm, at.x, at.y, at.z - 0.03)); g2.scale.set(1, 1.5, 0.6); }
  }
  if (worn.necklace) {   // 首飾り: 細い鎖をひと巻きして、前に光る尖った石
    const tm = trimM(worn.necklace), pB = surfAt(geo, lean * 0.6, -0.07);
    pB.z -= 0.022;
    add(M(shell(c => c.y > -0.062 && c.y < -0.04, 0.012), steelM));
    const g2 = add(M(new THREE.OctahedronGeometry(0.034, 0), tm, pB.x, pB.y - 0.035, pB.z - 0.012)); g2.scale.set(1, 1.9, 0.6);
  }
  if (worn.gloves) for (const hd of hds) {   // 手袋: 持つものの外に浮かぶ、黒鉄の籠手の板(光の筋入り)
    const tm = trimM(worn.gloves);
    [[0.13, 0.035, 1, 1.25], [0.105, -0.045, 0.72, 1.95]].forEach(([x, y, sc, rz], i) => {
      const pl = M(shard([[-0.04, -0.07], [0.04, -0.07], [0.05, 0.02], [0, 0.11], [-0.05, 0.02]], 0.012), steelM, x, y, -0.01); pl.rotation.z = rz; pl.scale.setScalar(sc); hd.add(pl);
      const ln = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.004, 0.13), tm); ln.position.set(0, 0.008, -0.01); pl.add(ln);
      const y0 = y; anim.push(t => { pl.position.y = y0 + Math.sin(t * 1.6 + i * 2) * 0.006; });
    });
  }

  // 目の高さを、見る側の目線(約1.6m)に合わせる: 全体を1.5倍に
  g.scale.setScalar(1.5);
  let t = Math.random() * 10, blink = 2 + Math.random() * 3, blinkT = 0, walk = 0, chantK = 0, castK = 0;
  g.userData = {
    companion: true, crystal, look, el: style,
    // s = { speed, chanting, cast, downed }
    tick(dt, s) {
      t += dt;
      const moving = Math.min(1, (s.speed || 0) / 2.2);
      walk += dt * (5 + moving * 6) * (moving > 0.05 ? 1 : 0);
      chantK += ((s.chanting ? 1 : 0) - chantK) * Math.min(1, dt * 6);
      castK = s.cast ? 1 : Math.max(0, castK - dt * 3);
      // よちよち歩き: 左右に揺れ、弾む。立っている時は、ゆっくり息をする
      const sw = Math.sin(walk);
      rig.rotation.z = sw * 0.09 * moving + Math.sin(t * 0.9) * 0.015;
      rig.position.y = style === 'wind' ? 0.1 + Math.sin(t * 1.5) * 0.05 : Math.abs(Math.cos(walk)) * 0.045 * moving;   // 風は浮いて漂う
      legs[0].rotation.x = sw * 0.7 * moving; legs[1].rotation.x = -sw * 0.7 * moving;
      const breathe = 1 + Math.sin(t * 1.7) * 0.015 + chantK * 0.05 + castK * 0.08;
      body.scale.set(1 / Math.sqrt(breathe), breathe, 1 / Math.sqrt(breathe));
      body.position.y = CY + (breathe - 1) * hh;
      body.rotation.x = -chantK * 0.1 - castK * 0.16 + moving * 0.06;                  // 詠唱中は少しのけぞる
      // 瞬き
      blink -= dt; if (blink <= 0) { blink = 2.2 + Math.random() * 3.5; blinkT = 0.13; }
      blinkT = Math.max(0, blinkT - dt);
      const open = blinkT > 0 ? 0.12 : 1;
      for (const e of eyes) { e.userData.open += (open - e.userData.open) * Math.min(1, dt * 40); e.scale.y = e.userData.open; }
      // 本と手と腕: 詠唱中は高く掲げる。腕は体の脇から手へ伸びる
      const by = BY + chantK * 0.16 + Math.sin(t * 2.1) * 0.012 + castK * 0.05 + (style === 'wind' ? 0.05 + Math.sin(t * 1.3) * 0.035 : 0);   // 風は、本が浮いて漂う
      book.position.y = by; book.rotation.x = 0.55 - chantK * 0.25; book.rotation.z = style === 'wind' ? Math.sin(t * 0.9) * 0.07 : 0;
      for (const f of anim) f(t, chantK, by);
      uT.value = t; uCk.value = chantK;
      if (wings) for (const w of wings) w.rotation.y = w.userData.sx * (0.5 + Math.sin(t * (3 + chantK * 6)) * 0.35);
      // 腰の光と、漂う粒
      for (const h of halos) { const k = h.userData.k; h.rotation.set(Math.PI / 2 + Math.sin(t * 0.7) * 0.22 * k, k < 0 ? Math.cos(t * 0.5) * 0.25 : 0, (t * 0.6 + chantK * t * 2) * k); h.position.y = 0.72 + Math.sin(t * 1.1) * 0.03 + chantK * 0.12; h.material.opacity = 0.55 + chantK * 0.4; }
      orbs.forEach((o, i) => { const a = t * (1.1 + chantK * 3) + i * 2.094; o.position.set(Math.cos(a) * HR, 0.72 + Math.sin(t * 1.4 + i * 2) * 0.1 + chantK * 0.12, Math.sin(a) * HR); });
      if (mark) mark.material.opacity = 0.6 + Math.sin(t * 2.3) * 0.12 + chantK * 0.35;
      for (const m of motes) {
        const u = m.userData, a = u.a + t * u.w * (style === 'wind' ? 3.2 : 1), fr = (t * u.w * 0.45 + u.a) % 1;
        // 火は火の粉のように昇り、闇は沈み、雷は震え、風は速く巡る
        const y = style === 'fire' ? 0.3 + fr * 1.5 : style === 'void' ? 1.5 - fr * 1.3 : u.h + Math.sin(t * u.w * 1.7 + u.a) * 0.12, j = style === 'thunder' ? 0.05 : 0;
        m.position.set(Math.cos(a) * u.r + (Math.random() - 0.5) * j, y + (Math.random() - 0.5) * j, Math.sin(a) * u.r + (Math.random() - 0.5) * j);
      }
      crystal.rotation.y += dt * (1.2 + chantK * 9);
      crystal.position.y = TOPY + Math.sin(t * 2.4) * 0.03 + chantK * 0.08;
    },
  };
  return g;
}
