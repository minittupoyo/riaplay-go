import type { ReactNode } from "react";

/** 設定のまとまり(見出し + 角丸のカード) */
export function SettingSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="px-1 mb-2 text-sm font-semibold text-white/50">{title}</h2>
      <div className="rounded-2xl bg-white/[0.04] divide-y divide-white/5">{children}</div>
    </section>
  );
}
