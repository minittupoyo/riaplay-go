import { useEffect, useRef } from "react";
import { IconPlayerPlayFilled } from "@tabler/icons-react";
import type { Album, SubsonicClient } from "../api";
import { Enter, hoverAnim, stagger } from "../motion";
import { playQueue } from "../player";
import { Cover } from "./Cover";
import { SongMenu } from "./SongMenu";
import { Heart } from "./Heart";

export function AlbumCard({ client, album, showArtist = true, i = 0, animate = true, onOpen }: {
  client: SubsonicClient;
  album: Album;
  showArtist?: boolean;
  i?: number;
  animate?: boolean;
  onOpen: (id: string) => void;
}) {
  const cover = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const hover = useRef<{ in(): void; out(): void }[]>([]);
  useEffect(() => {
    hover.current = [
      hoverAnim(cover.current!, [{ transform: "scale(1)" }, { transform: "scale(1.04)" }]),
      hoverAnim(btn.current!, [{ opacity: 0, transform: "translateY(6px) scale(.9)" }, { opacity: 1, transform: "none" }]),
    ];
  }, []);
  const play = async () => {
    const { songs } = await client.getAlbum(album.id);
    playQueue(client, songs, 0);
  };

  return (
    <Enter
      o={animate ? { delay: stagger(i), y: 14 } : false}
      className="group cursor-pointer"
      onMouseEnter={() => hover.current.forEach((h) => h.in())}
      onMouseLeave={() => hover.current.forEach((h) => h.out())}
      onClick={() => onOpen(album.id)}
    >
      <div className="relative">
        <Cover ref={cover} src={client.coverUrl(album.coverArt)} />
        <button
          ref={btn}
          className="absolute left-2 bottom-2 size-9 rounded-full bg-white/80 backdrop-blur text-black flex items-center justify-center hover:bg-white"
          title="再生"
          onClick={(e) => { e.stopPropagation(); void play(); }}
        >
          <IconPlayerPlayFilled size={18} />
        </button>
        <div className="absolute left-2 top-2">
          <Heart client={client} kind="album" item={album} size={16} btnClass="p-1.5 rounded-full bg-black/50 backdrop-blur" />
        </div>
        <div className="absolute right-2 top-2">
          <SongMenu
            client={client}
            songs={async () => (await client.getAlbum(album.id)).songs}
            triggerClass="p-1 rounded-full bg-black/50 backdrop-blur text-white opacity-0 group-hover:opacity-100 hover:bg-black/70"
          />
        </div>
      </div>
      <div className="mt-2 text-[13px] font-medium truncate" title={album.name}>{album.name}</div>
      <div className="text-[13px] text-white/50 truncate">{showArtist ? album.artist : album.year}</div>
    </Enter>
  );
}
