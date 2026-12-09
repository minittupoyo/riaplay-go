import { IconAlertCircle, IconCheck } from "@tabler/icons-react";
import { dismissToast, toasts } from "../toast";
import { Enter } from "../motion";

// 再生中画面(z-50)より前面に、プレイヤーバーの上へ出す
export function Toaster() {
  const list = toasts.use();
  return (
    <div className="fixed inset-x-0 bottom-28 z-[100] flex flex-col items-center gap-2 pointer-events-none px-4">
      {list.map((t) => (
        <Enter
          key={t.id}
          o={{ y: 12, duration: 240 }}
          role={t.kind === "error" ? "alert" : "status"}
          className={`pointer-events-auto flex items-center gap-2 max-w-md rounded-full bg-neutral-800/90 backdrop-blur-xl border border-white/10 shadow-2xl shadow-black/50 pl-3 pr-4 py-2 text-sm transition-all duration-200 ${t.leaving ? "opacity-0 translate-y-2" : ""}`}
          onClick={() => dismissToast(t.id)}
        >
          {t.kind === "error" ? <IconAlertCircle size={18} className="text-accent shrink-0" /> : <IconCheck size={18} className="text-white/70 shrink-0" />}
          <span className="min-w-0">{t.message}</span>
        </Enter>
      ))}
    </div>
  );
}
