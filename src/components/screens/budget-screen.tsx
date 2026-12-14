"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { addMonths, formatEuros, formatMonth, type PocketBudget } from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { useMonthBudget } from "@/lib/store/use-month-budget";
import { LinesSection, useLines } from "../lines";
import { Card, ConfirmDelete, EmptyNote, MoneyField, ScreenHeader, TextField, useFlash } from "../ui";

const monthName = (m: string) => formatMonth(m).split(" ")[0];

/** Le plan du mois : ce qui revient chaque mois, et les enveloppes prévues pour ce mois-ci. */
export function BudgetScreen() {
  const { month } = useBudget();
  const { saved } = useMonthBudget();

  return (
    <>
      <ScreenHeader title="Budget">
        Ce qui revient tous les mois. Touche une ligne pour la changer.
      </ScreenHeader>

      <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
        <Summary />

        <Card title="Ce que tu gagnes" aside={<LinesTotal kind="income" />} className="lg:col-span-6">
          <LinesSection kind="income" />
        </Card>

        <Card title="Tes dépenses fixes" aside={<LinesTotal kind="expense" />} className="lg:col-span-6">
          <p className="-mt-2 mb-3 text-sm text-ink-soft">Ce qui part tout seul chaque mois.</p>
          <LinesSection kind="expense" />
        </Card>

        <Card id="enveloppes" title="Enveloppes" aside={<Total value={saved.pocketsAllocated} />} className="scroll-mt-24 lg:col-span-12">
          <p className="-mt-2 mb-4 text-sm text-ink-soft">
            De l&apos;argent que tu réserves pour {monthName(month)} seulement : un week-end, des cadeaux… Il est mis à part de ce qu&apos;il te reste.
          </p>
          <Pockets pockets={saved.pockets} />
        </Card>
      </div>
    </>
  );
}

/** Total des lignes du mois (au mois de départ, il diffère du calcul, qui part du point de départ). */
function LinesTotal({ kind }: { kind: "income" | "expense" }) {
  return <Total value={useLines(kind).total} />;
}

function Total({ value }: { value: number }) {
  return <span className="num ml-auto text-xl font-bold">{formatEuros(value)}</span>;
}

/** Le calcul du mois en une ligne : ce que je gagne − ce qui part tout seul = ce qui me reste pour le quotidien. */
function Summary() {
  const { saved } = useMonthBudget();

  if (saved.opening !== null) {
    return (
      <section className="card p-5 sm:p-6 lg:col-span-12" aria-label="Ton mois">
        <p className="font-medium">
          {monthName(saved.month)[0].toUpperCase() + monthName(saved.month).slice(1)} est ton premier mois : il part de ton point de départ (
          <span className="num">{formatEuros(saved.opening)}</span>).
        </p>
        <p className="mt-1 text-sm text-ink-soft">Les lignes ci-dessous comptent à partir de {formatMonth(addMonths(saved.month, 1))}.</p>
      </section>
    );
  }

  const free = saved.income - saved.expenses - saved.savings - saved.pocketsAllocated;
  const terms = [
    { label: "Tu gagnes", value: saved.income, sign: "" },
    { label: "Dépenses fixes", value: saved.expenses, sign: "−" },
    ...(saved.savings > 0 ? [{ label: "Mis de côté", value: saved.savings, sign: "−", href: "/epargne" }] : []),
    ...(saved.pocketsAllocated > 0 ? [{ label: "Enveloppes", value: saved.pocketsAllocated, sign: "−", href: "#enveloppes" }] : []),
  ];

  return (
    <section className="card p-5 sm:p-6 lg:col-span-12" aria-label="Ton mois">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-2">
        {terms.map((t) => (
          <div key={t.label} className="flex items-center gap-2 md:contents">
            {t.sign ? (
              <span aria-hidden="true" className="w-4 text-center text-xl text-ink-soft md:w-6">
                {t.sign}
              </span>
            ) : (
              <span aria-hidden="true" className="w-4 shrink-0 md:hidden" />
            )}
            <div className="flex flex-1 items-baseline justify-between gap-3 rounded-xl bg-mist px-4 py-3 md:block">
              <p className="text-sm text-ink-soft">
                {t.href ? (
                  <Link href={t.href} className="hover:underline">
                    {t.label}
                  </Link>
                ) : (
                  t.label
                )}
              </p>
              <p className="num text-xl font-semibold">{formatEuros(t.value)}</p>
            </div>
          </div>
        ))}
        <div className="flex items-center gap-2 md:contents">
          <span aria-hidden="true" className="w-4 text-center text-xl text-ink-soft md:w-6">
            =
          </span>
          <div className={`flex flex-[1.3] items-baseline justify-between gap-3 rounded-xl px-4 py-3 md:block ${free < 0 ? "bg-loss-soft text-loss" : "bg-accent-soft text-accent-ink"}`}>
            <p className="text-sm font-medium">Pour vivre au quotidien</p>
            <p className="num text-2xl font-bold">{formatEuros(free)}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Pockets({ pockets }: { pockets: PocketBudget[] }) {
  const { month } = useBudget();
  const [flashId, flash] = useFlash();
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  return (
    <>
      {pockets.length === 0 && !adding && <EmptyNote>Aucune enveloppe en {formatMonth(month)}.</EmptyNote>}
      {pockets.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {pockets.map((p) => {
            const id = p.line.item.id;
            const open = openId === id;
            return (
              <li key={id} className={`rounded-2xl border border-line p-4 ${flashId === id ? "just-added" : ""} ${open ? "sm:col-span-2 lg:col-span-3" : ""}`}>
                <button
                  type="button"
                  className="flex w-full items-baseline justify-between gap-3 text-left"
                  aria-expanded={open}
                  aria-controls={`pocket-${id}`}
                  onClick={() => setOpenId(open ? null : id)}
                >
                  <span className="truncate font-medium">{p.line.item.label}</span>
                  <span className="num text-xl font-bold">{formatEuros(p.allocated)}</span>
                </button>
                {open && <PocketEditor id={`pocket-${id}`} pocket={p} onDone={() => setOpenId(null)} />}
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-4">
        {adding ? (
          <AddPocketForm
            onCancel={() => setAdding(false)}
            onAdded={(id) => {
              flash(id);
              setAdding(false);
            }}
          />
        ) : (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAdding(true)}>
            + Créer une enveloppe
          </button>
        )}
      </div>
    </>
  );
}

/** Une enveloppe ne vaut que pour un mois : on change son nom ou son montant, ou on la supprime. */
function PocketEditor({ id, pocket, onDone }: { id: string; pocket: PocketBudget; onDone: () => void }) {
  const { update, remove } = useBudget();
  const { item } = pocket.line;
  const [label, setLabel] = useState(item.label);
  const [amount, setAmount] = useState<number | null>(pocket.allocated);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!label.trim() || amount === null) return;
    await update("items", item.id, { label: label.trim(), amount_cents: amount });
    onDone();
  }

  return (
    <form id={id} onSubmit={save} className="editor mt-3">
      <div className="grid gap-4 sm:grid-cols-[1fr_10rem] sm:items-end">
        <TextField label="Nom" value={label} onChange={setLabel} />
        <MoneyField label="Montant" value={amount} onChange={setAmount} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" className="btn btn-sm min-h-10" disabled={!label.trim() || amount === null}>
          Enregistrer
        </button>
        <ConfirmDelete label="Supprimer l'enveloppe" onConfirm={() => remove("items", item.id)} />
      </div>
    </form>
  );
}

function AddPocketForm({ onAdded, onCancel }: { onAdded: (id: string) => void; onCancel: () => void }) {
  const { insert, month } = useBudget();
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!label.trim() || amount === null) return;
    setBusy(true);
    const created = await insert("items", {
      kind: "pocket",
      label: label.trim(),
      amount_cents: amount,
      // Pas de récurrence : l'enveloppe ne vaut que pour ce mois.
      start_month: month,
      end_month: month,
    });
    setBusy(false);
    if (created) onAdded(created.id);
  }

  return (
    <form onSubmit={submit} className="editor grid gap-4 sm:grid-cols-[1fr_10rem]">
      <TextField label={`Nouvelle enveloppe pour ${formatMonth(month)}`} value={label} onChange={setLabel} placeholder="Courses, sorties, transport…" autoFocus />
      <MoneyField label="Montant" value={amount} onChange={setAmount} />
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" className="btn btn-sm min-h-10" disabled={busy || !label.trim() || amount === null}>
          Créer l&apos;enveloppe
        </button>
        <button type="button" className="btn btn-ghost btn-sm min-h-10" onClick={onCancel}>
          Annuler
        </button>
      </div>
    </form>
  );
}
