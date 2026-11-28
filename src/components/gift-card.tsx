import type { ReactNode } from "react";
import { daysBetween, formatEuros, voucherState, type Voucher, type VoucherState } from "@/lib/budget";

const DATE = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const formatDate = (iso: string) => DATE.format(new Date(`${iso}T00:00:00Z`));

function expiryText(v: Voucher, state: VoucherState, today: string): string {
  if (state === "used") return "Utilisé";
  if (state === "expired") return `Expiré le ${formatDate(v.expires_on)}`;
  const days = daysBetween(today, v.expires_on);
  if (days === 0) return "Expire aujourd'hui";
  if (state === "soon") return `Expire dans ${days} jour${days > 1 ? "s" : ""}`;
  return `Valable jusqu'au ${formatDate(v.expires_on)}`;
}

/** Un bon d'achat dessiné comme une carte cadeau : enseigne, montant, échéance. Orange s'il expire bientôt. */
export function GiftCard({ voucher, today, children }: { voucher: Voucher; today: string; children?: ReactNode }) {
  const state = voucherState(voucher, today);
  return (
    <article className="gift-card flex min-h-36 flex-col justify-between p-4 sm:p-5" data-state={state} aria-label={`Bon ${voucher.store}`}>
      <p className="display text-lg leading-tight [overflow-wrap:anywhere]">{voucher.store}</p>
      <div>
        <p className="num text-3xl font-bold">{formatEuros(voucher.amount_cents)}</p>
        <p className="mt-0.5 text-sm font-medium opacity-90">{expiryText(voucher, state, today)}</p>
      </div>
      {children}
    </article>
  );
}
