// 誓った属性ごとの役割と、武の型(拳・剣)。数字だけを置く。動かすのは main.js
//   火 … 炎拳士(拳)      殴り込む前衛。生命が多い
//   氷 … 封じ手          動けない敵に強い。武は素手
//   雷 … 雷剣士(剣)      前の敵をまとめて薙ぎ払う
//   風 … 疾風拳士(拳)    速い連打。三発目で吹き飛ばす。足が速い
//   聖 … 癒し手          仲間を癒し続ける。攻めは弱い。武は素手
//   闇 … 影剣士(剣)      背後から斬ると傷が増える。生命が少ない
// arms: dmg = 一撃の傷 / cd = 振る間隔(秒) / reach = 届く距離 / arc = 前方の扇の半角(ラジアン) / sta = 一振りのスタミナ
export const ROLES = {
  fire: { name: '炎拳士', kind: 'fist', arm: '炎拳', text: '拳で殴り込む前衛。殴るたびに爆ぜる。生命 +25', hp: 25, arms: { dmg: 17, cd: 0.42, reach: 2.5, arc: 0.55, sta: 6 } },
  ice: { name: '封じ手', kind: null, text: '動けない敵(凍結・鈍足・束縛・怯み)への傷 +30。魔力 +20', mp: 20 },
  thunder: { name: '雷剣士', kind: 'sword', arm: '雷刃', text: '剣で薙ぎ払い、前の敵を四体までまとめて斬る。生命 +10', hp: 10, arms: { dmg: 21, cd: 0.62, reach: 3.1, arc: 1.0, sta: 9, sweep: 4 } },
  wind: { name: '疾風拳士', kind: 'fist', arm: '疾風拳', text: '速い連打。三発目で吹き飛ばす。足が速い(+10)', speed: 0.1, arms: { dmg: 9, cd: 0.22, reach: 2.4, arc: 0.55, sta: 3.5, combo: 3 } },
  holy: { name: '癒し手', kind: null, text: '近くの仲間の生命が戻り続ける。癒しと守りの術 +25、倒れた仲間を起こす魔力は半分。攻めの術 −20。魔力 +10', mp: 10 },
  void: { name: '影剣士', kind: 'sword', arm: '影刃', text: '背後から斬ると傷が2倍。生命が半分を切った敵には1.5倍。生命 −15', hp: -15, arms: { dmg: 24, cd: 0.72, reach: 2.9, arc: 0.6, sta: 9, back: 2, cull: 1.5 } },
};
// 誓う前や、武を持たない属性の素手
export const BARE = { dmg: 7, cd: 0.5, reach: 2.2, arc: 0.5, sta: 5 };
export const armsOf = el => ROLES[el]?.arms || BARE;
export const armsLabel = el => ROLES[el]?.arm || '素手';

// 前方の扇の中にいるか。yaw の向き(前は -Z)に対して、距離 reach・半角 arc
export function inArc(px, pz, yaw, tx, tz, reach, arc) {
  const dx = tx - px, dz = tz - pz, d = Math.hypot(dx, dz);
  if (d > reach) return false;
  if (d < 0.6) return true;
  return (dx * -Math.sin(yaw) + dz * -Math.cos(yaw)) / d >= Math.cos(arc);
}
// 攻め手 (sx, sz) が、相手(向き tYaw)の背の側にいるか
export function isBehind(tYaw, sx, sz, tx, tz) {
  const dx = sx - tx, dz = sz - tz, d = Math.hypot(dx, dz) || 1;
  return (dx * -Math.sin(tYaw) + dz * -Math.cos(tYaw)) / d < -0.3;
}
// 一撃の傷。n = 続けて当てた回数(1〜)。返り値 { dmg, tags, knock }
export function strikeDamage(el, { behind = false, hpRate = 1, n = 1, bonus = 1 } = {}) {
  const A = armsOf(el), tags = [];
  let dmg = A.dmg * bonus, knock = false;
  if (A.back && behind) { dmg *= A.back; tags.push('背討ち'); }
  if (A.cull && hpRate <= 0.5) { dmg *= A.cull; tags.push('断滅'); }
  if (A.combo && n % A.combo === 0) { dmg *= 1.6; knock = true; tags.push('連打!'); }
  return { dmg, tags, knock };
}
