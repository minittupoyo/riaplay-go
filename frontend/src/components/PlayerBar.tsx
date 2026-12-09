import { useEffect, useRef, useState } from "react";
import {
  IconPlayerPlayFilled, IconPlayerPauseFilled, IconPlayerSkipBackFilled, IconPlayerSkipForwardFilled,
  IconArrowsShuffle, IconRepeat, IconRepeatOnce, IconVolume, IconVolume2, IconVolume3, IconListNumbers, IconQuote, IconArrowsMaximize,
} from "@tabler/icons-react";
import type { SubsonicClient } from "../api";
import {
  lastNavDirection, duration, toggle, next, prev, seek, time, playing,
  shuffle, repeat, volume, muted, toggleShuffle, cycleRepeat, setVolume, toggleMute, useCurrent,
} from "../player";
import { fmt } from "../format";
import { animate, Enter, usePresence } from "../motion";
import { Slider } from "./Slider";
import { Heart } from "./Heart";
import { AudioInfo } from "./AudioInfo";
import { lyricsOpen, queueOpen, setNowPlayingOpen, toggleLyrics, toggleQueue, useBp, usePanelOpen } from "../store";

const ctl = "p-2 rounded-full";
const toggled = (on: boolean) => (on ? "text-accent" : "text-white/50 hover:text-white");

export function PlayerBar({ client }: { client: SubsonicClient }) {
  const bp = useBp();
  const narrow = bp === "narrow";
  // サイドバー幅(wide=15rem / medium=4rem / narrow=なし)に合わせて左端を決める
  const left = bp === "wide" ? "left-64" : bp === "medium" ? "left-20" : "left-4";
  const panelOpen = usePanelOpen();
  // 右パネルが本文を押し出すのは wide/medium のみ(narrow は重なるのでバーは動かさない)
  const right = panelOpen && !narrow ? "right-[21rem]" : "right-4";
  const song = useCurrent();
  const isPlaying = playing.use();
  const t = time.use();
  const dur = duration.use();
  const shuf = shuffle.use(), rep = repeat.use(), vol = volume.use(), mute = muted.use();
  const lyricsO = lyricsOpen.use(), queueO = queueOpen.use();

  const footer = useRef<HTMLElement>(null);
  const info = useRef<HTMLDivElement>(null);
  const playBtn = useRef<HTMLButtonElement>(null);

  // 音量: 音量アイコンにホバーすると、歌詞/キューのアイコンの位置にスライダーを重ねて表示する
  const [volHover, setVolHover] = useState(false);
  const cluster = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const { present: sliderPresent, ref: sliderRef } = usePresence<HTMLDivElement>(
    volHover,
    { keyframes: [{ opacity: 0, transform: "translateX(10px)" }, { opacity: 1, transform: "none" }], options: { duration: 180 } },
    { keyframes: [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(10px)" }], options: { duration: 140 } },
  );
  const startDrag = () => {
    dragging.current = true;
    const end = () => {
      dragging.current = false;
      window.removeEventListener("pointerup", end);
      if (!cluster.current?.matches(":hover")) setVolHover(false); // ドラッグ中に外へ出ていたら、離したときに閉じる
    };
    window.addEventListener("pointerup", end);
  };
  const onLeave = () => { if (!dragging.current) setVolHover(false); };
  const onWheel = (e: React.WheelEvent) => { if (volHover) setVolume(volume() - Math.sign(e.deltaY) * 0.05); };

  // 曲が変わったら曲名・アーティスト名を切り替える(ジャケットは動かさない)
  // 「次へ」なら右から、「前へ」なら左から入ってくる。それ以外(曲を選んだとき)は下からふわっと
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!info.current) return;
    const dir = lastNavDirection();
    const from = dir === "next" ? "translateX(28px)" : dir === "prev" ? "translateX(-28px)" : "translateY(6px)";
    animate(info.current, [{ opacity: 0.2, transform: from }, { opacity: 1, transform: "none" }], { duration: dir ? 380 : 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  }, [song?.id]);
  // 再生/一時停止でボタンをポンと弾ませる
  const firstPlay = useRef(true);
  useEffect(() => {
    if (firstPlay.current) { firstPlay.current = false; return; }
    if (playBtn.current) animate(playBtn.current, [{ transform: "scale(.8)" }, { transform: "scale(1.08)", offset: 0.6 }, { transform: "scale(1)" }], { duration: 260, fill: "none" });
  }, [isPlaying]);
  // キューパネルの開閉に合わせて右端をなめらかに動かす
  const firstPanel = useRef(true);
  useEffect(() => {
    if (firstPanel.current) { firstPanel.current = false; return; }
    if (footer.current && !narrow) animate(footer.current, [{ right: panelOpen ? "1rem" : "21rem" }, { right: panelOpen ? "21rem" : "1rem" }], { duration: panelOpen ? 300 : 260, fill: "none" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panelOpen]);

  if (!song) return null;
  const d = dur || song.duration;

  return (
    <Enter
      as="footer"
      ref={footer}
      o={{ y: 28, duration: 420 }}
      className={`absolute ${left} ${right} bottom-4 h-[76px] rounded-2xl bg-neutral-800/70 backdrop-blur-2xl border border-white/10 shadow-2xl shadow-black/50 grid items-center px-4 ${narrow ? "grid-cols-[minmax(0,1fr)_auto_auto] gap-2" : "grid-cols-[1fr_minmax(0,1.4fr)_1fr] gap-4"}`}
    >
      <div className="flex items-center gap-3 min-w-0">
        {song.coverArt ? (
          <img src={client.coverUrl(song.coverArt, 100)} className="size-12 rounded-md object-cover shadow cursor-pointer" alt="" title="再生中画面を開く" onClick={() => setNowPlayingOpen(true)} />
        ) : (
          <div className="size-12 rounded-md bg-white/10" />
        )}
        <div ref={info} className="min-w-0">
          <div className="text-sm font-medium truncate">{song.title}</div>
          <div className="text-xs text-white/50 truncate">{song.artist}</div>
        </div>
        <Heart client={client} kind="song" item={song} always />
      </div>

      <div className="flex flex-col items-center gap-0.5">
        <div className="flex items-center gap-1">
          <button className={`${ctl} ${toggled(shuf)} ${narrow ? "hidden" : ""}`} title="シャッフル" onClick={toggleShuffle}><IconArrowsShuffle size={17} /></button>
          <button className={ctl} onClick={prev}><IconPlayerSkipBackFilled size={20} /></button>
          <button ref={playBtn} className={`${ctl} hover:bg-white/10`} onClick={toggle}>
            {isPlaying ? <IconPlayerPauseFilled size={26} /> : <IconPlayerPlayFilled size={26} />}
          </button>
          <button className={ctl} onClick={next}><IconPlayerSkipForwardFilled size={20} /></button>
          <button className={`${ctl} ${toggled(rep !== "off")} ${narrow ? "hidden" : ""}`} title="リピート" onClick={cycleRepeat}>
            {rep === "one" ? <IconRepeatOnce size={17} /> : <IconRepeat size={17} />}
          </button>
        </div>
        <div className={narrow ? "absolute left-5 right-5 bottom-1.5" : "flex items-center gap-2 w-full text-[11px] text-white/50 tabular-nums"}>
          {!narrow && <span className="w-9 text-right">{fmt(t)}</span>}
          <Slider className="flex-1 w-full" value={t} max={d} onInput={seek} />
          {!narrow && <span className="w-9">{fmt(d)}</span>}
        </div>
      </div>

      <div ref={cluster} className="relative flex items-center justify-end gap-1" onMouseLeave={onLeave} onWheel={onWheel}>
        <div className={`flex items-center gap-1 transition-opacity duration-200 ${volHover ? "opacity-0 pointer-events-none" : ""}`}>
          <AudioInfo />
          <button className={`p-2 rounded-full text-white/60 hover:text-white ${narrow ? "hidden" : ""}`} title="再生中画面" onClick={() => setNowPlayingOpen(true)}>
            <IconArrowsMaximize size={20} />
          </button>
          <button className={`p-2 rounded-full ${lyricsO ? "text-accent" : "text-white/60 hover:text-white"}`} title="歌詞" onClick={toggleLyrics}>
            <IconQuote size={20} />
          </button>
          <button className={`p-2 rounded-full ${queueO ? "text-accent" : "text-white/60 hover:text-white"}`} title="キュー" onClick={toggleQueue}>
            <IconListNumbers size={20} />
          </button>
        </div>
        {sliderPresent && (
          <div ref={sliderRef} className="absolute right-10 top-1/2 -translate-y-1/2 w-44 h-9 flex items-center rounded-full bg-white/10 px-4" onPointerDown={startDrag}>
            <Slider className="w-full" max={1} step={0.01} value={mute ? 0 : vol} onInput={setVolume} />
          </div>
        )}
        <button className={`p-2 text-white/60 hover:text-white ${narrow ? "hidden" : ""}`} title="ミュート" onMouseEnter={() => setVolHover(true)} onClick={toggleMute}>
          {mute || vol <= 0 ? <IconVolume3 size={20} /> : vol > 0.5 ? <IconVolume size={20} /> : <IconVolume2 size={20} />}
        </button>
      </div>
    </Enter>
  );
}
