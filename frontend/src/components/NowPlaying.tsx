import { forwardRef, useEffect, useRef, useState } from "react";
import {
  IconChevronDown, IconPlayerPlayFilled, IconPlayerPauseFilled, IconPlayerSkipBackFilled, IconPlayerSkipForwardFilled,
  IconArrowsShuffle, IconRepeat, IconRepeatOnce, IconVolume, IconVolume2, IconVolume3, IconQuote, IconListNumbers,
  IconHeart, IconHeartFilled, IconX,
} from "@tabler/icons-react";
import type { SubsonicClient } from "../api";
import {
  playing, toggle, next, prev, shuffle, repeat, volume, muted, toggleShuffle, cycleRepeat, setVolume, toggleMute, useCurrent,
} from "../player";
import { toggleFav, useIsFav } from "../favorites";
import { settings } from "../settings";
import { setNowPlayingOpen, useBp } from "../store";
import { Slider } from "./Slider";
import { LyricsPanel } from "./LyricsPanel";
import { NowPlayingQueue } from "./NowPlayingQueue";
import { NowPlayingBackground } from "./NowPlayingBackground";
import { NowPlayingSeekBar } from "./NowPlayingSeekBar";
import { NowPlayingTitles } from "./NowPlayingTitles";

const canHover = typeof matchMedia === "function" && matchMedia("(hover: hover)").matches;

type Pane = "lyrics" | "queue";
// 閉じるアニメーションが終わるまで中身を残す(幅 0 での再計算を避ける)
const PANE_MS = 600;
// 幅の変化が落ち着いてから中身を出す(途中の折り返しの揺れを見せない)。消すときは先に消す
const EASE = "cubic-bezier(.45,.05,.25,1)";
const round = "rounded-full text-white/90 hover:bg-white/20 active:scale-95 transition";
const on = (b: boolean) => (b ? "text-white" : "text-white/55");
const close = () => setNowPlayingOpen(false);

function VolumeIcon({ muted, volume, size }: { muted: boolean; volume: number; size: number }) {
  return muted || volume <= 0 ? <IconVolume3 size={size} /> : volume > 0.5 ? <IconVolume size={size} /> : <IconVolume2 size={size} />;
}

/** ウィンドウいっぱいの再生中画面。右側(狭い画面では切り替え)に歌詞かキューを出す */
export const NowPlaying = forwardRef<HTMLElement, { client: SubsonicClient }>(function NowPlaying({ client }, ref) {
  const song = useCurrent();
  const isPlaying = playing.use();
  const shuf = shuffle.use(), rep = repeat.use(), vol = volume.use(), mute = muted.use();
  const narrow = useBp() === "narrow";
  const fav = useIsFav("song", song?.id ?? "");

  const [pane, setPane] = useState<Pane | null>(settings().lyricsEnabled ? "lyrics" : null);
  const [paneShown, setPaneShown] = useState<Pane | null>(pane);
  const togglePane = (p: Pane) => setPane(pane === p ? null : p);
  useEffect(() => {
    if (pane) { setPaneShown(pane); return; }
    const t = setTimeout(() => setPaneShown(null), PANE_MS);
    return () => clearTimeout(t);
  }, [pane]);

  const [pinned, setPinned] = useState(false); // ホバーできない端末では、ジャケットのタップで操作を出し入れする
  // 歌詞/キュー切り替えバー: ポインターが動くと出し、止まって少し経つと隠す
  const [showSwitch, setShowSwitch] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout>>();
  const overSwitch = useRef(false);
  const wake = () => {
    setShowSwitch(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => { if (!overSwitch.current) setShowSwitch(false); }, 2500);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); clearTimeout(hideTimer.current); };
  }, []);
  // 再生が無くなった(キューを空にした・サーバーを切り替えた)ら閉じる
  useEffect(() => { if (!song) close(); }, [song]);

  const onCoverClick = (e: React.MouseEvent) => {
    if (!canHover && !(e.target as HTMLElement).closest("button, [data-keep]")) setPinned(!pinned);
  };
  const paneTransition = `flex-grow ${PANE_MS}ms ${EASE}, margin-left ${PANE_MS}ms ${EASE}, opacity ${pane ? "300ms ease 200ms" : "150ms ease"}`;

  if (!song) return null;
  const playBtns = (small: boolean) => (
    <>
      <button className={`p-${small ? 2 : 3} ${round}`} onClick={prev}><IconPlayerSkipBackFilled size={small ? 26 : 30} /></button>
      <button className={`p-${small ? 2 : 3} ${round}`} onClick={toggle}>
        {isPlaying ? <IconPlayerPauseFilled size={small ? 36 : 44} /> : <IconPlayerPlayFilled size={small ? 36 : 44} />}
      </button>
      <button className={`p-${small ? 2 : 3} ${round}`} onClick={next}><IconPlayerSkipForwardFilled size={small ? 26 : 30} /></button>
    </>
  );

  return (
    <section ref={ref} className="absolute inset-0 z-50 overflow-hidden flex flex-col select-none text-white bg-[#18181b]" onPointerMove={wake} onPointerDown={wake}>
      <NowPlayingBackground src={client.coverUrl(song.coverArt, 64)} />

      <button className="absolute left-3 top-3 z-10 p-2 rounded-full text-white/50 hover:text-white hover:bg-white/15" title="閉じる (Esc)" onClick={close}>
        <IconChevronDown size={26} />
      </button>

      <div className={`relative flex-1 min-h-0 flex items-center justify-center px-[clamp(1.5rem,5vw,5rem)] py-8 ${narrow ? "flex-col gap-[clamp(2rem,5vw,6rem)]" : ""}`}>
        {/* 狭い画面で歌詞・キューを出すときは、ジャケットの代わりにそれを出す */}
        {!(narrow && pane) && (
          <div className={`flex flex-col items-center justify-center gap-4 min-h-0 max-w-xl ${narrow ? "w-full" : "grow-[4] basis-0 min-w-0"}`}>
            <div
              className="np-cover group relative aspect-square rounded-xl overflow-hidden bg-white/10 shadow-2xl shadow-black/50"
              style={{ width: "min(100%, calc(100vh - 17rem))" }}
              data-pinned={String(pinned)}
              onClick={onCoverClick}
            >
              {song.coverArt && <img src={client.coverUrl(song.coverArt, 900)} className="size-full object-cover" alt="" />}

              {/* ホバー時に重ねる操作 */}
              <div className="np-controls absolute inset-0 bg-gradient-to-b from-black/45 via-black/25 to-black/55">
                <div className="absolute left-1/2 top-4 -translate-x-1/2 flex items-center gap-1 rounded-full bg-black/35 backdrop-blur-md px-2 py-1.5">
                  <button className={`p-2 ${round}`} title="閉じる" onClick={close}><IconX size={20} /></button>
                </div>

                <button
                  className="absolute left-1/2 top-[40%] -translate-x-1/2 -translate-y-1/2 p-4 rounded-full hover:scale-105 active:scale-95 transition text-white drop-shadow-lg"
                  title={fav ? "お気に入りから外す" : "お気に入りに追加"}
                  onClick={() => void toggleFav(client, "song", song)}
                >
                  {fav ? <IconHeartFilled size={120} className="text-accent" /> : <IconHeart size={120} stroke={1.6} />}
                </button>

                <div className="absolute inset-x-0 bottom-5 flex items-center justify-center gap-3">
                  <button className={`p-3 ${round} ${on(shuf)}`} title="シャッフル" onClick={toggleShuffle}><IconArrowsShuffle size={22} /></button>
                  {playBtns(false)}
                  <button className={`p-3 ${round} ${on(rep !== "off")}`} title="リピート" onClick={cycleRepeat}>
                    {rep === "one" ? <IconRepeatOnce size={22} /> : <IconRepeat size={22} />}
                  </button>
                </div>

                {/* 音量(縦) */}
                <div className="absolute right-3 top-1/2 -translate-y-1/2 flex flex-col items-center gap-2 rounded-full bg-black/30 backdrop-blur-md py-3 px-1.5" data-keep>
                  <div className="relative w-5 h-28">
                    <div className="absolute left-1/2 top-1/2 w-28 -translate-x-1/2 -translate-y-1/2 -rotate-90">
                      <Slider className="w-full" max={1} step={0.01} value={mute ? 0 : vol} onInput={setVolume} />
                    </div>
                  </div>
                  <button className="p-1 text-white/80 hover:text-white" title="ミュート" onClick={toggleMute}>
                    <VolumeIcon muted={mute} volume={vol} size={18} />
                  </button>
                </div>
              </div>
            </div>

            <NowPlayingSeekBar song={song} />
            <NowPlayingTitles song={song} />
          </div>
        )}

        {(narrow ? pane : true) && (
          <div
            {...(!pane ? ({ inert: "" } as object) : {})}
            className={narrow
              ? "min-h-0 min-w-0 flex flex-col flex-1 w-full"
              : `min-h-0 min-w-0 h-full flex flex-col overflow-hidden basis-0 ${pane ? "grow-[6] ml-[clamp(2rem,5vw,6rem)] opacity-100" : "grow-0 ml-0 opacity-0"}`}
            style={narrow ? undefined : { transition: paneTransition }}
          >
            {narrow && <NowPlayingTitles song={song} compact />}
            {paneShown === "lyrics" && <div key="lyrics" className="np-pane-in np-lyrics flex-1 min-h-0 flex flex-col"><LyricsPanel client={client} embedded /></div>}
            {paneShown === "queue" && <div key="queue" className="np-pane-in flex-1 min-h-0 flex flex-col"><NowPlayingQueue client={client} /></div>}
            {/* ジャケットが無いときの最小限の操作 */}
            {narrow && (
              <div className="flex flex-col gap-2 pt-2">
                <NowPlayingSeekBar song={song} />
                <div className="flex items-center justify-center gap-4">{playBtns(true)}</div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 右下: 歌詞 / キューの切り替え */}
      <div
        className={`absolute right-4 bottom-4 z-10 flex items-center gap-1 rounded-full bg-black/30 backdrop-blur-md p-1.5 transition-opacity duration-300 ${showSwitch ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        onPointerEnter={() => { overSwitch.current = true; wake(); }}
        onPointerLeave={() => { overSwitch.current = false; wake(); }}
      >
        <button className={`p-2 rounded-full ${pane === "lyrics" ? "bg-white/25 text-white" : "text-white/70 hover:text-white hover:bg-white/15"}`} title="歌詞" onClick={() => togglePane("lyrics")}><IconQuote size={20} /></button>
        <button className={`p-2 rounded-full ${pane === "queue" ? "bg-white/25 text-white" : "text-white/70 hover:text-white hover:bg-white/15"}`} title="キュー" onClick={() => togglePane("queue")}><IconListNumbers size={20} /></button>
      </div>
    </section>
  );
});
