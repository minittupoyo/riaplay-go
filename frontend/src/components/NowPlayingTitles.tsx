import type { Song } from "../api";

export function NowPlayingTitles({ song, compact }: { song: Song; compact?: boolean }) {
  return (
    <div className="w-full min-w-0 text-center">
      <div className={`font-extrabold truncate ${compact ? "text-xl" : "text-[clamp(1.5rem,2.6vw,2.4rem)] leading-tight"}`}>{song.title}</div>
      <div className={`text-white/70 truncate ${compact ? "text-sm" : "text-[clamp(1rem,1.5vw,1.4rem)]"}`}>{song.artist}</div>
    </div>
  );
}
