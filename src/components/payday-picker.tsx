"use client";

import { useState } from "react";
import { Segmented } from "./ui";

type When = "start" | "end";

const DAYS = [20, 22, 24, 25, 26, 27, 28, 29, 30, 31];

/**
 * Quand tombe la paie. En début de mois, on suit le calendrier (jour de paie vide) ;
 * en fin de mois, la paie compte pour le mois suivant, à partir du jour choisi.
 */
export function PaydayPicker({ value, onChange }: { value: number | null; onChange: (day: number | null) => void }) {
  const [when, setWhen] = useState<When>(value ? "end" : "start");

  return (
    <div className="space-y-4">
      <Segmented<When>
        legend="Ta paie arrive"
        value={when}
        onChange={(w) => {
          setWhen(w);
          onChange(w === "end" ? (value ?? 25) : null);
        }}
        options={[
          { value: "start", label: "En début de mois" },
          { value: "end", label: "En fin de mois" },
        ]}
      />
      {when === "end" && (
        <div className="w-40">
          <label htmlFor="payday-day" className="label">
            Vers le
          </label>
          <select id="payday-day" className="field" value={value ?? 25} onChange={(e) => onChange(Number(e.target.value))}>
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {d} du mois
              </option>
            ))}
          </select>
        </div>
      )}
      <p className="text-sm text-ink-soft">
        {when === "end"
          ? `Ton mois va d'une paie à l'autre : la paie du ${value ?? 25} sert à vivre le mois suivant.`
          : "Ton mois va du 1er au dernier jour."}
      </p>
    </div>
  );
}
