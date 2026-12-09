import { useEffect, useState } from "react";
import { IconSearch, IconX, IconLoader2 } from "@tabler/icons-react";
import type { SubsonicClient } from "../api";
import { Enter } from "../motion";
import { firstShow } from "../firstShow";
import { fmt } from "../format";
import { useResource } from "../reactive";
import { playQueue, useCurrent } from "../player";
import { AlbumCard } from "./AlbumCard";
import { SongMenu } from "./SongMenu";
import { Heart } from "./Heart";

type SearchResult = Awaited<ReturnType<SubsonicClient["search"]>>;
const heading = "text-xl font-semibold mb-4";

export function Search({ client, query, onQuery, onAlbum, onArtist }: {
  client: SubsonicClient;
  query: string;
  onQuery: (q: string) => void;
  onAlbum: (id: string) => void;
  onArtist: (id: string) => void;
}) {
  // 入力が止まってから検索する(デバウンス)
  const [debounced, setDebounced] = useState(query.trim());
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);
  const { data: res, loading, error } = useResource<string, SearchResult | null>(debounced, (q) => (q ? client.search(q) : null));
  const cur = useCurrent();
  const empty = res && !res.artists.length && !res.albums.length && !res.songs.length;

  return (
    <Enter o={firstShow("search:page") ? { y: 10 } : false}>
      <label className="flex items-center gap-2 rounded-xl bg-white/10 px-3 mb-8 max-w-xl focus-within:ring-2 focus-within:ring-accent/70">
        <IconSearch size={18} className="text-white/40" />
        <input value={query} onChange={(e) => onQuery(e.target.value)} autoFocus className="w-full bg-transparent py-2.5 outline-none placeholder:text-white/40" placeholder="アーティスト・アルバム・曲を検索" />
        {query && <button type="button" onClick={() => onQuery("")}><IconX size={16} className="text-white/40 hover:text-white" /></button>}
      </label>

      {loading && <IconLoader2 className="animate-spin text-white/40" />}
      {error != null && <p className="text-accent">{String(error)}</p>}
      {empty && <p className="text-white/40">「{debounced}」に一致する結果はありません</p>}

      {res && (
        <div className="space-y-8">
          {res.artists.length > 0 && (
            <section>
              <h2 className={heading}>アーティスト</h2>
              <div className="flex flex-wrap gap-2">
                {res.artists.map((a) => <button key={a.id} className="rounded-full bg-white/10 hover:bg-white/15 px-4 py-1.5 text-sm" onClick={() => onArtist(a.id)}>{a.name}</button>)}
              </div>
            </section>
          )}
          {res.albums.length > 0 && (
            <section>
              <h2 className={heading}>アルバム</h2>
              <div className="card-grid">
                {res.albums.map((a) => <AlbumCard key={a.id} client={client} album={a} onOpen={onAlbum} />)}
              </div>
            </section>
          )}
          {res.songs.length > 0 && (
            <section>
              <h2 className={heading}>曲</h2>
              <ul>
                {res.songs.map((s, i) => (
                  <li key={s.id} className="group flex items-center gap-4 rounded px-3 py-2 odd:bg-white/[0.04] hover:bg-white/10 cursor-pointer" onClick={() => playQueue(client, res.songs, i)}>
                    <span className={`flex-1 truncate ${cur?.id === s.id ? "text-accent" : ""}`}>{s.title}</span>
                    <span className="hidden @2xl:block w-48 truncate text-sm text-white/40">{s.artist}</span>
                    <span className="hidden @3xl:block w-48 truncate text-sm text-white/40">{s.album}</span>
                    <span className="text-sm text-white/40 tabular-nums">{fmt(s.duration)}</span>
                    <Heart client={client} kind="song" item={s} />
                    <SongMenu client={client} songs={() => [s]} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </Enter>
  );
}
