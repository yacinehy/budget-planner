"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  formatEuros,
  formatMonth,
  projectSavings,
  type SavingsBalance,
} from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { SavingsChart } from "../savings-chart";
import {
  Card,
  ConfirmDelete,
  EmptyNote,
  MoneyField,
  ScreenHeader,
  Segmented,
  useFlash,
} from "../ui";
import { LinesSection, useLines } from "../lines";

type Horizon = "6" | "12" | "24";
type Adds = "transfers" | "leftover";

const HORIZON_LABEL: Record<Horizon, string> = {
  "6": "6 mois",
  "12": "1 an",
  "24": "2 ans",
};
const DATE = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const SHORT_DATE = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const asDate = (iso: string) => new Date(`${iso}T00:00:00Z`);

export function SavingsScreen() {
  const { data, thisMonth, month } = useBudget();
  const [horizon, setHorizon] = useState<Horizon>("12");
  const [adds, setAdds] = useState<Adds>("transfers");
  const [flashId, flash] = useFlash();
  
  const { total: monthlyTransfers } = useLines("saving");

  const { latest, points } = useMemo(
    () =>
      projectSavings(data, thisMonth, {
        horizon: Number(horizon),
        withLeftover: adds === "leftover",
      }),
    [data, thisMonth, horizon, adds],
  );
  const end = points.at(-1)!;
  const now = points.findLast((p) => p.month <= thisMonth)?.amount ?? 0;
  const gain = end.amount - now;
  const empty = points.every((p) => p.amount === 0);

  return (
    <>
      <ScreenHeader title="Épargne">
        Ce que tu as de côté, et où tu en seras dans quelques mois.
      </ScreenHeader>

      <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
        <section
          className="hero-card flex flex-col justify-between gap-6 p-6 sm:p-7 lg:col-span-4"
          aria-label="Épargne actuelle"
        >
          <div>
            <p className="font-medium opacity-85">
              {latest
                ? `De côté au ${SHORT_DATE.format(asDate(latest.noted_on))}`
                : "Rien de noté pour l'instant"}
            </p>
            <p className="num mt-2 text-5xl font-bold">
              {formatEuros(latest?.amount_cents ?? 0)}
            </p>
          </div>
          <div>
            <p className="text-sm opacity-85">
              Dans {HORIZON_LABEL[horizon]}, en {formatMonth(end.month)}
            </p>
            <p className="num text-3xl font-bold">{formatEuros(end.amount)}</p>
            <p className="mt-1 text-sm font-medium">
              {gain >= 0
                ? `+${formatEuros(gain)} par rapport à aujourd'hui`
                : `${formatEuros(-gain)} de moins qu'aujourd'hui`}
            </p>
          </div>
        </section>

        <Card
          title="Dans les mois qui viennent"
          className="lg:col-span-8"
          aside={
            <Segmented<Horizon>
              legend="Horizon"
              hideLegend
              value={horizon}
              onChange={setHorizon}
              options={(["6", "12", "24"] as const).map((h) => ({
                value: h,
                label: HORIZON_LABEL[h],
              }))}
            />
          }
        >
          <Segmented<Adds>
            legend="Chaque mois, je mets de côté"
            value={adds}
            onChange={setAdds}
            options={[
              { value: "transfers", label: "Ce que j'ai prévu" },
              { value: "leftover", label: "+ tout ce qui me reste" },
            ]}
          />
          <div className="mt-6">
            {empty ? (
              <EmptyNote>
                Note ce que tu as de côté, ou ce que tu veux mettre de côté chaque mois, juste en dessous : la courbe apparaîtra ici.
              </EmptyNote>
            ) : (
              <SavingsChart
                points={points}
                today={thisMonth}
                label={`Épargne jusqu'en ${formatMonth(end.month)}`}
                height={260}
              />
            )}
          </div>
          {!empty && (
            <>
              <p className="mt-3 text-sm text-ink-soft">
                Les pointillés montrent la suite prévue
                {adds === "leftover"
                  ? ", si tout ce qui te reste chaque mois part de côté."
                  : `, avec ${formatEuros(monthlyTransfers)} mis de côté en ${formatMonth(month)}.`}
              </p>
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer font-semibold text-ink-soft">
                  Voir les chiffres mois par mois
                </summary>
                <table className="mt-3 w-full max-w-md">
                  <thead className="text-left text-ink-soft">
                    <tr>
                      <th className="py-1 font-normal">Mois</th>
                      <th className="py-1 text-right font-normal">Ajouté</th>
                      <th className="py-1 text-right font-normal">Épargne</th>
                    </tr>
                  </thead>
                  <tbody>
                    {points.map((p) => (
                      <tr key={p.month} className="border-t border-line">
                        <td className="py-1.5 capitalize">
                          {formatMonth(p.month)}
                          {p.kind === "actual" && (
                            <span className="text-ink-soft"> · noté</span>
                          )}
                        </td>
                        <td className="num py-1.5 text-right">
                          {p.kind === "actual"
                            ? ""
                            : `${p.added >= 0 ? "+" : "−"}${formatEuros(Math.abs(p.added))}`}
                        </td>
                        <td className="num py-1.5 text-right font-semibold">
                          {formatEuros(p.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </>
          )}
        </Card>

        <Card title="Ce que j'ai de côté" className="lg:col-span-5">
          <p className="-mt-2 text-sm text-ink-soft">
            Le total de ton épargne. Mets-le à jour de temps en temps.
          </p>
          <BalanceForm onAdded={flash} />
          <BalanceList flashId={flashId} />
        </Card>

        <Card
          title="Chaque mois, je mets de côté"
          aside={
            <span className="num ml-auto text-xl font-bold">
              {formatEuros(monthlyTransfers)}
            </span>
          }
          className="lg:col-span-7"
        >
          <p className="-mt-2 mb-4 text-sm text-ink-soft">
            Cet argent est mis à part tous les mois, comme une dépense fixe.
          </p>
          <LinesSection kind="saving" />
        </Card>
      </div>
    </>
  );
}

function BalanceForm({ onAdded }: { onAdded: (id: string) => void }) {
  const { insert, today } = useBudget();
  const [amount, setAmount] = useState<number | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const notedOn = date ?? today;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (amount === null || !notedOn) return;
    setBusy(true);
    const created = await insert("savings", {
      noted_on: notedOn,
      amount_cents: amount,
    });
    setBusy(false);
    if (created) {
      setAmount(null);
      setDate(null);
      onAdded(created.id);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="mt-4 grid grid-cols-[1fr_auto] items-end gap-x-3 gap-y-3"
    >
      <MoneyField label="Aujourd'hui, j'ai" value={amount} onChange={setAmount} />
      <div className="min-w-0">
        <label htmlFor="releve-date" className="label">
          Au
        </label>
        <input
          id="releve-date"
          type="date"
          className="field"
          value={notedOn}
          max={today}
          required
          onChange={(e) => setDate(e.target.value || null)}
        />
      </div>
      <button
        type="submit"
        className="btn col-span-2 justify-self-start"
        disabled={busy || amount === null}
      >
        Mettre à jour
      </button>
    </form>
  );
}

function BalanceList({ flashId }: { flashId: string | null }) {
  const { data } = useBudget();
  const list = [...data.savings].sort((a, b) =>
    b.noted_on.localeCompare(a.noted_on),
  );

  if (list.length === 0) {
    return (
      <div className="mt-6">
        <EmptyNote>
          Rien de noté pour l&apos;instant.
        </EmptyNote>
      </div>
    );
  }
  return (
    <ul className="mt-6 divide-y divide-line">
      {list.map((b, i) => (
        <BalanceRow
          key={b.id}
          balance={b}
          previous={list[i + 1]}
          flash={flashId === b.id}
        />
      ))}
    </ul>
  );
}

function BalanceRow({
  balance,
  previous,
  flash,
}: {
  balance: SavingsBalance;
  previous?: SavingsBalance;
  flash: boolean;
}) {
  const { remove } = useBudget();
  const [confirming, setConfirming] = useState(false);
  const delta = previous ? balance.amount_cents - previous.amount_cents : null;

  return (
    <li className={`py-3 ${flash ? "just-added" : ""}`}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0">
          <span className="block">{DATE.format(asDate(balance.noted_on))}</span>
          {delta !== null && (
            <span className="text-sm text-ink-soft">
              {delta >= 0 ? "+" : "−"}
              {formatEuros(Math.abs(delta))} depuis le précédent
            </span>
          )}
        </span>
        <span className="flex items-baseline gap-3">
          <span className="num text-lg font-semibold">
            {formatEuros(balance.amount_cents)}
          </span>
          <button
            type="button"
            className="link text-sm"
            onClick={() => setConfirming((c) => !c)}
            aria-expanded={confirming}
          >
            Supprimer
          </button>
        </span>
      </div>
      {confirming && (
        <div className="mt-2">
          <ConfirmDelete
            label="Confirmer la suppression"
            onConfirm={() => remove("savings", balance.id)}
          />
        </div>
      )}
    </li>
  );
}
