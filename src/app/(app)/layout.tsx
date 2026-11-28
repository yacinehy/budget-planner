import { AppShell } from "@/components/app-shell";
import { BudgetProvider } from "@/lib/store/budget-store";

// Les écrans attendent les données chargées dans le navigateur (Supabase + RLS) :
// il n'y a rien d'utile à pré-rendre, la navigation instantanée ne s'applique pas ici.
export const instant = false;

export default function BudgetLayout({ children }: LayoutProps<"/">) {
  return (
    <BudgetProvider>
      <AppShell>{children}</AppShell>
    </BudgetProvider>
  );
}
