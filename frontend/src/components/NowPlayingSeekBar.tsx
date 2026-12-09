import type { Song } from "../api";
import { duration, seek, time } from "../player";
import { fmt } from "../format";
import { Slider } from "./Slider";

export function NowPlayingSeekBar({ song }: { song: Song }) {
  const t = time.use();
  const d = duration.use() || song.duration;
  return (
    <div className="w-full flex items-center gap-3 text-[13px] text-white/80 tabular-nums">
      <span className="w-10 text-right">{fmt(t)}</span>
      <Slider className="np-seek flex-1 w-full" value={t} max={d} onInput={seek} />
      <span className="w-10">{fmt(d)}</span>
    </div>
  );
}
