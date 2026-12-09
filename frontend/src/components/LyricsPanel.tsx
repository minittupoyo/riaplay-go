import { forwardRef, useEffect, useMemo, useRef, useState } from "react";
import { IconX, IconMicrophone2Off, IconLanguage } from "@tabler/icons-react";
import { currentTime, seek, useCurrent } from "../player";
import { LyricsAnimator, type LyricLine } from "../lyricsAnimator";
import { lyricsOpen } from "../store";
import { fetchLyrics, type Lyrics } from "../lyrics";
import { settings, updateSettings } from "../settings";
import { romanize } from "../romanize";
import { useResource } from "../reactive";
import type { Song, SubsonicClient } from "../api";

const SKELETON = ["72%", "55%", "84%", "40%", "66%", "78%", "50%", "70%"]; // 取得中に出す仮の行の幅
const INTRO_MIN = 4; // 最初の行までこの秒数以上あれば、冒頭に間奏を表示する

interface ViewLine { time: number; end: number; text: string; sub?: string }

/** 同期歌詞を表示用に整える: 冒頭の間奏を補い、末尾の空行(終了マーカー)は表示しない */
function toView(synced: { time: number; text: string }[] | null | undefined): ViewLine[] | null {
  if (!synced) return null;
  let last = synced.length - 1;
  while (last >= 0 && !synced[last].text) last--; // 末尾の空行は間奏として出さない
  if (last < 0) return [];
  const body = synced.slice(0, last + 1);
  const tailEnd = synced[last + 1]?.time; // 終了マーカーがあれば、最後の行の終了時刻に使う
  const out: ViewLine[] = body.map((l, i) => ({ time: l.time, text: l.text, end: i < last ? body[i + 1].time : (tailEnd ?? l.time + 5) }));
  if (out[0].text && out[0].time >= INTRO_MIN) out.unshift({ time: 0, text: "", end: out[0].time });
  return out;
}

const credit = "text-[11px] text-white/25";
const msg = "text-white/40 text-sm";

/** embedded: 再生中画面の中に置く。幅は親に任せ、見出しと閉じるボタンは出さない */
export const LyricsPanel = forwardRef<HTMLElement, { client: SubsonicClient; overlay?: boolean; embedded?: boolean }>(function LyricsPanel({ client, overlay, embedded }, fwd) {
  const song = useCurrent();
  const s = settings.use();
  const { data: lyrics, loading, error } = useResource<Song, Lyrics | null>(
    s.lyricsEnabled ? song : undefined, // 設定でオフなら外部へ問い合わせない
    (x) => fetchLyrics(x, client),
  );
  const errorMessage = error instanceof Error ? error.message : String(error);

  // ローマ字表示: 原文の行 → 変換後。変換が済むまでは原文のまま出す
  const [romaji, setRomaji] = useState<Record<string, string>>({});
  useEffect(() => {
    setRomaji({});
    if (!lyrics || !s.lyricsRomaji) return;
    let stale = false;
    const src = [...new Set([...(lyrics.synced ?? []).map((x) => x.text), ...(lyrics.plain?.split("\n") ?? [])].filter(Boolean))];
    romanize(src)
      .then((out) => { if (!stale) setRomaji(Object.fromEntries(src.map((t, i) => [t, out[i]]))); })
      .catch((e) => console.error("romanize failed", e));
    return () => { stale = true; };
  }, [lyrics, s.lyricsRomaji]);
  // 原文と同じ(日本語を含まない)行にはローマ字を添えない
  const romajiOf = (t: string) => { const r = romaji[t]; return r && r !== t ? r : undefined; };

  // アニメーターは原文だけに依存させ、ローマ字の切り替えでは作り直さない
  const baseView = useMemo(() => toView(lyrics?.synced), [lyrics]);
  const view = useMemo(() => baseView?.map((l) => ({ ...l, sub: romajiOf(l.text) })), [baseView, romaji]); // eslint-disable-line react-hooks/exhaustive-deps
  const plainLines = lyrics?.plain?.split("\n").map((text) => ({ text, sub: romajiOf(text) })) ?? [];
  const above = s.lyricsRomajiPosition === "above";

  // 同期歌詞のアニメーション(再生位置・スクロール・ぼかし・発光)は LyricsAnimator が担当
  const scroller = useRef<HTMLDivElement>(null);
  const animator = useRef<LyricsAnimator>();
  useEffect(() => {
    const v = baseView;
    const sc = scroller.current;
    if (!v?.length || !sc) return;
    let dead = false;
    // 要素は DOM から直接集める(曲切り替え直後の古い参照を避ける)。描画が揃うまで待つ
    const build = () => {
      if (dead) return;
      const els = Array.from(sc.querySelectorAll<HTMLElement>("li.lyric-line"));
      if (els.length !== v.length || !els[0].isConnected || v.some((l, i) => l.text && !els[i].textContent?.includes(l.text.trim()))) return void requestAnimationFrame(build);
      const lines: LyricLine[] = v.map((l, i) => ({
        li: els[i],
        start: l.time,
        end: l.end,
        interlude: !l.text,
        dots: Array.from(els[i].querySelectorAll<HTMLElement>(".lyric-dots i")),
        group: els[i].querySelector<HTMLElement>(".lyric-dots"),
      }));
      animator.current = new LyricsAnimator(sc, lines, currentTime);
      animator.current.applyBlurs();
    };
    queueMicrotask(build);
    return () => { dead = true; animator.current?.destroy(); animator.current = undefined; };
  }, [baseView]);
  useEffect(() => { animator.current?.applyBlurs(); }, [s.lyricsBlur, s.lite]);
  // ローマ字の表示・位置を変えると行の高さが変わるので、DOM の更新直後にスクロール位置を取り直す
  useEffect(() => { animator.current?.relayout(); }, [romaji, s.lyricsRomaji, s.lyricsRomajiPosition]);
  // 曲が変わったら先頭へ戻す
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }); }, [song?.id]);

  const romajiBtn = (
    <button
      className={`p-1.5 rounded-full ${s.lyricsRomaji ? "text-accent bg-white/10" : "text-white/60 hover:text-white hover:bg-white/10"}`}
      title="ローマ字で表示"
      aria-pressed={s.lyricsRomaji}
      onClick={() => updateSettings({ lyricsRomaji: !s.lyricsRomaji })}
    ><IconLanguage size={18} /></button>
  );

  return (
    <aside
      ref={fwd}
      className={embedded ? "flex-1 min-w-0 min-h-0 overflow-hidden flex flex-col" : `w-80 shrink-0 overflow-hidden border-l flex flex-col ${overlay ? "absolute right-0 top-0 z-30 border-white/10 bg-[#262629] shadow-2xl shadow-black/60" : "border-white/5 bg-white/[0.04]"}`}
      style={!embedded && overlay ? { bottom: song ? "6.5rem" : "0" } : undefined}
    >
      <div className={`${embedded ? "w-full" : "w-80"} flex-1 min-h-0 flex flex-col`}>
        {!embedded ? (
          <div className="flex items-center justify-between px-4 pt-5 pb-3">
            <h2 className="text-xl font-bold">歌詞</h2>
            <div className="flex items-center gap-1">
              {romajiBtn}
              <button className="p-1.5 rounded-full text-white/60 hover:text-white hover:bg-white/10" onClick={() => lyricsOpen.set(false)}><IconX size={18} /></button>
            </div>
          </div>
        ) : (
          <div className="flex justify-end px-4 pt-3 pb-1">{romajiBtn}</div>
        )}
        <div ref={scroller} className={`flex-1 overflow-y-scroll px-4 ${embedded ? "" : "fade-y-sm"}`}>
          {!song ? (
            <p className={msg}>曲を再生すると歌詞が表示されます</p>
          ) : !s.lyricsEnabled ? (
            <p className={msg}>歌詞の取得がオフになっています。設定の「歌詞」から有効にできます。</p>
          ) : (
            <>
              {loading && (
                <div className="pt-2" role="status" aria-label="歌詞を取得中">
                  {SKELETON.map((w, i) => <div key={i} className="lyric-skel"><span className="lyric-skel-bar" style={{ width: w, animationDelay: `${i * 90}ms` }} /></div>)}
                </div>
              )}
              {error != null && <p className="text-accent text-sm">取得に失敗しました: {errorMessage}</p>}
              {!loading && error == null && (
                !lyrics ? (
                  <div className="flex flex-col items-center gap-2 mt-16 text-white/40"><IconMicrophone2Off size={32} /><p className="text-sm">歌詞が見つかりません</p></div>
                ) : lyrics.synced ? (
                  <ul key={song.id} className="pt-2">
                    {(view ?? []).map((line, i) => (
                      <li key={i} className={`lyric-line ${line.text ? "" : "interlude"}`} onClick={() => seek(line.time)}>
                        {line.text ? (
                          <>
                            {line.sub && above && <span className="lyric-text lyric-sub">{line.sub}</span>}
                            <span className="lyric-text">{line.text}</span>
                            {line.sub && !above && <span className="lyric-text lyric-sub">{line.sub}</span>}
                          </>
                        ) : (
                          <div className="lyric-collapse">
                            <span className="lyric-dots"><i /><i /><i /></span>
                          </div>
                        )}
                      </li>
                    ))}
                    <li className={`${credit} pt-6 pb-[35vh]`}>歌詞提供: {lyrics.source}</li>
                  </ul>
                ) : lyrics.plain ? (
                  <>
                    <div className="text-[15px] leading-8 text-white/80">
                      {plainLines.map((l, i) => (
                        <p key={i} className="whitespace-pre-wrap min-h-8">
                          {l.sub && above && <span className="block text-white/50 text-[13px] leading-6">{l.sub}</span>}
                          {l.text}
                          {l.sub && !above && <span className="block text-white/50 text-[13px] leading-6">{l.sub}</span>}
                        </p>
                      ))}
                    </div>
                    <p className={`${credit} pt-4 pb-8`}>歌詞提供: {lyrics.source}</p>
                  </>
                ) : (
                  <p className={msg}>{lyrics.instrumental ? "インストゥルメンタル" : "歌詞がありません"}</p>
                )
              )}
            </>
          )}
        </div>
      </div>
    </aside>
  );
});
