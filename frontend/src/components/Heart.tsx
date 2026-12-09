import { IconHeart, IconHeartFilled } from "@tabler/icons-react";
import type { Album, Artist, Song, SubsonicClient } from "../api";
import { toggleFav, useIsFav, type FavKind } from "../favorites";

/** お気に入りボタン。未登録のときは行/カードのホバー時のみ表示(always で常時表示) */
export function Heart({ client, kind, item, size, always, btnClass }: {
  client: SubsonicClient;
  kind: FavKind;
  item: Song | Album | Artist;
  size?: number;
  always?: boolean;
  btnClass?: string;
}) {
  const on = useIsFav(kind, item.id);
  return (
    <button
      className={`${btnClass ?? "p-1 rounded-full"} ${on ? "text-accent" : "text-white/50 hover:text-white"} ${on || always ? "" : "opacity-0 group-hover:opacity-100"}`}
      title={on ? "お気に入りから外す" : "お気に入りに追加"}
      onClick={(e) => { e.stopPropagation(); void toggleFav(client, kind, item); }}
    >
      {on ? <IconHeartFilled size={size ?? 18} /> : <IconHeart size={size ?? 18} />}
    </button>
  );
}
