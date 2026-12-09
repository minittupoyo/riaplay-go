import { useEffect, useRef, useState, useSyncExternalStore } from "react";

/** 関数として呼ぶと現在値、`.set` で更新、`.use()` で React コンポーネントから購読する */
export interface Signal<T> {
  (): T;
  set(v: T | ((prev: T) => T)): void;
  use(): T;
  subscribe(fn: () => void): () => void;
}

/** グローバル状態用の最小のストア。値は浅く保持し、オブジェクトは差し替えで更新する */
export function signal<T>(init: T): Signal<T> {
  let value = init;
  const subs = new Set<() => void>();
  const subscribe = (fn: () => void) => {
    subs.add(fn);
    return () => void subs.delete(fn);
  };
  const get = (() => value) as Signal<T>;
  get.set = (v) => {
    const next = typeof v === "function" ? (v as (p: T) => T)(value) : v;
    if (Object.is(next, value)) return;
    value = next;
    [...subs].forEach((f) => f());
  };
  get.use = () => useSyncExternalStore(subscribe, get);
  get.subscribe = subscribe;
  return get;
}

type Dep = { subscribe(fn: () => void): () => void };

/** deps のどれかが変わるたびに cb を呼ぶ(コンポーネント外用。戻り値で解除)。最初にも 1 回呼ぶ */
export function effect(deps: Dep[], cb: () => void): () => void {
  const unsubs = deps.map((d) => d.subscribe(cb));
  cb();
  return () => unsubs.forEach((u) => u());
}

/** deps が変わったとき、read() の結果(配列)が前回から変わっていれば cb を呼ぶ */
export function watch(deps: Dep[], read: () => unknown[], cb: () => void, opts: { immediate?: boolean } = {}): () => void {
  let prev = read();
  const unsubs = deps.map((d) => d.subscribe(() => {
    const next = read();
    if (next.some((v, i) => !Object.is(v, prev[i]))) {
      prev = next;
      cb();
    }
  }));
  if (opts.immediate) cb();
  return () => unsubs.forEach((u) => u());
}

/**
 * 非同期の取得。`source` が変わるたびに取り直す(false / null / undefined の間は取得しない)。
 * 取得中も前回の値は `data` に残り、失敗しても残る。fetcher には前回の値が渡る
 */
export function useResource<S, T>(
  source: S | false | null | undefined,
  fetcher: (s: S, info: { value: T | undefined }) => Promise<T> | T,
) {
  const [data, setData] = useState<T | undefined>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>();
  const seq = useRef(0);
  const dataRef = useRef<T | undefined>();
  dataRef.current = data;
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const sourceRef = useRef(source);
  sourceRef.current = source;

  const run = async (s: S | false | null | undefined) => {
    if (s === false || s == null) return;
    const my = ++seq.current;
    setLoading(true);
    setError(undefined);
    try {
      const v = await fetcherRef.current(s, { value: dataRef.current });
      if (my === seq.current) setData(() => v);
    } catch (e) {
      if (my === seq.current) setError(e);
    } finally {
      if (my === seq.current) setLoading(false);
    }
  };

  const key = source === false || source == null ? "" : JSON.stringify(source) ?? "";
  useEffect(() => {
    if (!key) setLoading(false);
    void run(sourceRef.current);
    return () => { seq.current++; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return {
    data,
    loading,
    error,
    /** 現在の source で取り直す */
    refetch: () => run(sourceRef.current),
    /** 取得を待たずに値を差し替える(楽観的更新) */
    mutate: (v: T | undefined) => { dataRef.current = v; setData(() => v); },
  };
}
