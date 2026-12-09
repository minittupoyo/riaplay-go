import { settings } from "../settings";

/** ジャケットの色を大きくぼかして敷いた背景。同じ画像を数枚、角度と位置を変えて重ね、ゆっくり動かす */
export function NowPlayingBackground({ src }: { src?: string }) {
  const lite = settings.use().lite;
  return (
    <div className="np-bg" aria-hidden="true">
      {src && (
        <>
          <img src={src} className="np-bg-a" alt="" />
          {!lite && (
            <>
              <img src={src} className="np-bg-b" alt="" />
              <img src={src} className="np-bg-c" alt="" />
            </>
          )}
        </>
      )}
      <div className="absolute inset-0 bg-black/10" />
    </div>
  );
}
