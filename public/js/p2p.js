import { openMic } from './devices.js';
import { makeVoiceFx } from './voicefx.js';
// インターネット越しの P2P (アプリ同士で直接 WebRTC 接続)
// 待ち合わせ(シグナリング)だけ公開の Nostr リレーを使い、ゲームのデータと声は相手と直接やりとりする。
// 自前サーバー不要。Net (WebSocket版) と同じインターフェースを持つので、ゲーム側は差し替えるだけでよい。
import { joinRoom, selfId } from '@trystero-p2p/nostr';

const APP_ID = 'arcana-vox-p2p-v1';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 読み間違えやすい O/0/I/1 を除外

export function makeRoomCode() {
  let s = '';
  const r = crypto.getRandomValues(new Uint8Array(6));
  for (const b of r) s += CODE_CHARS[b % CODE_CHARS.length];
  return s;
}

// 文字列の peerId からゲーム内で使う小さな整数 ID を作る (色・出現位置・チーム名に使う)
function numId(peerId) {
  let h = 2166136261;
  for (let i = 0; i < peerId.length; i++) { h ^= peerId.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 899999) + 100000;
}

export class P2PNet {
  constructor(handlers) {
    this.h = handlers; this.room = null;
    this.id = numId(selfId); this.hostId = null;
    this.players = new Map();   // numId -> { id, name, peerId, since }
    this.byPeer = new Map();    // peerId -> numId
    this.voice = new Map();     // numId -> { panner, el }
    this.pendingStreams = new Map();
    this.stream = null; this.audioCtx = null;
    this.since = Date.now();
  }
  get isHost() { return this.id === this.hostId; }

  // asHost=true: 部屋を作る / false: 既存の部屋に入る (部屋の主が見つかるまで待つ)
  connect(code, name, mode, asHost, { timeout = 30000 } = {}) {
    this.code = code.toUpperCase(); this.name = name; this.mode = mode;
    if (asHost) { this.hostId = this.id; this.ready = true; }
    this.players.set(this.id, { id: this.id, name, peerId: selfId, since: this.since });
    const room = this.room = joinRoom({ appId: APP_ID, password: 'av:' + this.code }, this.code);
    const [sendHello, getHello] = this.mk('hello');
    const [sendMsg, getMsg] = this.mk('m');
    this.sendHello = sendHello; this.sendMsg = sendMsg;
    // ---- 声の見張り: 声を送っている者は数秒ごとに知らせる。知らせは来るのに声が届いていなければ、送り直しを頼む ----
    //   (つないだ直後の行き違いで、声だけが届かないことがある。特に、後から入った者と、先にいた者の間で起きる)
    const [sendVc, getVc] = this.mk('vc');
    const [sendVcReq, getVcReq] = this.mk('vcreq');
    this.miss = new Map(); this.reqAt = new Map(); this.resentAt = new Map();
    getVc((_, peerId) => {
      if (!this.audioCtx || !this.byPeer.has(peerId)) return;
      const pend = this.pendingStreams.get(peerId);
      if (pend) { this.pendingStreams.delete(peerId); this.onStream(pend, peerId); }
      if (this.hasVoice(peerId)) { this.miss.delete(peerId); return; }
      const n = (this.miss.get(peerId) || 0) + 1; this.miss.set(peerId, n);
      const now = Date.now();
      if (n >= 2 && now - (this.reqAt.get(peerId) || 0) > 9000) { this.reqAt.set(peerId, now); sendVcReq(1, peerId); }
    });
    getVcReq((_, peerId) => this.resendStream(peerId));
    this.vcTimer = setInterval(() => {
      if (!this.room) return;
      this.sendHello(this.helloPayload());   // 数秒ごとに名乗り直す(主が誰かを合わせ続ける)
      if (this.settleHost()) this.h.message({ t: 'roster', players: this.roster(), hostId: this.hostId });
      if (this.stream) sendVc(1);
      else if (this.audioCtx && this.micRetry > 0 && !this.micBusy) this.openVoiceMic();   // マイクが開けなかった時は、少し置いてやり直す
    }, 4000);

    room.onPeerJoin = peerId => {
      sendHello(this.helloPayload(), peerId);
      if (this.stream) room.addStream(this.stream, { target: peerId });
    };
    room.onPeerLeave = peerId => this.onLeave(peerId);
    room.onPeerStream = (stream, peerId) => this.onStream(stream, peerId);
    getMsg((m, peerId) => {
      const from = this.byPeer.get(peerId);
      if (from == null) return; // 自己紹介前のメッセージは無視
      m.from = from;
      this.h.message(m);
    });

    return new Promise((resolve, reject) => {
      const welcome = extra => ({ id: this.id, hostId: this.hostId, mode: this.mode, seed: extra.seed, floor: extra.floor ?? 0, players: [...this.players.values()].map(p => ({ id: p.id, name: p.name })) });
      if (asHost) {
        this.seed = (Math.random() * 1e9) | 0; this.floor = 0;
        resolve(welcome({ seed: this.seed, floor: 0 }));
      }
      const timer = asHost ? null : setTimeout(() => { this.leave(); reject(new Error('部屋が見つからない')); }, timeout);
      let welcomed = asHost;
      getHello((hi, peerId) => {
        const known = this.byPeer.has(peerId);
        const p = { id: hi.id, name: String(hi.name || '魔導師').slice(0, 16), peerId, since: hi.since };
        p.claim = !!hi.isHost; p.noClaim = hi.isHost ? 0 : (this.players.get(hi.id)?.noClaim || 0) + 1;
        this.players.set(p.id, p); this.byPeer.set(peerId, p.id);
        if (!welcomed) {
          if (!hi.isHost) return; // 部屋の主からの挨拶を待つ
          welcomed = true; clearTimeout(timer);
          this.hostId = hi.id;
          // 時計がずれた機械でも、後から入った者が主より「古い」ことにならないようにする
          if (!(this.since > hi.since)) { this.since = hi.since + 1; this.players.get(this.id).since = this.since; }
          this.ready = true;
          this.mode = hi.mode || this.mode;
          resolve(welcome({ seed: hi.seed, floor: hi.floor }));
          return;
        }
        const changed = this.settleHost();
        if (!known) this.h.message({ t: 'roster', players: this.roster(), hostId: this.hostId, joined: p.id });
        else if (changed) this.h.message({ t: 'roster', players: this.roster(), hostId: this.hostId });
        const pend = this.pendingStreams.get(peerId);
        if (pend) { this.pendingStreams.delete(peerId); this.onStream(pend, peerId); }
      });
    });
  }

  // 部屋の主を、全員が同じ決め方で決め直す。つなぎ直しの行き違いで「主が二人」「主がいない」になっても、数秒で一人に戻る
  //   主だと名乗る者がいれば、その中でいちばん古くからいる者。誰も名乗らず、今の主もいない(か、主ではないと言っている)なら、全員の中でいちばん古い者
  settleHost() {
    if (!this.ready) return false;
    const before = this.hostId, me = this.players.get(this.id);
    const oldest = list => list.sort((a, b) => a.since - b.since || a.id - b.id)[0];
    const claim = [...this.players.values()].filter(p => (p.id === this.id ? this.isHost : p.claim));
    const cur = this.players.get(this.hostId);
    if (claim.length) this.hostId = oldest(claim).id;
    else if (!cur || (cur !== me && cur.noClaim >= 2)) this.hostId = oldest([...this.players.values()]).id;
    return this.hostId !== before;
  }

  // trystero の action を (送信, 受信登録) の組に変換 (新旧 API 両対応)
  mk(name) {
    const a = this.room.makeAction(name);
    if (Array.isArray(a)) return [(d, target) => a[0](d, target), fn => a[1](fn)];
    return [(d, target) => a.send(d, target ? { target } : undefined), fn => { a.onMessage = (d, ctx) => fn(d, ctx?.peerId ?? ctx); }];
  }

  helloPayload() {
    const st = this.h.roomState?.() || {};
    return { id: this.id, name: this.name, since: this.since, isHost: this.isHost, mode: this.mode, seed: st.seed ?? this.seed, floor: st.floor ?? this.floor };
  }
  roster() { return [...this.players.values()].map(p => ({ id: p.id, name: p.name })); }

  onLeave(peerId) {
    const id = this.byPeer.get(peerId);
    this.byPeer.delete(peerId); this.pendingStreams.delete(peerId);
    this.miss?.delete(peerId); this.reqAt?.delete(peerId); this.resentAt?.delete(peerId);
    this.sentTo?.get(peerId)?.getTracks().forEach(t => t.stop()); this.sentTo?.delete(peerId);
    if (id == null) return;
    this.players.delete(id);
    const v = this.voice.get(id); if (v) { v.el?.remove?.(); this.voice.delete(id); }
    // 部屋の主が抜けたら、残った中で一番古くからいる人(同時なら ID の小さい人)が引き継ぐ
    if (id === this.hostId) {
      const next = [...this.players.values()].sort((a, b) => a.since - b.since || a.id - b.id)[0];
      this.hostId = next?.id ?? this.id;
    }
    this.h.message({ t: 'roster', players: this.roster(), hostId: this.hostId, left: id });
  }

  send(obj) {
    if (!this.room) return;
    if (obj.to != null) {
      const p = this.players.get(obj.to);
      if (p && p.peerId !== selfId) this.sendMsg(obj, p.peerId);
    } else this.sendMsg(obj);
  }

  leave() { clearInterval(this.vcTimer); try { this.room?.leave(); } catch {} this.room = null; this.h.close?.(); }

  // ---- 近接ボイスチャット ----
  async enableVoice(_players, audioCtx) {
    this.audioCtx = audioCtx;
    this.micRetry = 6;
    const ok = await this.openVoiceMic();
    this.flushStreams();
    return ok;
  }
  async openVoiceMic() {
    if (this.stream) return true;
    this.micBusy = true;
    try {
      this.stream = window.G?.micStream || await openMic({ echoCancellation: true, noiseSuppression: true });
    } catch (e) { console.warn('VC unavailable', e); this.micRetry--; this.micBusy = false; return false; }
    this.micBusy = false;
    if (!this.room) return false;
    this.room.addStream(this.stream);
    if (this.micRetry < 6) this.h.message({ t: 'vcok' });   // やり直して開けた
    return true;
  }
  // その相手から、生きた声が届いているか
  hasVoice(peerId) {
    const v = this.voice.get(this.byPeer.get(peerId));
    return !!v?.el?.srcObject?.getAudioTracks?.().some(t => t.readyState === 'live');
  }
  // 声が届いていないと言われたら、その相手にだけ送り直す(いったん外して、付け直す)
  resendStream(peerId) {
    const now = Date.now();
    if (!this.stream || !this.room || now - (this.resentAt.get(peerId) || 0) < 8000) return;
    this.resentAt.set(peerId, now);
    // 同じ流れを付け直すと、相手の側で前の(空になった)流れと取り違えられる。写しを作って、新しい流れとして送る
    const prev = (this.sentTo ||= new Map()).get(peerId);
    try { this.room.removeStream(prev || this.stream, peerId); } catch {}
    prev?.getTracks().forEach(t => t.stop());
    const copy = this.stream.clone(); this.sentTo.set(peerId, copy);
    setTimeout(() => { try { if (this.room && this.byPeer.has(peerId)) this.room.addStream(copy, { target: peerId }); } catch (e) { console.warn('VC resend', e); } }, 400);
  }
  flushStreams() { for (const [peerId, s] of [...this.pendingStreams]) if (this.byPeer.has(peerId) && this.audioCtx) { this.pendingStreams.delete(peerId); this.onStream(s, peerId); } }
  onStream(stream, peerId) {
    const id = this.byPeer.get(peerId);
    if (id == null || !this.audioCtx) { this.pendingStreams.set(peerId, stream); return; }
    // Chrome は MediaStream を要素に繋がないと音が流れないため、無音の audio 要素にも割り当てる
    const old = this.voice.get(id);   // 送り直しで届いた時は、前のつなぎを外す
    if (old) { try { old.src?.disconnect(); old.panner?.disconnect(); } catch {} old.el?.remove?.(); if (old.el) old.el.srcObject = null; }
    const el = new Audio(); el.srcObject = stream; el.muted = true; el.play().catch(() => {});
    const v = { el, panner: null };
    if (this.audioCtx) {
      const src = this.audioCtx.createMediaStreamSource(stream);
      const pan = this.audioCtx.createPanner();
      pan.panningModel = 'HRTF'; pan.distanceModel = 'linear'; pan.refDistance = 2; pan.maxDistance = 40; pan.rolloffFactor = 1;
      const g = this.audioCtx.createGain(); g.gain.value = 1.6;
      const fx = makeVoiceFx(this.audioCtx); // 茸や罠で変わった声
      src.connect(fx.input); fx.output.connect(g); g.connect(pan); pan.connect(this.audioCtx.destination);
      v.panner = pan; v.src = src; v.fx = fx; if (this.fxModes?.get(id)) fx.set(this.fxModes.get(id));
    }
    this.voice.set(id, v);
  }
  setVoiceFx(id, mode) { (this.fxModes ||= new Map()).set(id, mode); this.voice.get(id)?.fx?.set(mode); }
  positionVoice(id, x, z) {
    const p = this.voice.get(id)?.panner;
    if (p?.positionX) { p.positionX.value = x; p.positionY.value = 1.6; p.positionZ.value = z; }
  }
  dropPeer() {}
}
