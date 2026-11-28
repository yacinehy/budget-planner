"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { firstDay, formatEuros, formatMonth, lastDay, monthOfDate, unexpectedSpentIn, type Cents } from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { ConfirmDelete, EmptyNote, MoneyField, ScreenHeader, TextField, useFlash } from "../ui";

const CATEGORIES = ["autre", "santé", "voiture", "maison", "cadeau", "administratif", "sortie"];
const DAY = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", timeZone: "UTC" });

export function UnexpectedScreen() {
  const { data, month, today } = useBudget();
  const [flashId, flash] = useFlash();
  const [openId, setOpenId] = useState<string | null>(null);

  const entries = useMemo(
    () =>
      data.unexpected
        .filter((u) => monthOfDate(u.spent_on) === month)
        .sort((a, b) => b.spent_on.localeCompare(a.spent_on)),
    [data.unexpected, month],
  );
  const spent = unexpectedSpentIn(data, month);
  const defaultDate = monthOfDate(today) === month ? today : month < monthOfDate(today) ? lastDay(month) : firstDay(month);

  return (
    <>
      <ScreenHeader kicker={formatMonth(month)} title="Imprévus" total={spent} totalLabel="Dépensé ce mois-ci">
        Note une dépense dès qu&apos;elle tombe : un libellé, un montant, c&apos;est tout.
      </ScreenHeader>

      <QuickAdd defaultDate={defaultDate} onAdded={flash} />

      <ContingencyGauge spent={spent} />

      <section aria-label={`Imprévus de ${formatMonth(month)}`} className="mt-10">
        {entries.length === 0 ? (
          <EmptyNote>Rien d&apos;imprévu en {formatMonth(month)} pour l&apos;instant.</EmptyNote>
        ) : (
          <ul className="border-t-2 border-ink">
            {entries.map((u) => (
              <li key={u.id} className={`border-b border-rule ${flashId === u.id ? "just-added" : ""}`}>
                <button
                  type="button"
                  className="ledger-row w-full py-3 text-left"
                  aria-expanded={openId === u.id}
                  onClick={() => setOpenId((id) => (id === u.id ? null : u.id))}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-lg font-semibold">{u.label}</span>
                    <span className="block text-sm capitalize text-ink-soft">
                      {DAY.format(new Date(`${u.spent_on}T00:00:00Z`))} · {u.category}
                    </span>
                  </span>
                  <span className="leader" aria-hidden="true" />
                  <span className="num text-2xl font-bold">{formatEuros(u.amount_cents)}</span>
                </button>
                {openId === u.id && (
                  <div className="pb-3">
                    <DeleteEntry id={u.id} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function DeleteEntry({ id }: { id: string }) {
  const { remove } = useBudget();
  return <ConfirmDelete label="Supprimer" onConfirm={() => remove("unexpected", id)} />;
}

function QuickAdd({ defaultDate, onAdded }: { defaultDate: string; onAdded: (id: string) => void }) {
  const { insert } = useBudget();
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState<number | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [category, setCategory] = useState("autre");
  const formRef = useRef<HTMLFormElement>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!label.trim() || !amount) return;
    const created = await insert("unexpected", {
      label: label.trim(),
      amount_cents: amount,
      spent_on: date ?? defaultDate,
      category,
    });
    if (created) {
      setLabel("");
      setAmount(null);
      onAdded(created.id);
      // On revient sur le libellé pour enchaîner les saisies.
      formRef.current?.querySelector<HTMLInputElement>("input")?.focus();
    }
  }

  return (
    <form ref={formRef} onSubmit={submit} className="border-2 border-ink bg-paper p-4 shadow-[5px_5px_0_var(--color-note)] sm:p-5">
      <div className="grid grid-cols-[1fr_7.5rem] items-end gap-4 sm:grid-cols-[1fr_9rem_auto]">
        <TextField label="Quoi ?" value={label} onChange={setLabel} placeholder="Pharmacie, réparation…" />
        <MoneyField label="Combien ?" value={amount} onChange={setAmount} />
        <button type="submit" className="btn col-span-2 sm:col-span-1" disabled={!label.trim() || !amount}>
          Noter
        </button>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-ink-soft">Date et catégorie</summary>
        <div className="mt-3 grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="u-date" className="eyebrow mb-1 block text-ink-soft">
              Date
            </label>
            <input id="u-date" type="date" className="field" value={date ?? defaultDate} onChange={(e) => setDate(e.target.value || null)} />
          </div>
          <div>
            <label htmlFor="u-cat" className="eyebrow mb-1 block text-ink-soft">
              Catégorie
            </label>
            <select id="u-cat" className="field capitalize" value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>
      </details>
    </form>
  );
}

function ContingencyGauge({ spent }: { spent: Cents }) {
  const { data, setContingency } = useBudget();
  const provision = data.contingencyMonthly;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<number | null>(provision);

  const scale = Math.max(spent, provision, 1);
  const over = provision > 0 && spent > provision;
  const left = provision - spent;

  return (
    <section aria-labelledby="provision-title" className="mt-10">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="provision-title" className="display text-2xl">
          Provision
        </h2>
        {!editing && (
          <button type="button" className="text-sm font-semibold underline underline-offset-4" onClick={() => { setDraft(provision); setEditing(true); }}>
            {provision ? "Modifier la provision" : "Définir une provision"}
          </button>
        )}
      </div>

      {editing ? (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            await setContingency(draft ?? 0);
            setEditing(false);
          }}
        >
          <div className="w-36">
            <MoneyField label="Par mois" value={draft} onChange={setDraft} autoFocus />
          </div>
          <button type="submit" className="btn">Enregistrer</button>
          <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)}>Annuler</button>
        </form>
      ) : (
        <>
          <div
            className="gauge"
            data-over={over}
            role="meter"
            aria-valuemin={0}
            aria-valuemax={scale}
            aria-valuenow={spent}
            aria-label="Imprévus dépensés par rapport à la provision"
          >
            <div className="gauge-fill" style={{ width: `${(spent / scale) * 100}%` }} />
            {provision > 0 && <div className="gauge-mark" style={{ left: `${(provision / scale) * 100}%` }} />}
          </div>
          <p className={`mt-3 ${over ? "font-semibold text-stamp-ink" : "text-ink-soft"}`}>
            {provision === 0
              ? "Sans provision, seuls les imprévus réels sont déduits."
              : over
                ? `Provision dépassée de ${formatEuros(-left)}. C'est le montant réel qui est déduit.`
                : `${formatEuros(spent)} sur ${formatEuros(provision)} de provision. Il reste ${formatEuros(left)} de marge, déjà comptée dans ton reste à vivre.`}
          </p>
        </>
      )}
    </section>
  );
}
