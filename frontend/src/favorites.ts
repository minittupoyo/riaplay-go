import { signal } from "./reactive";
import type { Album, Artist, Song, SubsonicClient } from "./api";

export type FavKind = "song" | "album" | "artist";
type Item = Song | Album | Artist;

const songs = signal<Song[]>([]);
const albums = signal<Album[]>([]);
const artists = signal<Artist[]>([]);
const setSongs = songs.set, setAlbums = albums.set, setArtists = artists.set;
export { songs as favSongs, albums as favAlbums, artists as favArtists };

const sets = { song: songs, album: albums, artist: artists };
const idSets = new WeakMap<object[], Set<string>>();
const idsOf = (list: { id: string }[]) => {
  let s = idSets.get(list);
  if (!s) idSets.set(list, (s = new Set(list.map((x) => x.id))));
  return s;
};

export const isFav = (kind: FavKind, id: string) => idsOf(sets[kind]()).has(id);
/** コンポーネント用(お気に入りが変わると再描画される) */
export const useIsFav = (kind: FavKind, id: string) => idsOf(sets[kind].use()).has(id);

export function clearFavorites() {
  setSongs([]);
  setAlbums([]);
  setArtists([]);
}

export async function loadFavorites(c: SubsonicClient) {
  const s = await c.getStarred();
  setSongs(s.songs);
  setAlbums(s.albums);
  setArtists(s.artists);
}

/** 楽観的に切り替え、失敗したらサーバーの状態に戻す */
export async function toggleFav(c: SubsonicClient, kind: FavKind, item: Item) {
  const on = !isFav(kind, item.id);
  const apply = <T extends { id: string }>(set: (f: (l: T[]) => T[]) => void) =>
    set((l) => (on ? [item as unknown as T, ...l.filter((x) => x.id !== item.id)] : l.filter((x) => x.id !== item.id)));
  if (kind === "song") apply<Song>(setSongs);
  else if (kind === "album") apply<Album>(setAlbums);
  else apply<Artist>(setArtists);
  try {
    await c.setStar(kind, item.id, on);
  } catch {
    loadFavorites(c).catch(() => {});
  }
}
