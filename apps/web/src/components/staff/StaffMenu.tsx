import { hasRole, type Role, type StaffRole } from "@kemdia/contracts/constants";
import {
  ChevronDown,
  BadgePercent,
  Banknote,
  FileText,
  IdCard,
  ScrollText,
  Settings,
  Undo2,
  LayoutDashboard,
  Layers,
  LifeBuoy,
  Megaphone,
  ShieldCheck,
  Store,
  Tags,
  Truck,
  Users,
  MessageSquare,
  Bug,
  Ticket,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";

export type StaffSection =
  | "accueil"
  | "boutiques"
  | "verifications"
  | "livraisons"
  | "moderation"
  | "fiches"
  | "avis"
  | "import"
  | "publicites"
  | "clients"
  | "signalements"
  | "beta"
  | "utilisateurs"
  | "factures"
  | "encaissements"
  | "remboursements"
  | "codes-promo"
  | "reglages"
  | "journal"
  | "securite";

type MenuLink = {
  id: StaffSection;
  label: string;
  href: string;
  icon: typeof Store;
  role?: StaffRole;
};

/** Menu de l'équipe, rangé par thème (S9-T03) ; chaque lien n'est montré qu'au rôle qui l'ouvre (S7.5-T04, ADR-0051). */
const GROUPS: { title: string | null; links: MenuLink[] }[] = [
  {
    title: null,
    links: [{ id: "accueil", label: "Tableau de bord", href: "/equipe", icon: LayoutDashboard }],
  },
  {
    title: "Catalogue",
    links: [
      {
        id: "moderation",
        label: "Modération",
        href: "/equipe/moderation",
        icon: Tags,
        role: "catalog",
      },
      {
        id: "fiches",
        label: "Fiches produits",
        href: "/equipe/fiches",
        icon: Layers,
        role: "catalog",
      },
      {
        id: "avis",
        label: "Avis clients",
        href: "/equipe/avis",
        icon: MessageSquare,
        role: "catalog",
      },
      {
        id: "import",
        label: "Import du catalogue",
        href: "/equipe/import",
        icon: Upload,
        role: "catalog",
      },
      {
        id: "publicites",
        label: "Publicités",
        href: "/equipe/a-la-une",
        icon: Megaphone,
        role: "catalog",
      },
    ],
  },
  {
    title: "Vendeurs",
    links: [
      {
        id: "boutiques",
        label: "Boutiques",
        href: "/equipe/boutiques",
        icon: Store,
        role: "catalog",
      },
      {
        id: "verifications",
        label: "Vérifications",
        href: "/equipe/verifications",
        icon: IdCard,
        role: "catalog",
      },
    ],
  },
  {
    title: "Clients",
    links: [
      {
        id: "livraisons",
        label: "Livraisons",
        href: "/equipe/livraisons",
        icon: Truck,
        role: "logistics",
      },
      { id: "clients", label: "Clients", href: "/equipe/clients", icon: LifeBuoy, role: "support" },
      {
        id: "signalements",
        label: "Signalements",
        href: "/equipe/signalements",
        icon: Bug,
        role: "support",
      },
    ],
  },
  {
    title: "Finance",
    links: [
      {
        id: "encaissements",
        label: "Encaissements",
        href: "/equipe/encaissements",
        icon: Banknote,
        role: "finance",
      },
      {
        id: "remboursements",
        label: "Remboursements",
        href: "/equipe/remboursements",
        icon: Undo2,
        role: "finance",
      },
      {
        id: "factures",
        label: "Factures",
        href: "/equipe/factures",
        icon: FileText,
        role: "finance",
      },
      {
        id: "codes-promo",
        label: "Codes promo",
        href: "/equipe/codes-promo",
        icon: BadgePercent,
        role: "finance",
      },
      {
        id: "reglages",
        label: "Réglages",
        href: "/equipe/reglages",
        icon: Settings,
        role: "finance",
      },
    ],
  },
  {
    title: "Administration",
    links: [
      {
        id: "utilisateurs",
        label: "Utilisateurs",
        href: "/equipe/utilisateurs",
        icon: Users,
        role: "admin",
      },
      { id: "beta", label: "Bêta fermée", href: "/equipe/beta", icon: Ticket, role: "admin" },
      { id: "journal", label: "Journal", href: "/equipe/journal", icon: ScrollText, role: "admin" },
      { id: "securite", label: "Sécurité", href: "/equipe/securite", icon: ShieldCheck },
    ],
  },
];

type Group = (typeof GROUPS)[number];

function MenuGroups({ groups, section }: { groups: Group[]; section: StaffSection }) {
  return groups.map((group) => (
    <div key={group.title ?? "accueil"} className="pb-1">
      {group.title && (
        <p className="text-ink-500 px-3 pb-1 pt-3 text-xs font-semibold">{group.title}</p>
      )}
      <ul>
        {group.links.map(({ id, label, href, icon: Icon }) => (
          <li key={id}>
            <Link
              href={href}
              aria-current={id === section ? "page" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold",
                id === section ? "bg-brand-600 text-white" : "text-ink-800 hover:bg-ink-50",
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden /> {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  ));
}

/**
 * Sur téléphone, un menu à ouvrir (`details` : marche aussi sans JavaScript ou sur un réseau lent) ; vingt liens
 * défilants ne se lisaient pas. Sur ordinateur, une colonne toujours visible. Un seul des deux est affiché.
 */
export function StaffMenu({ section, roles }: { section: StaffSection; roles: readonly Role[] }) {
  const groups = GROUPS.map((group) => ({
    ...group,
    links: group.links.filter((link) => !link.role || hasRole(roles, link.role)),
  })).filter((group) => group.links.length > 0);
  const current = groups.flatMap((g) => g.links).find((link) => link.id === section);
  return (
    <nav aria-label="Espace de l'équipe">
      {/* `key` : refermé quand on change de page */}
      <details key={section} className="group rounded-xl bg-white lg:hidden">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 font-semibold">
          <span className="text-ink-500 font-normal">Menu :</span>
          <span className="flex-1">{current?.label}</span>
          <ChevronDown className="size-5 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="border-ink-100 border-t p-2">
          <MenuGroups groups={groups} section={section} />
        </div>
      </details>
      <div className="hidden rounded-xl bg-white p-2 lg:block">
        <MenuGroups groups={groups} section={section} />
      </div>
    </nav>
  );
}
