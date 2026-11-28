"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { addMonths, formatEuros, formatMonth, formatMonthShort, monthDiff, type MonthKey, type SavingsPoint } from "@/lib/budget";

/** Pas « rond » (1, 2, 2,5, 5 × 10ⁿ) d'au moins `raw` centimes, et jamais moins d'un euro. */
function niceStep(raw: number): number {
  const target = Math.max(100, raw);
  const pow = 10 ** Math.floor(Math.log10(target));
  return [1, 2, 2.5, 5, 10].map((k) => k * pow).find((s) => s >= target) ?? 10 * pow;
}

function useWidth<T extends HTMLElement>(fallback: number) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/**
 * Courbe de l'épargne : trait plein pour les relevés, pointillés pour la projection.
 * Survol ou flèches du clavier pour lire chaque mois.
 */
export function SavingsChart({
  points,
  today,
  label,
  height = 280,
  compact = false,
}: {
  points: SavingsPoint[];
  today: MonthKey;
  label: string;
  height?: number;
  compact?: boolean;
}) {
  const [ref, width] = useWidth<HTMLDivElement>(640);
  const [active, setActive] = useState<number | null>(null);

  if (points.length === 0) return null;

  const first = points[0].month;
  const span = Math.max(1, monthDiff(first, points.at(-1)!.month));
  const pad = { l: compact ? 4 : 64, r: compact ? 6 : 16, t: compact ? 8 : 24, b: compact ? 8 : 30 };
  const innerW = Math.max(1, width - pad.l - pad.r);
  const innerH = height - pad.t - pad.b;

  const amounts = points.map((p) => p.amount);
  const rawMin = Math.min(0, ...amounts);
  const rawMax = Math.max(1, ...amounts);
  const step = niceStep((rawMax - rawMin) / 4);
  const yMin = Math.floor(rawMin / step) * step;
  // Un peu d'air au-dessus du point le plus haut, sans arrondir l'échelle au palier suivant.
  const yMax = rawMax + (rawMax - yMin) * 0.08;
  const ticks = Array.from({ length: Math.floor((yMax - yMin) / step) + 1 }, (_, i) => yMin + i * step);

  const x = (m: MonthKey) => pad.l + (monthDiff(first, m) / span) * innerW;
  const y = (v: number) => pad.t + (1 - (v - yMin) / (yMax - yMin)) * innerH;
  const path = (ps: SavingsPoint[]) => ps.map((p, i) => `${i ? "L" : "M"}${x(p.month).toFixed(1)},${y(p.amount).toFixed(1)}`).join("");

  const actual = points.filter((p) => p.kind === "actual");
  const firstProjected = points.findIndex((p) => p.kind === "projected");
  // La projection repart du dernier relevé pour que les deux traits se touchent.
  const projected = firstProjected < 0 ? [] : points.slice(Math.max(0, firstProjected - 1));
  const area = `${path(points)}L${x(points.at(-1)!.month).toFixed(1)},${y(Math.max(0, yMin))}L${x(first).toFixed(1)},${y(Math.max(0, yMin))}Z`;

  const everyK = Math.max(1, Math.ceil((span + 1) / Math.max(2, Math.floor(innerW / 58))));
  const showToday = today >= first && today <= points.at(-1)!.month;
  const current = active === null ? null : points[active];

  function nearest(clientX: number, rect: DOMRect) {
    const px = clientX - rect.left;
    let best = 0;
    points.forEach((p, i) => {
      if (Math.abs(x(p.month) - px) < Math.abs(x(points[best].month) - px)) best = i;
    });
    return best;
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    setActive(nearest(e.clientX, e.currentTarget.getBoundingClientRect()));
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const last = points.length - 1;
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity };
    if (!(e.key in moves)) return;
    e.preventDefault();
    setActive((i) => Math.min(last, Math.max(0, (i ?? last) + moves[e.key])));
  }

  return (
    <div
      ref={ref}
      className="savings-chart relative touch-pan-y select-none focus-visible:outline-offset-4"
      role="group"
      aria-label={`${label}. Flèches gauche et droite pour lire chaque mois.`}
      tabIndex={0}
      onPointerMove={onPointerMove}
      onPointerDown={onPointerMove}
      onPointerLeave={() => setActive(null)}
      onKeyDown={onKeyDown}
      onBlur={() => setActive(null)}
    >
      <svg width={width} height={height} className="block overflow-visible" aria-hidden="true">
        {!compact &&
          ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} className={t === 0 ? "stroke-ink" : "stroke-line"} />
              <text x={pad.l - 10} y={y(t)} dy="0.32em" textAnchor="end" className="num fill-ink-soft text-[13px]">
                {formatEuros(t)}
              </text>
            </g>
          ))}
        {compact && yMin < 0 && <line x1={pad.l} x2={width - pad.r} y1={y(0)} y2={y(0)} className="stroke-ink" />}

        {showToday && (
          <g>
            <line x1={x(today)} x2={x(today)} y1={pad.t - (compact ? 0 : 14)} y2={height - pad.b} className="stroke-ink-soft" />
            {!compact && (
              <text x={x(today) + 6} y={pad.t - 6} className="fill-ink-soft text-[12px] font-semibold">
                aujourd&apos;hui
              </text>
            )}
          </g>
        )}

        <path d={area} className="savings-line fill-accent/10" />
        {actual.length > 1 && <path d={path(actual)} className="savings-line fill-none stroke-accent" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}
        {projected.length > 1 && (
          <path d={path(projected)} className="savings-line fill-none stroke-accent" strokeWidth={2} strokeDasharray="6 5" strokeLinecap="round" />
        )}

        {actual.map((p) => (
          <circle key={p.month} cx={x(p.month)} cy={y(p.amount)} r={4} className="fill-accent stroke-card" strokeWidth={2} />
        ))}
        <circle cx={x(points.at(-1)!.month)} cy={y(points.at(-1)!.amount)} r={4} className="fill-card stroke-accent" strokeWidth={2} />

        {!compact &&
          Array.from({ length: span + 1 }, (_, i) => {
            if (i % everyK !== 0) return null;
            const m = addMonths(first, i);
            // L'année s'affiche sur le premier libellé et dès qu'elle change.
            const withYear = i === 0 || m.slice(0, 4) !== addMonths(first, i - everyK).slice(0, 4);
            return (
              <text key={m} x={x(m)} y={height - 8} textAnchor="middle" className="fill-ink-soft text-[12px]">
                {formatMonthShort(m)}
                {withYear ? ` ${m.slice(2, 4)}` : ""}
              </text>
            );
          })}

        {current && (
          <g>
            <line x1={x(current.month)} x2={x(current.month)} y1={pad.t} y2={height - pad.b} className="stroke-ink" />
            <circle cx={x(current.month)} cy={y(current.amount)} r={5} className="fill-accent stroke-card" strokeWidth={2} />
          </g>
        )}
      </svg>

      {current && (
        <div
          className="pointer-events-none absolute top-0 z-10 w-max max-w-[14rem] -translate-x-1/2 card rounded-xl px-3 py-2 text-sm"
          style={{ left: Math.min(Math.max(x(current.month), 90), width - 90) }}
        >
          <p className="capitalize text-ink-soft">{formatMonth(current.month)}</p>
          <p className={`num text-xl font-bold ${current.amount < 0 ? "text-loss" : ""}`}>{formatEuros(current.amount)}</p>
          <p className="text-ink-soft">
            {current.kind === "actual"
              ? "Relevé noté"
              : `Prévu, ${current.added >= 0 ? "+" : "−"}${formatEuros(Math.abs(current.added))} ce mois-ci`}
          </p>
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        {current ? `${formatMonth(current.month)} : ${formatEuros(current.amount)}, ${current.kind === "actual" ? "relevé" : "prévu"}` : ""}
      </p>
    </div>
  );
}
