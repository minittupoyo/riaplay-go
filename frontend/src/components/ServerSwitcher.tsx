import { useEffect, useRef, useState } from "react";
import { IconMusic, IconSelector, IconCheck, IconPencil, IconTrash, IconPlus } from "@tabler/icons-react";
import { activeId, hostOf, removeServer, servers, setActive, setServerDialog } from "../servers";
import { usePresence } from "../motion";

const row = "flex items-center gap-2 w-full rounded-lg px-2.5 py-2 text-left text-sm hover:bg-white/10";

/** サイドバー最上部: 現在のサーバー名。クリックで切り替え・追加・編集・削除のメニュー */
export function ServerSwitcher({ compact }: { compact: boolean }) {
  const [open, setOpen] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const list = servers.use();
  const aid = activeId.use();
  const active = list.find((s) => s.id === aid);

  const { present, ref } = usePresence<HTMLDivElement>(
    open,
    { keyframes: [{ opacity: 0, transform: "scale(.96) translateY(-4px)" }, { opacity: 1, transform: "none" }], options: { duration: 160 } },
    { keyframes: [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.98)" }], options: { duration: 120 } },
  );
  const close = () => { setOpen(false); setConfirmId(null); };
  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) { setOpen(false); setConfirmId(null); } };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const select = (id: string) => { close(); if (id !== aid) setActive(id); };
  const edit = (id: string) => { close(); setServerDialog({ mode: "edit", id }); };
  const remove = (id: string) => {
    if (confirmId !== id) {
      setConfirmId(id);
      setTimeout(() => setConfirmId((c) => (c === id ? null : c)), 3000);
      return;
    }
    close();
    void removeServer(id);
  };
  const add = () => { close(); setServerDialog({ mode: "add" }); };

  return (
    <div ref={root} className="relative mb-2">
      <button
        className={`flex items-center w-full rounded-lg hover:bg-white/5 ${compact ? "justify-center py-2" : "gap-2 px-3 pt-2 pb-2.5 text-left"}`}
        title={active?.name ?? "サーバー"}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <IconMusic size={22} className="text-accent shrink-0" />
        {!compact && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-semibold leading-tight truncate">{active?.name ?? "riaplay"}</span>
              <span className="block text-[11px] text-white/40 truncate">{active ? `${active.username}@${hostOf(active.url)}` : ""}</span>
            </span>
            <IconSelector size={16} className="text-white/40 shrink-0" />
          </>
        )}
      </button>

      {present && (
        <div
          ref={ref}
          className={`absolute z-50 w-64 origin-top-left rounded-xl bg-neutral-800 border border-white/10 shadow-2xl shadow-black/60 p-1 ${compact ? "left-full top-0 ml-2" : "left-0 top-full mt-1"}`}
        >
          <div className="px-2.5 pt-1.5 pb-1 text-xs font-semibold text-white/40">サーバー</div>
          <div className="max-h-72 overflow-y-auto">
            {list.map((s) => (
              <div key={s.id} className="group flex items-center rounded-lg hover:bg-white/10">
                <button className={`${row} flex-1 min-w-0 hover:bg-transparent`} onClick={() => select(s.id)}>
                  <span className="w-4 shrink-0">{s.id === aid && <IconCheck size={16} className="text-accent" />}</span>
                  <span className="min-w-0">
                    <span className="block truncate">{s.name}</span>
                    <span className="block truncate text-[11px] text-white/40">{s.username}@{hostOf(s.url)}</span>
                  </span>
                </button>
                <button className="p-1.5 rounded-full text-white/40 hover:text-white opacity-0 group-hover:opacity-100" title="編集" onClick={() => edit(s.id)}>
                  <IconPencil size={15} />
                </button>
                <button
                  className={`p-1.5 mr-1 rounded-full ${confirmId === s.id ? "bg-accent text-white opacity-100" : "text-white/40 hover:text-white opacity-0 group-hover:opacity-100"}`}
                  title={confirmId === s.id ? "もう一度押して削除" : "削除"}
                  onClick={() => remove(s.id)}
                >
                  <IconTrash size={15} />
                </button>
              </div>
            ))}
          </div>
          <div className="border-t border-white/10 mt-1 pt-1">
            <button className={`${row} text-accent`} onClick={add}>
              <IconPlus size={16} />サーバーを追加…
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
