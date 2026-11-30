// 装備: 魔導書を中心に据えた6つの部位。宝箱から手に入り、所持品画面で付け替える。
// 効果は一つの品に一つだけ。「何が、どれだけ」が一目で分かるようにする
import { ELEMENTS } from './lexicon.js';

export const SLOTS = [
  { id: 'cover', name: '装丁', ruby: 'そうてい', desc: '魔導書の表紙' },
  { id: 'bookmark', name: '栞', ruby: 'しおり', desc: '頁に挟む栞' },
  { id: 'ring', name: '指輪', ruby: 'ゆびわ', desc: '指に嵌める' },
  { id: 'cloak', name: '外套', ruby: 'がいとう', desc: '身を包む外套' },
  { id: 'necklace', name: '首飾り', ruby: 'くびかざり', desc: '胸に下げる品' },
  { id: 'gloves', name: '手袋', ruby: 'てぶくろ', desc: '頁をめくる手' },
];

export const RARITY = [
  { id: 0, name: '並', color: '#d8d0c0', mult: 1 },
  { id: 1, name: '業物', color: '#7fb8ff', mult: 1.5 },
  { id: 2, name: '秘宝', color: '#c38bff', mult: 2.1 },
  { id: 3, name: '伝説', color: '#ffc94a', mult: 3 },
  { id: 4, name: 'ユニーク', color: '#ff7a4a', mult: 3 },
];

// ユニークな品。uq = 特別な効果の名(効き目は main.js と spells.js の G.uq を見る所にある)。stats を持つ物は、数の効果も付く
//   bid は見た目に使う素体。text は一行の説明
export const UNIQUES = [
  { uq: 'boom', slot: 'bookmark', bid: 'salamander', name: '爆ぜる栞', text: '自分が倒した敵は爆発し、周りの敵に 40 の傷' },
  { uq: 'leech', slot: 'ring', bid: 'ruby', name: '吸命の指輪', text: '敵を倒すたびに、生命が 10 戻る' },
  { uq: 'echo', slot: 'gloves', bid: 'silkgl', name: '二度咲きの手袋', text: '術を放つと、4回に1回、同じ術がもう一度出る(魔力は要らない)' },
  { uq: 'guard', slot: 'cloak', bid: 'shadow', name: '影武者の外套', text: '倒れる一撃を、層ごとに一度だけ耐える(生命が半分戻る)' },
  { uq: 'vessel', slot: 'cover', bid: 'starsilver', name: '底なしの装丁', text: '魔力の上限 +100。ただし魔力が戻る速さは半分', stats: { maxMp: 100, regen: -0.5 } },
  { uq: 'rapid', slot: 'necklace', bid: 'locket', name: '早口の首飾り', text: '魔力が戻る速さ 3倍。ただし魔力の上限 −50', stats: { regen: 2, maxMp: -50 } },
  { uq: 'giant', slot: 'ring', bid: 'obsidian', name: '主殺しの指輪', text: '層の主と門番への傷が 1.5倍' },
  { uq: 'dice', slot: 'bookmark', bid: 'moon', name: '博打の栞', text: '術の威力が、放つたびに 0.5倍〜3倍のどれかになる' },
  { uq: 'storm', slot: 'cloak', bid: 'stargazer', name: '雷雲の外套', text: '5秒ごとに、近くの敵へ雷が落ちる(35 の傷)' },
  { uq: 'decoy', slot: 'gloves', bid: 'silkgl', name: '置き土産の手袋', text: '転移すると、元いた場所が爆ぜる(周りの敵に 60 の傷)' },
  { uq: 'share', slot: 'necklace', bid: 'silvercross', name: '分かち合いの首飾り', text: '自分を癒すと、近くの仲間も同じだけ癒える' },
  { uq: 'verbose', slot: 'gloves', bid: 'leathergl', name: '長口上の手袋', text: '言霊を3つより多く重ねると、1つにつき術の威力 1.2倍' },
  { uq: 'martyr', slot: 'necklace', bid: 'bonecharm', name: '道連れの首飾り', text: '倒れた瞬間、周りの敵すべてに 100 の傷' },
  { uq: 'glass', slot: 'ring', bid: 'sapphire', name: '硝子の指輪', text: '敵に与える傷が 2倍。ただし敵から受ける傷も 2倍' },
  { uq: 'overflow', slot: 'cover', bid: 'ebony', name: '満ちる装丁', text: '魔力が満ちている時に放つ術は、威力 2倍' },
  { uq: 'killmana', slot: 'necklace', bid: 'fang', name: '糧の首飾り', text: '敵を倒すたびに、魔力が 25 戻る' },
  { uq: 'lowhp', slot: 'cloak', bid: 'drake', name: '背水の外套', text: '生命が 30 以下の間、術の威力 2倍' },
  { uq: 'medic', slot: 'gloves', bid: 'gauntlet', name: '起こし手の手袋', text: '倒れた仲間を、魔力を使わずに起こせる。起きた仲間の生命は 100' },
];
// ---- 属性の品 ----
// 属性ごとに「状態」が一つある(風なら「追い風」)。
//   栞と手袋 = 状態を発生させる品(跳ぶと追い風が発生、など)。属性ひとつにつき栞が3種・手袋が3種
//   装丁・指輪・外套・首飾り = その状態が発生している間だけ効く品。属性ひとつにつき4種
// 状態そのものにも小さな効き目がある(innate)。効果(fx)の書き方は spells.js / main.js の G.fxList を見る所と同じ
export const STATES = {
  fire:    { name: '熱気', text: '術の威力 1.3倍', innate: { cast: { mul: 1.3, when: 'always' } } },
  ice:     { name: '氷鎧', text: '敵から受ける傷 0.6倍', innate: { guard: 0.6 } },
  thunder: { name: '帯電', text: '術が当たるたび追加で 8 の傷', innate: { add: 8 } },
  holy:    { name: '祝福', text: '毎秒 生命が 2 戻る', innate: { regenHp: 2 } },
  void:    { name: '影纏い', text: '術が当たるたび生命が 3 戻る', innate: { hit: { heal: 3 } } },
  wind:    { name: '追い風', text: '足が速くなる', innate: { haste: true } },
};
// 発生のきっかけ。dur が無いものは「〜している間」
const WHEN = {
  jump: () => '跳ぶと', blink: () => '転移すると', hurt: () => '敵に殴られると',
  cast: E => `${E}の術を放つと`, hit: E => `${E}の術が当たると`, kill: E => `${E}の術で敵を倒すと`,
  run: () => '走っている間', still: () => '立ち止まっている間', air: () => '宙にいる間', low: () => '生命が 50 以下の間', lowmp: () => '魔力が 30 以下の間',
  fullhp: () => '生命が満ちている間', fullmp: () => '魔力が満ちている間', ally: () => '仲間が 8m 以内にいる間', near: () => '3m 以内に敵がいる間', shield: () => '守りの障壁がある間',
  idle: () => '6秒 術を放たずにいると(次の術まで)',
};
const Gn = (uq, el, slot, bid, name, when, dur) => ({ uq, el, slot, bid, name, gen: { when, dur } });
const Py = (uq, el, slot, bid, name, pay) => ({ uq, el, slot, bid, name, pay });
const M = 'bookmark', Gl = 'gloves';
UNIQUES.push(
  // 風「追い風」
  Gn('w_m1', 'wind', M, 'windfeather', '跳躍の栞', 'jump', 5), Gn('w_m2', 'wind', M, 'windfeather', '嵐の栞', 'kill', 8), Gn('w_m3', 'wind', M, 'windfeather', '旅風の栞', 'hit', 3),
  Gn('w_g1', 'wind', Gl, 'leathergl', '追い風の手袋', 'run'), Gn('w_g2', 'wind', Gl, 'silkgl', '風切りの手袋', 'cast', 3), Gn('w_g3', 'wind', Gl, 'leathergl', '竜巻の手袋', 'blink', 6),
  Py('w_p1', 'wind', 'cover', 'cv_wind', '疾風の装丁', { costMul: 0.5 }), Py('w_p2', 'wind', 'ring', 'emerald', '追い風の指輪', { cast: { mul: 2, when: 'always' } }),
  Py('w_p3', 'wind', 'cloak', 'hunter', '旅風の外套', { twin: 3 }), Py('w_p4', 'wind', 'necklace', 'fang', '竜巻の首飾り', { kill: { nextFree: true } }),
  // 火「熱気」
  Gn('f_m1', 'fire', M, 'salamander', '熾火の栞', 'kill', 8), Gn('f_m2', 'fire', M, 'salamander', '灰の栞', 'hurt', 5), Gn('f_m3', 'fire', M, 'salamander', '爆炎の栞', 'hit', 3),
  Gn('f_g1', 'fire', Gl, 'gauntlet', '火達磨の手袋', 'low'), Gn('f_g2', 'fire', Gl, 'leathergl', '業火の手袋', 'near'), Gn('f_g3', 'fire', Gl, 'leathergl', '焚きつけの手袋', 'cast', 3),
  Py('f_p1', 'fire', 'cover', 'cv_fire', '業火の装丁', { fan: 0.5 }), Py('f_p2', 'fire', 'ring', 'ruby', '爆炎の指輪', { kill: { blast: 60 } }),
  Py('f_p3', 'fire', 'cloak', 'drake', '火達磨の外套', { cast: { mul: 2, when: 'always' } }), Py('f_p4', 'fire', 'necklace', 'amber', '灰の首飾り', { kill: { heal: 12 } }),
  // 氷「氷鎧」
  Gn('i_m1', 'ice', M, 'iceflower', '氷鏡の栞', 'hit', 3), Gn('i_m2', 'ice', M, 'iceflower', '霜柱の栞', 'hurt', 5), Gn('i_m3', 'ice', M, 'iceflower', '砕氷の栞', 'kill', 8),
  Gn('i_g1', 'ice', Gl, 'gauntlet', '永久凍土の手袋', 'still'), Gn('i_g2', 'ice', Gl, 'silkgl', '霜月の手袋', 'fullmp'), Gn('i_g3', 'ice', Gl, 'silkgl', '霜の手袋', 'shield'),
  Py('i_p1', 'ice', 'cover', 'cv_ice', '永久凍土の装丁', { cast: { mul: 2, when: 'always' } }), Py('i_p2', 'ice', 'ring', 'sapphire', '氷鏡の指輪', { thorns: 40 }),
  Py('i_p3', 'ice', 'cloak', 'traveler', '氷鎧の外套', { hit: { shield: 10 } }), Py('i_p4', 'ice', 'necklace', 'moonstone', '霜月の首飾り', { free: 3 }),
  // 雷「帯電」
  Gn('t_m1', 'thunder', M, 'thunderbird', '連雷の栞', 'kill', 8), Gn('t_m2', 'thunder', M, 'thunderbird', '先駆けの栞', 'hit', 3), Gn('t_m3', 'thunder', M, 'thunderbird', '雷走りの栞', 'jump', 4),
  Gn('t_g1', 'thunder', Gl, 'stormgl', '迅雷の手袋', 'run'), Gn('t_g2', 'thunder', Gl, 'stormgl', '蓄電の手袋', 'idle'), Gn('t_g3', 'thunder', Gl, 'stormgl', '避雷の手袋', 'air'),
  Py('t_p1', 'thunder', 'cover', 'cv_thunder', '迅雷の装丁', { add: 20 }), Py('t_p2', 'thunder', 'ring', 'thunderstone', '先駆けの指輪', { cast: { mul: 2, when: 'always' } }),
  Py('t_p3', 'thunder', 'cloak', 'stargazer', '雷走りの外套', { haste: true }), Py('t_p4', 'thunder', 'necklace', 'locket', '蓄電の首飾り', { kill: { strike: 50 } }),
  // 聖「祝福」
  Gn('h_m1', 'holy', M, 'angelfeather', '祝福の栞', 'hit', 3), Gn('h_m2', 'holy', M, 'angelfeather', '守りの栞', 'kill', 8), Gn('h_m3', 'holy', M, 'angelfeather', '断罪の栞', 'hurt', 5),
  Gn('h_g1', 'holy', Gl, 'gauntlet', '審判の手袋', 'fullhp'), Gn('h_g2', 'holy', Gl, 'silkgl', '絆の手袋', 'ally'), Gn('h_g3', 'holy', Gl, 'silkgl', '慈雨の手袋', 'cast', 4),
  Py('h_p1', 'holy', 'cover', 'cv_holy', '祝福の装丁', { regenHp: 5 }), Py('h_p2', 'holy', 'ring', 'platinum', '慈雨の指輪', { hit: { mates: 4 } }),
  Py('h_p3', 'holy', 'cloak', 'cleric', '聖衣の外套', { guard: 0.5 }), Py('h_p4', 'holy', 'necklace', 'silvercross', '断罪の首飾り', { cast: { mul: 2, when: 'always' } }),
  // 闇「影纏い」
  Gn('v_m1', 'void', M, 'raven', '吸魂の栞', 'hit', 3), Gn('v_m2', 'void', M, 'raven', '喰らう栞', 'kill', 8), Gn('v_m3', 'void', M, 'raven', '影喰いの栞', 'hurt', 5),
  Gn('v_g1', 'void', Gl, 'shadowgl', '虚ろの手袋', 'low'), Gn('v_g2', 'void', Gl, 'shadowgl', '奈落の手袋', 'lowmp'), Gn('v_g3', 'void', Gl, 'shadowgl', '虚無の手袋', 'blink', 6),
  Py('v_p1', 'void', 'cover', 'cv_void', '吸魂の装丁', { hit: { heal: 5 } }), Py('v_p2', 'void', 'ring', 'obsidian', '喰らう指輪', { kill: { mp: 25 } }),
  Py('v_p3', 'void', 'cloak', 'shadow', '影喰いの外套', { cast: { mul: 2, when: 'always' } }), Py('v_p4', 'void', 'necklace', 'bonecharm', '奈落の首飾り', { free: 2 }),
);
// 効果を一行の言葉にする
function payText(fx) {
  const out = [];
  if (fx.cast) out.push(`術の威力 ${fx.cast.mul}倍`);
  if (fx.fan) out.push(`術が三又に分かれ、左右にも飛ぶ(左右の威力は ${fx.fan}倍)`);
  if (fx.twin) out.push(`術が ${fx.twin}回に1回、もう一度出る(魔力は要らない)`);
  if (fx.free) out.push(`術が ${fx.free}回に1回、魔力を使わない`);
  if (fx.costMul) out.push(`術に使う魔力 ${fx.costMul}倍`);
  if (fx.add) out.push(`術が当たるたび、追加で ${fx.add} の傷`);
  if (fx.hit) out.push('術が当たるたび、' + (fx.hit.heal ? `生命が ${fx.hit.heal} 戻る` : fx.hit.mp ? `魔力が ${fx.hit.mp} 戻る` : fx.hit.shield ? `守りの障壁 ${fx.hit.shield} を得る` : `自分と近くの仲間の生命が ${fx.hit.mates} 戻る`));
  if (fx.kill) out.push('敵を倒すと、' + (fx.kill.blast ? `敵が爆ぜて周りに ${fx.kill.blast} の傷` : fx.kill.strike ? `近くの別の敵へ雷が落ちる(${fx.kill.strike} の傷)` : fx.kill.heal ? `生命が ${fx.kill.heal} 戻る` : fx.kill.mp ? `魔力が ${fx.kill.mp} 戻る` : '次の術は魔力を使わない'));
  if (fx.thorns) out.push(`敵に殴られると、その敵に ${fx.thorns} の傷を返す`);
  if (fx.guard) out.push(`敵から受ける傷 ${fx.guard}倍`);
  if (fx.regenHp) out.push(`毎秒 生命が ${fx.regenHp} 戻る`);
  if (fx.haste) out.push('足が速くなる');
  return out.join('。');
}
// 仲間から見える姿に使う、身に着けた品の要約。枠ごとに二文字(格 0〜4 と属性の頭文字)、空きは '--'
const EL_CH = { fire: 'f', ice: 'i', thunder: 't', holy: 'h', void: 'v', wind: 'w' };
export function gearLook(equip) {
  return SLOTS.map(s => { const it = equip?.[s.id]; if (!it) return '--'; const el = it.uq ? UNIQUES.find(u => u.uq === it.uq)?.el : it.stats?.elem; return Math.max(0, Math.min(4, it.rarity | 0)) + (EL_CH[el] || 'n'); }).join('');
}
export function describeUnique(u) {
  const S = STATES[u.el];
  if (u.gen) return `${WHEN[u.gen.when](ELEMENTS[u.el].name)}、${u.gen.dur ? u.gen.dur + '秒 ' : ''}「${S.name}」が発生(${S.text})`;
  if (u.pay) return `「${S.name}」が発生している間、${payText(u.pay)}`;
  return u.text || '特別な効果';
}
// 身に着けた品から: 状態を発生させるきっかけの一覧と、状態の間だけ働く効果の一覧
export function activeGens(equip) {
  return Object.values(equip || {}).map(it => it?.uq && UNIQUES.find(x => x.uq === it.uq)).filter(u => u?.gen).map(u => ({ el: u.el, ...u.gen }));
}
export function activeFx(equip) {
  const out = Object.entries(STATES).map(([el, S]) => ({ el: '*', need: el, key: 'st_' + el, ...S.innate }));
  for (const it of Object.values(equip || {})) { const u = it?.uq && UNIQUES.find(x => x.uq === it.uq); if (u?.pay) out.push({ el: '*', need: u.el, key: u.uq, ...u.pay }); }
  return out;
}
// まだ持っていないユニークな品を一つ作る(全部持っていれば、どれかをもう一度)
export function rollUnique(have = [], rng = Math.random, elem = null) {
  let pool = UNIQUES;
  if (elem && rng() < 0.5) pool = UNIQUES.filter(u => u.el === elem);
  const rest = pool.filter(u => !have.includes(u.uq)), list = rest.length ? rest : pool, u = list[Math.floor(rng() * list.length)];
  return { uid: 'u' + (uid++), slot: u.slot, bid: u.bid, name: u.name, rarity: 4, uq: u.uq, stats: { ...(u.stats || {}) }, balanceVersion: 4 };
}
// 身に着けているユニークな効果の名の集まり
export const uniquesOf = equip => new Set(Object.values(equip || {}).filter(it => it?.uq).map(it => it.uq));

// 装備の効果は、一つの品に一つだけ。数は切りのよい大きな値で、希少度(並・業物・秘宝・伝説)で決まる。
//   生命 = 生命の上限 / 魔力 = 魔力の上限 / 威力 = すべての術 / 属性 = その属性の術 / 節約 = 術に使う魔力 / 回復 = 魔力が戻る速さ / 守り = 守護の障壁 / 速さ = 足の速さ
const VALUE = {
  maxHp: [20, 30, 45, 70], maxMp: [20, 30, 45, 70], power: [0.15, 0.25, 0.4, 0.6], elemPow: [0.25, 0.4, 0.6, 1],
  costMul: [-0.1, -0.15, -0.25, -0.35], regen: [1 / 3, 2 / 3, 1, 5 / 3], ward: [0.25, 0.4, 0.6, 1], speed: [0.1, 0.15, 0.2, 0.3],
};
const B = (id, name, stat, elem) => ({ id, name, stat, elem });
const BASES = {
  cover: [
    B('tanned', 'なめし革の装丁', 'maxMp'), B('ebony', '黒檀の装丁', 'power'), B('dragon', '竜鱗の装丁', 'power'), B('starsilver', '星銀の装丁', 'costMul'),
    B('cv_fire', '焔紋の装丁', 'elemPow', 'fire'), B('cv_ice', '霜紋の装丁', 'elemPow', 'ice'), B('cv_thunder', '雷紋の装丁', 'elemPow', 'thunder'),
    B('cv_wind', '風紋の装丁', 'elemPow', 'wind'), B('cv_holy', '聖紋の装丁', 'elemPow', 'holy'), B('cv_void', '闇紋の装丁', 'elemPow', 'void'),
  ],
  bookmark: [
    B('silk', '絹の栞', 'regen'), B('silver', '銀の栞', 'costMul'), B('moon', '月光の栞', 'maxMp'), B('memory', '記憶の栞', 'regen'),
    B('salamander', '火蜥蜴の栞', 'elemPow', 'fire'), B('iceflower', '氷華の栞', 'elemPow', 'ice'), B('thunderbird', '雷鳥の栞', 'elemPow', 'thunder'),
    B('windfeather', '風切羽の栞', 'elemPow', 'wind'), B('angelfeather', '天使の羽の栞', 'elemPow', 'holy'), B('raven', '夜鴉の栞', 'elemPow', 'void'),
  ],
  ring: [
    B('ruby', '紅玉の指輪', 'elemPow', 'fire'), B('sapphire', '蒼玉の指輪', 'elemPow', 'ice'), B('thunderstone', '雷石の指輪', 'elemPow', 'thunder'),
    B('platinum', '白金の指輪', 'elemPow', 'holy'), B('obsidian', '黒曜の指輪', 'elemPow', 'void'), B('emerald', '翠玉の指輪', 'elemPow', 'wind'),
    B('temperance', '節制の指輪', 'costMul'), B('healer', '癒し手の指輪', 'ward'), B('warden', '守り手の指輪', 'maxHp'),
  ],
  cloak: [
    B('traveler', '旅人の外套', 'maxHp'), B('cleric', '聖職者の外套', 'ward'), B('shadow', '影織りの外套', 'speed'),
    B('hunter', '狩人の外套', 'speed'), B('drake', '竜革の外套', 'maxHp'), B('stargazer', '星読みの外套', 'regen'),
  ],
  necklace: [
    B('bonecharm', '骨の首飾り', 'maxHp'), B('silvercross', '銀十字の首飾り', 'elemPow', 'holy'), B('amber', '琥珀の首飾り', 'elemPow', 'fire'),
    B('moonstone', '月長石の首飾り', 'elemPow', 'ice'), B('fang', '牙の首飾り', 'power'), B('locket', '星屑のロケット', 'maxMp'),
  ],
  gloves: [
    B('leathergl', '革の手袋', 'costMul'), B('silkgl', '絹の詠唱手袋', 'regen'), B('gauntlet', '鉄の籠手', 'maxHp'),
    B('stormgl', '雷紋の手甲', 'elemPow', 'thunder'), B('shadowgl', '影の手袋', 'elemPow', 'void'),
  ],
};
const statsOf = (base, rar) => { const st = { [base.stat]: VALUE[base.stat][rar] }; if (base.elem) st.elem = base.elem; return st; };
const PREFIX = ['', '研がれた', '古の', '神代の'];

var uid = Date.now() % 100000;
export function rollItem(floor = 1, rng = Math.random) {
  const slot = SLOTS[Math.floor(rng() * SLOTS.length)].id;
  const list = BASES[slot], base = list[Math.floor(rng() * list.length)];
  // 深い層ほど希少なものが出やすい
  const r = rng() * (1 + floor * 0.12);
  const rar = r > 1.25 ? 3 : r > 0.95 ? 2 : r > 0.6 ? 1 : 0;
  return tuneEquipment({ uid: 'e' + (uid++), slot, bid: base.id, name: (PREFIX[rar] ? PREFIX[rar] + ' ' : '') + base.name, rarity: rar, stats: statsOf(base, rar), balanceVersion: 4 });
}
// 以前の版の品(効果がいくつも付いていた)は、今の「一つの品に一つの効果」に直す
export function tuneEquipment(it) {
  if (!it || it.balanceVersion >= 4) return it;
  if (it.uq) { it.balanceVersion = 4; return it; }
  const bid = baseId(it), base = (BASES[it.slot] || []).find(b => b.id === bid);
  if (base) it.stats = statsOf(base, Math.max(0, Math.min(3, it.rarity | 0)));
  it.balanceVersion = 4; return it;
}

// 装備の見た目の鍵(以前の版の品は名前から探す)
export function baseId(it) {
  if (it.bid) return it.bid;
  for (const b of BASES[it.slot] || []) if (String(it.name || "").endsWith(b.name)) return b.id;
  return null;
}

// 効果の説明(一つの品に一行)
export function statLines(it) {
  if (it.uq) { const u = UNIQUES.find(x => x.uq === it.uq); return [u ? describeUnique(u) : '特別な効果']; }
  const s = it.stats, out = [], pc = v => Math.round(Math.abs(v) * 100);
  if (s.maxHp) out.push(`生命の上限 +${s.maxHp}`);
  if (s.maxMp) out.push(`魔力の上限 +${s.maxMp}`);
  if (s.power) out.push(`すべての術の威力 +${pc(s.power)}`);
  if (s.elemPow) out.push(`${ELEMENTS[s.elem].name}の術の威力 +${pc(s.elemPow)}`);
  if (s.costMul) out.push(`術に使う魔力 −${pc(s.costMul)}`);
  if (s.regen) out.push(`魔力が戻る速さ 毎秒 ${s.regen < 0 ? '−' : '+'}${Math.round(Math.abs(s.regen) * 3 * 10) / 10}`);
  if (s.ward) out.push(`守護の障壁の強さ +${pc(s.ward)}`);
  if (s.speed) out.push(`足の速さ +${pc(s.speed)}`);
  return out;
}

// 装備一式の合計
export function totals(equip) {
  const t = { maxMp: 0, maxHp: 0, power: 0, costMul: 0, regen: 0, grace: 0, ward: 0, speed: 0, elem: {} };
  for (const it of Object.values(equip || {})) {
    if (!it) continue;
    for (const [k, v] of Object.entries(it.stats)) {
      if (k === 'elem') continue;
      if (k === 'elemPow') t.elem[it.stats.elem] = (t.elem[it.stats.elem] || 0) + v;
      else t[k] += v;
    }
  }
  // いくつ重ねても、ここまで(威力 +150% / 属性 +200% / 節約 −50% / 回復 +200% / 守り +200% / 速さ +40%)
  t.costMul = Math.max(-0.5, t.costMul); t.power = Math.min(1.5, t.power); t.regen = Math.min(2, t.regen); t.ward = Math.min(2, t.ward); t.speed = Math.min(0.4, t.speed);
  for (const k of Object.keys(t.elem)) t.elem[k] = Math.min(2, t.elem[k]);
  return t;
}
