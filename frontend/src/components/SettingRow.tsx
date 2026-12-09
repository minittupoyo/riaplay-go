import type { ReactNode } from "react";

/** 設定の 1 行: 左に名前と説明、右にコントロール */
export function SettingRow({ title, desc, children }: { title: string; desc?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col @xl:flex-row @xl:items-center justify-between gap-3 @xl:gap-6 px-5 py-4">
      <div className="min-w-0">
        <div className="text-[15px] font-medium">{title}</div>
        {desc && <div className="text-sm text-white/50 mt-0.5">{desc}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
