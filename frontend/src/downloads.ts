// オフライン再生用のダウンロード。ファイルは Go 側(DownloadService)、一覧は IndexedDB に持つ
import { useMemo } from "react";
import { Events } from "@wailsio/runtime";
import { DownloadService } from "../bindings/riaplay";
import { signal } from "./reactive";
import type { Song, SubsonicClient } from "./api";
import { openStore } from "./idb";
import { toast } from "./toast";

export const downloadsSupported = true;

export interface DownloadedSong {
  key: string; // `${serverId}:${songId}`
  serverId: string;
  song: Song;
  path: string;
  /** アプリ内で配信される URL(再生・表示用) */
  url: string;
  coverPath?: string;
  coverUrl?: string;
  size: number;
  at: number;
}

const keyOf = (serverId: string, songId: string) => `${serverId}:${songId}`;
const db = openStore("riaplay-downloads", "songs");

const entries = signal<Record<string, DownloadedSong>>({});
const setEntries = entries.set;
/** 保存済みの一覧を読み込み終えたら解決する */
export const downloadsReady: Promise<void> = db.all<DownloadedSong>().then((list) => { setEntries(Object.fromEntries(list.map((e) => [e.key, e]))); });

/** そのサーバーの保存済みの曲（アルバム名、ディスク、トラックの順） */
export const useDownloadedFor = (serverId: string | undefined) => {
  const all = entries.use();
  return useMemo(() => Object.values(all)
    .filter((e) => e.serverId === serverId)
    .sort((a, b) => a.song.album.localeCompare(b.song.album) || (a.song.discNumber ?? 1) - (b.song.discNumber ?? 1) || (a.song.track ?? 0) - (b.song.track ?? 0)), [all, serverId]);
};

/** ダウンロード済みの曲の再生用 URL */
export const downloadedUrl = (serverId: string, songId: string) => entries()[keyOf(serverId, songId)]?.url;
export const hasDownloads = (serverId: string | undefined) => Object.values(entries()).some((e) => e.serverId === serverId);

// ジャケット: 保存済みの曲のものはローカルから表示する（サーバーに繋がらなくても出る）
const coverMemo = new WeakMap<object, Map<string, { path: string; url: string }>>();
const covers = () => {
  const cur = entries();
  let m = coverMemo.get(cur);
  if (!m) {
    m = new Map();
    for (const e of Object.values(cur)) if (e.coverPath && e.coverUrl && e.song.coverArt) m.set(`${e.serverId}:${e.song.coverArt}`, { path: e.coverPath, url: e.coverUrl });
    coverMemo.set(cur, m);
  }
  return m;
};
export const localCoverUrl = (serverId: string | undefined, coverId: string): string | undefined =>
  serverId ? covers().get(`${serverId}:${coverId}`)?.url : undefined;

// ---- ダウンロードの実行（2 曲まで同時） ----
export interface Job {
  key: string;
  serverId: string;
  song: Song;
  client: SubsonicClient;
  status: "queued" | "active";
  received: number;
  total: number;
}
const jobs = signal<Job[]>([]);
const setJobs = jobs.set;
export { jobs };
const patchJob = (key: string, patch: Partial<Job>) => setJobs((l) => l.map((j) => (j.key === key ? { ...j, ...patch } : j)));

const MAX_PARALLEL = 2;
let batch = { done: 0, failed: 0 };

Events.On("download-progress", (e: { data: { id: string; received: number; total: number } }) => {
  patchJob(e.data.id, { received: e.data.received, total: e.data.total });
});

// ジャケット ID は曲ごとに違うが画像はアルバムで同じ。アルバム単位で 1 回だけ取得して共有する
type Cover = { path: string; url: string };
const coverInflight = new Map<string, Promise<Cover | undefined>>();
const albumCovers = () => {
  const m = new Map<string, Cover>(); // `${serverId}:${albumId}` → 保存済みのジャケット
  for (const e of Object.values(entries())) if (e.coverPath && e.coverUrl && e.song.albumId) m.set(`${e.serverId}:${e.song.albumId}`, { path: e.coverPath, url: e.coverUrl });
  return m;
};
function fetchCover(client: SubsonicClient, serverId: string, song: Song): Promise<Cover | undefined> {
  const coverId = song.coverArt!;
  const k = `${serverId}:${song.albumId ?? coverId}`;
  const have = (song.albumId && albumCovers().get(k)) || covers().get(`${serverId}:${coverId}`);
  if (have) return Promise.resolve(have);
  let p = coverInflight.get(k);
  if (!p) {
    p = DownloadService.Download(`${k}#cover`, client.coverDownloadUrl(coverId), serverId, `cover-${song.albumId ?? coverId}`)
      .then((r) => ({ path: r.path, url: r.url }))
      .catch(() => undefined) // ジャケットが取れなくても、曲の保存は成功させる
      .finally(() => coverInflight.delete(k));
    coverInflight.set(k, p);
  }
  return p;
}

async function run(job: Job) {
  const r = await DownloadService.Download(job.key, job.client.downloadUrl(job.song.id), job.serverId, job.song.id);
  const cover = job.song.coverArt ? await fetchCover(job.client, job.serverId, job.song) : undefined;
  const entry: DownloadedSong = { key: job.key, serverId: job.serverId, song: job.song, path: r.path, url: r.url, coverPath: cover?.path, coverUrl: cover?.url, size: r.size, at: Date.now() };
  // 記録に失敗すると、再起動後に「保存した曲なし」になる。黙って進めず、失敗として扱ってファイルも消す
  if ((await db.put(job.key, entry)) === undefined) {
    await DownloadService.Delete(r.path).catch(() => {});
    throw new Error("保存の記録に失敗しました");
  }
  setEntries((cur) => ({ ...cur, [job.key]: entry }));
}

async function start(job: Job) {
  patchJob(job.key, { status: "active" });
  try {
    await run(job);
    batch.done++;
  } catch (e) {
    if (!String(e).includes("cancelled")) {
      batch.failed++;
      toast(`ダウンロードに失敗しました: ${job.song.title}(${String(e)})`, "error", 5000);
    }
  } finally {
    setJobs((js) => js.filter((j) => j.key !== job.key));
    pump();
  }
}

function pump() {
  let active = jobs().filter((j) => j.status === "active").length;
  for (const j of jobs()) {
    if (active >= MAX_PARALLEL) break;
    if (j.status === "queued") {
      active++;
      void start(j);
    }
  }
  if (!jobs().length && (batch.done || batch.failed)) {
    if (batch.done) toast(`${batch.done} 曲をダウンロードしました`);
    batch = { done: 0, failed: 0 };
  }
}

/** 曲をダウンロードの待ち行列に入れる。保存済み・待機中の曲は飛ばす */
export function enqueueDownloads(client: SubsonicClient, songs: Song[]): { added: number; skipped: number } {
  const serverId = client.serverId;
  if (!serverId) return { added: 0, skipped: songs.length };
  let added = 0;
  for (const song of songs) {
    const key = keyOf(serverId, song.id);
    if (entries()[key] || jobs().some((j) => j.key === key)) continue;
    setJobs((js) => [...js, { key, serverId, song, client, status: "queued", received: 0, total: 0 }]);
    added++;
  }
  pump();
  return { added, skipped: songs.length - added };
}

export function cancelDownload(key: string) {
  const j = jobs().find((x) => x.key === key);
  if (!j) return;
  if (j.status === "active") void DownloadService.Cancel(key); // 中止すると run が "cancelled" で失敗し、start が後始末する
  else setJobs((js) => js.filter((x) => x.key !== key));
}
export const cancelAllDownloads = () => jobs().forEach((j) => cancelDownload(j.key));

/** 保存した曲を消す。ジャケットは、使う曲がなくなったときだけ消す */
export async function removeDownloads(list: DownloadedSong[]) {
  const gone = new Set(list.map((e) => e.key));
  for (const e of list) {
    await DownloadService.Delete(e.path).catch(() => {});
    await db.del(e.key);
  }
  setEntries((cur) => Object.fromEntries(Object.entries(cur).filter(([k]) => !gone.has(k))));
  const used = new Set(Object.values(entries()).map((e) => e.coverPath));
  for (const p of new Set(list.map((e) => e.coverPath))) {
    if (p && !used.has(p)) await DownloadService.Delete(p).catch(() => {});
  }
}
