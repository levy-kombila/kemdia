import {
  Banknote,
  CheckCircle2,
  ChevronRight,
  LifeBuoy,
  Percent,
  Store,
  Tags,
  Truck,
  Undo2,
  Users,
  Image as ImageIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SalesChart } from "@/components/vendor/SalesChart";
import { StaffShell } from "@/components/staff/StaffShell";
import { formatFCFA, formatTime } from "@/lib/format";
import { changeText } from "@/lib/vendor/sales";
import type { AdminSales } from "@kemdia/contracts";
import { hasRole } from "@kemdia/contracts/constants";
import { requireVerifiedStaff, staffApi } from "@/lib/staff/staff";

export const metadata: Metadata = { title: "Tableau de bord" };

/** Une page entière de la file : au-delà, on affiche « 100+ » (le compte exact n'est pas utile ici). */
const COUNT_LIMIT = 100;

type Todo = { href: string; icon: typeof Store; label: string; count: string | null };

/** Ce qui attend une décision (S9-T03) : les files vides ne s'affichent pas ; illisible : « - ». */
function TodoList({ items }: { items: Todo[] }) {
  const waiting = items.filter((item) => item.count !== "0");
  return (
    <section aria-labelledby="a-faire" className="rounded-xl bg-white p-4">
      <h2 id="a-faire" className="px-2 text-lg font-extrabold">
        À faire
      </h2>
      {waiting.length === 0 ? (
        <p className="text-ink-700 flex items-center gap-2 px-2 py-3 text-sm">
          <CheckCircle2 className="text-forest-600 size-5" aria-hidden /> Rien n&apos;attend de
          décision.
        </p>
      ) : (
        <ul className="divide-ink-100 divide-y">
          {waiting.map(({ href, icon: Icon, label, count }) => (
            <li key={label}>
              <Link
                href={href}
                className="hover:bg-ink-50 flex items-center gap-3 rounded-lg px-2 py-3"
              >
                <Icon className="text-brand-600 size-5 shrink-0" aria-hidden />
                <span className="w-12 shrink-0 text-xl font-extrabold tabular-nums">
                  {count ?? "-"}
                </span>
                <span className="min-w-0 flex-1 text-sm font-medium">{label}</span>
                <ChevronRight className="text-ink-400 size-5 shrink-0" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Ventes de tout Kemdia (S9-T03) : finance et administrateurs. */
function Sales({ data }: { data: AdminSales }) {
  const days = data.days.length;
  return (
    <section aria-labelledby="ventes" className="rounded-xl bg-white p-5">
      <h2 id="ventes" className="text-lg font-extrabold">
        Ventes de Kemdia, {days} derniers jours
      </h2>
      <p className="mt-1 text-2xl font-extrabold">{formatFCFA(data.current.amount)}</p>
      <p className="text-ink-500 mb-3 text-sm">
        {data.current.orders} commande{data.current.orders > 1 ? "s" : ""}, livraison comprise ·{" "}
        {changeText(data.current.amount, data.previous.amount, days)}
      </p>
      <SalesChart days={data.days} empty="Pas encore de vente sur cette période." />
    </section>
  );
}

const SHORTCUT =
  "text-brand-700 hover:bg-brand-50 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold";

/** Liste plafonnée par l'API : « 100+ » quand elle est pleine. */
const listed = (count: number, max: number) => (count >= max ? `${max}+` : String(count));

const counted = (page: { items: unknown[]; nextCursor: string | null }) =>
  page.nextCursor ? `${COUNT_LIMIT}+` : String(page.items.length);

/** Tableau de bord de l'équipe (S6-T05) : ce qui attend une décision. */
export default async function StaffHomePage() {
  const { account, token, factor } = await requireVerifiedStaff("/equipe");
  // Chaque compteur n'est lu que pour le rôle qui l'ouvre (S7.5-T04, ADR-0051)
  const catalog = hasRole(account.roles, "catalog");
  const api = staffApi();
  const finance = hasRole(account.roles, "finance");
  const [products, shops, ready, cash, refunds, images, discounts, sales] = await Promise.all([
    catalog ? api.moderationQueue(token, { status: "pending", limit: COUNT_LIMIT }) : null,
    catalog ? api.shops(token, { status: "pending", limit: COUNT_LIMIT }) : null,
    // Livraisons (S7-T02) : l'API renvoie 100 commandes prêtes au plus
    hasRole(account.roles, "logistics") ? api.readyOrders(token) : null,
    // Finance (S7.5-T05)
    finance ? api.cashToCollect(token) : null,
    finance ? api.refunds(token, "to_do") : null,
    // Logos et couvertures (S9-T12)
    catalog ? api.pendingShopImages(token) : null,
    // Fortes remises en ligne (S9-T19)
    catalog
      ? api.moderationQueue(token, {
          status: "published",
          discount: "strong",
          limit: COUNT_LIMIT,
        })
      : null,
    // Ventes de tout Kemdia (S9-T03)
    finance ? api.sales(token) : null,
  ]);

  const queues = [products, shops, images, discounts, ready, cash, refunds];
  const todo: Todo[] = [];
  if (products)
    todo.push({
      href: "/equipe/moderation",
      icon: Tags,
      label: "produits à modérer",
      count: products.ok ? counted(products.data) : null,
    });
  if (shops)
    todo.push({
      href: "/equipe/boutiques",
      icon: Store,
      label: "demandes de boutique à examiner",
      count: shops.ok ? counted(shops.data) : null,
    });
  if (images)
    todo.push({
      href: "/equipe/boutiques",
      icon: ImageIcon,
      label: "logos et couvertures de boutique à examiner",
      count: images.ok ? listed(images.data.items.length, 50) : null,
    });
  if (ready)
    todo.push({
      href: "/equipe/livraisons",
      icon: Truck,
      label: "commandes à remettre au transporteur",
      count: ready.ok
        ? ready.data.items.length >= COUNT_LIMIT
          ? `${COUNT_LIMIT}+`
          : String(ready.data.items.length)
        : null,
    });
  if (cash)
    todo.push({
      href: "/equipe/encaissements",
      icon: Banknote,
      label: "commandes en espèces à encaisser",
      count: cash.ok ? listed(cash.data.items.length, 100) : null,
    });
  if (refunds)
    todo.push({
      href: "/equipe/remboursements",
      icon: Undo2,
      label: "remboursements à faire",
      count: refunds.ok ? listed(refunds.data.items.length, 200) : null,
    });

  return (
    <StaffShell section="accueil" roles={account.roles} title={`Bonjour ${account.firstName}`}>
      <p className="text-ink-500 text-sm">
        Session confirmée jusqu&apos;à{" "}
        {factor.verifiedUntil ? formatTime(factor.verifiedUntil) : "-"}.
      </p>
      {todo.length > 0 && <TodoList items={todo} />}
      {[...queues, sales].some((r) => r && !r.ok) && (
        <p className="text-ink-500 text-sm">
          Certains chiffres sont momentanément indisponibles. Rechargez la page dans un instant.
        </p>
      )}
      {sales?.ok && <Sales data={sales.data} />}
      <ul className="flex flex-wrap gap-2">
        {/* Pas une file à vider : une vraie liquidation y reste (S9-T19). Caché quand il n'y en a aucune. */}
        {discounts?.ok && discounts.data.items.length > 0 && (
          <li>
            <Link href="/equipe/moderation?statut=remises" className={SHORTCUT}>
              <Percent className="size-4" aria-hidden /> Fortes remises à surveiller :{" "}
              {counted(discounts.data)}
            </Link>
          </li>
        )}
        {hasRole(account.roles, "support") && (
          <li>
            <Link href="/equipe/clients" className={SHORTCUT}>
              <LifeBuoy className="size-4" aria-hidden /> Retrouver un client
            </Link>
          </li>
        )}
        {account.roles.includes("admin") && (
          <li>
            <Link href="/equipe/utilisateurs" className={SHORTCUT}>
              <Users className="size-4" aria-hidden /> Gérer l&apos;équipe
            </Link>
          </li>
        )}
      </ul>
    </StaffShell>
  );
}
