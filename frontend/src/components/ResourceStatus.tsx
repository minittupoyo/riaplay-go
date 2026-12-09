import { IconLoader2 } from "@tabler/icons-react";

/** 一覧の取得状態: 初回の読み込み中表示と、失敗時のエラー表示 */
export function ResourceStatus({ loading, hasData, error }: { loading: boolean; hasData: boolean; error?: unknown }) {
  return (
    <>
      {loading && !hasData && <div className="flex items-center gap-2 text-white/50"><IconLoader2 size={18} className="animate-spin" />読み込み中…</div>}
      {error != null && <p className="text-accent">読み込みに失敗しました: {String(error)}</p>}
    </>
  );
}
