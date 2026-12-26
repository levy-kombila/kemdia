import {
  Banknote,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  PackageX,
  ShieldCheck,
  ShoppingBag,
  TriangleAlert,
  Users,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { VendorDashboard as Dashboard } from "@kemdia/contracts";
import { cn } from "@/lib/cn";
import { formatDateTime, formatFCFA } from "@/lib/format";
import { changeText } from "@/lib/vendor/sales";
import { SalesChart } from "./SalesChart";

function Figure({
  icon: Icon,
  label,
  value,
  note,
}: {
  icon: typeof Users;
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className="rounded-xl bg-white p-4">
      <dt className="text-ink-500 flex items-center gap-2 text-sm font-medium">
        <Icon className="size-4 shrink-0" aria-hidden /> {label}
      </dt>
      <dd>
        <span className="mt-1 block text-xl font-extrabold sm:text-2xl">{value}</span>
        <span className="text-ink-500 text-xs">{note}</span>
      </dd>
    </div>
  );
}

function Task({
  href,
  icon: Icon,
  urgent = false,
  children,
}: {
  href: string;
  icon: typeof Users;
  urgent?: boolean;
  children: ReactNode;
}) {
  return (
    <li>
      <Link href={href} className="hover:bg-ink-50 flex items-center gap-3 rounded-lg px-2 py-3">
        <Icon
          className={cn("size-5 shrink-0", urgent ? "text-brand-600" : "text-ink-500")}
          aria-hidden
        />
        <span className="min-w-0 flex-1 text-sm">{children}</span>
        <ChevronRight className="text-ink-400 size-5 shrink-0" aria-hidden />
      </Link>
    </li>
  );
}

const many = (n: number, one: string, more: string) => `${n} ${n > 1 ? more : one}`;

/** Chiffres de la boutique (S9-T03) : ce qui attend le vendeur d'abord, puis ses ventes et l'état de ses produits. */
export function VendorDashboard({
  data,
  kycToDo,
}: {
  data: Dashboard;
  /** Vérification de la boutique pas encore envoyée ou à corriger */
  kycToDo: boolean;
}) {
  const { orders, sales, products, followers } = data;
  const days = sales.days.length;
  const nothing =
    orders.toProcess === 0 && products.lowStock === 0 && products.rejected === 0 && !kycToDo;
  return (
    <>
      <section aria-labelledby="a-faire" className="rounded-xl bg-white p-4">
        <h2 id="a-faire" className="px-2 text-lg font-extrabold">
          À faire
        </h2>
        {nothing ? (
          <p className="text-ink-700 flex items-center gap-2 px-2 py-3 text-sm">
            <CheckCircle2 className="text-forest-600 size-5" aria-hidden /> Rien à faire pour
            l&apos;instant.
          </p>
        ) : (
          <ul className="divide-ink-100 divide-y">
            {orders.toProcess > 0 && (
              <Task href="/vendeur/commandes?statut=pending" icon={ClipboardList} urgent>
                <strong>
                  {many(orders.toProcess, "commande à accepter", "commandes à accepter")} ou refuser
                </strong>
                {orders.nextDueAt && (
                  <span className="text-ink-500 block">
                    Première réponse attendue avant le {formatDateTime(orders.nextDueAt)}
                  </span>
                )}
              </Task>
            )}
            {products.lowStock > 0 && (
              <Task
                href="/vendeur/produits?stock=bas"
                icon={TriangleAlert}
                urgent={products.outOfStock > 0}
              >
                <strong>{many(products.lowStock, "produit", "produits")} à réapprovisionner</strong>
                {products.outOfStock > 0 && (
                  <span className="text-ink-500 block">
                    dont {products.outOfStock} sans aucun article à vendre
                  </span>
                )}
              </Task>
            )}
            {products.rejected > 0 && (
              <Task href="/vendeur/produits?statut=rejected" icon={PackageX}>
                <strong>{many(products.rejected, "produit refusé", "produits refusés")}</strong> à
                corriger
              </Task>
            )}
            {kycToDo && (
              <Task href="/vendeur/verification" icon={ShieldCheck}>
                <strong>Vérification de la boutique</strong> : nécessaire pour recevoir
                l&apos;argent de vos ventes
              </Task>
            )}
          </ul>
        )}
      </section>

      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Figure
          icon={Banknote}
          label={`Ventes, ${days} jours`}
          value={formatFCFA(sales.current.amount)}
          note={changeText(sales.current.amount, sales.previous.amount, days)}
        />
        <Figure
          icon={ShoppingBag}
          label={`Commandes, ${days} jours`}
          value={String(sales.current.orders)}
          note="acceptées et non annulées"
        />
        <Figure
          icon={CheckCircle2}
          label="Produits en ligne"
          value={String(products.published)}
          note={
            products.pending > 0
              ? `${products.pending} en attente de validation`
              : "visibles des clients"
          }
        />
        <Figure
          icon={Users}
          label="Abonnés"
          value={String(followers)}
          note={followers > 1 ? "clients suivent la boutique" : "client suit la boutique"}
        />
      </dl>

      <section aria-labelledby="ventes" className="rounded-xl bg-white p-5">
        <h2 id="ventes" className="text-lg font-extrabold">
          Ventes des {days} derniers jours
        </h2>
        <p className="text-ink-500 mb-3 text-sm">
          Montant de vos articles, avant la commission de Kemdia.
        </p>
        <SalesChart days={sales.days} />
      </section>
    </>
  );
}
