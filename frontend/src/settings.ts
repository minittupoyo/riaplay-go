import { signal, effect } from "./reactive";

/** アプリの設定(サーバー接続情報は servers.ts が別に管理する) */
export type MotionMode = "system" | "on" | "off";
export type BlurLevel = "off" | "weak" | "strong";
export type RomajiPosition = "below" | "above";
export type DiscordStatus = "app" | "title" | "artist";

export interface Settings {
  /** ストリーミングの最大ビットレート(kbps)。0 = 原音(変換しない) */
  maxBitRate: number;
  /** LRCLIB・NetEase から歌詞を取得する(曲名・アーティスト等が送信される) */
  lyricsEnabled: boolean;
  /** 同期歌詞で、現在行から離れた行をぼかす強さ */
  lyricsBlur: BlurLevel;
  /** 日本語の歌詞をローマ字で表示する */
  lyricsRomaji: boolean;
  /** ローマ字を原文の下・上のどちらに出すか */
  lyricsRomajiPosition: RomajiPosition;
  /** ライブラリを自動で再読み込みする間隔(分)。0 = しない */
  libraryRefreshMinutes: number;
  /** プレイヤーバーに、再生中の音声の詳細情報を見るボタンを出す */
  showAudioInfo: boolean;
  /** Discord の Rich Presence に再生中の曲を表示する(曲名などが Discord と公開カバー画像 API に送信される) */
  discordPresence: boolean;
  /** ListenBrainz に再生履歴を送る(曲名・アーティスト名などが送信される) */
  listenbrainzEnabled: boolean;
  /** Discord のステータス文「〇〇を再生中」に出すもの */
  discordStatus: DiscordStatus;
  /** アクセントカラー(ACCENTS の id) */
  accent: string;
  /** アニメーション: システムの「視差効果を減らす」に従う / 常にオン / オフ */
  motion: MotionMode;
  /** 軽量モード: ぼかし・背景アニメーション・各種アニメーションを止めて描画負荷を下げる */
  lite: boolean;
}

export const DEFAULTS: Settings = { maxBitRate: 0, lyricsEnabled: true, lyricsBlur: "weak", lyricsRomaji: false, lyricsRomajiPosition: "below", showAudioInfo: false, discordPresence: false, listenbrainzEnabled: false, discordStatus: "app", libraryRefreshMinutes: 0, accent: "red", motion: "system", lite: false };

export const ACCENTS = [
  { id: "red", name: "レッド", color: "#fa2d48" },
  { id: "pink", name: "ピンク", color: "#ff4fa3" },
  { id: "orange", name: "オレンジ", color: "#ff8a1f" },
  { id: "green", name: "グリーン", color: "#2fc46a" },
  { id: "blue", name: "ブルー", color: "#3b82f6" },
  { id: "purple", name: "パープル", color: "#a855f7" },
] as const;

/** 同期歌詞のぼかし: 現在行からの距離 1 あたりの px */
export const BLUR_STEPS: Record<BlurLevel, number> = { off: 0, weak: 0.4, strong: 1.0 };

const KEY = "riaplay.settings";

function load(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return { ...DEFAULTS };
  }
}

const settings = signal<Settings>(load());
export { settings };

export function updateSettings(patch: Partial<Settings>) {
  settings.set((s) => ({ ...s, ...patch }));
  localStorage.setItem(KEY, JSON.stringify(settings()));
}
export function resetSettings() {
  settings.set({ ...DEFAULTS });
  localStorage.removeItem(KEY);
}

const mq = matchMedia("(prefers-reduced-motion: reduce)");
/** アニメーションを抑えるべきか(設定 + OS の「視差効果を減らす」) */
export const motionReduced = () => {
  const m = settings().motion;
  return settings().lite || m === "off" || (m === "system" && mq.matches);
};

// 設定を DOM に反映する(アクセントカラー・アニメーション無効化)
const osReduced = signal(mq.matches);
mq.addEventListener("change", () => osReduced.set(mq.matches));
effect([settings, osReduced], () => {
  const s = settings();
  const a = ACCENTS.find((x) => x.id === s.accent) ?? ACCENTS[0];
  const root = document.documentElement;
  root.style.setProperty("--color-accent", a.color);
  root.classList.toggle("no-motion", s.lite || s.motion === "off" || (s.motion === "system" && osReduced()));
  root.classList.toggle("lite", s.lite);
});
