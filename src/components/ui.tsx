"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { centsToInput, formatEuros, parseEuros, type Cents } from "@/lib/budget";

export function ScreenHeader({
  kicker,
  title,
  total,
  totalLabel,
  children,
}: {
  kicker: string;
  title: string;
  total?: Cents;
  totalLabel?: string;
  children?: ReactNode;
}) {
  return (
    <header className="mb-8 border-b-[3px] border-ink pb-4">
      <p className="eyebrow text-ink-soft">{kicker}</p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h1 className="display text-[clamp(3.2rem,13vw,5.5rem)]">{title}</h1>
        {total !== undefined && (
          <p className="text-right">
            <span className="block text-xs text-ink-soft">{totalLabel}</span>
            <span className="num text-4xl font-extrabold">{formatEuros(total)}</span>
          </p>
        )}
      </div>
      {children && <div className="mt-3 max-w-prose text-ink-soft">{children}</div>}
    </header>
  );
}

/** Champ de montant en euros : on tape « 12,50 », on reçoit 1250 centimes. */
export function MoneyField({
  label,
  value,
  onChange,
  autoFocus,
  name,
  hideLabel = false,
  required = true,
}: {
  label: string;
  value: Cents | null;
  onChange: (cents: Cents | null) => void;
  autoFocus?: boolean;
  name?: string;
  hideLabel?: boolean;
  required?: boolean;
}) {
  const id = useId();
  const [text, setText] = useState(value === null ? "" : centsToInput(value));
  const [touched, setTouched] = useState(false);

  // Resynchronise quand la valeur change de l'extérieur (formulaire vidé, autre mois).
  const [prevValue, setPrevValue] = useState(value);
  if (prevValue !== value) {
    setPrevValue(value);
    if (parseEuros(text) !== value) setText(value === null ? "" : centsToInput(value));
  }

  const invalid = touched && text.trim() !== "" && parseEuros(text) === null;

  return (
    <div className="min-w-0">
      <label htmlFor={id} className={hideLabel ? "sr-only" : "eyebrow mb-1 block text-ink-soft"}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          inputMode="decimal"
          autoComplete="off"
          autoFocus={autoFocus}
          required={required}
          className="field num pr-6"
          value={text}
          aria-invalid={invalid}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={() => setTouched(true)}
          onChange={(e) => {
            setText(e.target.value);
            onChange(parseEuros(e.target.value));
          }}
        />
        <span aria-hidden="true" className="num pointer-events-none absolute bottom-2 right-1 text-lg text-ink-soft">
          €
        </span>
      </div>
      {invalid && <p className="mt-1 text-sm text-stamp-ink">Montant attendu, par exemple 12,50</p>}
    </div>
  );
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  autoFocus,
  required = true,
  list,
  maxLength = 80,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  required?: boolean;
  list?: string;
  maxLength?: number;
}) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="eyebrow mb-1 block text-ink-soft">
        {label}
      </label>
      <input
        id={id}
        className="field"
        value={value}
        placeholder={placeholder}
        autoFocus={autoFocus}
        required={required}
        list={list}
        maxLength={maxLength}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

export function MonthField({
  label,
  value,
  onChange,
  required = true,
  min,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  min?: string;
}) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="eyebrow mb-1 block text-ink-soft">
        {label}
      </label>
      <input
        id={id}
        type="month"
        className="field"
        value={value}
        min={min}
        required={required}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

export function Segmented<T extends string>({
  legend,
  value,
  options,
  onChange,
}: {
  legend: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const name = useId();
  return (
    <fieldset>
      <legend className="eyebrow mb-1.5 text-ink-soft">{legend}</legend>
      <div className="segmented">
        {options.map((o) => (
          <label key={o.value}>
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Bouton de suppression en deux temps, pour éviter les fausses manipulations. */
export function ConfirmDelete({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button type="button" className="btn btn-danger" onClick={() => (armed ? onConfirm() : setArmed(true))}>
      {armed ? "Confirmer la suppression" : label}
    </button>
  );
}

/** Garde l'id du dernier élément ajouté le temps de le surligner. */
export function useFlash(): [string | null, (id: string) => void] {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    const t = setTimeout(() => setId(null), 1700);
    return () => clearTimeout(t);
  }, [id]);
  return [id, setId];
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="border-l-4 border-marker py-1 pl-3 text-ink-soft">{children}</p>;
}
