import { useMemo } from "react";
import { IconChevronLeft, IconPlayerPlayFilled, IconArrowsShuffle, IconLoader2, IconVolume, IconDisc } from "@tabler/icons-react";
import type { Song, SubsonicClient } from "../api";
import { Enter } from "../motion";
import { fmt } from "../format";
import { libraryVersion, refreshed } from "../store";
import { useResource } from "../reactive";
import { playQueue, playing, toggleShuffle, shuffle, useCurrent } from "../player";
import { SongMenu } from "./SongMenu";
import { Heart } from "./Heart";

type AlbumData = Awaited<ReturnType<SubsonicClient["getAlbum"]>>;

/** 複数ディスクならディスクごとに見出しを付けて分ける。i は全体の再生順での位置 */
function discs(songs: Song[], titles: Record<number, string>) {
  const groups: { disc: number; label: string; items: { s: Song; i: number }[] }[] = [];
  songs.forEach((s, i) => {
    const disc = s.discNumber ?? 1;
    let g = groups[groups.length - 1];
    if (!g || g.disc !== disc) groups.push((g = { disc, label: "", items: [] }));
    g.items.push({ s, i });
  });
  if (groups.length > 1) for (const g of groups) g.label = titles[g.disc] ? `Disc ${g.disc} · ${titles[g.disc]}` : `Disc ${g.disc}`;
  return groups;
}

export function AlbumDetail({ client, id, onBack }: { client: SubsonicClient; id: string; onBack: () => void }) {
  const version = libraryVersion.use();
  const { data, loading, error } = useResource<readonly [string, number], AlbumData>(
    [id, version] as const,
    ([id], { value }) => refreshed(value, () => client.getAlbum(id)),
  );
  const groups = useMemo(() => (data ? discs(data.songs, data.discTitles) : []), [data]);
  const cur = useCurrent();
  const isPlaying = playing.use();
  const shuf = shuffle.use();

  const shufflePlay = (songs: Song[]) => {
    if (!shuffle()) toggleShuffle();
    playQueue(client, songs, Math.floor(Math.random() * songs.length));
  };

  return (
    <Enter o={{ y: 10 }}>
      <button className="flex items-center gap-0.5 text-accent mb-5 -ml-1" onClick={onBack}>
        <IconChevronLeft size={20} />戻る
      </button>
      {loading && !data && <IconLoader2 className="animate-spin text-white/50" />}
      {error != null && <p className="text-accent">{String(error)}</p>}
      {data && (
        <>
          <div className="flex flex-col @xl:flex-row gap-5 @xl:gap-8 mb-8 @xl:items-end">
            <img src={client.coverUrl(data.album.coverArt, 400)} className="size-44 @xl:size-60 rounded-xl object-cover bg-white/5 shadow-2xl shadow-black/60" alt="" />
            <div className="flex flex-col gap-1 min-w-0">
              <h1 className="text-3xl font-bold">{data.album.name}</h1>
              <div className="text-xl text-accent truncate">{data.album.artist}</div>
              <div className="text-sm text-white/50 uppercase tracking-wide">
                {data.album.year ? `${data.album.year} · ` : ""}{data.songs.length} 曲
              </div>
              <div className="mt-4 flex flex-wrap gap-3">
                <button className="flex items-center gap-2 whitespace-nowrap rounded-lg bg-accent hover:brightness-110 px-6 py-2 font-medium" onClick={() => playQueue(client, data.songs, 0)}>
                  <IconPlayerPlayFilled size={18} />再生
                </button>
                <button className={`flex items-center gap-2 whitespace-nowrap rounded-lg bg-white/10 hover:bg-white/15 px-6 py-2 font-medium ${shuf ? "text-accent" : ""}`} onClick={() => shufflePlay(data.songs)}>
                  <IconArrowsShuffle size={18} />シャッフル
                </button>
                <SongMenu client={client} songs={() => data.songs} triggerClass="flex items-center rounded-lg bg-white/10 hover:bg-white/15 px-3 py-2.5 h-full" />
                <Heart client={client} kind="album" item={data.album} always btnClass="flex items-center rounded-lg bg-white/10 hover:bg-white/15 px-3 py-2.5" />
              </div>
            </div>
          </div>
          {groups.map((g) => (
            <section key={g.disc} className="mb-6">
              {g.label && (
                <div className="flex items-center gap-2 px-3 pb-2 mb-1 border-b border-white/10 text-sm font-semibold text-white/60">
                  <IconDisc size={16} />{g.label}
                  <span className="ml-auto font-normal text-white/40 tabular-nums">{g.items.length} 曲 · {fmt(g.items.reduce((n, x) => n + x.s.duration, 0))}</span>
                </div>
              )}
              <ul>
                {g.items.map(({ s, i }) => (
                  <li
                    key={i}
                    className="group flex items-center gap-4 rounded-md px-3 py-2.5 odd:bg-white/[0.04] hover:bg-white/10 cursor-pointer"
                    onClick={() => playQueue(client, data.songs, i)}
                  >
                    <span className="w-6 text-right text-white/40 text-sm tabular-nums">
                      {cur?.id === s.id && isPlaying ? <IconVolume size={16} className="inline text-accent" /> : (s.track ?? i + 1)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className={`truncate ${cur?.id === s.id ? "text-accent" : ""}`}>{s.title}</div>
                      {s.artist && s.artist !== data.album.artist && <div className="truncate text-xs text-white/50">{s.artist}</div>}
                    </div>
                    <span className="text-sm text-white/40 tabular-nums">{fmt(s.duration)}</span>
                    <Heart client={client} kind="song" item={s} />
                    <SongMenu client={client} songs={() => [s]} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </Enter>
  );
}
