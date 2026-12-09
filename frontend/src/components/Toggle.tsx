/** オン/オフのスイッチ */
export function Toggle({ value, label, onChange }: { value: boolean; label?: string; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={value}
      aria-label={label}
      className={`relative w-11 h-6 rounded-full transition-colors ${value ? "bg-accent" : "bg-white/20"}`}
      onClick={() => onChange(!value)}
    >
      <span className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform ${value ? "translate-x-5" : ""}`} />
    </button>
  );
}
