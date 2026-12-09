import { IconPlaylist, IconPlus, IconLoader2 } from "@tabler/icons-react";
import type { Playlist, SubsonicClient } from "../api";
import { Enter } from "../motion";
import { firstShow } from "../firstShow";
import { openCreateDialog } from "../store";
import { PlaylistCard } from "./PlaylistCard";

export function PlaylistList({ client, playlists, loading, onOpen }: { client: SubsonicClient; playlists: Playlist[] | undefined; loading: boolean; onOpen: (id: string) => void }) {
  return (
    <div>
      <Enter o={firstShow("playlists:title") ? { y: 10 } : false} className="flex items-center justify-between gap-4 mb-6">
        <h1 className="text-3xl font-bold">プレイリスト</h1>
        <button className="flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/15 px-4 py-2 text-sm font-medium whitespace-nowrap" onClick={() => openCreateDialog()}>
          <IconPlus size={16} className="text-accent" />新規プレイリスト
        </button>
      </Enter>
      {loading && !playlists && <div className="flex items-center gap-2 text-white/50"><IconLoader2 size={18} className="animate-spin" />読み込み中…</div>}
      {!loading && !playlists?.length && (
        <div className="flex flex-col items-center gap-3 mt-24 text-white/40">
          <IconPlaylist size={48} />
          <p>プレイリストはまだありません</p>
        </div>
      )}
      <div className="card-grid">
        {playlists?.map((p, i) => <PlaylistCard key={p.id} client={client} playlist={p} i={i} onOpen={onOpen} />)}
      </div>
    </div>
  );
}
