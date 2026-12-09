import { useEffect, useState } from "react";
import { IconDownload, IconPlayerPlayFilled, IconPlayerTrackNext, IconListDetails, IconPlaylistAdd, IconChevronRight, IconTrash, IconPlus } from "@tabler/icons-react";
import type { Playlist, Song, SubsonicClient } from "../api";
import { enqueue, playNext, playQueue } from "../player";
import { bumpPlaylists, openCreateDialog } from "../store";
import { downloadsSupported, enqueueDownloads } from "../downloads";
import { toast } from "../toast";

const item = "flex items-center gap-2.5 w-full rounded-md px-3 py-1.5 text-left text-sm hover:bg-white/10";

/** メニューの中身(「…」ボタンのメニューと右クリックメニューで共通) */
export function SongMenuPanel({ client, songs, removeAction, close, play }: {
  client: SubsonicClient;
  songs: () => Song[] | Promise<Song[]>;
  removeAction?: { label: string; run: () => void };
  close: () => void;
  play?: boolean;
}) {
  const [sub, setSub] = useState(false);
  const [pls, setPls] = useState<Playlist[]>([]);
  useEffect(() => { void client.getPlaylists().catch(() => []).then(setPls); }, [client]);

  const act = (fn: (songs: Song[]) => void | Promise<void>) => {
    Promise.resolve(songs()).then(fn).finally(close);
  };
  const download = (list: Song[]) => {
    const r = enqueueDownloads(client, list);
    toast(r.added ? `${r.added} 曲のダウンロードを始めました` : "すべてダウンロード済みです");
  };
  const addTo = (id: string) => act(async (list) => {
    await client.updatePlaylist(id, { add: list.map((s) => s.id) });
    bumpPlaylists();
  });
  const createWith = () => { close(); openCreateDialog(songs); };

  return (
    <>
      {play && (
        <button className={item} onClick={(e) => { e.stopPropagation(); act((s) => { if (s.length) playQueue(client, s, 0); }); }}>
          <IconPlayerPlayFilled size={16} className="text-accent" />再生
        </button>
      )}
      <button className={item} onClick={(e) => { e.stopPropagation(); act((s) => playNext(client, s)); }}>
        <IconPlayerTrackNext size={16} className="text-accent" />次に再生
      </button>
      <button className={item} onClick={(e) => { e.stopPropagation(); act((s) => enqueue(client, s)); }}>
        <IconListDetails size={16} className="text-accent" />キューに追加
      </button>
      {downloadsSupported && (
        <button className={item} onClick={(e) => { e.stopPropagation(); act(download); }}>
          <IconDownload size={16} className="text-accent" />ダウンロード
        </button>
      )}
      <button className={item} onClick={(e) => { e.stopPropagation(); setSub(!sub); }}>
        <IconPlaylistAdd size={16} className="text-accent" />プレイリストに追加
        <IconChevronRight size={14} className="ml-auto text-white/40" />
      </button>
      {sub && (
        <div className="border-t border-white/10 mt-1 pt-1">
          <button className={`${item} pl-6 text-accent`} onClick={(e) => { e.stopPropagation(); createWith(); }}>
            <IconPlus size={14} />新規プレイリスト…
          </button>
          <div className="max-h-44 overflow-y-auto">
            {pls.map((p) => (
              <button key={p.id} className={`${item} pl-6`} onClick={(e) => { e.stopPropagation(); addTo(p.id); }}>
                <span className="truncate">{p.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {removeAction && (
        <button className={`${item} border-t border-white/10 mt-1 rounded-t-none text-accent`} onClick={(e) => { e.stopPropagation(); act(removeAction.run); }}>
          <IconTrash size={16} />{removeAction.label}
        </button>
      )}
    </>
  );
}
