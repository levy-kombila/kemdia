"use client";

import { MonitorSmartphone } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { askToInstall } from "@/lib/install-prompt";

const HELP = "/infos/centre-aide#installer";

/**
 * « Installer l'application » (S9-T18) : ouvre la fenêtre du navigateur quand il en propose une, sinon les
 * explications du centre d'aide (iPhone, Firefox, page pas encore interactive). Caché dans l'application installée.
 */
export function InstallAppLink({ className = "" }: { className?: string }) {
  const router = useRouter();
  return (
    <Link
      href={HELP}
      prefetch={false}
      onClick={(event) => {
        // Ouverture dans un nouvel onglet : lien ordinaire
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        if (askToInstall(() => router.push(HELP))) event.preventDefault();
      }}
      className={`${className} [@media(display-mode:standalone)]:hidden`}
    >
      <MonitorSmartphone aria-hidden className="size-4" />
      Installer l&apos;application
    </Link>
  );
}
