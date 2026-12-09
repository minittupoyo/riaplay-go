import { useState } from "react";
import { IconChevronLeft, IconPlayerPlayFilled, IconArrowsShuffle, IconLoader2, IconVolume, IconTrash, IconPlaylist, IconPencil } from "@tabler/icons-react";
import type { SubsonicClient } from "../api";
import { playQueue, playing, toggleShuffle, shuffle, useCurrent } from "../player";
import { bumpPlaylists, playlistVersion } from "../store";
import { fmt } from "../format";
import { useResource } from "../reactive";
import { uniqueKeys, useReorder } from "../reorder";
import { Enter } from "../motion";
import { SongMenu } from "./SongMenu";
import { Heart } from "./Heart";

type PlaylistData = Awaited<ReturnType<SubsonicClient["getPlaylist"]>>;

export function PlaylistDetail({ client, id, onBack }: { client: SubsonicClient; id: string; onBack: () => void }) {
  const version = playlistVersion.use();
  const { data, loading, error, refetch, mutate } = useResource<readonly [string, number], PlaylistData>(
    [id, version] as const,
    ([id]) => client.getPlaylist(id),
  );
  const cur = useCurrent();
  const isPlaying = playing.use();
  const shuf = shuffle.use();
  const [confirming, setConfirming] = useState(false);
  const [editing, setEditing] = useState(false);

  const remove = async () => {
    if (!confirming) { setConfirming(true); setTimeout(() => setConfirming(false), 3000); return; }
    await client.deletePlaylist(id);
    bumpPlaylists();
    onBack();
  };
  const rename = async (name: string) => {
    setEditing(false);
    name = name.trim();
    if (!name || name === data?.playlist.name) return;
    await client.updatePlaylist(id, { name });
    bumpPlaylists();
  };
  const { bind, indicator, list } = useReorder(async (from, to) => {
    if (!data) return;
    const songs = [...data.songs];
    const [x] = songs.splice(from, 1);
    songs.splice(to, 0, x);
    mutate({ ...data, songs }); // 先に画面へ反映
    try {
      await client.setPlaylistSongs(id, songs.map((s) => s.id));
    } finally {
      void refetch();
    }
  });
  const removeSong = async (index: number) => {
    await client.updatePlaylist(id, { removeIndexes: [index] });
    bumpPlaylists();
    void refetch();
  };
  const shufflePlay = () => {
    const songs = data!.songs;
    if (!shuffle()) toggleShuffle();
    playQueue(client, songs, Math.floor(Math.random() * songs.length));
  };
  const keys = uniqueKeys(data?.songs ?? []);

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
            <div className="size-44 @xl:size-60 shrink-0 rounded-xl bg-white/5 shadow-2xl shadow-black/60 overflow-hidden flex items-center justify-center">
              {data.playlist.coverArt ? <img src={client.coverUrl(data.playlist.coverArt, 400)} className="w-full h-full object-cover" alt="" /> : <IconPlaylist size={64} className="text-white/20" />}
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              {!editing ? (
                <div className="group/title flex items-center gap-2 min-w-0">
                  <h1 className="text-3xl font-bold truncate">{data.playlist.name}</h1>
                  <button className="p-1 rounded-full text-white/40 hover:text-white opacity-0 group-hover/title:opacity-100" title="名前を変更" onClick={() => setEditing(true)}>
                    <IconPencil size={18} />
                  </button>
                </div>
              ) : (
                <input
                  autoFocus
                  className="text-3xl font-bold bg-white/10 rounded-lg px-2 py-0.5 outline-none focus:ring-2 focus:ring-accent/70 w-full select-text"
                  defaultValue={data.playlist.name}
                  onBlur={(e) => void rename(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                    else if (e.key === "Escape") setEditing(false);
                  }}
                />
              )}
              <div className="text-sm text-white/50 uppercase tracking-wide">プレイリスト · {data.songs.length} 曲</div>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  className="flex items-center gap-2 whitespace-nowrap rounded-lg bg-accent hover:brightness-110 px-6 py-2 font-medium disabled:opacity-50"
                  disabled={!data.songs.length}
                  onClick={() => playQueue(client, data.songs, 0)}
                >
                  <IconPlayerPlayFilled size={18} />再生
                </button>
                <button
                  className={`flex items-center gap-2 whitespace-nowrap rounded-lg bg-white/10 hover:bg-white/15 px-6 py-2 font-medium disabled:opacity-50 ${shuf ? "text-accent" : ""}`}
                  disabled={!data.songs.length}
                  onClick={shufflePlay}
                >
                  <IconArrowsShuffle size={18} />シャッフル
                </button>
                <button className={`flex items-center gap-2 rounded-lg px-4 py-2 font-medium ${confirming ? "bg-accent" : "bg-white/10 hover:bg-white/15 text-white/70"}`} onClick={() => void remove()}>
                  <IconTrash size={18} />{confirming ? "もう一度押して削除" : "削除"}
                </button>
                <SongMenu client={client} songs={() => data.songs} triggerClass="flex items-center rounded-lg bg-white/10 hover:bg-white/15 px-3 py-2.5 h-full" />
              </div>
            </div>
          </div>
          {data.songs.length ? (
            <ul ref={list}>
              {data.songs.map((s, i) => (
                <li
                  key={keys[i]}
                  className="group flex items-center gap-4 rounded-md px-3 py-2.5 border-y-2 border-transparent odd:bg-white/[0.04] hover:bg-white/10 cursor-pointer"
                  {...bind(i)}
                  style={indicator(i)}
                  onClick={() => playQueue(client, data.songs, i)}
                >
                  <span className="w-6 text-right text-white/40 text-sm tabular-nums">
                    {cur?.id === s.id && isPlaying ? <IconVolume size={16} className="inline text-accent" /> : i + 1}
                  </span>
                  <span className={`flex-1 min-w-0 truncate ${cur?.id === s.id ? "text-accent" : ""}`}>{s.title}</span>
                  <span className="hidden @2xl:block w-40 truncate text-sm text-white/40">{s.artist}</span>
                  <span className="text-sm text-white/40 tabular-nums">{fmt(s.duration)}</span>
                  <Heart client={client} kind="song" item={s} />
                  <SongMenu client={client} songs={() => [s]} removeAction={{ label: "プレイリストから削除", run: () => void removeSong(i) }} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-white/40">曲がありません。曲のメニューから追加できます。</p>
          )}
        </>
      )}
    </Enter>
  );
}
