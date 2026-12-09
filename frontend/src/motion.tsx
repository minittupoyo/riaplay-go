import { createElement, forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ElementType, type Ref } from "react";
import { flushSync } from "react-dom";
import { motionReduced as reduced } from "./settings";

/** Web Animations API の共通ヘルパー */
export const EASE = "cubic-bezier(.2,.8,.2,1)";

export function animate(el: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions = {}): Animation {
  const duration = reduced() ? 1 : (options.duration as number) ?? 250;
  return el.animate(keyframes, { easing: EASE, fill: "backwards", ...options, duration });
}

export interface EnterOptions { delay?: number; y?: number; scale?: number; duration?: number }

/** 要素の登場: フェード + 少し下から */
export function enter(el: Element, o: EnterOptions = {}) {
  const { delay = 0, y = 8, scale = 1, duration = 280 } = o;
  animate(
    el,
    [
      { opacity: 0, transform: `translateY(${y}px) scale(${scale})` },
      { opacity: 1, transform: "none" },
    ],
    { delay, duration },
  );
}

interface EnterProps { as?: ElementType | string; o: EnterOptions | false | null | undefined; [k: string]: unknown }

/**
 * マウント時の登場アニメーション付きの要素。`o` が false / undefined なら何もしない。
 * `o` はマウント時の値だけが使われる
 */
export const Enter = forwardRef<HTMLElement, EnterProps>(function Enter({ as = "div", o, ...rest }, fwd) {
  const el = useRef<HTMLElement | null>(null);
  const first = useRef(o);
  useImperativeHandle(fwd, () => el.current!);
  useEffect(() => {
    if (first.current && el.current) enter(el.current, first.current);
  }, []);
  return createElement(as as string, { ...rest, ref: el });
});

/** ダイアログの登場(少し縮小・下から) */
export function usePop<T extends Element>() {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    if (ref.current) animate(ref.current, [{ opacity: 0, transform: "scale(.95) translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 220 });
  }, []);
  return ref;
}

/** 左から滑り込む(ドロワー) */
export function useSlideIn<T extends Element>() {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    if (ref.current) animate(ref.current, [{ transform: "translateX(-100%)" }, { transform: "none" }], { duration: 280 });
  }, []);
  return ref;
}

/** 一覧の時間差表示用の遅延(先頭ほど早い・上限あり) */
export const stagger = (i: number, step = 28, max = 12) => Math.min(i, max) * step;

/** ホバーで往復するアニメーション(途中で戻しても滑らか) */
export function hoverAnim(el: Element, keyframes: Keyframe[], duration = 200) {
  const a = animate(el, keyframes, { duration, fill: "both" });
  a.pause();
  return {
    in() { a.playbackRate = 1; a.play(); },
    out() { a.playbackRate = -1; a.play(); },
  };
}

interface Anim { keyframes: Keyframe[]; options?: KeyframeAnimationOptions }

/**
 * 要素の出入り(マウント/アンマウント)を、退場アニメーション完了まで保持する。
 * `present` が true の間だけ描画し、`ref` を対象の要素に渡す
 */
export function usePresence<T extends Element>(show: boolean, enterAnim: Anim, exitAnim: Anim) {
  const [present, setPresent] = useState(show);
  const el = useRef<T | null>(null);
  const cur = useRef<Animation | undefined>();
  const showRef = useRef(show);
  showRef.current = show;
  const pendingEnter = useRef(false);
  const anims = useRef({ enterAnim, exitAnim });
  anims.current = { enterAnim, exitAnim };
  const mounted = useRef(false);

  const run = (a: Anim) => {
    cur.current?.cancel();
    if (el.current?.isConnected) cur.current = animate(el.current, a.keyframes, { fill: "both", duration: 220, ...a.options });
    return cur.current;
  };

  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return; }
    if (show) {
      if (el.current) run(anims.current.enterAnim);
      else { pendingEnter.current = true; setPresent(true); }
    } else if (el.current) {
      const a = run(anims.current.exitAnim);
      if (a) a.finished.then(() => { if (!showRef.current) setPresent(false); }).catch(() => {});
      else setPresent(false);
    } else setPresent(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);

  useLayoutEffect(() => {
    if (present && pendingEnter.current && el.current) {
      pendingEnter.current = false;
      run(anims.current.enterAnim);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [present]);

  const setEl = useCallback((e: T | null) => { el.current = e; }, []);
  return { present, ref: setEl as Ref<T> };
}

/** 並べ替えの FLIP: change() の前後の位置差を補間する */
export function flip(container: HTMLElement, change: () => void) {
  const first = new Map<Element, number>();
  for (const c of Array.from(container.children)) first.set(c, c.getBoundingClientRect().top);
  flushSync(change);
  for (const c of Array.from(container.children)) {
    const t = first.get(c);
    if (t === undefined) continue;
    const dy = t - c.getBoundingClientRect().top;
    if (dy) animate(c, [{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 260, fill: "none" });
  }
}
