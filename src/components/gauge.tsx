import type { Cents } from "@/lib/budget";

/** Barre « dépensé / prévu » : se teinte en rouge et montre le repère de l'enveloppe quand elle est dépassée. */
export function Gauge({ spent, limit, label, className = "" }: { spent: Cents; limit: Cents; label: string; className?: string }) {
  const scale = Math.max(spent, limit, 1);
  const over = limit > 0 && spent > limit;
  return (
    <div
      className={`gauge ${className}`}
      data-over={over}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={scale}
      aria-valuenow={spent}
      aria-label={label}
    >
      <div className="gauge-fill" style={{ width: `${(spent / scale) * 100}%` }} />
      {limit > 0 && <div className="gauge-mark" style={{ left: `${(limit / scale) * 100}%` }} />}
    </div>
  );
}
