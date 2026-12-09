import { useEffect, useRef, useState, type FormEvent } from "react";
import { IconLoader2, IconPlaylistAdd, IconAlertCircle } from "@tabler/icons-react";
import type { Playlist, SubsonicClient } from "../api";
import { usePop, usePresence } from "../motion";
import { bumpPlaylists, closeCreateDialog, createDialog } from "../store";

/** プレイリスト作成ダイアログ(アプリ全体で 1 つ。openCreateDialog() で開く) */
export function CreatePlaylistDialog({ client, onCreated }: { client: SubsonicClient; onCreated: (p: Playlist | null) => void }) {
  const dialog = createDialog.use();
  const open = dialog !== null;
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const pop = usePop<HTMLFormElement>();
  const { present, ref } = usePresence<HTMLDivElement>(
    open,
    { keyframes: [{ opacity: 0 }, { opacity: 1 }], options: { duration: 180 } },
    { keyframes: [{ opacity: 1 }, { opacity: 0 }], options: { duration: 140 } },
  );

  // 開くたびに状態を初期化して入力欄にフォーカス
  useEffect(() => {
    if (!open) return;
    setName(""); setError(""); setBusy(false);
    setTimeout(() => input.current?.focus(), 0);
  }, [open]);
  // Esc で閉じる
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) closeCreateDialog(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n || busy) return;
    setBusy(true);
    setError("");
    try {
      const songs = (await createDialog()?.songs?.()) ?? [];
      const p = await client.createPlaylist(n, songs.map((s) => s.id));
      bumpPlaylists();
      closeCreateDialog();
      onCreated(p);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  };

  if (!present) return null;
  return (
    <div ref={ref} className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={() => !busy && closeCreateDialog()} />
      <form
        ref={pop}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-playlist-title"
        className="relative w-full max-w-sm rounded-2xl bg-neutral-800 border border-white/10 shadow-2xl shadow-black/60 p-6"
        onSubmit={submit}
      >
        <div className="flex items-center gap-3 mb-5">
          <div className="size-10 rounded-full bg-accent/15 text-accent flex items-center justify-center"><IconPlaylistAdd size={22} /></div>
          <h2 id="create-playlist-title" className="text-lg font-semibold">新規プレイリスト</h2>
        </div>
        {dialog?.songs && <p className="mb-3 text-sm text-white/50">選択した曲をこのプレイリストに追加します。</p>}
        <input
          ref={input}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-xl bg-white/10 px-4 py-2.5 outline-none placeholder:text-white/40 focus:ring-2 focus:ring-accent/70 select-text"
          placeholder="プレイリスト名"
          maxLength={100}
        />
        {error && <p className="mt-3 flex items-center gap-2 text-sm text-accent"><IconAlertCircle size={16} />{error}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className="rounded-lg bg-white/10 hover:bg-white/15 px-5 py-2 text-sm font-medium" disabled={busy} onClick={closeCreateDialog}>キャンセル</button>
          <button type="submit" className="flex items-center gap-2 rounded-lg bg-accent hover:brightness-110 px-5 py-2 text-sm font-medium disabled:opacity-50" disabled={!name.trim() || busy}>
            {busy && <IconLoader2 size={16} className="animate-spin" />}作成
          </button>
        </div>
      </form>
    </div>
  );
}
