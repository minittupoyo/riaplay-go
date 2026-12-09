import { forwardRef } from "react";
import { IconDisc } from "@tabler/icons-react";

export const Cover = forwardRef<HTMLDivElement, { src?: string; round?: boolean }>(function Cover({ src, round }, ref) {
  return (
    <div ref={ref} className={`aspect-square bg-white/5 overflow-hidden flex items-center justify-center shadow-lg shadow-black/40 ${round ? "rounded-full" : "rounded-lg"}`}>
      {src ? <img src={src} loading="lazy" decoding="async" className="w-full h-full object-cover" alt="" /> : <IconDisc size={40} className="text-white/20" />}
    </div>
  );
});
