"use client";

import Link from "next/link";
import { useMemo, useRef, useState, type FormEvent } from "react";
import { formatAmount, formatEuros } from "@/lib/budget";
import { buildTape, firstOverdraftLine, leftShare, type EntryKind, type TapeEntry, type TapeLine } from "@/lib/scratch/tape";
import { useScratch, type Scratch } from "@/lib/scratch/use-scratch";
import { AnimatedAmount } from "../animated-amount";
import { ConfirmDelete, EmptyNote, MoneyField, ScreenHeader, Segmented, TextField, useFlash } from "../ui";

const KIND_OPTIONS: { value: EntryKind; label: string }[] = [
  { value: "out", label: "Sortie" },
  { value: "in", label: "Entrée" },
];

export function ScratchScreen() {
  const scratch = useScratch();
  const { status, error, start, entries } = scratch;
  const tape = useMemo(() => buildTape(start ?? 0, entries), [start, entries]);
  const ready = status === "ready";
  const [flashId, flash] = useFlash();
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <div className="min-h-dvh">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-card focus:p-2">
        Aller au contenu
      </a>
      <header className="mx-auto flex h-16 max-w-5xl items-center gap-4 px-4 sm:px-6 lg:h-20">
        <Link href="/" className="btn btn-ghost btn-sm">
          ‹ Retour au budget
        </Link>
      </header>

      <main id="contenu" className="@container mx-auto w-full max-w-5xl px-4 pb-24 sm:px-6">
        <ScreenHeader title="Calculette">
          Entre ce dont tu disposes, puis note ce qui sort et ce qui rentre. Rien ici ne touche à ton budget du mois.
        </ScreenHeader>

        {ready && (
          <div className="grid gap-4 lg:grid-cols-12 lg:items-start lg:gap-5">
            <div className="grid gap-4 lg:sticky lg:top-6 lg:col-span-5">
              <Hero remaining={tape.remaining} start={start ?? 0} />
              <Summary start={start ?? 0} totalOut={tape.totalOut} totalIn={tape.totalIn} />
            </div>

            <section aria-label="Bande de calcul" className="card p-5 sm:p-6 lg:col-span-7">
              <MoneyField label="Je dispose de" large required={false} autoFocus={!start && entries.length === 0} value={start} onChange={scratch.setStart} />
              <TapeRows
                lines={tape.lines}
                openId={openId}
                flashId={flashId}
                onToggle={(id) => setOpenId((cur) => (cur === id ? null : id))}
                scratch={scratch}
              />
              <AddLine
                onAdd={async (entry) => {
                  const created = await scratch.add(entry);
                  if (created) flash(created.id);
                  return created !== null;
                }}
              />
              <Verdict tape={tape} />
              {entries.length > 0 && (
                <div className="mt-6">
                  <ConfirmDelete label="Effacer toutes les lignes" onConfirm={scratch.clear} />
                </div>
              )}
            </section>
          </div>
        )}

        {status === "loading" && <p className="py-16 text-ink-soft">Ouverture de la calculette…</p>}
        {status === "error" && <p className="card p-5 text-loss">Impossible de charger la calculette. Vérifie que Supabase tourne, puis recharge la page.</p>}
      </main>

      {error && (
        <div role="alert" className="card fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-xl items-start gap-3 p-4 text-loss">
          <p className="flex-1 text-sm font-semibold">{error}</p>
          <button type="button" onClick={scratch.dismissError} className="text-sm font-bold underline">
            Fermer
          </button>
        </div>
      )}
    </div>
  );
}

/** Le héros : ce qu'il reste. */
function Hero({ remaining, start }: { remaining: number; start: number }) {
  const over = remaining < 0;
  const share = leftShare(start, remaining);
  return (
    <section className="hero-card p-6 sm:p-7" data-over={over} aria-label="Il me reste">
      <p className="font-medium opacity-85">Il me reste</p>
      <p className="mt-2" aria-live="polite">
        <AnimatedAmount cents={remaining} className="hero-amount" />
      </p>
      <p className="mt-4 font-medium">
        {over
          ? `Il manque ${formatEuros(-remaining)}`
          : share !== null
            ? `Soit ${share} % de ce que j'avais au départ`
            : "Entre un montant de départ pour commencer"}
      </p>
    </section>
  );
}

function Summary({ start, totalOut, totalIn }: { start: number; totalOut: number; totalIn: number }) {
  const rows = [
    { label: "Au départ", value: formatEuros(start) },
    { label: "Sorties", value: `−${formatEuros(totalOut)}` },
    { label: "Entrées", value: `+${formatEuros(totalIn)}` },
  ];
  return (
    <dl className="card grid grid-cols-3 divide-x divide-line p-4">
      {rows.map((r) => (
        <div key={r.label} className="px-2 text-center">
          <dt className="text-sm text-ink-soft">{r.label}</dt>
          <dd className="num mt-0.5 text-lg font-semibold">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Verdict({ tape }: { tape: ReturnType<typeof buildTape> }) {
  const low = firstOverdraftLine(tape);
  if (!low) return null;
  const name = low.entry.label || "une ligne sans nom";
  const recovers = tape.remaining >= 0;
  return (
    <p role="status" className="mt-5 rounded-xl bg-loss-soft px-4 py-3 font-semibold text-loss">
      {recovers
        ? `Le solde passe sous zéro à « ${name} » (${formatEuros(low.balance)}), puis remonte avec les entrées suivantes.`
        : `Le solde passe sous zéro à « ${name} ». Il manque ${formatEuros(-tape.remaining)} au total.`}
    </p>
  );
}

function TapeRows({
  lines,
  openId,
  flashId,
  onToggle,
  scratch,
}: {
  lines: TapeLine[];
  openId: string | null;
  flashId: string | null;
  onToggle: (id: string) => void;
  scratch: Scratch;
}) {
  if (lines.length === 0) {
    return (
      <div className="mt-8">
        <EmptyNote>Aucune ligne pour l&apos;instant. Note ta première sortie ou entrée ci-dessous.</EmptyNote>
      </div>
    );
  }

  return (
    <div className="mt-8">
      <div aria-hidden="true" className="tape-row border-b border-line pb-1.5 text-sm text-ink-soft">
        <span>Ligne</span>
        <span className="text-right">Montant</span>
        <span className="text-right">Il reste</span>
      </div>
      <ol>
        {lines.map((line) => (
          <TapeRow
            key={line.entry.id}
            line={line}
            open={openId === line.entry.id}
            flash={flashId === line.entry.id}
            onToggle={() => onToggle(line.entry.id)}
            scratch={scratch}
          />
        ))}
      </ol>
    </div>
  );
}

function TapeRow({ line, open, flash, onToggle, scratch }: { line: TapeLine; open: boolean; flash: boolean; onToggle: () => void; scratch: Scratch }) {
  const { entry, balance } = line;
  const isOut = entry.kind === "out";
  const panelId = `tape-${entry.id}`;
  const name = entry.label || "Sans nom";

  return (
    <li className={`border-b border-line ${flash ? "just-added" : ""}`}>
      <button
        type="button"
        className="tape-row w-full py-3 text-left"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`${name} : ${isOut ? "sortie" : "entrée"} de ${formatEuros(entry.amount_cents)}, il reste ${formatEuros(balance)}`}
        onClick={onToggle}
      >
        <span className={`min-w-0 truncate font-medium ${entry.label ? "" : "text-ink-soft"}`}>{name}</span>
        <span className={`num text-lg font-semibold ${isOut ? "" : "text-gain"}`}>
          {isOut ? "−" : "+"}
          {formatAmount(entry.amount_cents)}
        </span>
        <span className={`num text-right ${balance < 0 ? "text-loss" : "text-ink-soft"}`}>{formatAmount(balance)}</span>
      </button>
      {open && <EntryEditor id={panelId} entry={entry} scratch={scratch} onDone={onToggle} />}
    </li>
  );
}

function EntryEditor({ id, entry, scratch, onDone }: { id: string; entry: TapeEntry; scratch: Scratch; onDone: () => void }) {
  const [label, setLabel] = useState(entry.label);
  const [amount, setAmount] = useState<number | null>(entry.amount_cents);
  const [kind, setKind] = useState<EntryKind>(entry.kind);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!amount) return;
    await scratch.update(entry.id, { label: label.trim(), amount_cents: amount, kind });
    onDone();
  }

  return (
    <form id={id} onSubmit={save} className="editor mb-3 space-y-4">
      <Segmented<EntryKind> legend="Type" value={kind} onChange={setKind} options={KIND_OPTIONS} />
      <div className="grid gap-4 @md:grid-cols-[1fr_9rem]">
        <TextField label="Libellé" value={label} onChange={setLabel} required={false} autoFocus />
        <MoneyField label="Montant" value={amount} onChange={setAmount} />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn" disabled={!amount}>
          Enregistrer
        </button>
        <ConfirmDelete label="Supprimer la ligne" onConfirm={() => scratch.remove(entry.id)} />
      </div>
    </form>
  );
}

/** La ligne suivante de la bande : on tape, on valide, on enchaîne. */
function AddLine({ onAdd }: { onAdd: (entry: Omit<TapeEntry, "id">) => Promise<boolean> }) {
  const [kind, setKind] = useState<EntryKind>("out");
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState<number | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!amount) return;
    const entry = { kind, label: label.trim(), amount_cents: amount };
    // On vide les champs et on revient sur le libellé tout de suite : la saisie suivante ne doit pas attendre la sauvegarde.
    setLabel("");
    setAmount(null);
    formRef.current?.querySelector<HTMLInputElement>("input.field")?.focus();
    const added = await onAdd(entry);
    if (!added) {
      // Échec : on rend la saisie, sauf si l'utilisateur a déjà commencé la suivante.
      setLabel((cur) => cur || entry.label);
      setAmount((cur) => cur ?? entry.amount_cents);
    }
  }

  return (
    <form ref={formRef} onSubmit={submit} className="mt-6 space-y-4 border-t border-line pt-5">
      <Segmented<EntryKind> legend="Nouvelle ligne" value={kind} onChange={setKind} options={KIND_OPTIONS} />
      <div className="grid grid-cols-[1fr_7.5rem] items-end gap-4 @xl:grid-cols-[1fr_9rem_auto]">
        <TextField label="Quoi ?" value={label} onChange={setLabel} required={false} placeholder="Loyer, courses, remboursement…" />
        <MoneyField label="Combien ?" value={amount} onChange={setAmount} />
        <button type="submit" className="btn col-span-2 @xl:col-span-1" disabled={!amount}>
          {kind === "out" ? "Noter la sortie" : "Noter l'entrée"}
        </button>
      </div>
    </form>
  );
}
