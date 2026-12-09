import { useRef, useState, type DragEvent } from "react";
import { flip } from "./motion";

/**
 * 同じ id が並ぶ一覧(キューやプレイリストは重複を許す)の key 用に、一意なキーを作る。
 * 2 回目以降の同じ id には出現回数を付ける
 */
export function uniqueKeys(list: { id: string }[]): string[] {
  const seen = new Map<string, number>();
  return list.map((x) => {
    const n = seen.get(x.id) ?? 0;
    seen.set(x.id, n + 1);
    return n ? `${x.id}#${n}` : x.id;
  });
}

/**
 * HTML5 ドラッグ&ドロップによる並べ替え。ul に `ref={list}`、li に `{...bind(i)}` と `style={indicator(i)}` を渡す。
 * 並べ替え後に DOM が動く(key が並べ替えに追従する)ことが前提
 */
export function useReorder(onMove: (from: number, to: number) => void) {
  const [from, setFrom] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const list = useRef<HTMLUListElement | null>(null);
  const fromRef = useRef<number | null>(null);

  const bind = (i: number) => ({
    draggable: true,
    onDragStart: (e: DragEvent) => {
      fromRef.current = i;
      setFrom(i);
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", String(i));
    },
    onDragOver: (e: DragEvent) => {
      if (fromRef.current === null) return;
      e.preventDefault();
      setOver(i);
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      const f = fromRef.current;
      fromRef.current = null;
      setFrom(null);
      setOver(null);
      if (f === null || f === i) return;
      if (list.current) flip(list.current, () => onMove(f, i));
      else onMove(f, i);
    },
    onDragEnd: () => {
      fromRef.current = null;
      setFrom(null);
      setOver(null);
    },
  });

  // 下方向へ動かすなら対象の下、上方向なら上に線を出す
  const indicator = (i: number): Record<string, string> => {
    if (from === null || over !== i || from === i) return {};
    return from < i ? { borderBottomColor: "var(--color-accent)" } : { borderTopColor: "var(--color-accent)" };
  };

  return { bind, indicator, list };
}
