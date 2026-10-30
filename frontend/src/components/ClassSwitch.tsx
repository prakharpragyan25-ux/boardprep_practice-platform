"use client";

export default function ClassSwitch({ value, onChange }: { value: 10 | 12; onChange: (v: 10 | 12) => void }) {
  return (
    <div className="seg" role="group" aria-label="Class">
      {([10, 12] as const).map((c) => (
        <button key={c} type="button" className={`seg-btn ${value === c ? "on" : ""}`} aria-pressed={value === c} onClick={() => onChange(c)}>
          Class {c}
        </button>
      ))}
    </div>
  );
}