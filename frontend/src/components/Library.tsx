import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { IconMusic, IconMenu2 } from "@tabler/icons-react";
import type { Album, Artist, Playlist, SubsonicClient } from "../api";
import { AlbumDetail } from "./AlbumDetail";
import { ArtistDetail } from "./ArtistDetail";
import { PlaylistDetail } from "./PlaylistDetail";
import { QueuePanel } from "./QueuePanel";
import { LyricsPanel } from "./LyricsPanel";
import { NowPlaying } from "./NowPlaying";
import { Search } from "./Search";
import { PlayerBar } from "./PlayerBar";
import { Favorites } from "./Favorites";
import { PlaylistList } from "./PlaylistList";
import { Settings } from "./Settings";
import { Downloads } from "./Downloads";
import { AlbumCard } from "./AlbumCard";
import { Cover } from "./Cover";
import { CreatePlaylistDialog } from "./CreatePlaylistDialog";
import { Sidebar } from "./Sidebar";
import { ResourceStatus } from "./ResourceStatus";
import type { Tab, View } from "./libraryTypes";
import { loadFavorites } from "../favorites";
import { useCurrent } from "../player";
import { Enter, stagger, usePresence, useSlideIn } from "../motion";
import { firstShow, resetFirstShow } from "../firstShow";
import { playlistVersion, libraryVersion, reloadLibrary, refreshed, queueOpen, lyricsOpen, nowPlayingOpen, useBp } from "../store";
import { useResource } from "../reactive";
import { settings } from "../settings";

const grid = "card-grid";

/** offline: ダウンロード済みの曲だけを使う。onReconnect で接続をやり直す */
export function Library({ client, offline, onReconnect }: { client: SubsonicClient; offline?: boolean; onReconnect?: () => void }) {
  const [tab, setTab] = useState<Tab>(offline ? "downloads" : "albums");
  const [query, setQuery] = useState("");
  const [stack, setStack] = useState<View[]>([]);
  const view = stack[stack.length - 1];
  const bp = useBp();
  const narrow = bp === "narrow";
  const cur = useCurrent();

  // ---- スクロール位置の保存と復元 ----
  // 詳細ページへ進むと一覧は破棄されるため、各階層のスクロール位置を覚えておき、「戻る」で復元する
  const mainEl = useRef<HTMLElement>(null);
  const scrollStack = useRef<number[]>([]); // stack と同じ長さ。stack[i] を開く直前の、1 つ下の階層のスクロール位置
  const restoreRaf = useRef(0);
  const pendingScroll = useRef<{ y: number; retry: boolean } | null>(null);
  /** 戻り先の内容が(再取得などで)十分な高さになるまで、フレームごとに試して復元する */
  const restoreScroll = (y: number) => {
    cancelAnimationFrame(restoreRaf.current);
    let tries = 0;
    const step = () => {
      const el = mainEl.current;
      if (!el) return;
      el.scrollTop = y;
      const enough = el.scrollHeight - el.clientHeight >= y; // これ以上は動けない=高さが足りない
      if ((Math.abs(el.scrollTop - y) < 1 && enough) || ++tries > 90) return;
      restoreRaf.current = requestAnimationFrame(step);
    };
    restoreRaf.current = requestAnimationFrame(step);
  };
  /** 画面を切り替えたあと、描画が済んでから(表示前に)スクロール位置を合わせる */
  const scrollAfterRender = (y: number, retry = false) => {
    cancelAnimationFrame(restoreRaf.current);
    pendingScroll.current = { y, retry };
  };
  useLayoutEffect(() => {
    const p = pendingScroll.current;
    if (!p) return;
    pendingScroll.current = null;
    if (mainEl.current) mainEl.current.scrollTop = p.y;
    if (p.retry) restoreScroll(p.y); // 再取得が必要なページは、高さが足りるまで再試行する
  });

  const [drawer, setDrawer] = useState(false);
  const push = (v: View) => {
    scrollStack.current.push(mainEl.current?.scrollTop ?? 0);
    setStack((s) => [...s, v]);
    scrollAfterRender(0); // 新しいページは先頭から
  };
  const pop = () => {
    const y = scrollStack.current.pop() ?? 0;
    setStack((s) => s.slice(0, -1));
    scrollAfterRender(y, true);
  };
  const switchTab = (t: Tab) => {
    scrollStack.current.length = 0;
    setStack([]);
    setTab(t);
    setDrawer(false);
    scrollAfterRender(0);
  };
  const openPlaylist = (id: string) => {
    const base = scrollStack.current[0] ?? mainEl.current?.scrollTop ?? 0; // 戻ったら元のページの位置へ
    scrollStack.current = [base];
    setStack([{ t: "playlist", id }]);
    setDrawer(false);
    scrollAfterRender(0);
  };
  const openAlbum = (id: string) => push({ t: "album", id });
  const openArtist = (id: string) => push({ t: "artist", id });

  const activePlaylist = view?.t === "playlist" ? view.id : null;

  useEffect(() => {
    resetFirstShow(); // サーバーを切り替えて作り直されたときは、また最初だけアニメーションする
    if (!offline) loadFavorites(client).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const libVersion = libraryVersion.use();
  const plVersion = playlistVersion.use();
  const { data: albums, loading: albumsLoading, error: albumsError } = useResource<number, Album[]>(
    offline ? false : libVersion,
    (_, { value }) => refreshed(value, () => client.getAlbums(0, 80)),
  );
  const { data: artists, loading: artistsLoading, error: artistsError } = useResource<readonly [boolean, number], Artist[]>(
    offline ? false : ([tab === "artists", libVersion] as const),
    ([on], { value }) => (on ? refreshed(value, () => client.getArtists()) : []),
  );
  const { data: playlists, loading: playlistsLoading } = useResource<readonly [number, number], Playlist[]>(
    offline ? false : ([plVersion, libVersion] as const),
    (_, { value }) => refreshed(value, () => client.getPlaylists()),
  );
  // 再読み込み中(手動・定期のどちらも)。ボタンの回転表示に使う
  const reloading = albumsLoading || artistsLoading || playlistsLoading;
  // 再読み込み時は、お気に入りも取得し直す(初回は mount で取得済み)
  const firstLib = useRef(true);
  useEffect(() => {
    if (firstLib.current) { firstLib.current = false; return; }
    if (!offline) loadFavorites(client).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [libVersion]);
  // 定期実行
  const refreshMinutes = settings.use().libraryRefreshMinutes;
  useEffect(() => {
    if (offline || refreshMinutes <= 0) return;
    const t = setInterval(reloadLibrary, refreshMinutes * 60_000);
    return () => clearInterval(t);
  }, [offline, refreshMinutes]);

  // 狭い画面ではサイドバーをドロワーとして重ねて表示する
  const fade = (a: number, b: number, ms: number) => ({ keyframes: [{ opacity: a }, { opacity: b }], options: { duration: ms } });
  const { present: drawerPresent, ref: drawerRef } = usePresence<HTMLDivElement>(drawer, fade(0, 1, 200), fade(1, 0, 180));
  const slideRef = useSlideIn<HTMLElement>();
  // パネル: 幅を開閉アニメーションしつつ、退場完了までアンマウントしない
  const panelAnim = (a: string, b: string, ms: number, o0: number, o1: number) => ({ keyframes: [{ width: a, opacity: o0 }, { width: b, opacity: o1 }], options: { duration: ms } });
  const queueO = queueOpen.use(), lyricsO = lyricsOpen.use(), npO = nowPlayingOpen.use();
  const { present: queuePresent, ref: queueRef } = usePresence<HTMLElement>(queueO, panelAnim("0px", "20rem", 300, 0, 1), panelAnim("20rem", "0px", 260, 1, 0));
  const { present: lyricsPresent, ref: lyricsRef } = usePresence<HTMLElement>(lyricsO, panelAnim("0px", "20rem", 300, 0, 1), panelAnim("20rem", "0px", 260, 1, 0));
  // 再生中画面: ウィンドウ全体に重ねる
  const npAnim = (a: object, b: object, ms: number) => ({ keyframes: [a, b] as Keyframe[], options: { duration: ms } });
  const { present: npPresent, ref: npRef } = usePresence<HTMLElement>(
    npO,
    npAnim({ opacity: 0, transform: "translateY(32px)" }, { opacity: 1, transform: "none" }, 340),
    npAnim({ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(32px)" }, 260),
  );

  const sidebar = (compact: boolean) => (
    <Sidebar
      client={client} compact={compact} offline={offline} tab={tab} activePlaylist={activePlaylist}
      playlists={playlists} playlistsLoading={playlistsLoading} reloading={reloading}
      onTab={switchTab} onPlaylist={openPlaylist} onReconnect={() => onReconnect?.()}
    />
  );

  return (
    <Enter o={{ y: 0, scale: 0.99, duration: 400 }} className="h-full flex flex-col relative">
      {/* 狭い画面: 上部バー + ドロワー */}
      {narrow && (
        <header className="h-12 shrink-0 flex items-center gap-3 px-3 border-b border-white/5">
          <button className="p-1.5 -ml-1 rounded-lg text-white/80 hover:bg-white/10" title="メニュー" onClick={() => setDrawer(true)}><IconMenu2 size={22} /></button>
          <span className="flex items-center gap-2 font-semibold"><IconMusic size={20} className="text-accent" />riaplay</span>
        </header>
      )}
      <div className="flex-1 min-h-0 flex relative">
        {bp === "wide" && <aside className="w-60 shrink-0 bg-white/[0.04] border-r border-white/5 p-3 flex flex-col">{sidebar(false)}</aside>}
        {bp === "medium" && <aside className="w-16 shrink-0 bg-white/[0.04] border-r border-white/5 p-2 flex flex-col">{sidebar(true)}</aside>}

        <main ref={mainEl} className={`@container flex-1 min-w-0 overflow-y-scroll px-4 md:px-8 pt-6 md:pt-8 ${cur ? "pb-32" : "pb-8"}`}>
          {view ? (
            view.t === "album" ? <AlbumDetail key={view.id} client={client} id={view.id} onBack={pop} /> :
            view.t === "artist" ? <ArtistDetail key={view.id} client={client} id={view.id} onBack={pop} onAlbum={openAlbum} /> :
            <PlaylistDetail key={view.id} client={client} id={view.id} onBack={pop} />
          ) : tab === "search" ? (
            <Search client={client} query={query} onQuery={setQuery} onAlbum={openAlbum} onArtist={openArtist} />
          ) : tab === "settings" ? (
            <Settings />
          ) : tab === "downloads" ? (
            <Downloads client={client} />
          ) : tab === "playlists" ? (
            <PlaylistList client={client} playlists={playlists} loading={playlistsLoading} onOpen={(id) => push({ t: "playlist", id })} />
          ) : tab === "favorites" ? (
            <Favorites client={client} onAlbum={openAlbum} onArtist={openArtist} />
          ) : tab === "albums" ? (
            renderAlbums()
          ) : (
            renderArtists()
          )}
        </main>

        {queuePresent && <QueuePanel ref={queueRef} client={client} overlay={narrow} />}
        {lyricsPresent && <LyricsPanel ref={lyricsRef} client={client} overlay={narrow} />}
      </div>
      <PlayerBar client={client} />
      {npPresent && <NowPlaying ref={npRef} client={client} />}
      <CreatePlaylistDialog client={client} onCreated={(p) => p && openPlaylist(p.id)} />

      {narrow && drawerPresent && (
        <div ref={drawerRef} className="fixed inset-0 z-40">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDrawer(false)} />
          <aside ref={slideRef} className="absolute left-0 top-0 bottom-0 w-64 max-w-[85vw] bg-surface border-r border-white/10 shadow-2xl shadow-black/60 p-3 flex flex-col">
            {sidebar(false)}
          </aside>
        </div>
      )}
    </Enter>
  );

  // 一覧の登場アニメーションは、データが届いて最初に描画するときだけ(firstShow は描画のたびに呼んでも、最初の 1 回だけ true)
  function renderAlbums() {
    const animateCards = albums?.length ? firstShow("albums:cards") : false;
    return (
      <>
        <Enter as="h1" o={firstShow("albums:title") ? { y: 10 } : false} className="text-3xl font-bold mb-6">アルバム</Enter>
        <ResourceStatus loading={albumsLoading} hasData={albums !== undefined} error={albumsError} />
        <div className={grid}>
          {albums?.map((a, i) => <AlbumCard key={a.id} i={i} animate={animateCards} client={client} album={a} onOpen={openAlbum} />)}
        </div>
      </>
    );
  }

  function renderArtists() {
    const animateCards = artists?.length ? firstShow("artists:cards") : false;
    return (
      <>
        <Enter as="h1" o={firstShow("artists:title") ? { y: 10 } : false} className="text-3xl font-bold mb-6">アーティスト</Enter>
        <ResourceStatus loading={artistsLoading} hasData={artists !== undefined} error={artistsError} />
        <div className={grid}>
          {artists?.map((a, i) => (
            <Enter key={a.id} o={animateCards ? { delay: stagger(i), y: 14 } : false} className="cursor-pointer" onClick={() => openArtist(a.id)}>
              <Cover src={client.coverUrl(a.coverArt)} round />
              <div className="mt-2 text-[13px] font-medium truncate text-center" title={a.name}>{a.name}</div>
              <div className="text-[13px] text-white/50 text-center">{a.albumCount} アルバム</div>
            </Enter>
          ))}
        </div>
      </>
    );
  }
}
