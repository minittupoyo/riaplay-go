import { useEffect, useRef, useState } from "react";
import { IconDots } from "@tabler/icons-react";
import type { Song, SubsonicClient } from "../api";
import { usePresence } from "../motion";
import { openContextMenu } from "../contextMenu";
import { SongMenuPanel } from "./SongMenuPanel";

/** 曲の集まりに対する共通メニュー。行・カード(.group)の右クリックでも開く */
export function SongMenu({ client, songs, removeAction, triggerClass }: {
  client: SubsonicClient;
  songs: () => Song[] | Promise<Song[]>;
  removeAction?: { label: string; run: () => void };
  triggerClass?: string;
}) {
  const [open, setOpen] = useState(false);
  const [alignLeft, setAlignLeft] = useState(false); // 左に収まらないときは、ボタンの左端に揃えて右へ開く
  const [openUp, setOpenUp] = useState(false); // 下に収まらないときは上へ開く
  const origin = openUp ? (alignLeft ? "origin-bottom-left" : "origin-bottom-right") : alignLeft ? "origin-top-left" : "origin-top-right";
  const root = useRef<HTMLDivElement>(null);
  const latest = useRef({ songs, removeAction, client });
  latest.current = { songs, removeAction, client };

  const close = () => setOpen(false);
  const { present, ref } = usePresence<HTMLDivElement>(
    open,
    { keyframes: [{ opacity: 0, transform: "scale(.92)" }, { opacity: 1, transform: "none" }], options: { duration: 160 } },
    { keyframes: [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.96)" }], options: { duration: 120 } },
  );

  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    // 属している行・カードの右クリックで、カーソル位置にメニューを出す
    const onCtx = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation(); // 外側の行(入れ子のとき)や、全体の右クリック処理には渡さない
      setOpen(false);
      const l = latest.current;
      openContextMenu({ x: e.clientX, y: e.clientY, client: l.client, songs: l.songs, onRemove: l.removeAction });
    };
    document.addEventListener("mousedown", onDoc);
    const host = root.current?.closest<HTMLElement>(".group") ?? null;
    host?.addEventListener("contextmenu", onCtx);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      host?.removeEventListener("contextmenu", onCtx);
    };
  }, []);

  const toggle = () => {
    const el = root.current!;
    if (!open) {
      const main = el.closest("main")?.getBoundingClientRect();
      const edge = main?.left ?? 0;
      const area = main?.bottom ?? window.innerHeight;
      const r = el.getBoundingClientRect();
      // 下端にはプレイヤーバーが重なる分も見込む。サブメニュー展開時の高さ(約 340px)まで入る余地があるか
      setOpenUp(area - 100 - r.bottom < 340 && r.top - (main?.top ?? 0) > 200);
      setAlignLeft(r.right - 240 < edge + 8); // w-60 = 240px
    }
    setOpen(!open);
  };

  return (
    <div ref={root} className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        className={triggerClass ?? `p-1 rounded-full text-white/60 hover:text-white hover:bg-white/10 group-hover:opacity-100 ${open ? "opacity-100" : "opacity-0"}`}
        title="メニュー"
        onClick={(e) => { e.stopPropagation(); toggle(); }}
      >
        <IconDots size={18} />
      </button>
      {present && (
        <div
          ref={ref}
          className={`absolute z-30 w-60 ${openUp ? "bottom-full mb-1" : "top-full mt-1"} ${alignLeft ? "left-0" : "right-0"} ${origin} rounded-xl bg-neutral-800 border border-white/10 shadow-2xl shadow-black/60 p-1 text-white font-normal`}
        >
          <SongMenuPanel client={client} songs={songs} removeAction={removeAction} close={close} />
        </div>
      )}
    </div>
  );
}
