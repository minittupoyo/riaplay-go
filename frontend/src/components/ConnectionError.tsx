import { IconAlertCircle, IconDownload, IconPencil, IconPlus, IconRefresh, IconTrash } from "@tabler/icons-react";
import { hasDownloads } from "../downloads";
import { hostOf, removeServer, servers, setActive, setServerDialog, type Server } from "../servers";

const btn = "flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium";

/** 接続できなかったとき: 再試行・編集・別のサーバーへ切り替え・削除 */
export function ConnectionError({ server, message, onRetry, onOffline }: { server: Server | null; message: string; onRetry: () => void; onOffline: () => void }) {
  const others = servers.use().filter((s) => s.id !== server?.id);
  return (
    <main className="h-full flex items-center justify-center p-6 select-text">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-3 mb-2">
          <IconAlertCircle size={28} className="text-accent shrink-0" />
          <h1 className="text-xl font-bold">接続できませんでした</h1>
        </div>
        {server && <p className="text-sm text-white/50 mb-1">{server.name}({server.username}@{hostOf(server.url)})</p>}
        <p className="text-sm text-accent mb-6 break-words">{message}</p>
        <div className="flex flex-wrap gap-3">
          <button className={`${btn} bg-accent hover:brightness-110`} onClick={onRetry}><IconRefresh size={16} />再試行</button>
          {server && hasDownloads(server.id) && <button className={`${btn} bg-white/10 hover:bg-white/15`} onClick={onOffline}><IconDownload size={16} />ダウンロードした曲を使う</button>}
          {server && (
            <>
              <button className={`${btn} bg-white/10 hover:bg-white/15`} onClick={() => setServerDialog({ mode: "edit", id: server.id })}><IconPencil size={16} />編集</button>
              <button className={`${btn} bg-white/10 hover:bg-white/15 text-white/70`} onClick={() => void removeServer(server.id)}><IconTrash size={16} />削除</button>
            </>
          )}
        </div>
        {others.length > 0 && (
          <div className="mt-8">
            <p className="text-xs font-semibold text-white/40 mb-2">別のサーバーに切り替え</p>
            {others.map((s) => (
              <button key={s.id} className="flex items-center w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-white/10" onClick={() => setActive(s.id)}>
                <span className="min-w-0"><span className="block truncate">{s.name}</span><span className="block truncate text-[11px] text-white/40">{s.username}@{hostOf(s.url)}</span></span>
              </button>
            ))}
          </div>
        )}
        <button className="mt-3 flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-accent hover:bg-white/10" onClick={() => setServerDialog({ mode: "add" })}>
          <IconPlus size={16} />サーバーを追加…
        </button>
      </div>
    </main>
  );
}
