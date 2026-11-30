// 一人称で物を持つもの。手の形はしていない(指も掌も腕も無い)し、機械でもない。誓った属性によって、持ち方そのものが違う。
//   誓う前 … 刻印のある石片が浮かんで、物を上下から包む
//   火     … 赤く割れた炭の欠片が包み、縁から小さな炎が立つ
//   氷     … 氷の柱が物のまわりに生えて、挟む
//   雷     … 小さな金属片が浮かび、芯との間に稲妻が走って物を留める
//   聖     … 白い板が添い、光の輪が物を囲んでゆっくり回る
//   闇     … 黒い欠片が震えながら寄り集まり、長い尾を引く
//   風     … 何も触れない。風の筋が物のまわりを巡り、物は浮いている
// どれも体の色に光る。向き(以前の手と同じ約束): 上の欠片は +Y へ並び、+Z の側へ寄る。包む物は +Z の側。原点は付け根。
import * as THREE from 'three';

const FING = ['i', 'm', 'r', 'p'];
const Z = new THREE.Vector3(0, 0, 1);
const q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// 材質(すべてで共有)。体の色が変わったら tintHands で塗り直す
const std = o => new THREE.MeshStandardMaterial({ envMapIntensity: 0, ...o });
const glowM = std({ color: 0x100c18, roughness: 0.4, emissive: 0x8a6ae0, emissiveIntensity: 0.45 });   // 強すぎると、にじんだ光の塊になって形が見えない                                   // 刻まれた線・光る所
const lineM = new THREE.LineBasicMaterial({ color: 0x8a6ae0 });                                               // 稲妻
const MAT = {
  stone: std({ color: 0x4a4650, roughness: 0.92, flatShading: true }),
  fire: std({ color: 0x1e1410, roughness: 0.95, flatShading: true, emissive: 0x2a0a02 }),
  ice: std({ color: 0xc4e8ff, roughness: 0.12, flatShading: true, transparent: true, opacity: 0.8, emissive: 0x0a1a2a }),
  thunder: std({ color: 0x6a6a82, roughness: 0.3, metalness: 0.6, flatShading: true }),
  holy: std({ color: 0xe6dfcc, roughness: 0.5, flatShading: true, emissive: 0x1a160c }),
  void: std({ color: 0x08060c, roughness: 0.3, metalness: 0.4, flatShading: true }),
  wind: std({ color: 0x4a4650, roughness: 0.9 }),
};
const bodyC = new THREE.Color(0x8a6ae0);
export const handColor = bodyC;   // 体の色(武の構えの拳にも使う)
export function tintHands(c) {
  bodyC.copy(c); glowM.emissive.copy(c); lineM.color.copy(c);
  MAT.stone.color.copy(c).multiplyScalar(0.16).add(new THREE.Color(0x35323a));
}
// 誓った属性(持ち方)。変わったら、いま出ている物も作り直す
let STYLE = 'stone';
const LIVE = [];
export function setHoldStyle(el) {
  const s = MAT[el] ? el : 'stone'; if (s === STYLE) return; STYLE = s;
  for (let i = LIVE.length - 1; i >= 0; i--) { if (!LIVE[i].root.parent) LIVE.splice(i, 1); else LIVE[i].build(); }
}
let GEO = null;
function geos() {
  if (GEO) return GEO;
  const shard = (pts, th) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.0012, bevelSegments: 1 }); g.translate(0, 0, -th / 2); return g; };
  const round = (w0, w1, len, th) => { const s = new THREE.Shape(), r = 0.008; s.moveTo(-w0 / 2 + r, 0); s.lineTo(w0 / 2 - r, 0); s.quadraticCurveTo(w0 / 2, 0, w0 / 2, r); s.lineTo(w1 / 2, len - r); s.quadraticCurveTo(w1 / 2, len, w1 / 2 - r, len); s.lineTo(-w1 / 2 + r, len); s.quadraticCurveTo(-w1 / 2, len, -w1 / 2, len - r); s.lineTo(-w0 / 2, r); s.quadraticCurveTo(-w0 / 2, 0, -w0 / 2 + r, 0); const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 3, curveSegments: 6 }); g.translate(0, 0, -th / 2); return g; };
  const prism = (r0, r1, len) => { const g = new THREE.CylinderGeometry(r1, r0, len, 6); g.translate(0, len / 2, 0); return g; };
  const hexPlate = new THREE.CylinderGeometry(0.027, 0.027, 0.011, 6); hexPlate.rotateX(Math.PI / 2);
  GEO = {
    tab: shard([[-0.024, -0.03], [0.02, -0.032], [0.03, -0.006], [0.024, 0.028], [-0.004, 0.034], [-0.03, 0.016]], 0.011),
    sh: [shard([[-0.024, 0], [0.022, 0.002], [0.026, 0.028], [0.006, 0.04], [-0.02, 0.034]], 0.008), shard([[-0.016, 0], [0.018, 0.003], [0.012, 0.03], [-0.006, 0.034], [-0.019, 0.016]], 0.007),
      shard([[-0.017, 0], [0.018, 0.001], [0.02, 0.022], [-0.002, 0.03], [-0.02, 0.02]], 0.008), shard([[-0.012, 0], [0.014, 0.002], [0.008, 0.024], [-0.012, 0.02]], 0.006)],
    rd: [round(0.05, 0.042, 0.04, 0.006), round(0.04, 0.028, 0.032, 0.005), round(0.036, 0.03, 0.03, 0.006), round(0.03, 0.02, 0.024, 0.005)],
    tabRound: round(0.056, 0.05, 0.062, 0.009),
    hexPlate, prismL: prism(0.0085, 0.0028, 0.04), prismM: prism(0.007, 0.0022, 0.03), prismS: prism(0.0055, 0.0018, 0.021),
    l1: new THREE.BoxGeometry(0.0016, 0.022, 0.0008), l2: new THREE.BoxGeometry(0.0016, 0.014, 0.0008), l3: new THREE.BoxGeometry(0.0016, 0.009, 0.0008),
    chip: new THREE.OctahedronGeometry(0.011, 0),
    flame: (() => { const g = new THREE.ConeGeometry(0.0055, 0.022, 5); g.translate(0, 0.011, 0); return g; })(),
    halo: new THREE.TorusGeometry(0.046, 0.0016, 6, 48),
    ringSmall: new THREE.TorusGeometry(0.014, 0.0022, 6, 20),
    arcs: [0.034, 0.043, 0.052].map((r, i) => new THREE.TorusGeometry(r, 0.0017, 5, 22, 1.7 + i * 0.5)),
  };
  return GEO;
}
// 持つ物の中心(このあたりに物がある)
const HELD = new THREE.Vector3(0, 0.062, 0.04);
const LEN = Object.fromEntries(FING.map(f => [f, [0.04, 0.034, 0.012]]));
export function makeFpHand({ mirror = false } = {}) {
  const G = geos();
  const root = new THREE.Group(); root.name = 'fp_hand';
  let upper = null, lower = null, armG = null, last = { curl: [0.3, 0.35, 0.2] };
  const mesh = (geo, mat, parent, x = 0, y = 0, z = 0, rz = 0) => { const o = new THREE.Mesh(geo, mat); o.frustumCulled = false; o.renderOrder = 11; o.castShadow = false; o.position.set(x, y, z); o.rotation.z = rz; parent.add(o); return o; };
  const hand = {
    root, bones: {}, len: LEN, userData: {},
    build() {
      root.clear();
      const S = STYLE, M = MAT[S];
      const body = new THREE.Group(); root.add(body); if (mirror) body.scale.x = -1;
      armG = new THREE.Group(); root.add(armG);
      const anim = [];                                  // 毎フレームの動き: fn(秒)
      // ---- 芯 ----
      let core;
      if (S === 'wind') { core = mesh(G.ringSmall, glowM, body, 0, 0.03, 0); core.rotation.x = Math.PI / 2; }
      else if (S === 'ice') { core = mesh(G.hexPlate, M, body, 0, 0.05, 0); mesh(G.l1, glowM, body, 0, 0.05, 0.0062, 0); mesh(G.l1, glowM, body, 0, 0.05, 0.0062, Math.PI / 3); mesh(G.l1, glowM, body, 0, 0.05, 0.0062, -Math.PI / 3); }
      else if (S === 'holy') { core = mesh(G.tabRound, M, body, 0, 0.02, 0); mesh(G.l1, glowM, body, 0, 0.052, 0.0066, 0); mesh(G.l2, glowM, body, 0, 0.056, 0.0066, Math.PI / 2); }
      else {
        core = mesh(G.tab, M, body, 0, 0.05, 0); if (S === 'thunder') core.scale.setScalar(0.8);
        mesh(G.l1, glowM, body, -0.004, 0.052, 0.0072, 0.25); mesh(G.l2, glowM, body, 0.008, 0.046, 0.0072, -0.7); mesh(G.l3, glowM, body, -0.012, 0.04, 0.0072, 1.2);
      }
      // ---- 物に寄る欠片(上に二つ、下に二つ) ----
      const piece = (k, parent, y) => {
        const g = new THREE.Group(); g.position.y = y; parent.add(g);
        if (S === 'wind') return g;
        if (S === 'ice') { for (const [x, rz, geo] of [[-0.012, 0.22, G.prismM], [0.002, -0.05, k % 2 ? G.prismM : G.prismL], [0.014, -0.3, G.prismS]]) mesh(geo, M, g, x, 0, 0, rz); return g; }
        const o = mesh(S === 'holy' ? G.rd[k] : G.sh[k], M, g); if (S === 'thunder') o.scale.setScalar(0.72);
        mesh(k % 2 ? G.l3 : G.l2, glowM, g, 0.002, (k % 2 ? 0.014 : 0.02) * (S === 'thunder' ? 0.72 : 1), 0.0052, k % 2 ? -0.5 : 0.35);
        if (S === 'fire') { const f = mesh(G.flame, glowM, g, k % 2 ? -0.004 : 0.008, k % 2 ? 0.03 : 0.036, 0); anim.push(t => { f.scale.y = 0.75 + 0.45 * Math.abs(Math.sin(t * 9 + k * 1.7)); f.scale.x = f.scale.z = 0.85 + 0.2 * Math.sin(t * 13 + k); }); }
        if (S === 'void') anim.push(t => { o.position.set(Math.sin(t * 7.3 + k * 2.1) * 0.0018, Math.sin(t * 5.1 + k) * 0.0022, Math.sin(t * 6.2 + k * 0.7) * 0.0016); });
        return g;
      };
      const drift = (y, k, len1, gap) => { const j1 = new THREE.Group(); j1.position.set(0, y, 0); body.add(j1); const p1 = piece(k, j1, gap); const j2 = new THREE.Group(); j2.position.set(0, gap + len1 + gap, 0); j1.add(j2); const p2 = piece(k + 1, j2, gap * 0.6); return { j1, j2, p1, p2 }; };
      const gap = S === 'thunder' ? 0.012 : S === 'holy' ? 0.005 : 0.007;
      upper = drift(0.086, 0, 0.04, gap); lower = drift(0.014, 2, 0.03, gap);
      // ---- 属性ごとの添え物 ----
      if (S === 'wind') {       // 物のまわりを巡る風の筋
        G.arcs.forEach((geo, i) => { const a = mesh(geo, glowM, body, HELD.x, HELD.y, HELD.z); a.rotation.set(0.5 + i * 0.9, i * 1.1, 0); anim.push(t => { a.rotation.z = t * (2.4 - i * 0.6) * (i % 2 ? -1 : 1); a.rotation.x = 0.5 + i * 0.9 + Math.sin(t * 0.8 + i) * 0.35; }); });
      }
      if (S === 'holy') { const h = mesh(G.halo, glowM, body, HELD.x, HELD.y, HELD.z); h.rotation.y = Math.PI / 2; anim.push(t => { h.rotation.x = t * 0.7; h.rotation.z = Math.sin(t * 0.5) * 0.25; }); }
      if (S === 'thunder') {    // 芯と金属片の間を走る稲妻
        const bolts = [upper.p1, upper.p2, lower.p1, lower.p2].map(() => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(15), 3)); const l = new THREE.Line(geo, lineM); l.frustumCulled = false; l.renderOrder = 11; body.add(l); return l; });
        const A = new THREE.Vector3(), B = new THREE.Vector3(); let seed = 0;
        anim.push(t => {
          const step = Math.floor(t * 14); if (step === seed) return; seed = step;
          [upper.p1, upper.p2, lower.p1, lower.p2].forEach((p, i) => {
            const l = bolts[i]; l.visible = ((step * 7 + i * 3) % 5) < 3; if (!l.visible) return;
            A.set(0, 0.05, 0.006); p.getWorldPosition(B); body.worldToLocal(B);
            const pos = l.geometry.attributes.position;
            for (let n = 0; n < 5; n++) { const u = n / 4, j = n === 0 || n === 4 ? 0 : 0.007; pos.setXYZ(n, A.x + (B.x - A.x) * u + (Math.random() - 0.5) * j, A.y + (B.y - A.y) * u + (Math.random() - 0.5) * j, A.z + (B.z - A.z) * u + (Math.random() - 0.5) * j); }
            pos.needsUpdate = true;
          });
        });
      }
      // ---- 下へ連なって消えていくかけら ----
      const trail = S === 'void' ? [[0, -0.005, 1], [0.005, -0.04, 0.85], [-0.004, -0.075, 0.72], [0.004, -0.11, 0.6], [-0.003, -0.145, 0.5], [0.003, -0.18, 0.4], [-0.002, -0.215, 0.3], [0.001, -0.25, 0.2]]
        : S === 'wind' ? [[0, -0.02, 0.5], [0.003, -0.08, 0.38], [-0.002, -0.14, 0.26]]
        : [[0, -0.005, 1], [0.004, -0.045, 0.8], [-0.003, -0.09, 0.62], [0.003, -0.14, 0.46], [-0.002, -0.19, 0.32], [0.001, -0.24, 0.2]];
      trail.forEach(([x, y, s], i) => { const o = mesh(G.chip, S === 'wind' || i % 3 === 1 ? glowM : M, armG, x, y, 0); o.scale.set(s * 0.8, s * 1.5, s * 0.8); o.rotation.set(i * 0.7, i * 1.3, i * 0.4); anim.push(t => { o.position.y = y + Math.sin(t * 1.6 + i * 0.9) * 0.004; o.rotation.y = i * 1.3 + t * 0.5; }); });
      // 全体は、ゆっくり浮き沈みする
      anim.push(t => { body.position.y = Math.sin(t * 1.3) * 0.0025; });
      core.onBeforeRender = () => { const t = performance.now() / 1000; for (const f of anim) f(t); };
      hand.pose(last);
    },
    // curl: [付け根, 第二関節, 第一関節] = 上の欠片の寄り具合(指ごとの配列で渡されたら最初のものを使う) / thumb: {abd, f2, f3} = 下の欠片の寄り具合 / arm: 連なるかけらの向き [x, y, z]
    pose(o = {}) {
      last = { ...last, ...o }; if (!upper) return hand;
      const { curl = null, thumb: th = {}, arm = null } = last;
      const c = Array.isArray(curl?.[0]) ? curl[0] : (curl || [0, 0, 0]);
      upper.j1.rotation.x = clamp(c[0], -0.3, 1.5);
      upper.j2.rotation.x = clamp(c[1] + c[2] * 0.5, 0, 1.8);
      const { abd = 0.3, f2 = 0.2, f3 = 0.1 } = th;
      lower.j1.rotation.x = Math.PI - clamp(0.55 + abd * 0.75, 0.3, 1.7);
      lower.j2.rotation.x = -clamp(0.25 + (f2 + f3) * 0.9, 0, 1.7);
      if (arm) armG.rotation.set(arm[0], arm[1], arm[2]);
      return hand;
    },
  };
  hand.build();
  if (LIVE.length > 40) for (let i = LIVE.length - 1; i >= 0; i--) if (!LIVE[i].root.parent) LIVE.splice(i, 1);
  LIVE.push(hand);
  return hand;
}
// 太さ R(半径)の棒を握る形。指の節が棒に沿って巻き付く角度を求める
export function gripPose(hand, R, { tight = 1 } = {}) {
  const rho = Math.max(0.012, R) + 0.0105;
  const curl = FING.map(f => {
    const [a, b, c] = hand.len[f];
    const h = x => Math.atan(x / 2 / rho);
    return [clamp((Math.atan(0.02 / rho) + h(a)) * tight, 0, 1.55), clamp((h(a) + h(b)) * tight, 0, 1.75), clamp((h(b) + h(c)) * 0.85 * tight, 0, 1.25)];
  });
  const k = clamp((0.05 - R) / 0.04, 0, 1);            // 細い物ほど、親指は深く回り込む
  return { curl, spread: 0.02, thumb: { abd: 0.7 + 0.1 * k, add: -0.5 + 0.45 * k, roll: -1.2, f2: 0.2 + 0.35 * k, f3: 0.3 + 0.3 * k } };
}

// 縦に持った物(中心が原点、太さ rx × rz)を、右から握る手。親指が上、指は奥を回り込む
const GRIP_BASIS = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0));
export let GRIP_YAW = 0.7;
export function makeGripHand(rx = 0.035, rz = 0.03) {
  const h = makeFpHand(); if (!h) return null;
  h.pose({ ...gripPose(h, (rx + rz) / 2), arm: [0, 0, -0.5] });
  // 手は右手前から回り込む(前腕が画面の右下へ抜ける)
  const yaw = q2.setFromAxisAngle(new THREE.Vector3(0, 1, 0), GRIP_YAW);
  h.root.quaternion.setFromRotationMatrix(GRIP_BASIS).premultiply(yaw);
  h.root.position.set(rx + 0.0135, -0.022, 0.066).applyQuaternion(yaw);
  return h;
}
// 幅のある物(魔晶の塊・鉄屑など)は握らず、掌に載せる。bottom = 物の底の高さ
const CRADLE_BASIS = new THREE.Matrix4().makeBasis(new THREE.Vector3(0.6, 0, -0.8), new THREE.Vector3(-0.8, 0, -0.6), new THREE.Vector3(0, 1, 0));
export function makeCradleHand(bottom = -0.05) {
  const h = makeFpHand(); if (!h) return null;
  h.pose({ curl: [[0.3, 0.45, 0.35], [0.28, 0.42, 0.3], [0.32, 0.45, 0.32], [0.4, 0.5, 0.35]], spread: 0.05, thumb: { abd: 0.55, add: -0.15, roll: -0.7, f2: 0.25, f3: 0.3 }, arm: [0.4, 0, 0] });
  h.root.quaternion.setFromRotationMatrix(CRADLE_BASIS);
  h.root.position.set(0.044, bottom - 0.0145, 0.033);
  return h;
}
// 開いた本を下から支える手: 掌で背を受け、指は表紙の裏、親指だけが下の縁から頁の端に掛かる
//   x, bottom = 本の下の縁の、親指が掛かる位置 / back = 表紙の裏の z
export function makeBookHand({ x = 0, bottom = -0.105, back = -0.034, tilt = 0.6, thumb = {} } = {}) {
  const h = makeFpHand(); if (!h) return null;
  h.pose({ curl: [0.05, 0.1, 0.05], spread: 0.04, thumb: { abd: 0.9, f2: 0.4, f3: 0.3, ...thumb }, arm: [-0.55, 0, 0] });
  h.root.rotation.z = tilt;
  const w = new THREE.Vector3(0.034, 0.058, 0).applyAxisAngle(Z, tilt);   // 親指と人差し指の股
  h.root.scale.setScalar(1.5);                                            // 本は大きいので、支える石片も大きく
  h.root.position.set(x - w.x - 0.012, bottom - w.y - 0.03, back - 0.022);   // 芯の札が、本の下の縁から覗く
  return h;
}
// 蓋に掛ける手: 掌を下に、指は前へ
const REACH_BASIS = new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, -1, 0));
export function makeReachHand(mirror) {
  const h = makeFpHand({ mirror }); if (!h) return null;
  h.pose({ curl: [0.55, 0.6, 0.35], spread: 0.03, thumb: { abd: 0.5, add: 0.1, roll: -0.8, f2: 0.3, f3: 0.3 }, arm: [-0.55, 0, 0] });
  h.root.quaternion.setFromRotationMatrix(REACH_BASIS);
  return h;
}
