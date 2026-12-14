"use client";

import { useEffect, useState } from "react";
import { addMonths, formatEuros, formatMonth } from "@/lib/budget";
import { useBudget } from "@/lib/store/budget-store";
import { getSupabase } from "@/lib/supabase/client";
import { DeleteAccount } from "../delete-account";
import { PaydayPicker } from "../payday-picker";
import { StartSetup } from "../start-setup";
import { Card, MoneyField, ScreenHeader } from "../ui";

const DATE = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });

/** Les réglages qu'on touche rarement : paie, budget du quotidien, report, point de départ, compte. */
export function SettingsScreen() {
  return (
    <div className="max-w-3xl">
      <ScreenHeader title="Réglages" />
      <div className="grid gap-4 lg:gap-5">
        <PaydayCard />
        <DailyBudgetCard />
        <CarryCard />
        <StartCard />
        <AccountCard />
      </div>
    </div>
  );
}

function SaveRow({ dirty, busy, onSave, saved }: { dirty: boolean; busy: boolean; onSave: () => void; saved: boolean }) {
  return (
    <div className="mt-4 flex items-center gap-3">
      <button type="button" className="btn btn-sm min-h-10" disabled={!dirty || busy} onClick={onSave}>
        Enregistrer
      </button>
      {saved && !dirty && (
        <p role="status" className="text-sm font-semibold text-gain">
          Enregistré.
        </p>
      )}
    </div>
  );
}

function PaydayCard() {
  const { data, setPayday } = useBudget();
  const [day, setDay] = useState(data.payday);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  return (
    <Card title="Ta paie">
      <PaydayPicker value={day} onChange={(d) => (setDay(d), setSaved(false))} />
      <SaveRow
        dirty={day !== data.payday}
        busy={busy}
        saved={saved}
        onSave={async () => {
          setBusy(true);
          await setPayday(day);
          setBusy(false);
          setSaved(true);
        }}
      />
    </Card>
  );
}

function DailyBudgetCard() {
  const { data, setContingency } = useBudget();
  const [amount, setAmount] = useState<number | null>(data.contingencyMonthly);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  return (
    <Card title="Budget du quotidien">
      <p className="-mt-2 mb-4 text-sm text-ink-soft">
        Ce que tu te donnes chaque mois pour les courses, sorties et petits imprévus. Il sert à prévoir les mois qui viennent ; laisse 0 si tu préfères ne pas en avoir.
      </p>
      <div className="w-40">
        <MoneyField label="Par mois" value={amount} onChange={(v) => (setAmount(v), setSaved(false))} required={false} />
      </div>
      <SaveRow
        dirty={(amount ?? 0) !== data.contingencyMonthly}
        busy={busy}
        saved={saved}
        onSave={async () => {
          setBusy(true);
          await setContingency(amount ?? 0);
          setBusy(false);
          setSaved(true);
        }}
      />
    </Card>
  );
}

function CarryCard() {
  const { data, thisMonth, setCarryFrom } = useBudget();
  const on = data.carryFrom !== null;

  return (
    <Card title="D'un mois sur l'autre">
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          className="pick mt-0.5"
          checked={on}
          onChange={(e) => setCarryFrom(e.target.checked ? (data.start?.month ?? addMonths(thisMonth, -1)) : null)}
        />
        <span>
          <span className="block font-medium">Ajouter ce qui me reste au mois suivant</span>
          <span className="text-sm text-ink-soft">S&apos;il te reste 175 € fin novembre, décembre commence avec 175 € de plus. Un mois dépassé se reporte aussi.</span>
        </span>
      </label>
    </Card>
  );
}

function StartCard() {
  const { data } = useBudget();
  const [editing, setEditing] = useState(false);
  const start = data.start;

  return (
    <Card title="Point de départ">
      {editing ? (
        <StartSetup initial={start} onDone={() => setEditing(false)} />
      ) : (
        <>
          <p className="text-sm text-ink-soft">
            {start
              ? `Ton premier mois est ${formatMonth(start.month)} : le ${DATE.format(new Date(`${start.date}T00:00:00Z`))}, il te restait ${formatEuros(start.amountCents)} pour le finir.`
              : "Pas encore de point de départ."}
          </p>
          <button type="button" className="btn btn-ghost btn-sm mt-3" onClick={() => setEditing(true)}>
            Corriger
          </button>
        </>
      )}
    </Card>
  );
}

function AccountCard() {
  const { signOut } = useBudget();
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: auth } = await getSupabase().auth.getUser();
      if (alive) setEmail(auth.user?.email ?? null);
    })();
    return () => {
      alive = false;
    };
  }, []);

  return (
    <Card title="Mon compte">
      {email && <p className="text-sm text-ink-soft">Connecté avec {email}</p>}
      <div className="mt-4 flex flex-wrap items-start gap-x-6 gap-y-3 text-sm">
        <button type="button" className="btn btn-ghost btn-sm" onClick={signOut}>
          Se déconnecter
        </button>
        <DeleteAccount />
      </div>
    </Card>
  );
}
