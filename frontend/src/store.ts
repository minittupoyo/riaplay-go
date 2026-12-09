import { signal } from "./reactive";
import type { Song } from "./api";

// ウィンドウ幅によるレイアウト区分: wide ≥1024 / medium ≥768 / narrow <768
export type Breakpoint = "wide" | "medium" | "narrow";
const winWidth = signal(window.innerWidth);
window.addEventListener("resize", () => winWidth.set(window.innerWidth));
export const useBp = (): Breakpoint => {
  const w = winWidth.use();
  return w >= 1024 ? "wide" : w >= 768 ? "medium" : "narrow";
};

// プレイリスト一覧の再取得トリガー
export const playlistVersion = signal(0);
export const bumpPlaylists = () => playlistVersion.set((v) => v + 1);

// ライブラリの再読み込み(手動ボタン・定期実行)。値が変わるたびに、一覧などの取得し直しが走る
export const libraryVersion = signal(0);
export const reloadLibrary = () => libraryVersion.set((v) => v + 1);

/**
 * 再読み込み用の取得。内容が前回と同じなら前回の値をそのまま返し、画面を作り直さない
 * (カバー画像のちらつきや、スクロール位置のずれを避ける)。
 * 取得し直しに失敗したときは、前回の値を保つ。初回の失敗はそのまま投げる
 */
export async function refreshed<T>(old: T | undefined, fetch: () => Promise<T>): Promise<T> {
  try {
    const next = await fetch();
    return old !== undefined && JSON.stringify(old) === JSON.stringify(next) ? old : next;
  } catch (e) {
    if (old !== undefined) return old;
    throw e;
  }
}

// 右側パネル(キュー / 歌詞)。どちらか一方だけ開く
export const queueOpen = signal(false);
export const lyricsOpen = signal(false);
export const usePanelOpen = () => queueOpen.use() || lyricsOpen.use();
export const toggleQueue = () => { const o = !queueOpen(); queueOpen.set(o); if (o) lyricsOpen.set(false); };
export const toggleLyrics = () => { const o = !lyricsOpen(); lyricsOpen.set(o); if (o) queueOpen.set(false); };

// ウィンドウいっぱいの再生中画面
export const nowPlayingOpen = signal(false);
export const setNowPlayingOpen = (v: boolean) => nowPlayingOpen.set(v);

// プレイリスト作成ダイアログ。songs を渡すと、作成と同時にその曲を追加する
export interface CreatePlaylistRequest { songs?: () => Song[] | Promise<Song[]> }
export const createDialog = signal<CreatePlaylistRequest | null>(null);
export const openCreateDialog = (songs?: CreatePlaylistRequest["songs"]) => createDialog.set({ songs });
export const closeCreateDialog = () => createDialog.set(null);
