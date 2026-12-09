import { useEffect, useRef } from "react";
import { IconServer } from "@tabler/icons-react";
import { SubsonicClient } from "../api";
import { usePop, usePresence } from "../motion";
import { addServer, getPassword, servers, serverDialog, setActive, setServerDialog, updateServer, type ServerDialogState, type ServerInput } from "../servers";
import { LoginForm } from "./LoginForm";

const close = () => setServerDialog(null);

/** サーバーの追加・編集ダイアログ。接続確認(ping)に成功したときだけ保存する */
export function ServerDialog() {
  const dialog = serverDialog.use();
  const list = servers.use();
  const open = dialog !== null;
  const { present, ref } = usePresence<HTMLDivElement>(
    open,
    { keyframes: [{ opacity: 0 }, { opacity: 1 }], options: { duration: 180 } },
    { keyframes: [{ opacity: 1 }, { opacity: 0 }], options: { duration: 140 } },
  );
  // 閉じるアニメーション中も内容を保持する
  const last = useRef<NonNullable<ServerDialogState>>({ mode: "add" });
  if (dialog) last.current = dialog;
  const state = last.current;
  const editing = state.mode === "edit" ? list.find((x) => x.id === state.id) : undefined;
  const initial = editing ? { name: editing.name, url: editing.url, username: editing.username, password: "", remember: editing.remember } : undefined;
  const pop = usePop<HTMLDivElement>();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const submit = async (v: ServerInput) => {
    const s = state;
    // 編集でパスワード欄が空なら、保存済みのパスワードで接続確認する
    const password = v.password || (s.mode === "edit" ? await getPassword(s.id) : null) || "";
    if (!password) throw new Error("パスワードを入力してください");
    await new SubsonicClient({ ...v, password }).ping(); // 失敗すると例外 → フォームにエラー表示
    if (s.mode === "edit") await updateServer(s.id, { ...v, password });
    else setActive((await addServer({ ...v, password })).id); // 追加したらそのサーバーへ切り替える(キーチェーン保存に失敗したら例外)
    close();
  };

  if (!present) return null;
  return (
    <div ref={ref} className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={close} />
      <div ref={pop} role="dialog" aria-modal="true" className="relative w-full max-w-sm rounded-2xl bg-neutral-800 border border-white/10 shadow-2xl shadow-black/60 p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="size-10 rounded-full bg-accent/15 text-accent flex items-center justify-center"><IconServer size={22} /></div>
          <h2 className="text-lg font-semibold">{state.mode === "edit" ? "サーバーを編集" : "サーバーを追加"}</h2>
        </div>
        {/* ダイアログを開くたびに作り直されるので、初期値は開いた時点のものになる */}
        <LoginForm
          initial={initial}
          passwordOptional={state.mode === "edit"}
          notice={state.mode === "edit" && !editing?.remember ? "このサーバーのパスワードは保存されていません。接続するには入力してください。" : undefined}
          submitLabel={state.mode === "edit" ? "保存" : "追加"}
          onSubmit={submit}
          onCancel={close}
        />
      </div>
    </div>
  );
}
