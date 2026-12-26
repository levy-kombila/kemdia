import type { Role } from "@kemdia/contracts/constants";
import type { ReactNode } from "react";
import { Breadcrumbs, type Crumb } from "@/components/catalog/Breadcrumbs";
import { FormAlert } from "@/components/ui/Field";
import { StaffMenu, type StaffSection } from "./StaffMenu";

/**
 * Cadre des pages de l'équipe (S6-T05) : fil d'Ariane, menu par thème (`StaffMenu`),
 * avis de la dernière action et contenu. Seuls les liens des rôles du membre sont montrés (l'API refuse de toute façon
 * les autres).
 */
export function StaffShell({
  section,
  roles,
  title,
  crumbs = [],
  notice,
  error,
  children,
}: {
  section: StaffSection;
  roles: readonly Role[];
  title: string;
  crumbs?: Crumb[];
  notice?: string | null;
  error?: string | null;
  children: ReactNode;
}) {
  const items: Crumb[] = [{ label: "Équipe", href: "/equipe" }, ...crumbs];
  return (
    <div className="container-page py-6">
      <Breadcrumbs
        items={section === "accueil" && crumbs.length === 0 ? [{ label: "Équipe" }] : items}
      />
      <div className="grid gap-4 lg:grid-cols-[14rem_1fr] lg:gap-6">
        <StaffMenu section={section} roles={roles} />
        <div className="min-w-0 space-y-4">
          <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
          {notice && <FormAlert tone="info">{notice}</FormAlert>}
          {error && <FormAlert>{error}</FormAlert>}
          {children}
        </div>
      </div>
    </div>
  );
}

// Pastille partagée avec l'espace vendeur (S6-T06)
export { StatusBadge } from "@/components/ui/StatusBadge";
