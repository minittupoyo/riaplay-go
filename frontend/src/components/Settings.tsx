import { useEffect, useState, type FormEvent } from "react";
import { IconCheck, IconPencil, IconPlus, IconTrash, IconServer } from "@tabler/icons-react";
import { ACCENTS, resetSettings, settings, updateSettings, type BlurLevel, type DiscordStatus, type MotionMode, type RomajiPosition } from "../settings";
import { activeId, hostOf, removeServer, servers, setActive, setServerDialog } from "../servers";
import { Enter } from "../motion";
import { clearLyricsCache } from "../lyrics";
import { toast } from "../toast";
import { clearToken, hasToken, saveToken } from "../listenbrainz";
import { firstShow } from "../firstShow";
import { AppService } from "../../bindings/riaplay";
import { SettingRow } from "./SettingRow";
import { SettingSection } from "./SettingSection";
import { Segmented } from "./Segmented";
import { Toggle } from "./Toggle";

const BITRATES = [
  { value: 0, label: "原音" },
  { value: 320, label: "320" },
  { value: 256, label: "256" },
  { value: 192, label: "192" },
  { value: 128, label: "128" },
];
const REFRESH_INTERVALS = [{ value: 0, label: "なし" }, { value: 5, label: "5分" }, { value: 15, label: "15分" }, { value: 30, label: "30分" }, { value: 60, label: "60分" }];
const BLUR_LEVELS: { value: BlurLevel; label: string }[] = [{ value: "off", label: "なし" }, { value: "weak", label: "弱" }, { value: "strong", label: "強" }];
const DISCORD_STATUSES: { value: DiscordStatus; label: string }[] = [{ value: "app", label: "riaplay" }, { value: "title", label: "曲のタイトル" }, { value: "artist", label: "アーティスト名" }];
const ROMAJI_POSITIONS: { value: RomajiPosition; label: string }[] = [{ value: "below", label: "下" }, { value: "above", label: "上" }];
const MOTION_MODES: { value: MotionMode; label: string }[] = [{ value: "system", label: "システム設定に従う" }, { value: "on", label: "オン" }, { value: "off", label: "オフ" }];

export function Settings() {
  const s = settings.use();
  const list = servers.use();
  const aid = activeId.use();
  const tokenSet = hasToken.use();
  const [lbToken, setLbToken] = useState("");
  const [lbBusy, setLbBusy] = useState(false);
  const [version, setVersion] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [first] = useState(() => firstShow("settings:page"));

  useEffect(() => { AppService.Version().then(setVersion).catch(() => setVersion("dev")); }, []);

  async function connectListenBrainz(e: FormEvent) {
    e.preventDefault();
    if (!lbToken.trim() || lbBusy) return;
    setLbBusy(true);
    try {
      const user = await saveToken(lbToken);
      setLbToken("");
      toast(user ? `ListenBrainz(${user})に接続しました` : "ListenBrainzに接続しました");
    } catch (err) {
      toast(err instanceof Error ? err.message : "接続できませんでした", "error");
    } finally {
      setLbBusy(false);
    }
  }
  const deleteServer = (id: string) => {
    if (confirmDelete !== id) {
      setConfirmDelete(id);
      setTimeout(() => setConfirmDelete((c) => (c === id ? null : c)), 3000);
      return;
    }
    void removeServer(id);
  };
  const reset = () => {
    if (!confirmReset) { setConfirmReset(true); setTimeout(() => setConfirmReset(false), 3000); return; }
    resetSettings();
    setConfirmReset(false);
  };
  const clearCache = async () => {
    await clearLyricsCache();
    toast("歌詞のキャッシュを削除しました");
  };

  return (
    <Enter o={first ? { y: 10 } : false} className="max-w-3xl">
      <h1 className="text-3xl font-bold mb-6">設定</h1>
      <div className="space-y-8">
        <SettingSection title="サーバー">
          {list.map((sv) => (
            <div key={sv.id} className="flex items-center gap-3 px-5 py-3.5">
              <IconServer size={20} className="text-white/40 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium truncate">{sv.name}</span>
                  {sv.id === aid && <span className="text-[11px] rounded-full bg-accent/20 text-accent px-2 py-0.5 shrink-0">接続中</span>}
                </div>
                <div className="text-sm text-white/50 truncate">{sv.username}@{hostOf(sv.url)}{sv.remember ? "" : "(パスワード未保存)"}</div>
              </div>
              {sv.id !== aid && <button className="rounded-lg bg-white/10 hover:bg-white/15 px-3 py-1.5 text-sm" onClick={() => setActive(sv.id)}>切り替え</button>}
              <button className="p-2 rounded-full text-white/50 hover:text-white hover:bg-white/10" title="編集" onClick={() => setServerDialog({ mode: "edit", id: sv.id })}><IconPencil size={17} /></button>
              <button
                className={`p-2 rounded-full ${confirmDelete === sv.id ? "bg-accent text-white" : "text-white/50 hover:text-white hover:bg-white/10"}`}
                title={confirmDelete === sv.id ? "もう一度押して削除" : "削除"}
                onClick={() => deleteServer(sv.id)}
              >
                <IconTrash size={17} />
              </button>
            </div>
          ))}
          <div className="px-5 py-3">
            <button className="flex items-center gap-2 text-sm font-medium text-accent hover:brightness-125" onClick={() => setServerDialog({ mode: "add" })}>
              <IconPlus size={16} />サーバーを追加…
            </button>
          </div>
        </SettingSection>

        <SettingSection title="再生">
          <SettingRow title="ストリーミング品質" desc="最大ビットレート(kbps)。「原音」以外はサーバー側で変換して再生します。次に再生する曲から反映されます。">
            <Segmented value={s.maxBitRate} options={BITRATES} onChange={(v) => updateSettings({ maxBitRate: v })} />
          </SettingRow>
          <SettingRow title="ライブラリの自動更新" desc="指定した間隔で、アルバム・アーティスト・プレイリスト・お気に入りをサーバーから再読み込みします。サイドバーのボタンで、いつでも手動で再読み込みできます。">
            <Segmented value={s.libraryRefreshMinutes} options={REFRESH_INTERVALS} onChange={(v) => updateSettings({ libraryRefreshMinutes: v })} />
          </SettingRow>
          <SettingRow title="詳細情報を表示" desc="プレイヤーバーに、再生中の曲のフォーマット・サンプルレート・ビットレートなどを見るボタンを表示します。">
            <Toggle label="詳細情報を表示" value={s.showAudioInfo} onChange={(v) => updateSettings({ showAudioInfo: v })} />
          </SettingRow>
        </SettingSection>

        <SettingSection title="Discord">
          <SettingRow title="Rich Presenceを表示" desc="再生中の曲をDiscordのステータスに表示します。オンにすると、曲名・アーティスト名・アルバム名がDiscordに送られ、ジャケット画像の検索のためアーティスト名とアルバム名がiTunes・Deezer・MusicBrainzにも送信されます。Discordが起動している必要があります。">
            <Toggle label="Rich Presenceを表示" value={s.discordPresence} onChange={(v) => updateSettings({ discordPresence: v })} />
          </SettingRow>
          <SettingRow title="「〇〇を再生中」の表示" desc="Discordのステータスに表示される「〇〇を再生中」の〇〇を選びます。">
            <Segmented value={s.discordStatus} options={DISCORD_STATUSES} onChange={(v) => updateSettings({ discordStatus: v })} />
          </SettingRow>
        </SettingSection>

        <SettingSection title="ListenBrainz">
          <SettingRow title="再生履歴を送る" desc="聴いた曲をListenBrainz(listenbrainz.org)に記録します。オンにすると、曲名・アーティスト名・アルバム名・再生時間が送信されます。曲の半分、または4分聴いた時点で記録し、30秒未満の曲は記録しません。">
            <Toggle label="再生履歴を送る" value={s.listenbrainzEnabled} onChange={(v) => updateSettings({ listenbrainzEnabled: v })} />
          </SettingRow>
          <SettingRow title="ユーザートークン" desc={tokenSet ? "接続済みです。トークンはこの端末のキーチェーンに保存されています。" : "ListenBrainzのプロフィール設定(listenbrainz.org/settings)で確認できます。"}>
            {tokenSet ? (
              <button className="rounded-lg bg-white/10 px-3 py-1.5 text-sm hover:bg-white/15" onClick={() => void clearToken()}>接続を解除</button>
            ) : (
              <form className="flex gap-2" onSubmit={connectListenBrainz}>
                <input value={lbToken} onChange={(e) => setLbToken(e.target.value)} type="password" autoComplete="off" placeholder="トークン" className="w-48 rounded-lg bg-white/10 px-3 py-1.5 text-sm outline-none placeholder:text-white/40 focus:ring-2 focus:ring-accent/70" />
                <button type="submit" disabled={lbBusy || !lbToken.trim()} className="rounded-lg bg-white/10 px-3 py-1.5 text-sm hover:bg-white/15 disabled:opacity-50">接続</button>
              </form>
            )}
          </SettingRow>
        </SettingSection>

        <SettingSection title="歌詞">
          <SettingRow title="歌詞を取得する" desc="サーバー、LRCLIB(lrclib.net)、NetEase Cloud Musicの順に探します。オンにすると、再生中の曲名・アーティスト名・アルバム名・再生時間がLRCLIBとNetEase Cloud Musicに送信されます。">
            <Toggle label="歌詞を取得する" value={s.lyricsEnabled} onChange={(v) => updateSettings({ lyricsEnabled: v })} />
          </SettingRow>
          <SettingRow title="ぼかし" desc="同期歌詞で、現在の行から離れた行をぼかす強さ。">
            <Segmented value={s.lyricsBlur} options={BLUR_LEVELS} onChange={(v) => updateSettings({ lyricsBlur: v })} />
          </SettingRow>
          <SettingRow title="ローマ字で表示" desc="日本語の歌詞のヘボン式ローマ字を、原文と並べて表示します。変換は端末内で行います。">
            <Toggle label="ローマ字で表示" value={s.lyricsRomaji} onChange={(v) => updateSettings({ lyricsRomaji: v })} />
          </SettingRow>
          <SettingRow title="ローマ字の位置" desc="原文に対して、ローマ字を表示する側を選びます。">
            <Segmented value={s.lyricsRomajiPosition} options={ROMAJI_POSITIONS} onChange={(v) => updateSettings({ lyricsRomajiPosition: v })} />
          </SettingRow>
          <SettingRow title="歌詞のキャッシュ" desc="一度取得した歌詞は、この端末に保存して再利用します(見つからなかった曲は7日後に再確認します)。">
            <button className="rounded-lg bg-white/10 px-3 py-1.5 text-sm hover:bg-white/15" onClick={() => void clearCache()}>削除</button>
          </SettingRow>
        </SettingSection>

        <SettingSection title="外観">
          <SettingRow title="アクセントカラー">
            <div className="flex gap-2.5">
              {ACCENTS.map((a) => (
                <button
                  key={a.id}
                  className={`size-8 rounded-full flex items-center justify-center ring-offset-2 ring-offset-[#242426] transition-shadow ${s.accent === a.id ? "ring-2 ring-white" : ""}`}
                  style={{ background: a.color }}
                  title={a.name}
                  aria-label={a.name}
                  aria-pressed={s.accent === a.id}
                  onClick={() => updateSettings({ accent: a.id })}
                >
                  {s.accent === a.id && <IconCheck size={16} stroke={3} className="text-white" />}
                </button>
              ))}
            </div>
          </SettingRow>
          <SettingRow title="軽量モード" desc="ぼかし・背景の動き・アニメーションを止めて、画面描画の負荷を下げます。動作が重いときに有効にしてください。">
            <Toggle label="軽量モード" value={s.lite} onChange={(v) => updateSettings({ lite: v })} />
          </SettingRow>
          <SettingRow title="アニメーション" desc="「システム設定に従う」は、OSの「視差効果を減らす」に連動します。">
            <Segmented value={s.motion} options={MOTION_MODES} onChange={(v) => updateSettings({ motion: v })} />
          </SettingRow>
        </SettingSection>

        <SettingSection title="このアプリについて">
          <SettingRow title="riaplay" desc="Navidrome用のクライアントです。">
            <span className="text-sm text-white/50 tabular-nums">バージョン{version}</span>
          </SettingRow>
          <SettingRow title="歌詞提供" desc="歌詞は、サーバー、LRCLIB(https://lrclib.net)、NetEase Cloud Musicから取得しています。" />
          <SettingRow title="設定を初期化" desc="再生品質・歌詞・外観の設定を初期値に戻します(登録済みのサーバーは変わりません)。">
            <button className={`rounded-lg px-4 py-2 text-sm font-medium ${confirmReset ? "bg-accent" : "bg-white/10 hover:bg-white/15"}`} onClick={reset}>
              {confirmReset ? "もう一度押して初期化" : "初期化"}
            </button>
          </SettingRow>
        </SettingSection>
      </div>
    </Enter>
  );
}
