import { forwardRef } from "react";
import { IconX, IconTrash, IconVolume } from "@tabler/icons-react";
import type { SubsonicClient } from "../api";
import { queue, index, playing, jumpTo, removeFromQueue, clearQueue, moveInQueue, useCurrent } from "../player";
import { queueOpen } from "../store";
import { fmt } from "../format";
import { uniqueKeys, useReorder } from "../reorder";

export const QueuePanel = forwardRef<HTMLElement, { client: SubsonicClient; overlay?: boolean }>(function QueuePanel({ client, overlay }, ref) {
  const q = queue.use();
  const idx = index.use();
  const isPlaying = playing.use();
  const cur = useCurrent();
  const { bind, indicator, list } = useReorder(moveInQueue);
  const keys = uniqueKeys(q);

  return (
    <aside
      ref={ref}
      className={`w-80 shrink-0 overflow-hidden border-l flex flex-col ${overlay ? "absolute right-0 top-0 z-30 border-white/10 bg-[#262629] shadow-2xl shadow-black/60" : "border-white/5 bg-white/[0.04]"}`}
      style={overlay ? { bottom: cur ? "6.5rem" : "0" } : undefined}
    >
      <div className="w-80 flex-1 min-h-0 flex flex-col">
        <div className="flex items-center justify-between px-4 pt-5 pb-3">
          <h2 className="text-xl font-bold">キュー</h2>
          <div className="flex items-center gap-1">
            {q.length > 0 && <button className="p-1.5 rounded-full text-white/60 hover:text-white hover:bg-white/10" title="キューを空にする" onClick={clearQueue}><IconTrash size={18} /></button>}
            <button className="p-1.5 rounded-full text-white/60 hover:text-white hover:bg-white/10" onClick={() => queueOpen.set(false)}><IconX size={18} /></button>
          </div>
        </div>
        <div className="flex-1 overflow-y-scroll px-2">
          {q.length ? (
            <ul ref={list}>
              {q.map((s, i) => (
                <li
                  key={keys[i]}
                  className={`group flex items-center gap-3 rounded-lg px-2 py-1.5 cursor-pointer hover:bg-white/10 border-y-2 border-transparent ${i === idx ? "bg-white/10" : ""}`}
                  {...bind(i)}
                  style={indicator(i)}
                  onClick={() => jumpTo(i)}
                >
                  <div className="relative size-10 shrink-0">
                    {s.coverArt ? <img src={client.coverUrl(s.coverArt, 80)} loading="lazy" className="size-10 rounded object-cover" alt="" /> : <div className="size-10 rounded bg-white/10" />}
                    {i === idx && isPlaying && <div className="absolute inset-0 rounded bg-black/50 flex items-center justify-center"><IconVolume size={16} className="text-accent" /></div>}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className={`text-sm truncate ${i === idx ? "text-accent" : ""}`}>{s.title}</div>
                    <div className="text-xs text-white/50 truncate">{s.artist}</div>
                  </div>
                  <span className="text-xs text-white/40 tabular-nums group-hover:hidden">{fmt(s.duration)}</span>
                  <button className="hidden group-hover:block p-1 rounded-full text-white/60 hover:text-white" title="キューから削除" onClick={(e) => { e.stopPropagation(); removeFromQueue(i); }}>
                    <IconX size={16} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3 text-sm text-white/40">キューは空です</p>
          )}
        </div>
      </div>
    </aside>
  );
});
