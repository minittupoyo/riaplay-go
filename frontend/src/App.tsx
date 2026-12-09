import { useEffect, useRef, useState } from "react";
import { IconLoader2 } from "@tabler/icons-react";
import { NetworkError, SubsonicClient } from "./api";
import { Login } from "./components/Login";
import { Library } from "./components/Library";
import { ConnectionError } from "./components/ConnectionError";
import { ServerDialog } from "./components/ServerDialog";
import { Toaster } from "./components/Toaster";
import { ContextMenu } from "./components/ContextMenu";
import { activeId, addServer, getPassword, passwordsReady, servers, setActive, type Server, type ServerInput } from "./servers";
import { clearQueue } from "./player";
import { clearFavorites } from "./favorites";
import { downloadsReady, hasDownloads } from "./downloads";
import { toast } from "./toast";

type Status = "idle" | "connecting" | "ready" | "error" | "offline";

export default function App() {
  const list = servers.use();
  const aid = activeId.use();
  const active: Server | null = list.find((s) => s.id === aid) ?? null;
  const [client, setClient] = useState<SubsonicClient | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const token = useRef(0); // 古い接続の結果を捨てるための世代番号

  /** 接続できないとき、ダウンロード済みの曲だけを使う(通信はしない) */
  const goOffline = (s: Server) => {
    clearQueue();
    setClient(new SubsonicClient({ ...s, password: "" }));
    setStatus("offline");
  };

  /** サーバーへ接続する。切り替え時は、前のサーバーの再生・お気に入り・歌詞キャッシュを破棄する */
  const connect = async (s: Server | null) => {
    const my = ++token.current;
    clearQueue();
    clearFavorites();
    setClient(null);
    if (!s) { setStatus("idle"); return; }
    setStatus("connecting");
    setError("");
    try {
      await passwordsReady; // 旧形式のパスワードのキーチェーン移行が終わるのを待つ
      const password = await getPassword(s.id);
      if (my !== token.current) return;
      if (password === null) throw new Error("パスワードが保存されていません。「編集」からパスワードを入力してください。");
      const c = new SubsonicClient({ ...s, password });
      await c.ping();
      if (my !== token.current) return;
      setClient(c);
      setStatus("ready");
    } catch (e) {
      if (my !== token.current) return;
      // サーバーに届かない場合は、ダウンロード済みの曲があればそのままオフラインで使う(エラー画面は出さない)
      if (e instanceof NetworkError) {
        await downloadsReady;
        if (my !== token.current) return;
        if (hasDownloads(s.id)) {
          goOffline(s);
          toast("サーバーに接続できないため、オフラインで開きました", "info", 4000);
          return;
        }
      }
      setError(e instanceof Error ? e.message : String(e));
      setStatus("error");
    }
  };
  // 登録済みなら自動接続。アクティブなサーバーの変更・編集で再接続
  useEffect(() => { void connect(active); }, [active]); // eslint-disable-line react-hooks/exhaustive-deps

  /** 初回: サーバーが 1 つもないときの接続画面 */
  const firstRun = async (v: ServerInput) => {
    await new SubsonicClient(v).ping();
    setActive((await addServer(v)).id);
  };

  return (
    <>
      {list.length > 0 ? (
        status === "ready" && client ? <Library key={active?.id} client={client} /> :
        status === "offline" && client ? <Library key={active?.id} client={client} offline onReconnect={() => void connect(active)} /> :
        status === "error" ? <ConnectionError server={active} message={error} onRetry={() => void connect(active)} onOffline={() => active && goOffline(active)} /> : (
          <main className="h-full flex flex-col items-center justify-center gap-3 text-white/50">
            <IconLoader2 size={28} className="animate-spin text-accent" />
            <p className="text-sm">{active?.name} に接続中…</p>
          </main>
        )
      ) : (
        <Login onSubmit={firstRun} />
      )}
      <ServerDialog />
      <Toaster />
      <ContextMenu />
    </>
  );
}
