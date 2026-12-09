import { signal, watch } from "./reactive";
import { DiscordService } from "../bindings/riaplay";
import type { Song, SubsonicClient } from "./api";
import { settings } from "./settings";
import { createEngine, type Engine } from "./engine";
import { downloadedUrl } from "./downloads";
import { publicCover } from "./publicCover";

export type RepeatMode = "off" | "all" | "one";

const queue = signal<Song[]>([]);
const index = signal(-1);
const playing = signal(false);
const time = signal(0);
const duration = signal(0);
const shuffle = signal(localStorage.getItem("riaplay.shuffle") === "1");
const repeat = signal<RepeatMode>((localStorage.getItem("riaplay.repeat") as RepeatMode) || "off");
const volume = signal(Number(localStorage.getItem("riaplay.volume") ?? 1));
const muted = signal(localStorage.getItem("riaplay.muted") === "1");
// トランスコード中か（設定の最大ビットレートが有効）。load() で更新する
const isTranscoded = signal(false);
const setQueue = queue.set, setIndex = index.set, setPlaying = playing.set, setTime = time.set, setDuration = duration.set;
const setShuffle = shuffle.set, setRepeat = repeat.set, setVolumeSig = volume.set, setMutedSig = muted.set, setIsTranscoded = isTranscoded.set;
let client: SubsonicClient | null = null;

// シャッフル用: 再生済みインデックスと戻る用の履歴
const played = new Set<number>();
let history: number[] = [];

export const current = () => queue()[index()];
/** コンポーネント用(曲の切り替えで再描画される) */
export const useCurrent = (): Song | undefined => {
  const q = queue.use();
  return q[index.use()];
};
export { queue, index, playing, time, duration, shuffle, repeat, volume, muted, isTranscoded };

// 再生エンジン。位置・長さ・一時停止・終了はイベントで届く
let afterSeek: () => void = () => {}; // シーク後に OS へ位置を送る
// トランスコード中のストリームは先頭からの相対時間になるので、シーク位置をずらして管理する
let offset = 0;
let transcoded = false;
// 位置はイベント（数回/秒）で届くので、その間は経過時間で補間する
let baseTime = 0;
let baseStamp = 0;
let finished = false; // キューの最後まで再生し終えて止まっている（再生ボタンで同じ曲を頭から鳴らし直す）
const setBase = (t: number) => { baseTime = t; baseStamp = performance.now(); setTime(t); };

let _engine: Engine | null = null;
function getEngine(): Engine {
  if (_engine) return _engine;
  return (_engine = createEngine(
    {
      position: (s) => setBase(offset + s),
      duration: (d) => setDuration(transcoded ? current()?.duration ?? d : d),
      paused: (p) => { baseTime = currentTime(); baseStamp = performance.now(); setPlaying(!p); },
      ended: () => {
        const n = nextIndex(true);
        if (n < 0) { finished = true; setPlaying(false); setBase(0); } else load(n);
      },
      error: () => setPlaying(false),
    },
    volume(),
    muted(),
  ));
}

function nextIndex(auto: boolean): number {
  const len = queue().length;
  const cur = index();
  if (!len) return -1;
  if (auto && repeat() === "one") return cur;
  if (shuffle()) {
    let cand = [...Array(len).keys()].filter((i) => !played.has(i));
    if (!cand.length) {
      if (repeat() === "off") return -1;
      played.clear();
      played.add(cur);
      cand = [...Array(len).keys()].filter((i) => i !== cur);
      if (!cand.length) return cur;
    }
    return cand[Math.floor(Math.random() * cand.length)];
  }
  if (cur + 1 < len) return cur + 1;
  return repeat() === "all" ? 0 : -1;
}

/** 直近の曲の切り替えがどの操作によるか。切り替えアニメーションの向きに使う */
export type NavDirection = "next" | "prev";
let navDir: NavDirection | null = null;
export const lastNavDirection = () => navDir;

function load(i: number, record = true, dir: NavDirection | null = null) {
  const s = queue()[i];
  if (!s || !client) return;
  navDir = dir;
  if (record && index() >= 0 && index() !== i) history.push(index());
  played.add(i);
  setIndex(i);
  offset = 0;
  // ダウンロード済みの曲はローカルファイルから再生する(原音なのでトランスコードしない)
  const local = client.serverId ? downloadedUrl(client.serverId, s.id) : undefined;
  transcoded = !local && settings().maxBitRate > 0;
  setIsTranscoded(transcoded);
  finished = false;
  setBase(0);
  setDuration(s.duration);
  setPlaying(true);
  getEngine().load(local ?? client.streamUrl(s.id));
}

export function playQueue(c: SubsonicClient, songs: Song[], start = 0) {
  client = c;
  played.clear();
  history = [];
  setIndex(-1);
  setQueue(songs);
  load(start);
}

export const toggle = () => {
  if (!current()) return;
  if (finished) return load(index(), false);
  const p = playing();
  setPlaying(!p);
  baseTime = currentTime(); baseStamp = performance.now();
  getEngine().pause(p);
};

export function next() {
  const n = nextIndex(false);
  if (n >= 0) load(n, true, "next");
}

export function prev() {
  if (currentTime() > 3) {
    seek(0);
    return;
  }
  if (shuffle() && history.length) load(history.pop()!, false, "prev");
  else if (!shuffle() && index() > 0) load(index() - 1, true, "prev");
  else seek(0);
}

/** rAF から参照する、補間済みの現在位置（秒） */
export const currentTime = () => {
  const t = playing() ? baseTime + (performance.now() - baseStamp) / 1000 : baseTime;
  const d = duration();
  return d > 0 ? Math.min(t, d) : t;
};
export function seek(t: number) {
  const s = current();
  if (!s) return;
  if (transcoded && client) {
    offset = Math.max(0, t);
    setBase(offset);
    afterSeek();
    getEngine().load(client.streamUrl(s.id, offset), !playing());
  } else {
    setBase(t);
    getEngine().seek(t);
    afterSeek();
  }
}

export function toggleShuffle() {
  const v = !shuffle();
  setShuffle(v);
  localStorage.setItem("riaplay.shuffle", v ? "1" : "0");
  // 切り替え時点から「未再生」を数え直す
  played.clear();
  if (index() >= 0) played.add(index());
}

export function cycleRepeat() {
  const v: RepeatMode = repeat() === "off" ? "all" : repeat() === "all" ? "one" : "off";
  setRepeat(v);
  localStorage.setItem("riaplay.repeat", v);
}

export function setVolume(v: number) {
  v = Math.min(1, Math.max(0, v));
  setVolumeSig(v);
  localStorage.setItem("riaplay.volume", String(v));
  if (v > 0 && muted()) toggleMute();
  getEngine().volume(v);
}

export function toggleMute() {
  const m = !muted();
  setMutedSig(m);
  localStorage.setItem("riaplay.muted", m ? "1" : "0");
  getEngine().mute(m);
}

// ---- キュー操作 ----
function remap(f: (i: number) => number | null) {
  const np = new Set<number>();
  played.forEach((i) => {
    const j = f(i);
    if (j !== null) np.add(j);
  });
  played.clear();
  np.forEach((x) => played.add(x));
  history = history.map(f).filter((x): x is number => x !== null);
}

export const jumpTo = (i: number) => load(i);

/** 現在の曲の直後に挿入する */
export function playNext(c: SubsonicClient, songs: Song[]) {
  if (!queue().length) return playQueue(c, songs, 0);
  client = c;
  const pos = index() + 1;
  remap((i) => (i >= pos ? i + songs.length : i));
  setQueue((q) => [...q.slice(0, pos), ...songs, ...q.slice(pos)]);
}

/** キューの末尾に追加する */
export function enqueue(c: SubsonicClient, songs: Song[]) {
  if (!queue().length) return playQueue(c, songs, 0);
  client = c;
  setQueue((q) => [...q, ...songs]);
}

export function clearQueue() {
  getEngine().stop();
  played.clear();
  history = [];
  setQueue([]);
  setIndex(-1);
  setPlaying(false);
  setTime(0);
  setDuration(0);
}

export function removeFromQueue(i: number) {
  if (queue().length <= 1) return clearQueue();
  const wasCurrent = i === index();
  remap((j) => (j === i ? null : j > i ? j - 1 : j));
  setQueue((q) => q.filter((_, k) => k !== i));
  if (wasCurrent) load(Math.min(i, queue().length - 1), false);
  else if (i < index()) setIndex(index() - 1);
}

export function moveInQueue(from: number, to: number) {
  if (from === to) return;
  const f = (i: number) => {
    if (i === from) return to;
    if (from < to && i > from && i <= to) return i - 1;
    if (from > to && i >= to && i < from) return i + 1;
    return i;
  };
  const cur = index();
  remap(f);
  setQueue((q) => {
    const a = [...q];
    const [x] = a.splice(from, 1);
    a.splice(to, 0, x);
    return a;
  });
  if (cur >= 0) setIndex(f(cur));
}

// ---- OS 連携: メディアコントロール(Media Session API)と Discord Rich Presence ----
const session = "mediaSession" in navigator ? navigator.mediaSession : null;

const sendMediaPosition = () => {
  if (!session) return;
  session.playbackState = current() ? (playing() ? "playing" : "paused") : "none";
  const d = duration();
  if (current() && d > 0) {
    try {
      session.setPositionState({ duration: d, playbackRate: 1, position: Math.min(Math.max(currentTime(), 0), d) });
    } catch { /* 範囲外の値は無視 */ }
  }
};

const sendDiscord = async () => {
  const s = current();
  if (!s || !settings().discordPresence) { void DiscordService.Clear().catch(() => {}); return; }
  const pos = currentTime(), isPlaying = playing();
  const coverUrl = await publicCover(s.artist, s.album);
  if (current()?.id !== s.id) return; // 検索中に曲が変わったら捨てる
  void DiscordService.Update({
    title: s.title, artist: s.artist, album: s.album, coverUrl, status: settings().discordStatus,
    duration: s.duration ?? 0, position: pos, playing: isPlaying,
  }).catch(() => {});
};
const sendPlayback = () => {
  sendMediaPosition();
  void sendDiscord();
};
afterSeek = sendPlayback;

if (session) {
  const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
    ["play", () => { if (!playing()) toggle(); }],
    ["pause", () => { if (playing()) toggle(); }],
    ["stop", () => { if (playing()) toggle(); }],
    ["nexttrack", () => next()],
    ["previoustrack", () => prev()],
    ["seekto", (d) => seek(Math.min(d.seekTime ?? 0, duration() || Infinity))],
    ["seekforward", (d) => seek(Math.min(time() + (d.seekOffset ?? 10), duration() || Infinity))],
    ["seekbackward", (d) => seek(Math.max(0, time() - (d.seekOffset ?? 10)))],
  ];
  for (const [action, fn] of handlers) {
    try { session.setActionHandler(action, fn); } catch { /* 未対応の操作は無視 */ }
  }
}

const sendMetadata = () => {
  const s = current();
  if (!session) return;
  if (!s || !client) { session.metadata = null; return; }
  const art = s.coverArt ? client.coverUrl(s.coverArt, 512) : undefined;
  session.metadata = new MediaMetadata({ title: s.title, artist: s.artist, album: s.album, artwork: art ? [{ src: art, sizes: "512x512" }] : [] });
};

// 曲の切り替え・再生/一時停止のたびに状態と位置を送る
watch([queue, index], () => [current()?.id], sendMetadata, { immediate: true });
watch([queue, index, playing], () => [current()?.id, playing()], sendPlayback, { immediate: true });
watch([duration], () => [duration()], sendMediaPosition);
watch([settings], () => [settings().discordPresence, settings().discordStatus], () => void sendDiscord());
