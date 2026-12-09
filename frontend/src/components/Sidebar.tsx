import { IconDisc, IconMicrophone2, IconSearch, IconPlaylist, IconPlus, IconHeart, IconSettings, IconRefresh, IconDownload, IconPlugConnected } from "@tabler/icons-react";
import type { Playlist, SubsonicClient } from "../api";
import { Enter } from "../motion";
import { reloadLibrary, openCreateDialog } from "../store";
import { openContextMenu } from "../contextMenu";
import { downloadsSupported } from "../downloads";
import { ServerSwitcher } from "./ServerSwitcher";
import type { Tab } from "./libraryTypes";

const item = (active: boolean, compact = false) =>
  `flex items-center w-full rounded-lg text-left text-[15px] ${compact ? "justify-center py-2" : "gap-3 px-3 py-1.5"} ${active ? "bg-white/10 text-white" : "text-white/80 hover:bg-white/5"}`;
const icon = (on: boolean) => (on ? "text-accent" : "text-accent/90");

/** サイドバーの中身。compact=true はアイコンのみ(中サイズ画面のレール) */
export function Sidebar({ client, compact, offline, tab, activePlaylist, playlists, playlistsLoading, reloading, onTab, onPlaylist, onReconnect }: {
  client: SubsonicClient;
  compact: boolean;
  offline?: boolean;
  tab: Tab;
  activePlaylist: string | null;
  playlists: Playlist[] | undefined;
  playlistsLoading: boolean;
  reloading: boolean;
  onTab: (t: Tab) => void;
  onPlaylist: (id: string) => void;
  onReconnect: () => void;
}) {
  const isTab = (t: Tab) => tab === t && !activePlaylist;
  const playlistMenu = (e: React.MouseEvent, p: Playlist) => {
    e.preventDefault();
    e.stopPropagation();
    openContextMenu({ x: e.clientX, y: e.clientY, client, songs: async () => (await client.getPlaylist(p.id)).songs });
  };
  const nav = (t: Tab, title: string, Icon: typeof IconDisc) => (
    <button className={item(isTab(t), compact)} title={title} onClick={() => onTab(t)}>
      <Icon size={20} className={icon(isTab(t))} />{!compact && title}
    </button>
  );

  return (
    <>
      <ServerSwitcher compact={compact} />
      {offline ? (
        <button className={`${item(false, compact)} mb-3 bg-white/10`} title="オフラインです。押すと接続をやり直します" onClick={onReconnect}>
          <IconPlugConnected size={18} className="text-accent" />
          {!compact && <span className="text-white/70">オフライン · 再接続</span>}
        </button>
      ) : (
        <>
          <button className={`${item(isTab("search"), compact)} mb-4 bg-white/10`} title="検索" onClick={() => onTab("search")}>
            <IconSearch size={18} className="text-white/50" />
            {!compact && <span className="text-white/50">検索</span>}
          </button>
          {!compact && (
            <div className="flex items-center justify-between px-3 pb-1 text-xs font-semibold text-white/40">
              <span>ライブラリ</span>
              <button className="p-0.5 rounded hover:text-white" title="ライブラリを再読み込み" onClick={reloadLibrary}>
                <IconRefresh size={15} className={reloading ? "animate-spin" : ""} />
              </button>
            </div>
          )}
        </>
      )}
      <nav className="space-y-0.5">
        {!offline && (
          <>
            {nav("albums", "アルバム", IconDisc)}
            {nav("artists", "アーティスト", IconMicrophone2)}
            {nav("playlists", "プレイリスト", IconPlaylist)}
            {nav("favorites", "お気に入り", IconHeart)}
          </>
        )}
        {downloadsSupported && nav("downloads", "ダウンロード", IconDownload)}
        {compact && !offline && (
          <button className={item(false, true)} title="ライブラリを再読み込み" onClick={reloadLibrary}>
            <IconRefresh size={20} className={`text-white/50 ${reloading ? "animate-spin" : ""}`} />
          </button>
        )}
      </nav>

      {offline ? (
        <div className="flex-1" />
      ) : (
        <>
          {!compact ? (
            <div className="flex items-center justify-between px-3 pt-5 pb-1 text-xs font-semibold text-white/40">
              <span>マイプレイリスト</span>
              <button className="p-0.5 rounded hover:text-white" title="新規プレイリスト" onClick={() => openCreateDialog()}><IconPlus size={16} /></button>
            </div>
          ) : (
            <div className="my-3 border-t border-white/10" />
          )}
          <div className="flex-1 min-h-0 overflow-y-scroll space-y-0.5">
            {playlists?.map((p) => (
              <Enter
                key={p.id}
                as="button"
                o={{ y: 6, duration: 220 }}
                className={item(activePlaylist === p.id, compact)}
                title={p.name}
                onClick={() => onPlaylist(p.id)}
                onContextMenu={(e: React.MouseEvent) => playlistMenu(e, p)}
              >
                <IconPlaylist size={20} className={icon(activePlaylist === p.id)} />
                {!compact && <span className="truncate">{p.name}</span>}
              </Enter>
            ))}
            {!compact && !playlistsLoading && !playlists?.length && <div className="px-3 py-1 text-xs text-white/30">なし</div>}
          </div>
        </>
      )}

      <button className={`${item(isTab("settings"), compact)} mt-2`} title="設定" onClick={() => onTab("settings")}>
        <IconSettings size={20} className={icon(isTab("settings"))} />
        {!compact && "設定"}
      </button>
    </>
  );
}
