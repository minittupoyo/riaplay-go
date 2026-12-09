import { useEffect, useRef, useState } from "react";
import { IconInfoCircle } from "@tabler/icons-react";
import { Enter } from "../motion";
import { isTranscoded, useCurrent } from "../player";
import { settings } from "../settings";

const channelLabel = (n: number) => (n === 1 ? "モノラル" : n === 2 ? "ステレオ" : `${n} ch`);
const khz = (hz: number) => `${+(hz / 1000).toFixed(1)} kHz`;

/** 再生中の曲の音声の情報(サーバーが返す元ファイルの情報)。トランスコード中はその旨も出す */
export function AudioInfo() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const song = useCurrent();
  const s = settings.use();
  const transcoded = isTranscoded.use();

  useEffect(() => {
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, []);

  if (!s.showAudioInfo || !song?.suffix) return null;
  const rows: [string, string][] = [["フォーマット", song.suffix.toUpperCase()]];
  if (song.samplingRate) rows.push(["サンプルレート", khz(song.samplingRate)]);
  if (song.channelCount) rows.push(["チャンネル", channelLabel(song.channelCount)]);
  if (song.bitRate) rows.push(["ビットレート", `${song.bitRate} kbps`]);
  rows.push(["配信", transcoded ? `トランスコード(最大${s.maxBitRate}kbps)` : "原音"]);

  return (
    <div ref={root} className="relative">
      <button className={`p-2 rounded-full ${open ? "text-accent" : "text-white/60 hover:text-white"}`} title="音声の情報" onClick={() => setOpen(!open)}>
        <IconInfoCircle size={20} />
      </button>
      {open && (
        <Enter o={{ y: 8, duration: 200 }} className="absolute bottom-full right-0 mb-4 w-64 rounded-xl bg-neutral-800/90 backdrop-blur-2xl border border-white/10 shadow-2xl shadow-black/50 p-3 text-xs">
          <div className="text-white/50 mb-2">音声の情報</div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
            {rows.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-white/50">{k}</dt>
                <dd className="text-right tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        </Enter>
      )}
    </div>
  );
}
