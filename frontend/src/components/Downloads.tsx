import { useMemo, useState } from "react";
import { IconChevronDown, IconDownload, IconPlayerPlayFilled, IconTrash, IconX } from "@tabler/icons-react";
import type { SubsonicClient } from "../api";
import { cancelAllDownloads, cancelDownload, jobs, removeDownloads, useDownloadedFor, type DownloadedSong } from "../downloads";
import { playQueue } from "../player";
import { Enter } from "../motion";
import { toast } from "../toast";
import { fmt } from "../format";
import { Cover } from "./Cover";

const fmtSize = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n >= 1e6 ? `${Math.round(n / 1e6)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

interface Group { key: string; album: string; artist: string; coverArt?: string; items: DownloadedSong[] }

const btn = "p-2 rounded-full text-white/60 hover:text-white hover:bg-white/10";

/** ダウンロード済みの曲の一覧と、進行中のダウンロード。アルバムごとにまとめ、再生・削除ができる */
export function Downloads({ client }: { client: SubsonicClient }) {
  const list = useDownloadedFor(client.serverId);
  const groups = useMemo(() => {
    const m = new Map<string, Group>();
    for (const e of list) {
      // ジャケット ID は曲ごとに違うので、キーに使わない
      const key = e.song.albumId ?? `${e.song.album}\u0000${e.song.artist}`;
      let g = m.get(key);
      if (!g) m.set(key, (g = { key, album: e.song.album, artist: e.song.artist, coverArt: e.song.coverArt, items: [] }));
      g.items.push(e);
    }
    return [...m.values()];
  }, [list]);
  const total = list.reduce((n, e) => n + e.size, 0);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null); // 2 回押して削除する対象
  const confirm = (id: string, run: () => void) => {
    if (confirming !== id) { setConfirming(id); setTimeout(() => setConfirming((c) => (c === id ? null : c)), 3000); return; }
    setConfirming(null);
    run();
  };
  const remove = async (items: DownloadedSong[]) => { await removeDownloads(items); toast(`${items.length} 曲のダウンロードを削除しました`); };
  const mine = jobs.use().filter((j) => j.serverId === client.serverId);

  return (
    <Enter o={{ y: 10 }}>
      <div className="flex items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold">ダウンロード</h1>
          <p className="text-sm text-white/50 mt-1">{list.length} 曲 · {fmtSize(total)}</p>
        </div>
        {list.length > 0 && (
          <button className={`rounded-lg px-4 py-2 text-sm ${confirming === "all" ? "bg-accent" : "bg-white/10 hover:bg-white/15"}`} onClick={() => confirm("all", () => void remove(list))}>
            {confirming === "all" ? "もう一度押すと削除" : "すべて削除"}
          </button>
        )}
      </div>

      {mine.length > 0 && (
        <section className="mb-8">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xl font-semibold">ダウンロード中</h2>
            <button className="text-sm text-white/60 hover:text-white" onClick={cancelAllDownloads}>すべて中止</button>
          </div>
          <ul className="rounded-xl bg-white/[0.04] divide-y divide-white/5">
            {mine.map((j) => (
              <li key={j.key} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="text-sm truncate">{j.song.title}</div>
                  <div className="mt-1.5 h-1 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full bg-white/80 transition-[width] duration-150" style={{ width: j.total > 0 ? `${Math.min(100, (j.received / j.total) * 100)}%` : "0%" }} />
                  </div>
                </div>
                <span className="w-16 text-right text-xs text-white/50 tabular-nums">
                  {j.status === "queued" ? "待機中" : j.total > 0 ? `${Math.floor((j.received / j.total) * 100)}%` : "…"}
                </span>
                <button className="p-1 rounded-full text-white/50 hover:text-white" title="中止" onClick={() => cancelDownload(j.key)}><IconX size={16} /></button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {groups.length > 0 ? (
        <ul className="space-y-2">
          {groups.map((g) => (
            <li key={g.key} className="rounded-xl bg-white/[0.04]">
              <div className="flex items-center gap-4 p-3">
                <div className="w-16 shrink-0"><Cover src={client.coverUrl(g.coverArt, 120)} /></div>
                <button className="min-w-0 flex-1 text-left" onClick={() => setOpenKey(openKey === g.key ? null : g.key)}>
                  <div className="font-medium truncate">{g.album}</div>
                  <div className="text-sm text-white/50 truncate">{g.artist}</div>
                  <div className="text-xs text-white/40 mt-0.5">{g.items.length} 曲 · {fmtSize(g.items.reduce((n, e) => n + e.size, 0))}</div>
                </button>
                <button className={btn} title="再生" onClick={() => playQueue(client, g.items.map((e) => e.song), 0)}><IconPlayerPlayFilled size={20} /></button>
                <button
                  className={`${btn} ${confirming === g.key ? "text-accent" : ""}`}
                  title={confirming === g.key ? "もう一度押すとこのアルバムを削除" : "このアルバムを削除"}
                  onClick={() => confirm(g.key, () => void remove(g.items))}
                >
                  <IconTrash size={18} />
                </button>
                <button className={`${btn} transition-transform ${openKey === g.key ? "rotate-180" : ""}`} title="曲を表示" onClick={() => setOpenKey(openKey === g.key ? null : g.key)}>
                  <IconChevronDown size={18} />
                </button>
              </div>
              {openKey === g.key && (
                <ul className="border-t border-white/5 px-2 py-1">
                  {g.items.map((e, i) => (
                    <li key={e.key} className="group flex items-center gap-3 rounded-md px-3 py-2 hover:bg-white/10 cursor-pointer" onClick={() => playQueue(client, g.items.map((x) => x.song), i)}>
                      <span className="w-6 text-right text-sm text-white/40 tabular-nums">{e.song.track ?? i + 1}</span>
                      <span className="min-w-0 flex-1 truncate">{e.song.title}</span>
                      <span className="text-xs text-white/40 tabular-nums">{fmtSize(e.size)}</span>
                      <span className="w-10 text-right text-sm text-white/40 tabular-nums">{fmt(e.song.duration)}</span>
                      <button className="p-1 rounded-full text-white/40 hover:text-white" title="削除" onClick={(ev) => { ev.stopPropagation(); void remove([e]); }}>
                        <IconTrash size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      ) : !mine.length && (
        <div className="flex flex-col items-center gap-3 mt-24 text-white/40 text-center">
          <IconDownload size={48} />
          <p>ダウンロードした曲はまだありません。<br />曲やアルバムの「…」メニュー、または右クリックから「ダウンロード」を選ぶと、ここに追加されます。</p>
        </div>
      )}
    </Enter>
  );
}
