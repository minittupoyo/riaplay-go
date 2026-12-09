import { useRef, useState, type FormEvent } from "react";
import { IconServer, IconUser, IconLock, IconLoader2, IconAlertCircle, IconTag, IconShieldLock } from "@tabler/icons-react";
import type { ServerInput } from "../servers";
import { animate } from "../motion";

const field = "flex items-center gap-2 rounded-xl bg-white/10 px-3 focus-within:ring-2 focus-within:ring-accent/70";
const input = "w-full bg-transparent py-2.5 outline-none placeholder:text-white/40 select-text";

/** サーバー接続情報の入力フォーム。onSubmit が例外を投げたらエラー表示してフォームを揺らす */
export function LoginForm({ initial, passwordOptional, notice, submitLabel, onSubmit, onCancel }: {
  initial?: Partial<ServerInput>;
  /** 編集時: パスワード欄を空にすると既存のパスワードを保つ */
  passwordOptional?: boolean;
  notice?: string;
  submitLabel: string;
  onSubmit: (v: ServerInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [url, setUrl] = useState(initial?.url ?? "");
  const [username, setUsername] = useState(initial?.username ?? "");
  const [password, setPassword] = useState(initial?.password ?? "");
  const [remember, setRemember] = useState(initial?.remember ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const form = useRef<HTMLFormElement>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSubmit({ name, url: url.trim(), username: username.trim(), password, remember });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      if (form.current) animate(form.current, [0, -10, 10, -6, 6, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 380, fill: "none" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form ref={form} className="space-y-4" onSubmit={submit}>
      <label className={field}>
        <IconTag size={18} className="text-white/40" />
        <input value={name} onChange={(e) => setName(e.target.value)} className={input} placeholder="表示名(任意)" />
      </label>
      <label className={field}>
        <IconServer size={18} className="text-white/40" />
        <input value={url} onChange={(e) => setUrl(e.target.value)} className={input} type="url" required placeholder="https://music.example.com" />
      </label>
      <label className={field}>
        <IconUser size={18} className="text-white/40" />
        <input value={username} onChange={(e) => setUsername(e.target.value)} className={input} required placeholder="ユーザー名" autoComplete="username" />
      </label>
      <label className={field}>
        <IconLock size={18} className="text-white/40" />
        <input
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={input}
          type="password"
          required={!passwordOptional}
          placeholder={passwordOptional ? "パスワード(変更しない場合は空欄)" : "パスワード"}
          autoComplete="current-password"
        />
      </label>
      <label className="flex items-start gap-2.5 px-1 cursor-pointer">
        <input checked={remember} onChange={(e) => setRemember(e.target.checked)} type="checkbox" className="mt-0.5 size-4 accent-[var(--color-accent)]" />
        <span className="text-sm">
          パスワードを保存する
          <span className="flex items-center gap-1 text-xs text-white/40 mt-0.5"><IconShieldLock size={13} />OSのキーチェーンに暗号化して保存します。外すと起動のたびに入力が必要です</span>
        </span>
      </label>
      {notice && <p className="text-sm text-white/60 px-1">{notice}</p>}
      {error && <p className="flex items-center gap-2 text-sm text-accent"><IconAlertCircle size={16} />{error}</p>}
      <div className="flex gap-3 pt-1">
        {onCancel && <button type="button" disabled={busy} className="flex-1 rounded-xl bg-white/10 hover:bg-white/15 py-2.5 font-medium" onClick={onCancel}>キャンセル</button>}
        <button disabled={busy} className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-accent hover:brightness-110 disabled:opacity-60 py-2.5 font-medium">
          {busy && <IconLoader2 size={18} className="animate-spin" />}
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
