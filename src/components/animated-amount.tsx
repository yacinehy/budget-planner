"use client";

import { useEffect, useRef, useState } from "react";
import type { Cents } from "@/lib/budget";

const INT = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Fait défiler le montant affiché vers sa nouvelle valeur, comme un compteur. */
function useTween(target: number, duration = 650): number {
  const [shown, setShown] = useState(target);
  const fromRef = useRef(target);

  useEffect(() => {
    const from = fromRef.current;
    if (from === target || prefersReducedMotion()) {
      fromRef.current = target;
      setShown(target);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const value = Math.round(from + (target - from) * eased);
      fromRef.current = value;
      setShown(value);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return shown;
}

/** Montant héros : euros en grand, centimes en exposant, signe moins typographique. */
export function AnimatedAmount({ cents, className }: { cents: Cents; className?: string }) {
  const shown = useTween(cents);
  const negative = shown < 0;
  const abs = Math.abs(shown);
  const euros = Math.floor(abs / 100);
  const rest = abs % 100;
  const finalRest = Math.abs(cents) % 100;

  return (
    <span className={className}>
      {/* Les lecteurs d'écran lisent la valeur finale, pas l'animation. */}
      <span className="sr-only">
        {(cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}
      </span>
      <span aria-hidden="true">
        {negative && "−"}
        {INT.format(euros).replace(/\u202f/g, "\u00a0")}
        {finalRest !== 0 && <span className="cents">,{String(rest).padStart(2, "0")}</span>}
        <span className="currency">€</span>
      </span>
    </span>
  );
}
