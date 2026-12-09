import { IconMusic } from "@tabler/icons-react";
import type { ServerInput } from "../servers";
import { Enter } from "../motion";
import { LoginForm } from "./LoginForm";

/** 登録済みのサーバーが 1 つもないときだけ表示する、初回の接続画面 */
export function Login({ onSubmit }: { onSubmit: (v: ServerInput) => Promise<void> }) {
  return (
    <main className="h-full flex items-center justify-center p-6">
      <Enter o={{ y: 16, scale: 0.97, duration: 450 }} className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 size-16 rounded-2xl bg-gradient-to-b from-accent to-[#c4152d] flex items-center justify-center shadow-xl shadow-accent/30"><IconMusic size={34} /></div>
          <h1 className="text-2xl font-bold">Navidromeに接続</h1>
        </div>
        <LoginForm submitLabel="接続" onSubmit={onSubmit} />
      </Enter>
    </main>
  );
}
