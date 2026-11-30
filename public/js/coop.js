// 仲間と騒げる迷宮の仕掛け。人数が多いほど条件が厳しくなり、ひとりでも解ける形を残す
//   重石の床   : 床の石板をすべて同時に踏む(人が足りなければ、道具を落として重しにする)
//   合唱の封印 : 封印の円の中で、仲間と声を合わせて4秒以内に術を放つ(ひとりなら15秒のうちに二度)
//   刻の燭台   : 一つ灯すと時が動き出す。時が尽きる前にすべてを灯す(どの属性の術でも灯る)
//   呪いの宝珠 : 宝珠を遠くの封印台まで運ぶ。持つと足が重く、時が尽きると爆ぜる。仲間に渡すと時が延びる
//   口伝の錠   : 読み台に立つ者にだけ、柱に当てる順が見える。声で伝えて仲間が当てる(ひとりなら覚えて当てる)
//   誓いの碑   : 四本の柱。最初に術を当てた者の誓った属性で、謎の中身が変わる(六通り)
import * as THREE from 'three';
import { G } from './state.js';
import { glowSprite } from './textures.js';

let H = null;       // main から: ui, sfx, addPickup(id, kind, pos, data), damage(mage, n)
let gims = [];
export const coopProgress=()=>gims.map((g,i)=>g.done?i:-1).filter(i=>i>=0);
export function restoreCoopProgress(ids=[]){for(const i of ids)if(gims[i])gims[i].done=true;}
const casts = [];   // 最近の詠唱 { id, t }

export function initCoop(hooks) { H = hooks; }
export const partySize = () => Math.max(1, G.net?.players?.size || 1);

let MT = null;
function mats() {
  if (MT) return MT;
  MT = {
    stone: new THREE.MeshStandardMaterial({ color: 0x5a544c, roughness: 0.95 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2e2a26, roughness: 0.9 }),
    iron: new THREE.MeshStandardMaterial({ color: 0x3a3632, metalness: 0.6, roughness: 0.5 }),
  };
  return MT;
}
const sprite = (color, s, op = 1) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op })); m.scale.setScalar(s); return m; };
const runeMat = color => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const flat = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
const rewardId = e => `cg${G.floor}_${e.i}`;

// ---------------- 床に作る ----------------
export function buildCoop(d, scene) {
  clearCoop(scene);
  casts.length = 0;
  const n = partySize(), m = mats();
  (d.coopEvents || []).forEach((ev, i) => {
    const e = { ...ev, i, done: false, objs: [], hinted: false };
    const add = o => { scene.add(o); e.objs.push(o); return o; };
    if (ev.type === 'plates') {
      // 人数ぶん(最低2・最大4)の石板
      e.spots = ev.spots.slice(0, Math.min(ev.spots.length, Math.max(2, n)));
      e.plates = e.spots.map(p => {
        const g = new THREE.Group();
        const slab = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.82, 0.1, 6), m.stone); slab.position.y = 0.05;
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 6), runeMat(0xffc860)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.11;
        const glow = sprite(0xffc860, 1.4, 0); glow.position.y = 0.5;
        g.add(slab, ring, glow); g.position.copy(p); add(g);
        return { g, ring, glow, slab, on: false };
      });
      e.allT = 0;
    } else if (ev.type === 'chorus') {
      e.need = n > 1 ? Math.min(n, 3) : 2;  // ひとりなら続けざまに二度
      const g = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.0, 2.25, 48), runeMat(0x9ab0ff)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04;
      const inner = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.3, 6), runeMat(0x9ab0ff)); inner.rotation.x = -Math.PI / 2; inner.position.y = 0.04;
      const seal = new THREE.Mesh(new THREE.TorusKnotGeometry(0.35, 0.06, 64, 8, 2, 3), new THREE.MeshStandardMaterial({ color: 0x4a5aa0, emissive: 0x3a4ad0, emissiveIntensity: 0.8, metalness: 0.4, roughness: 0.3 }));
      seal.position.y = 1.6;
      const glow = sprite(0x8aa0ff, 2.2, 0.5); glow.position.y = 1.6;
      g.add(ring, inner, seal, glow); g.position.copy(ev.pos); add(g);
      e.ring = ring; e.seal = seal; e.glow = glow;
    } else if (ev.type === 'relay') {
      const k = Math.min(ev.spots.length, n > 1 ? 3 + n : 3);
      e.spots = ev.spots.slice(0, k);
      e.limit = Math.round(10 + 3.2 * k + (n > 1 ? 0 : 4));
      e.lit = e.spots.map(() => false); e.timer = 0;
      e.bowls = e.spots.map(p => {
        const g = new THREE.Group();
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 1.3, 6), m.iron); post.position.y = 0.65;
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.18, 0.22, 10, 1, true), m.iron); bowl.position.y = 1.38; bowl.material.side = THREE.DoubleSide;
        const rune = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.5, 24), runeMat(0xc0a0ff)); rune.rotation.x = -Math.PI / 2; rune.position.y = 0.03;
        const flame = sprite(0xc0a0ff, 1.1, 0); flame.position.y = 1.75;
        g.add(post, bowl, rune, flame); g.position.copy(p); add(g);
        (d.solids ||= []).push({ x: p.x, z: p.z, r: 0.3 });
        return { g, flame, rune };
      });
    } else if (ev.type === 'orb') {
      const ped = new THREE.Group();
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 1.1, 8), m.dark); col.position.y = 0.55;
      const cup = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.05, 6, 16), m.iron); cup.rotation.x = Math.PI / 2; cup.position.y = 1.12;
      ped.add(col, cup); ped.position.copy(ev.pos); add(ped);
      (d.solids ||= []).push({ x: ev.pos.x, z: ev.pos.z, r: 0.45 });
      const orb = new THREE.Group();
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), new THREE.MeshStandardMaterial({ color: 0x3a0a4a, emissive: 0xa020ff, emissiveIntensity: 1.2, roughness: 0.2, flatShading: true }));
      const aura = sprite(0xb040ff, 1.3, 0.8);
      orb.add(core, aura); add(orb);
      e.orb = orb; e.core = core; e.home = ev.pos.clone().setY(ev.pos.y + 1.35);
      orb.position.copy(e.home);
      const alt = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.2, 12), m.stone); base.position.y = 0.1;
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.95, 32), runeMat(0xffd27a)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.22;
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 6, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.position.y = 3;
      alt.add(base, ring, beam); alt.position.copy(ev.target); add(alt);
      e.altRing = ring; e.holder = null; e.time = 0;
      // 時間: 封印台までの距離から(人数が多いほど、渡し合いで延ばす前提で少し短い)
      e.limit = Math.round(Math.min(45, Math.max(18, flat(ev.pos, ev.target) * 0.55 + 8)) - (n > 1 ? 3 : 0));
    } else if (ev.type === 'oath') {
      // 眠る四本の柱。最初に術を当てた者の誓った属性で、謎の中身が決まる
      e.el = null; e.st = null; e.cdT = 0; e.seed = ((d.seed | 0) * 31 + i * 977) >>> 0; e.flash = ev.spots.map(() => -9);
      e.pillars = ev.spots.map(p => {
        const g = new THREE.Group();
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 1.5, 6), m.stone); post.position.y = 0.75;
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshStandardMaterial({ color: 0x4a4650, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.3, flatShading: true })); gem.position.y = 1.78; gem.scale.y = 1.5;
        const rune = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 4), runeMat(0x8a8690)); rune.rotation.x = -Math.PI / 2; rune.position.y = 0.03;
        const flame = sprite(0xffffff, 1.3, 0); flame.position.y = 1.8;
        // 印(数を示す、柱を巡る粒)・灯の数(柱の上に積む光)・風見の針
        const pips = new THREE.Group(); pips.position.y = 0.6;
        const cnt = [0, 1, 2].map(j => { const s = sprite(0xffffff, 0.42, 0); s.position.y = 2.3 + j * 0.3; return s; });
        const needle = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.9, 4), m.iron); needle.rotation.x = Math.PI / 2; needle.position.z = 0.2;
        const vane = new THREE.Group(); vane.position.y = 2.25; vane.add(needle); vane.visible = false;
        g.add(post, gem, rune, flame, pips, vane, ...cnt); g.position.copy(p); add(g);
        (d.solids ||= []).push({ x: p.x, z: p.z, r: 0.32 });
        return { g, gem, rune, flame, pips, cnt, vane };
      });
      e.addObj = add;
    } else if (ev.type === 'whisper') {
      // 口伝の錠: 読み台に立つ者にだけ順が見える。印の数で呼び合い、柱に術を当てる
      e.cdT = 0; e.seed = ((d.seed | 0) * 53 + i * 613) >>> 0; e.tries = 0; e.pos2 = 0; e.flash = ev.spots.map(() => -9);
      e.len = n > 1 ? 6 : 4;
      const col = 0xe8c070;
      e.pillars = ev.spots.map((p, k) => {
        const g = new THREE.Group();
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 1.5, 6), m.stone); post.position.y = 0.75;
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.25, roughness: 0.3, flatShading: true })); gem.position.y = 1.78; gem.scale.y = 1.5;
        const rune = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 4), runeMat(col)); rune.rotation.x = -Math.PI / 2; rune.position.y = 0.03;
        const flame = sprite(col, 1.3, 0); flame.position.y = 1.8;
        const pips = new THREE.Group(); pips.position.y = 0.6;
        for (let j = 0; j <= k; j++) { const pip = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), new THREE.MeshBasicMaterial({ color: col })); const a = j / (k + 1) * Math.PI * 2; pip.position.set(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42); pips.add(pip); }   // 印は 1〜4
        g.add(post, gem, rune, flame, pips); g.position.copy(p); add(g);
        (d.solids ||= []).push({ x: p.x, z: p.z, r: 0.32 });
        return { g, gem, rune, flame, pips };
      });
      // 読み台: 低い石の台と、開いた石板
      const st = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 0.14, 8), m.dark); base.position.y = 0.07;
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 32), runeMat(col)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.15; ring.material.opacity = 0.6;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.5), m.stone); slab.position.set(0, 1.05, -0.75); slab.rotation.x = 0.5;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 1.0, 6), m.iron); leg.position.set(0, 0.5, -0.75);
      const glow = sprite(col, 1.6, 0.5); glow.position.set(0, 1.3, -0.75);
      st.add(base, ring, slab, leg, glow); st.position.copy(ev.pos); add(st);
      e.standRing = ring;
    }
    gims.push(e);
  });
}
export function clearCoop(scene) {
  for (const e of gims) for (const o of e.objs) scene.remove(o);
  for (const e of gims) if (e.type === 'orb' && e.holder) { const h = mageById(e.holder); if (h) delete h.status.orb; }
  gims = [];
}
const mageById = id => G.mages.find(m => m.id === id);

function reward(e, pos, text) {
  e.done = true;
  H.ui.banner(text[0], text[1], 4);
  H.sfx.learn?.();
  G.fx?.burst(pos.clone().setY(pos.y + 1), 0xffd27a, 70, { speed: 3, up: 2.5 });
  H.addPickup(rewardId(e), 'chest', pos.clone(), { rich: true });
}

// ---------------- 解けた時(自分でも仲間からの知らせでも同じ) ----------------
function solvePlates(e, local) {
  if (e.done) return;
  const c = e.spots.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / e.spots.length);
  reward(e, c, ['重石の床が沈んだ', '石板がすべて踏まれ、床の下から宝箱がせり上がった']);
  for (const p of e.plates) { p.ring.material.opacity = 0.9; p.glow.material.opacity = 0.6; }
  if (local) G.net?.send({ t: 'coop', i: e.i, a: 'done' });
}
function solveChorus(e, local) {
  if (e.done) return;
  e.seal.visible = false; e.glow.material.color.setHex(0xffe8a0);
  reward(e, e.pos, ['封印が解けた', '重なった声が封印を砕いた — 宝箱が現れた']);
  if (local) G.net?.send({ t: 'coop', i: e.i, a: 'done' });
}
function lightRelay(e, k, local) {
  if (e.done || e.lit[k]) return;
  const first = !e.lit.some(Boolean);
  e.lit[k] = true;
  const b = e.bowls[k]; b.flame.material.opacity = 1; b.rune.material.opacity = 0.8;
  G.fx?.burst(b.g.position.clone().setY(1.6), 0xc0a0ff, 28, { speed: 2, up: 1.5 });
  H.sfx.stage?.(e.lit.filter(Boolean).length);
  if (first) { e.timer = e.limit; H.ui.banner('刻の燭台', `時が動き出した — ${e.limit}秒のうちに燭台をすべて灯せ (${e.lit.length}基)`, 3); }
  const n = e.lit.filter(Boolean).length;
  if (local) G.net?.send({ t: 'coop', i: e.i, a: 'lit', k });
  if (n >= e.lit.length) {
    const c = e.spots.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / e.spots.length);
    reward(e, c, ['刻の燭台がすべて灯った', '刻が止まり、宝箱が姿を現した']);
  } else H.ui.log(`燭台が灯った (${n}/${e.lit.length}) — 残り ${Math.ceil(e.timer)}秒`, '#d0b0ff');
}
function resetRelay(e) {
  e.lit = e.lit.map(() => false); e.timer = 0;
  for (const b of e.bowls) { b.flame.material.opacity = 0; b.rune.material.opacity = 0.25; }
  H.ui.log('刻が尽きた — 燭台の火がすべて消えた(もう一度挑める)', '#ff9a8a');
  H.sfx.fizzle?.(e.spots[0]);
}
function setHolder(e, id, local, addTime = 0) {
  const prev = e.holder ? mageById(e.holder) : null;
  if (prev) delete prev.status.orb;
  e.holder = id;
  if (id) {
    const h = mageById(id);
    if (h) h.status.orb = { t: 999 };
    if (!prev) e.time = e.limit; else e.time = Math.min(e.limit, e.time + addTime);
    if (h === G.player) H.ui.banner('呪いの宝珠', `封印台(金の光の柱)まで運べ — ${Math.ceil(e.time)}秒で爆ぜる。仲間のそばで調べると渡せる(渡すと時が延びる)`, 4);
    else if (h) H.ui.log(`${h.name}が宝珠を持った — 残り ${Math.ceil(e.time)}秒`, '#d0a0ff');
  }
  if (local) G.net?.send({ t: 'coop', i: e.i, a: 'hold', id: id || null, add: addTime });
}
function solveOrb(e, local) {
  if (e.done) return;
  setHolder(e, null, false);
  e.orb.position.copy(e.target).setY(e.target.y + 1.2);
  reward(e, e.target.clone().add(new THREE.Vector3(1.6, 0, 0)), ['宝珠を封じた', '呪いの宝珠が封印台に収まり、褒美が現れた']);
  if (local) G.net?.send({ t: 'coop', i: e.i, a: 'done' });
}
function boomOrb(e, local) {
  const h = e.holder ? mageById(e.holder) : null;
  const at = (h ? h.pos : e.home).clone();
  G.fx?.burst(at.clone().setY(at.y + 1.2), 0xb040ff, 120, { speed: 7, up: 2 });
  G.fx?.flash?.(at.clone().setY(at.y + 1.2), 0xb040ff, 40, 0.4, 14);
  H.sfx.crumble?.(at);
  G.shake = Math.max(G.shake || 0, 0.5);
  // 自分の体にだけ傷を付ける(それぞれの端末が自分のぶんを計算する)
  const p = G.player;
  if (p.alive && !p.downed) {
    const dd = flat(p.pos, at);
    if (h === p) H.damage(p, 32);
    else if (dd < 4) H.damage(p, 14);
  }
  H.ui.banner('宝珠が爆ぜた', '呪いの宝珠は台座へ戻った — もう一度運べる', 3);
  setHolder(e, null, false);
  e.orb.position.copy(e.home);
  if (local) G.net?.send({ t: 'coop', i: e.i, a: 'boom' });
}

// ---------------- 誓いの碑: 誓った属性ごとの謎 ----------------
//   火 … 導火の順(印の少ない順に灯す) / 氷 … 氷鏡(つながった柱も一緒に凍る・解ける。すべて凍らせる) / 雷 … 稲光の記憶(光った順に当てる)
//   聖 … 祈りの数(印と同じ数まで灯を増やす) / 闇 … 偽りの灯(偽りの灯だけを消す) / 風 … 風見(つながった風見も一緒に回る。向きを揃える)
const OATH_COL = { fire: 0xff7a2a, ice: 0xa8e0ff, thunder: 0xffe36a, holy: 0xfff0b8, void: 0x8a4ae0, wind: 0x9af0c8 };
const OATH_TEXT = {
  fire: ['導火の順', '柱を巡る印の数が少ない順に、術を当てて灯せ(順を違えるとすべて消える)'],
  ice: ['氷鏡', '術を当てると、その柱と、光の筋でつながった先の柱が凍る・解ける。すべて凍らせよ'],
  thunder: ['稲光の記憶', '柱が光る順を覚え、同じ順に術を当てよ'],
  holy: ['祈りの数', '術を当てるたびに柱の上の灯が一つ増える(三つの次は消える)。柱を巡る印と同じ数に揃えよ'],
  void: ['偽りの灯', '偽りの灯だけを術で消せ。偽りの灯は、足元の輪が光らない(真の灯を消すとすべて灯り直す)'],
  wind: ['風見', '術を当てると、その風見と、光の筋でつながった先の風見が回る。すべて同じ向きに揃えよ'],
};
const rng = s => () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
function wakeOath(e, el, local) {
  if (e.el || e.done || !OATH_COL[el]) return;
  e.el = el;
  const K = e.pillars.length, r = rng((e.seed + el.charCodeAt(0) * 7919) >>> 0), ri = n => Math.floor(r() * n), st = e.st = {}, col = OATH_COL[el];
  // 柱をひと巡りにつなぐ順(氷・風で使う。火は灯す順)
  const ord = [...Array(K).keys()]; for (let i = K - 1; i > 0; i--) { const j = ri(i + 1); [ord[i], ord[j]] = [ord[j], ord[i]]; }
  e.link = []; ord.forEach((k, i) => { e.link[k] = ord[(i + 1) % K]; });
  const flip = k => { st.on[k] = !st.on[k]; st.on[e.link[k]] = !st.on[e.link[k]]; };
  if (el === 'fire') { st.num = []; ord.forEach((k, i) => { st.num[k] = i + 1; }); st.next = 1; st.on = Array(K).fill(false); }
  if (el === 'ice') { st.on = Array(K).fill(true); do for (let i = 0; i < 5; i++) flip(ri(K)); while (st.on.every(Boolean)); }
  if (el === 'thunder') { st.seq = []; for (let i = 0; i < K; i++) { let k; do k = ri(K); while (k === st.seq[i - 1]); st.seq.push(k); } st.pos = 0; st.t0 = G.time + 1; st.last = 0; }
  if (el === 'holy') { st.goal = e.pillars.map(() => 1 + ri(3)); st.cnt = Array(K).fill(0); }
  if (el === 'void') { st.fake = Array(K).fill(false); st.fake[ri(K)] = true; if (r() < 0.5) st.fake[ri(K)] = true; st.on = Array(K).fill(true); }
  if (el === 'wind') { st.turn = Array(K).fill(ri(4)); do for (let i = 0; i < 5; i++) { const k = ri(K); st.turn[k]++; st.turn[e.link[k]]++; } while (st.turn.every(v => v % 4 === st.turn[0] % 4)); }
  // 見た目: 属性の色に灯り、印・つなぐ筋・風見が現れる
  e.pillars.forEach((pl, k) => {
    pl.gem.material.color.setHex(col); pl.gem.material.emissive.setHex(col); pl.flame.material.color.setHex(col); pl.rune.material.color.setHex(col);
    for (const s of pl.cnt) s.material.color.setHex(col);
    const n = el === 'fire' ? st.num[k] : el === 'holy' ? st.goal[k] : 0;
    for (let j = 0; j < n; j++) { const pip = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), new THREE.MeshBasicMaterial({ color: col })); const a = j / n * Math.PI * 2; pip.position.set(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42); pl.pips.add(pip); }
    pl.vane.visible = el === 'wind'; if (el === 'wind') pl.vane.rotation.y = st.turn[k] * Math.PI / 2;
    if (el === 'ice' || el === 'wind') {
      const a = pl.g.position, b = e.pillars[e.link[k]].g.position, len = flat(a, b);
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.09, len), runeMat(col)); line.material.opacity = 0.5;
      line.rotation.order = 'YXZ'; line.rotation.set(-Math.PI / 2, Math.atan2(b.x - a.x, b.z - a.z), 0);
      line.position.set((a.x + b.x) / 2, a.y + 0.04, (a.z + b.z) / 2); e.addObj(line);
    }
  });
  drawOath(e);
  H.ui.banner(`誓いの碑 — ${OATH_TEXT[el][0]}`, OATH_TEXT[el][1], 6);
  H.sfx.ward?.(e.spots[0]);
  if (local) G.net?.send({ t: 'coop', i: e.i, a: 'wake', el });
}
const oathLit = (e, k) => e.el === 'holy' ? e.st.cnt[k] > 0 : e.el === 'wind' || e.el === 'thunder' ? false : e.st.on[k];
function drawOath(e) {
  const st = e.st;
  e.pillars.forEach((pl, k) => {
    const lit = oathLit(e, k);
    pl.flame.userData.base = lit ? 0.95 : 0;
    pl.gem.material.emissiveIntensity = lit ? 1.6 : 0.25;
    pl.rune.material.opacity = e.el === 'void' ? (st.fake[k] ? 0.06 : 0.8) : lit ? 0.8 : 0.3;
    if (e.el === 'holy') pl.cnt.forEach((s, j) => { s.material.opacity = j < st.cnt[k] ? 1 : 0; });
  });
}
const oathSolved = e => { const st = e.st; return { fire: () => st.next > e.pillars.length, ice: () => st.on.every(Boolean), thunder: () => st.pos >= st.seq.length, holy: () => st.cnt.every((c, k) => c === st.goal[k]), void: () => st.on.every((o, k) => o === !st.fake[k]), wind: () => st.turn.every(v => v % 4 === st.turn[0] % 4) }[e.el](); };
function solveOath(e, local) {
  if (e.done) return;
  const c = e.spots.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / e.spots.length);
  for (const pl of e.pillars) { pl.flame.userData.base = 0.95; pl.gem.material.emissiveIntensity = 1.6; pl.rune.material.opacity = 0.8; }
  reward(e, c, ['誓いの碑が応えた', `${e.el ? OATH_TEXT[e.el][0] : '謎'}が解け、宝箱が現れた`]);
  if (local) G.net?.send({ t: 'coop', i: e.i, a: 'done' });
}
// 柱 k に術が当たった。el は仲間からの知らせに付く、謎の属性
function hitOath(e, k, local, el = null) {
  if (e.done || !e.pillars[k]) return;
  if (!e.el) {
    const mine = local ? G.holdEl : el;
    if (!OATH_COL[mine]) { if (local && !e.told) { e.told = true; H.ui.log('誓いの碑は、属性に誓った者の術にだけ応える', '#e8d8b0'); } return; }
    wakeOath(e, mine, local);
    if (local) return;                        // 最初の一撃は、目覚めさせるだけ
  }
  const st = e.st, at = e.pillars[k].g.position; let bad = '';
  if (local) G.net?.send({ t: 'coop', i: e.i, a: 'oh', k, el: e.el });
  if (e.el === 'fire') { if (!st.on[k]) { if (st.num[k] === st.next) { st.on[k] = true; st.next++; } else { st.on.fill(false); st.next = 1; bad = '順が違う — 火がすべて消えた'; } } }
  else if (e.el === 'ice') { st.on[k] = !st.on[k]; st.on[e.link[k]] = !st.on[e.link[k]]; }
  else if (e.el === 'thunder') { if (st.seq[st.pos] === k) st.pos++; else { st.pos = 0; bad = '順が違う — もう一度、光る順を見よ'; } st.last = G.time; st.t0 = G.time + 1.5; }
  else if (e.el === 'holy') st.cnt[k] = (st.cnt[k] + 1) % 4;
  else if (e.el === 'void') { if (st.on[k]) { if (st.fake[k]) st.on[k] = false; else { st.on.fill(true); bad = '真の灯を消した — すべて灯り直した'; } } }
  else if (e.el === 'wind') { st.turn[k]++; st.turn[e.link[k]]++; }
  e.flash[k] = G.time;
  G.fx?.burst(at.clone().setY(at.y + 1.8), OATH_COL[e.el], 22, { speed: 2, up: 1.5 });
  if (bad) { H.ui.log(bad, '#ff9a8a'); H.sfx.fizzle?.(at); } else H.sfx.stage?.(1);
  drawOath(e);
  if (oathSolved(e)) solveOath(e, local);
}

// ---------------- 口伝の錠: 読み手と打ち手 ----------------
//   読み台に立っている間だけ、当てる順(柱の印の数)が見える。台を降りると消える。
//   仲間がいれば、読み手が声で伝え、打ち手が術を当てる。順を違えると、順そのものが変わる(ひとりの時は変わらない)
const KANJI = ['一', '二', '三', '四'];
function whisperSeq(e) {
  const r = rng((e.seed + (partySize() > 1 ? e.tries : 0) * 7717) >>> 0), K = e.pillars.length, out = [];
  for (let i = 0; i < e.len; i++) { let k; do k = Math.floor(r() * K); while (k === out[i - 1]); out.push(k); }
  return out;
}
const onStand = (e, p) => flat(p.pos, e.pos) < 1.0;
function hitWhisper(e, k, local) {
  if (e.done || !e.pillars[k]) return;
  if (local) G.net?.send({ t: 'coop', i: e.i, a: 'wh', k });
  const seq = whisperSeq(e), at = e.pillars[k].g.position;
  e.flash[k] = G.time;
  G.fx?.burst(at.clone().setY(at.y + 1.8), 0xe8c070, 22, { speed: 2, up: 1.5 });
  if (seq[e.pos2] === k) {
    e.pos2++; H.sfx.stage?.(e.pos2);
    if (e.pos2 >= seq.length) {
      const c = e.spots.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / e.spots.length);
      for (const pl of e.pillars) { pl.flame.material.opacity = 0.95; pl.gem.material.emissiveIntensity = 1.6; }
      reward(e, c, ['口伝の錠が開いた', '伝えた順のとおりに柱が灯り、宝箱が現れた']);
      if (local) G.net?.send({ t: 'coop', i: e.i, a: 'done' });
    } else H.ui.log(`口伝の錠 — 合っている (${e.pos2}/${seq.length})`, '#ffe08a');
  } else {
    e.pos2 = 0; e.tries++;
    H.ui.log(partySize() > 1 ? '口伝の錠 — 順が違う。順が書き変わった(読み台で読み直せ)' : '口伝の錠 — 順が違う。初めからやり直し', '#ff9a8a'); H.sfx.fizzle?.(at);
  }
}

// ---------------- 毎フレーム ----------------
export function updateCoop(dt, p) {
  const t = G.time;
  for (const e of gims) {
    const anchor = e.pos || e.spots?.[0];
    if (!e.hinted && !e.done && anchor && flat(p.pos, anchor) < 8) {
      e.hinted = true;
      const n = partySize();
      const tip = {
        plates: n > 1 ? `重石の床 — 石板が${e.spots?.length}枚。全員で同時に踏め` : `重石の床 — 石板が${e.spots?.length}枚。人が足りなければ、道具を落として重しにできる`,
        chorus: n > 1 ? `合唱の封印 — 円の中で ${e.need}人が声を合わせ、同時に術を放て(4秒以内)` : '合唱の封印 — 円の中で、15秒のうちに二度 術を放て',
        relay: `刻の燭台 — ${e.spots?.length}基。一つ灯すと${e.limit}秒の刻が動き出す。どの属性の術でも灯る`,
        orb: '呪いの宝珠 — 金の光の柱(封印台)まで運べ。時が尽きれば爆ぜる',
        whisper: n > 1 ? '口伝の錠 — 読み台に立つ者にだけ順が見える。声で伝え、仲間が柱に術を当てよ' : '口伝の錠 — 読み台に立つと順が見える。覚えて、柱に術を当てよ',
        oath: '誓いの碑 — 眠る四本の柱。術を当てると、当てた者の誓った属性の謎に目覚める',
      }[e.type];
      if (tip) H.ui.log(tip, '#e8d8b0');
    }
    if (e.type === 'plates' && !e.done) {
      let all = true;
      for (const pl of e.plates) {
        const c = pl.g.position;
        const on = G.mages.some(m => m.alive && !m.downed && flat(m.pos, c) < 0.85) || G.pickups.some(k => k.kind === 'loot' && flat(k.pos, c) < 0.9);
        if (on !== pl.on) { pl.on = on; if (on) H.sfx.step?.(c); }
        pl.ring.material.opacity += ((on ? 0.85 : 0.2) - pl.ring.material.opacity) * Math.min(1, dt * 8);
        pl.glow.material.opacity = on ? 0.45 : 0;
        pl.slab.position.y = on ? 0.0 : 0.05;
        all = all && on;
      }
      e.allT = all ? e.allT + dt : 0;
      if (e.allT > 0.6) solvePlates(e, true);
    }
    if (e.type === 'chorus' && !e.done) {
      e.seal.rotation.y += dt * 1.2; e.seal.rotation.x = Math.sin(t) * 0.3;
      const inside = casts.filter(c => { const m = mageById(c.id); return m && flat(m.pos, e.pos) < 2.4; });
      const n = partySize();
      if (n > 1) { const ids = new Set(inside.filter(c => t - c.t < 4).map(c => c.id)); if (ids.size >= e.need) solveChorus(e, true); }
      else if (inside.filter(c => c.id === p.id && t - c.t < 15).length >= 2) solveChorus(e, true);
      e.ring.material.opacity = 0.25 + 0.1 * Math.sin(t * 3) + (inside.some(c => t - c.t < 2.5) ? 0.4 : 0);
    }
    if (e.type === 'relay' && !e.done) {
      for (const b of e.bowls) if (b.flame.material.opacity > 0) b.flame.scale.setScalar(1.0 + Math.sin(t * 12 + b.g.position.x) * 0.12);
      for (const pr of G.projectiles) {
        if (!pr.local || !pr.caster?.isMage || pr.team === 'monster') continue;
        e.bowls.forEach((b, k) => { if (!e.lit[k] && flat(pr.pos, b.g.position) < 0.9 && pr.pos.y - b.g.position.y < 2.6) lightRelay(e, k, true); });
      }
      if (e.timer > 0) {
        const before = Math.ceil(e.timer);
        e.timer -= dt;
        if (Math.ceil(e.timer) !== before && [10, 5, 3, 2, 1].includes(Math.ceil(e.timer))) H.ui.log(`刻の燭台 — 残り ${Math.ceil(e.timer)}秒`, '#ff9a8a');
        if (e.timer <= 0) resetRelay(e);
      }
    }
    if (e.type === 'oath') {
      const st = e.st;
      // 雷: 入力の途中でなければ、光る順を繰り返し見せる
      let show = -1;
      if (e.el === 'thunder' && !e.done) {
        if (st.pos > 0 && t - st.last > 10) st.pos = 0;
        if (st.pos === 0 && t > st.t0) { const ph = (t - st.t0) % (st.seq.length * 0.8 + 2.2), j = Math.floor(ph / 0.8); if (j < st.seq.length && ph % 0.8 < 0.55) show = st.seq[j]; }
      }
      e.pillars.forEach((pl, k) => {
        pl.pips.rotation.y = t * 0.7 + k;
        pl.gem.rotation.y = t * 0.8 + k;
        const fl = Math.max(pl.flame.userData.base || 0, show === k ? 1 : 0, t - e.flash[k] < 0.3 ? 1 : 0);
        pl.flame.material.opacity += (fl - pl.flame.material.opacity) * Math.min(1, dt * 14);
        pl.flame.scale.setScalar(1.3 * (e.el === 'void' && st.fake[k] && !e.done ? 1 + Math.sin(t * 31 + k) * Math.sin(t * 7 + k) * 0.2 : 1 + Math.sin(t * 12 + k) * 0.1));
        if (e.el === 'wind') pl.vane.rotation.y += (st.turn[k] * Math.PI / 2 - pl.vane.rotation.y) * Math.min(1, dt * 8);
      });
      if (!e.done && t > e.cdT) for (const pr of G.projectiles) {
        if (!pr.local || !pr.caster?.isMage || pr.team === 'monster') continue;
        const k = e.pillars.findIndex(pl => flat(pr.pos, pl.g.position) < 0.9 && pr.pos.y - pl.g.position.y < 2.8);
        if (k >= 0) { e.cdT = t + 0.6; hitOath(e, k, true); break; }
      }
    }
    if (e.type === 'whisper') {
      e.standRing.material.opacity = 0.45 + 0.25 * Math.sin(t * 2.5);
      e.pillars.forEach((pl, k) => {
        pl.pips.rotation.y = t * 0.7 + k; pl.gem.rotation.y = t * 0.8 + k;
        if (!e.done) pl.flame.material.opacity += ((t - e.flash[k] < 0.35 ? 1 : 0) - pl.flame.material.opacity) * Math.min(1, dt * 14);
      });
      if (!e.done && t > e.cdT) for (const pr of G.projectiles) {
        if (!pr.local || !pr.caster?.isMage || pr.team === 'monster') continue;
        const k = e.pillars.findIndex(pl => flat(pr.pos, pl.g.position) < 0.9 && pr.pos.y - pl.g.position.y < 2.8);
        if (k >= 0) { e.cdT = t + 0.6; hitWhisper(e, k, true); break; }
      }
    }
    if (e.type === 'orb' && !e.done) {
      e.core.rotation.y += dt * 2; e.core.rotation.x += dt * 1.3;
      e.altRing.material.opacity = 0.35 + 0.25 * Math.sin(t * 2.5);
      const h = e.holder ? mageById(e.holder) : null;
      if (e.holder && !h) { setHolder(e, null, false); e.orb.position.copy(e.home); }
      if (h) {
        e.orb.position.lerp(h.pos.clone().setY(h.pos.y + 2.4), Math.min(1, dt * 10));
        e.time -= dt;
        e.core.material.emissiveIntensity = 1.2 + (e.time < 6 ? Math.abs(Math.sin(t * (14 - e.time))) * 2 : 0);
        if (h === G.player) {
          const left = Math.ceil(e.time);
          if (left !== e.lastSaid && [15, 10, 5, 3, 2, 1].includes(left)) { e.lastSaid = left; H.ui.log(`宝珠が脈打つ — 残り ${left}秒`, '#e0a0ff'); }
          if (flat(h.pos, e.target) < 2.0) solveOrb(e, true);
          else if (e.time <= 0) boomOrb(e, true);
          else if (!h.alive || h.downed) boomOrb(e, true);
        }
      } else e.orb.position.y = e.home.y + Math.sin(t * 2) * 0.08;
    }
  }
}

// 術が着弾した: 刻の燭台はどの属性の術でも灯る
export function coopImpact(pos, spell, local) {
  if (!local) return;
  for (const e of gims) if (e.type === 'relay' && !e.done) e.bowls.forEach((b, k) => { if (!e.lit[k] && b.g.position.distanceTo(pos) < 2.0) lightRelay(e, k, true); });
  // 誓いの碑: いちばん近い柱ひとつにだけ当たる
  for (const e of gims) if ((e.type === 'oath' || e.type === 'whisper') && !e.done && G.time > e.cdT) {
    let k = -1, best = 1.4; e.pillars.forEach((pl, j) => { const dd = flat(pos, pl.g.position); if (dd < best && pos.y - pl.g.position.y < 3) { best = dd; k = j; } });
    if (k >= 0) { e.cdT = G.time + 0.6; (e.type === 'oath' ? hitOath : hitWhisper)(e, k, true); }
  }
}
// 誰かが術を放った(自分も仲間も)
export function coopCast(id) { casts.push({ id, t: G.time }); while (casts.length && G.time - casts[0].t > 16) casts.shift(); }

// ---------------- 調べる ----------------
function nearOrb(p) {
  for (const e of gims) {
    if (e.type !== 'orb' || e.done) continue;
    if (!e.holder && flat(p.pos, e.pos) < 2.2) return { e, act: 'take' };
    if (e.holder === p.id) {
      const mate = G.mages.find(m => m !== p && m.alive && !m.downed && m.kind !== 'enemy' && m.team === p.team && flat(m.pos, p.pos) < 2.0);
      if (mate) return { e, act: 'pass', mate };
    }
  }
  return null;
}
export function coopHint(p, key) {
  for (const e of gims) if (e.type === 'whisper' && !e.done && onStand(e, p)) return `口伝の錠 — 当てる順(柱の印の数): ${whisperSeq(e).map((k, i) => (i < e.pos2 ? '✓' : KANJI[k])).join(' ・ ')} — 台を降りると見えない`;
  const o = nearOrb(p);
  if (!o) return '';
  return o.act === 'take' ? `${key}: 呪いの宝珠を手に取る(時が尽きると爆ぜる)` : `${key}: 宝珠を${o.mate.name}に渡す(時が延びる)`;
}
export function coopInteract(p) {
  const o = nearOrb(p);
  if (!o) return false;
  if (o.act === 'take') setHolder(o.e, p.id, true);
  else { setHolder(o.e, o.mate.id, true, 6); H.sfx.ward?.(p.pos); }
  return true;
}

// 仲間の端末からの知らせ
export function coopNet(m) {
  const e = gims[m.i]; if (!e) return;
  if (m.a === 'done') { if (e.type === 'plates') solvePlates(e, false); else if (e.type === 'chorus') solveChorus(e, false); else if (e.type === 'orb') solveOrb(e, false); else if (e.type === 'oath') solveOath(e, false); else if (e.type === 'whisper' && !e.done) { e.pos2 = e.len; for (const pl of e.pillars) pl.flame.material.opacity = 0.95; reward(e, e.spots.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / e.spots.length), ['口伝の錠が開いた', '伝えた順のとおりに柱が灯り、宝箱が現れた']); } }
  else if (m.a === 'wh') { if (e.type === 'whisper') hitWhisper(e, m.k | 0, false); }
  else if (m.a === 'wake') { if (e.type === 'oath') wakeOath(e, m.el, false); }
  else if (m.a === 'oh') { if (e.type === 'oath') hitOath(e, m.k | 0, false, m.el); }
  else if (m.a === 'lit') lightRelay(e, m.k, false);
  else if (m.a === 'hold') setHolder(e, m.id, false, m.add || 0);
  else if (m.a === 'boom') boomOrb(e, false);
}
// 宝珠を持っている間は足が重い
export const orbSlow = mage => mage.status?.orb ? 0.72 : 1;
export const debugGimmicks = () => gims; // 確かめる用
