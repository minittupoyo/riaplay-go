/** 横並びの選択肢(セグメントコントロール) */
export function Segmented<T extends string | number>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" className="inline-flex flex-wrap rounded-xl bg-white/10 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          className={`rounded-[10px] px-3.5 py-1.5 text-sm font-medium whitespace-nowrap ${value === o.value ? "bg-white/20 text-white shadow" : "text-white/60 hover:text-white"}`}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
