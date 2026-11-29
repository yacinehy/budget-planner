"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { addMonths, budgetPeriod, formatEuros, formatMonth, type PocketBudget } from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { useMonthBudget } from "@/lib/store/use-month-budget";
import { LinesSection, useLines } from "../lines";
import { StartSetup } from "../start-setup";
import { Card, ConfirmDelete, EmptyNote, MoneyField, ScreenHeader, TextField, useFlash } from "../ui";

/** Le plan du mois : ce qui revient chaque mois, et les pockets que je prévois pour ce mois-ci. */
export function BudgetScreen() {
  const { month } = useBudget();
  const { saved } = useMonthBudget();
  const monthName = formatMonth(month).split(" ")[0];

  return (
    <>
      <ScreenHeader title="Budget">
        Ce qui revient chaque mois, et les enveloppes que tu prévois pour {monthName}. Touche une ligne pour la modifier.
      </ScreenHeader>

      <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
        <Summary />
        <StartCard />
        <Payday />
        <CarryOver />

        <Card title="Revenus" aside={<LinesTotal kind="income" />} className="lg:col-span-6">
          <LinesSection kind="income" />
        </Card>

        <Card title="Charges fixes" aside={<LinesTotal kind="expense" />} className="lg:col-span-6">
          <LinesSection kind="expense" />
        </Card>

        <Card id="pockets" title="Pockets" aside={<Total value={saved.pocketsAllocated} />} className="scroll-mt-24 lg:col-span-12">
          <p className="-mt-2 mb-4 text-sm text-ink-soft">
            Une enveloppe mise de côté pour {monthName} seulement (courses, sorties, un week-end…). Elle est retirée en entier de ton reste à vivre.
          </p>
          <Pockets pockets={saved.pockets} />
        </Card>
      </div>
    </>
  );
}

const SHORT = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
const shortDate = (iso: string) => SHORT.format(new Date(`${iso}T00:00:00Z`));

/** Le jour de paie fixe le début du mois de budget : la paie de fin novembre finance décembre. */
function Payday() {
  const { data, month, setPayday } = useBudget();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(data.payday ?? ""));
  const period = budgetPeriod(month, data.payday);

  return (
    <section className="card flex flex-col justify-between gap-3 p-5 lg:col-span-4" aria-label="Jour de paie">
      <div>
        <p className="font-medium">
          {data.payday ? `Ta paie arrive le ${data.payday} du mois` : "Tu suis les mois du calendrier"}
        </p>
        <p className="text-sm text-ink-soft">
          Budget de {formatMonth(month)} : du {shortDate(period.start)} au {shortDate(period.end)}.
          {data.payday ? " La paie compte pour le mois qui suit, comme tes dépenses à partir de ce jour-là." : ""}
        </p>
      </div>
      {editing ? (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const day = Number(draft);
            await setPayday(draft === "" ? null : Math.min(31, Math.max(1, Math.round(day))));
            setEditing(false);
          }}
        >
          <div className="w-28">
            <label htmlFor="payday" className="label">
              Jour de paie
            </label>
            <input id="payday" type="number" min={1} max={31} inputMode="numeric" className="field" value={draft} placeholder="aucun" autoFocus onChange={(e) => setDraft(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-sm min-h-11">
            Enregistrer
          </button>
          <button type="button" className="btn btn-ghost btn-sm min-h-11" onClick={() => setEditing(false)}>
            Annuler
          </button>
        </form>
      ) : (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            setDraft(String(data.payday ?? ""));
            setEditing(true);
          }}
        >
          {data.payday ? "Changer le jour de paie" : "Régler mon jour de paie"}
        </button>
      )}
    </section>
  );
}

const monthName = (m: string) => formatMonth(m).split(" ")[0];

/** Report : ce qui reste à la fin d'un mois s'ajoute au reste à vivre du suivant. */
function CarryOver() {
  const { data, thisMonth, setCarryFrom } = useBudget();
  const { saved } = useMonthBudget();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(data.carryFrom ?? addMonths(thisMonth, -1));
  const prev = addMonths(saved.month, -1);

  return (
    <section className="card flex flex-col justify-between gap-3 p-5 lg:col-span-4" aria-label="Report du mois précédent">
      <div>
        <p className="font-medium">{data.carryFrom ? "Ce qui reste passe au mois suivant" : "Pas de report entre les mois"}</p>
        <p className="text-sm text-ink-soft">
          {data.carryFrom
            ? saved.carryIn !== 0
              ? `${saved.carryIn > 0 ? "+" : "−"}${formatEuros(Math.abs(saved.carryIn))} reportés de ${monthName(prev)}, depuis ${formatMonth(data.carryFrom)}. La provision non dépensée est reportée aussi.`
              : `Compté depuis ${formatMonth(data.carryFrom)}. La provision non dépensée est reportée aussi.`
            : "Ce qui reste à la fin d'un mois n'est pas ajouté au suivant."}
        </p>
      </div>
      {editing ? (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!draft) return;
            await setCarryFrom(draft);
            setEditing(false);
          }}
        >
          <div className="w-44">
            <label htmlFor="carry-from" className="label">
              Premier mois compté
            </label>
            <input id="carry-from" type="month" className="field" value={draft} required autoFocus onChange={(e) => setDraft(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-sm min-h-11">
            Enregistrer
          </button>
          <button type="button" className="btn btn-ghost btn-sm min-h-11" onClick={() => setEditing(false)}>
            Annuler
          </button>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setDraft(data.carryFrom ?? addMonths(thisMonth, -1));
              setEditing(true);
            }}
          >
            {data.carryFrom ? "Changer le départ" : "Activer le report"}
          </button>
          {data.carryFrom && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCarryFrom(null)}>
              Arrêter
            </button>
          )}
        </div>
      )}
    </section>
  );
}

/** La situation de départ : le premier mois part de ce montant. */
function StartCard() {
  const { data } = useBudget();
  const [editing, setEditing] = useState(false);
  const start = data.start;

  if (editing) {
    return (
      <section className="card p-5 lg:col-span-12" aria-label="Situation de départ">
        <h2 className="display mb-4 text-xl">Situation de départ</h2>
        <StartSetup initial={start} onDone={() => setEditing(false)} />
      </section>
    );
  }
  return (
    <section className="card flex flex-col justify-between gap-3 p-5 lg:col-span-4" aria-label="Situation de départ">
      <div>
        <p className="font-medium">{start ? `Départ en ${formatMonth(start.month)}` : "Pas de situation de départ"}</p>
        <p className="text-sm text-ink-soft">
          {start
            ? `${formatEuros(start.amountCents)} pour vivre, déclarés le ${shortDate(start.date)}. Ce mois-là part de ce montant.`
            : "Déclare ce qu'il te reste aujourd'hui pour démarrer sur des chiffres justes."}
        </p>
      </div>
      <button type="button" className="btn btn-ghost btn-sm self-start" onClick={() => setEditing(true)}>
        {start ? "Modifier" : "Déclarer ma situation"}
      </button>
    </section>
  );
}

/** Total des lignes du mois (au mois de départ, il diffère du calcul, qui part du montant déclaré). */
function LinesTotal({ kind }: { kind: "income" | "expense" }) {
  return <Total value={useLines(kind).total} />;
}

function Total({ value }: { value: number }) {
  return <span className="num ml-auto text-xl font-bold">{formatEuros(value)}</span>;
}

/** Le calcul du mois, posé en une ligne : revenus − charges − épargne − pockets = ce qui reste pour vivre. */
function Summary() {
  const { saved } = useMonthBudget();
  const free = saved.carryIn + saved.income - saved.expenses - saved.savings - saved.pocketsAllocated;
  const opening = saved.opening;
  const terms = opening !== null
    ? [
        { label: "Situation de départ", value: opening, sign: "" },
        { label: "Pockets", value: saved.pocketsAllocated, sign: "−", href: "#pockets" },
      ]
    : [
    ...(saved.carryIn !== 0 ? [{ label: `Report de ${monthName(addMonths(saved.month, -1))}`, value: saved.carryIn, sign: "" }] : []),
    { label: "Revenus", value: saved.income, sign: saved.carryIn !== 0 ? "+" : "" },
    { label: "Charges fixes", value: saved.expenses, sign: "−" },
    { label: "Épargne", value: saved.savings, sign: "−", href: "/epargne" },
    { label: "Pockets", value: saved.pocketsAllocated, sign: "−", href: "#pockets" },
      ];

  return (
    <section className="card p-5 sm:p-6 lg:col-span-12" aria-label="Calcul du mois">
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
            <p className="text-sm font-medium">Pour vivre et tes dépenses</p>
            <p className="num text-2xl font-bold">{formatEuros(free)}</p>
          </div>
        </div>
      </div>
      {opening !== null && (
        <p className="mt-4 text-sm text-ink-soft">
          Mois de départ : tes revenus, charges et virements de {monthName(saved.month)} sont déjà compris dans ta situation de départ. Ils comptent à partir
          de {formatMonth(addMonths(saved.month, 1))}.
        </p>
      )}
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
      {pockets.length === 0 && !adding && <EmptyNote>Aucun pocket en {formatMonth(month)}.</EmptyNote>}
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
            + Créer un pocket
          </button>
        )}
      </div>
    </>
  );
}

/** Un pocket n'existe que pour un mois : on change son nom ou son enveloppe, ou on le supprime. */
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
        <ConfirmDelete label="Supprimer le pocket" onConfirm={() => remove("items", item.id)} />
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
      // Pas de récurrence : le pocket n'existe que pour ce mois.
      start_month: month,
      end_month: month,
    });
    setBusy(false);
    if (created) onAdded(created.id);
  }

  return (
    <form onSubmit={submit} className="editor grid gap-4 sm:grid-cols-[1fr_10rem]">
      <TextField label={`Nouveau pocket pour ${formatMonth(month)}`} value={label} onChange={setLabel} placeholder="Courses, sorties, transport…" autoFocus />
      <MoneyField label="Montant" value={amount} onChange={setAmount} />
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" className="btn btn-sm min-h-10" disabled={busy || !label.trim() || amount === null}>
          Créer le pocket
        </button>
        <button type="button" className="btn btn-ghost btn-sm min-h-10" onClick={onCancel}>
          Annuler
        </button>
      </div>
    </form>
  );
}
