// 再生エンジン。WebView の <audio> でストリームを 1 本鳴らす。キューや UI は player.ts が持つ

export interface EngineEvents {
  position(secs: number): void;
  duration(secs: number): void;
  paused(paused: boolean): void;
  ended(): void;
  error(message: string): void;
}

export interface Engine {
  load(url: string, paused?: boolean): void;
  pause(paused: boolean): void;
  seek(secs: number): void;
  stop(): void;
  volume(v: number): void; // 0..1
  mute(m: boolean): void;
}

export function createEngine(ev: EngineEvents, volume: number, muted: boolean): Engine {
  // 起動時ではなく初回再生時に生成する(音声基盤が壊れていても画面は表示できるように)
  let a: HTMLAudioElement | null = null;
  const get = () => {
    if (a) return a;
    a = new Audio();
    a.volume = volume;
    a.muted = muted;
    a.onplay = () => ev.paused(false);
    a.onpause = () => ev.paused(true);
    a.ontimeupdate = () => ev.position(a!.currentTime);
    a.ondurationchange = () => isFinite(a!.duration) && ev.duration(a!.duration);
    a.onended = () => ev.ended();
    a.onerror = () => ev.error("再生できませんでした");
    return a;
  };
  return {
    load(url, paused = false) { const el = get(); el.src = url; if (!paused) el.play().catch(() => {}); },
    pause(p) { const el = get(); if (p) el.pause(); else el.play().catch(() => {}); },
    seek(t) { get().currentTime = t; },
    stop() { if (a) { a.pause(); a.removeAttribute("src"); a.load(); } },
    volume(v) { volume = v; if (a) a.volume = v; },
    mute(m) { muted = m; if (a) a.muted = m; },
  };
}
