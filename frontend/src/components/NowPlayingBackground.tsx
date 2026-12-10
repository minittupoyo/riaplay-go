/** ジャケットを大きくぼかして敷いた背景 */
export function NowPlayingBackground({ src }: { src?: string }) {
  return (
    <div className="np-bg" aria-hidden="true">
      {src && <img src={src} alt="" />}
      <div className="absolute inset-0 bg-black/10" />
    </div>
  );
}
