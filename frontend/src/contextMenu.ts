import { signal } from "./reactive";
import type { Song, SubsonicClient } from "./api";

/** 右クリックメニューの内容と位置(ウィンドウ座標) */
export interface ContextMenuSpec {
  x: number;
  y: number;
  client: SubsonicClient;
  songs: () => Song[] | Promise<Song[]>;
  onRemove?: { label: string; run: () => void };
}

export const contextMenu = signal<ContextMenuSpec | null>(null);
export const openContextMenu = (spec: ContextMenuSpec) => contextMenu.set(spec);
export const closeContextMenu = () => contextMenu.set(null);
