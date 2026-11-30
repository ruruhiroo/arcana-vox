// 層の恵み: 新しい層に降りるたび、三つの中から一つを選ぶ。この旅の間だけ続く(全滅で失う)
//   「恵み」は小さな得。「諸刃の恵み」は大きな得と引き換えに、何かを失う
// stats は装備の合計(equipment.js の totals)と同じ名前。arms = 拳と剣の傷
export const BOONS = [
  { id: 'might', name: '剛力', text: '術の威力 +8', stats: { power: 0.08 } },
  { id: 'vital', name: '生命', text: '生命の上限 +20', stats: { maxHp: 20 } },
  { id: 'well', name: '魔泉', text: '魔力の上限 +20', stats: { maxMp: 20 } },
  { id: 'flow', name: '流転', text: '魔力が戻る速さ +20', stats: { regen: 0.2 } },
  { id: 'swift', name: '俊足', text: '足の速さ +6', stats: { speed: 0.06 } },
  { id: 'thrift', name: '節制', text: '術に使う魔力 −8', stats: { costMul: -0.08 } },
  { id: 'drill', name: '武練', text: '拳と剣の傷 +20', stats: { arms: 0.2 } },
  // 諸刃
  { id: 'edge', name: '諸刃', curse: true, text: '術の威力 +20。ただし生命の上限 −20', stats: { power: 0.2, maxHp: -20 } },
  { id: 'glass', name: '硝子の泉', curse: true, text: '魔力の上限 +45。ただし魔力が戻る速さ −15', stats: { maxMp: 45, regen: -0.15 } },
  { id: 'plate', name: '重鎧', curse: true, text: '生命の上限 +45。ただし足の速さ −6', stats: { maxHp: 45, speed: -0.06 } },
  { id: 'fury', name: '修羅', curse: true, text: '拳と剣の傷 +50。ただし魔力の上限 −25', stats: { arms: 0.5, maxMp: -25 } },
];
export const BOON_BY_ID = Object.fromEntries(BOONS.map(b => [b.id, b]));
const MAX_STACK = 3;   // 同じ恵みは三つまで

// 三つ選ぶ: ふつうの恵みを二つと、諸刃を一つ。もう重ねられない物は出さない
export function offerBoons(have = {}, rnd = Math.random) {
  const ok = b => (have[b.id] || 0) < MAX_STACK;
  const take = (list, n) => { const pool = list.filter(ok), out = []; while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]); return out; };
  const out = [...take(BOONS.filter(b => !b.curse), 2), ...take(BOONS.filter(b => b.curse), 1)];
  if (out.length < 3) for (const b of take(BOONS.filter(b => !out.includes(b)), 3 - out.length)) out.push(b);
  return out;
}
// 装備の合計 t に、持っている恵みを足す
export function applyBoons(t, have = {}) {
  t.arms ||= 0;
  for (const [id, n] of Object.entries(have || {})) { const b = BOON_BY_ID[id]; if (!b) continue; for (const [k, v] of Object.entries(b.stats)) t[k] = (t[k] || 0) + v * Math.min(MAX_STACK, n); }
  return t;
}
