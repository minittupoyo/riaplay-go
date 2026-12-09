import { useEffect, useRef } from "react";
import { IconPlaylist, IconPlayerPlayFilled } from "@tabler/icons-react";
import type { Playlist, SubsonicClient } from "../api";
import { playQueue } from "../player";
import { Enter, hoverAnim, stagger } from "../motion";
import { firstShow } from "../firstShow";
import { openContextMenu } from "../contextMenu";

export function PlaylistCard({ client, playlist, i, onOpen }: { client: SubsonicClient; playlist: Playlist; i: number; onOpen: (id: string) => void }) {
  const cover = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const hover = useRef<{ in(): void; out(): void }[]>([]);
  useEffect(() => {
    hover.current = [
      hoverAnim(cover.current!, [{ transform: "scale(1)" }, { transform: "scale(1.04)" }]),
      hoverAnim(btn.current!, [{ opacity: 0, transform: "translateY(6px) scale(.9)" }, { opacity: 1, transform: "none" }]),
    ];
  }, []);
  const songs = async () => (await client.getPlaylist(playlist.id)).songs;
  const play = async () => {
    const list = await songs();
    if (list.length) playQueue(client, list, 0);
  };

  return (
    <Enter
      o={firstShow("playlists:cards") ? { delay: stagger(i), y: 14 } : false}
      className="cursor-pointer"
      onMouseEnter={() => hover.current.forEach((h) => h.in())}
      onMouseLeave={() => hover.current.forEach((h) => h.out())}
      onClick={() => onOpen(playlist.id)}
      onContextMenu={(e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); openContextMenu({ x: e.clientX, y: e.clientY, client, songs }); }}
    >
      <div className="relative">
        <div ref={cover} className="aspect-square rounded-lg bg-white/5 overflow-hidden flex items-center justify-center shadow-lg shadow-black/40">
          {playlist.coverArt ? <img src={client.coverUrl(playlist.coverArt)} loading="lazy" decoding="async" className="w-full h-full object-cover" alt="" /> : <IconPlaylist size={44} className="text-white/20" />}
        </div>
        <button
          ref={btn}
          className="absolute left-2 bottom-2 size-9 rounded-full bg-white/80 backdrop-blur text-black flex items-center justify-center hover:bg-white disabled:hidden"
          disabled={!playlist.songCount}
          title="再生"
          onClick={(e) => { e.stopPropagation(); void play(); }}
        >
          <IconPlayerPlayFilled size={18} />
        </button>
      </div>
      <div className="mt-2 text-[13px] font-medium truncate" title={playlist.name}>{playlist.name}</div>
      <div className="text-[13px] text-white/50">{playlist.songCount} 曲</div>
    </Enter>
  );
}
