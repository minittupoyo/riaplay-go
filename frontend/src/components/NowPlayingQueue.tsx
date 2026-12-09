import { useEffect, useRef } from "react";
import { IconX, IconTrash, IconVolume } from "@tabler/icons-react";
import type { SubsonicClient } from "../api";
import { queue, index, playing, jumpTo, removeFromQueue, clearQueue, moveInQueue } from "../player";
import { fmt } from "../format";
import { uniqueKeys, useReorder } from "../reorder";

/** 再生中画面用のキュー。曲が変わると現在の曲までスクロールする */
export function NowPlayingQueue({ client }: { client: SubsonicClient }) {
  const q = queue.use();
  const idx = index.use();
  const isPlaying = playing.use();
  const { bind, indicator, list } = useReorder(moveInQueue);
  const keys = uniqueKeys(q);
  const scroller = useRef<HTMLDivElement>(null);
  const firstReveal = useRef(true);

  // 曲が変わったときはなめらかに、一覧が現れた直後は一気に、現在の曲へ合わせる
  useEffect(() => {
    const sc = scroller.current;
    const el = list.current?.children[idx] as HTMLElement | undefined;
    if (!sc || !el) return;
    const sr = sc.getBoundingClientRect(), er = el.getBoundingClientRect();
    sc.scrollTo({ top: sc.scrollTop + (er.top - sr.top) - sc.clientHeight / 3, behavior: firstReveal.current ? "auto" : "smooth" });
    firstReveal.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.length && idx]);

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="flex items-center justify-between px-3 pb-3">
        <h2 className="text-2xl font-bold">キュー</h2>
        {q.length > 0 && <button className="p-2 rounded-full text-white/60 hover:text-white hover:bg-white/10" title="キューを空にする" onClick={clearQueue}><IconTrash size={20} /></button>}
      </div>
      <div ref={scroller} className="fade-y flex-1 min-h-0 overflow-y-scroll px-1">
        {q.length ? (
          <ul ref={list}>
            {q.map((s, i) => (
              <li
                key={keys[i]}
                className={`group flex items-center gap-4 rounded-xl px-3 py-2 cursor-pointer hover:bg-white/10 border-y-2 border-transparent ${i === idx ? "bg-white/25" : ""}`}
                {...bind(i)}
                style={indicator(i)}
                onClick={() => jumpTo(i)}
              >
                <div className="relative size-14 shrink-0">
                  {s.coverArt ? <img src={client.coverUrl(s.coverArt, 120)} loading="lazy" className="size-14 rounded-lg object-cover" alt="" /> : <div className="size-14 rounded-lg bg-white/10" />}
                  {i === idx && isPlaying && <div className="absolute inset-0 rounded-lg bg-black/50 flex items-center justify-center"><IconVolume size={20} className="text-white" /></div>}
                </div>
                <div className="min-w-0 flex-1">
                  <div className={`text-lg truncate ${i === idx ? "font-extrabold text-white" : "font-medium text-white/80"}`}>{s.title}</div>
                  <div className="text-sm text-white/55 truncate">{s.artist}</div>
                </div>
                <span className="text-sm text-white/40 tabular-nums group-hover:hidden">{fmt(s.duration)}</span>
                <button className="hidden group-hover:block p-1.5 rounded-full text-white/60 hover:text-white" title="キューから削除" onClick={(e) => { e.stopPropagation(); removeFromQueue(i); }}>
                  <IconX size={18} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-3 text-white/40">キューは空です</p>
        )}
        <div className="h-[30vh]" />
      </div>
    </div>
  );
}
