"use client";

import Link from "next/link";
import { useEffect, useId, useState, type ReactNode } from "react";
import { centsToInput, formatEuros, parseEuros, type Cents } from "@/lib/budget";

/** En-tête d'écran : un titre, une phrase qui dit à quoi sert l'écran, et un chiffre clé à droite si utile. */
export function ScreenHeader({
  title,
  total,
  totalLabel,
  children,
}: {
  title: string;
  total?: Cents;
  totalLabel?: string;
  children?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pt-2 lg:mb-8">
      <div className="max-w-2xl">
        <h1 className="display text-[clamp(2rem,7vw,2.75rem)]">{title}</h1>
        {children && <p className="mt-1.5 text-ink-soft">{children}</p>}
      </div>
      {total !== undefined && (
        <p className="sm:text-right">
          <span className="block text-sm text-ink-soft">{totalLabel}</span>
          <span className="num text-3xl font-bold">{formatEuros(total)}</span>
        </p>
      )}
    </header>
  );
}

/** Carte blanche avec un titre, un lien d'action facultatif et son contenu. */
export function Card({
  title,
  action,
  aside,
  className = "",
  children,
  id,
}: {
  title?: ReactNode;
  action?: { href: string; label: string };
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
  id?: string;
}) {
  const headingId = id ? `${id}-titre` : undefined;
  return (
    <section className={`card p-5 sm:p-6 ${className}`} aria-labelledby={headingId}>
      {(title || action || aside) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {title && (
            <h2 id={headingId} className="display text-xl">
              {title}
            </h2>
          )}
          {aside}
          {action && (
            <Link href={action.href} className="link text-sm">
              {action.label} <span aria-hidden="true">→</span>
            </Link>
          )}
        </div>
      )}
      {children}
    </section>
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
  large = false,
}: {
  label: string;
  value: Cents | null;
  onChange: (cents: Cents | null) => void;
  autoFocus?: boolean;
  name?: string;
  hideLabel?: boolean;
  required?: boolean;
  /** Saisie en grand, pour un montant qui sert de point de départ. */
  large?: boolean;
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
      <label htmlFor={id} className={hideLabel ? "sr-only" : "label"}>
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
          className={`field num ${large ? "field-lg pr-12" : "pr-8 leading-6"}`}
          value={text}
          aria-invalid={invalid}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={() => setTouched(true)}
          onChange={(e) => {
            setText(e.target.value);
            onChange(parseEuros(e.target.value));
          }}
        />
        <span aria-hidden="true" className={`num pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-soft ${large ? "text-2xl" : "text-base"}`}>
          €
        </span>
      </div>
      {invalid && <p className="mt-1 text-sm text-loss">Montant attendu, par exemple 12,50</p>}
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
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input
        id={id}
        className="field leading-6"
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
      <label htmlFor={id} className="label">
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
  hideLegend = false,
}: {
  legend: string;
  hideLegend?: boolean;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const name = useId();
  return (
    <fieldset>
      <legend className={hideLegend ? "sr-only" : "label"}>{legend}</legend>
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
    <button type="button" className="btn btn-danger btn-sm" onClick={() => (armed ? onConfirm() : setArmed(true))}>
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
  return <p className="rounded-xl bg-mist px-4 py-3 text-ink-soft">{children}</p>;
}
