import { IconHeart, IconVolume } from "@tabler/icons-react";
import type { SubsonicClient } from "../api";
import { favSongs, favAlbums, favArtists } from "../favorites";
import { playQueue, playing, useCurrent } from "../player";
import { Enter, stagger } from "../motion";
import { firstShow } from "../firstShow";
import { fmt } from "../format";
import { AlbumCard } from "./AlbumCard";
import { Cover } from "./Cover";
import { Heart } from "./Heart";
import { SongMenu } from "./SongMenu";

const h2 = "text-xl font-semibold mb-4";

export function Favorites({ client, onAlbum, onArtist }: { client: SubsonicClient; onAlbum: (id: string) => void; onArtist: (id: string) => void }) {
  const songs = favSongs.use(), albums = favAlbums.use(), artists = favArtists.use();
  const cur = useCurrent();
  const isPlaying = playing.use();
  const empty = !songs.length && !albums.length && !artists.length;
  const animAlbums = firstShow("favorites:albums"), animArtists = firstShow("favorites:artists");

  return (
    <Enter o={firstShow("favorites:page") ? { y: 10 } : false}>
      <h1 className="text-3xl font-bold mb-6">お気に入り</h1>
      {empty && (
        <div className="flex flex-col items-center gap-3 mt-24 text-white/40">
          <IconHeart size={48} />
          <p>お気に入りはまだありません。曲やアルバムのハートを押して追加できます。</p>
        </div>
      )}
      <div className="space-y-10">
        {artists.length > 0 && (
          <section>
            <h2 className={h2}>アーティスト</h2>
            <div className="card-grid">
              {artists.map((a, i) => (
                <Enter key={a.id} o={animArtists ? { delay: stagger(i), y: 14 } : false} className="group cursor-pointer relative" onClick={() => onArtist(a.id)}>
                  <Cover src={client.coverUrl(a.coverArt)} round />
                  <div className="mt-2 text-[13px] font-medium truncate text-center">{a.name}</div>
                  <div className="absolute top-1 right-3"><Heart client={client} kind="artist" item={a} btnClass="p-1.5 rounded-full bg-black/50" /></div>
                </Enter>
              ))}
            </div>
          </section>
        )}
        {albums.length > 0 && (
          <section>
            <h2 className={h2}>アルバム</h2>
            <div className="card-grid">
              {albums.map((a, i) => <AlbumCard key={a.id} i={i} animate={animAlbums} client={client} album={a} onOpen={onAlbum} />)}
            </div>
          </section>
        )}
        {songs.length > 0 && (
          <section>
            <h2 className={h2}>曲</h2>
            <ul>
              {songs.map((s, i) => (
                <li
                  key={s.id}
                  className="group flex items-center gap-4 rounded-md px-3 py-2.5 odd:bg-white/[0.04] hover:bg-white/10 cursor-pointer"
                  onClick={() => playQueue(client, songs, i)}
                >
                  <span className="w-6 text-right text-white/40 text-sm tabular-nums">
                    {cur?.id === s.id && isPlaying ? <IconVolume size={16} className="inline text-accent" /> : i + 1}
                  </span>
                  <span className={`flex-1 min-w-0 truncate ${cur?.id === s.id ? "text-accent" : ""}`}>{s.title}</span>
                  <span className="hidden @2xl:block w-40 truncate text-sm text-white/40">{s.artist}</span>
                  <Heart client={client} kind="song" item={s} />
                  <span className="text-sm text-white/40 tabular-nums">{fmt(s.duration)}</span>
                  <SongMenu client={client} songs={() => [s]} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Enter>
  );
}
