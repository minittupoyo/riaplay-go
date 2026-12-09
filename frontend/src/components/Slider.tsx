export function Slider({ value, max, step, className = "", onInput }: { value: number; max: number; step?: number; className?: string; onInput: (v: number) => void }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <input
      type="range"
      min="0"
      max={max}
      step={step ?? 1}
      value={value}
      className={`slider ${className}`}
      style={{ "--p": `${pct}%` } as React.CSSProperties}
      onChange={(e) => onInput(+e.target.value)}
    />
  );
}
