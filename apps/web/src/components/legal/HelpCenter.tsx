import { SHOP_CLOSURE_WAIT_DAYS } from "@kemdia/contracts/constants";
import Link from "next/link";
import type { ReactNode } from "react";
import { salesOpen } from "@/lib/sales";
import { SITE } from "@/lib/site";

const A = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="text-brand-700 font-semibold underline">
    {children}
  </Link>
);

/** Centre d'aide (S9-T16) : seulement ce qui existe déjà sur le site ; rien sur les commandes tant qu'elles sont fermées. */
export function HelpCenter() {
  const questions: [question: string, answer: ReactNode, id?: string][] = [
    [
      "Qu'est-ce que Kemdia ?",
      <>
        Une place de marché : plusieurs vendeurs du Gabon y présentent leurs produits. L&apos;équipe
        Kemdia examine chaque boutique et chaque nouvelle fiche produit avant de la montrer.
      </>,
    ],
    [
      "Comment trouver un produit ou une boutique ?",
      <>
        Utilisez la recherche en haut de la page, parcourez <A href="/categories">les rayons</A>, ou
        ouvrez <A href="/boutiques">la liste des boutiques</A> pour choisir votre ville.
      </>,
    ],
    ...(salesOpen()
      ? []
      : ([
          [
            "Puis-je déjà commander ?",
            <>
              Pas encore : la commande, le paiement et la livraison ouvriront bientôt. En attendant,
              vous pouvez regarder les produits et garder vos favoris.
            </>,
          ],
        ] satisfies [string, ReactNode][])),
    [
      "Comment créer un compte ?",
      <>
        Ouvrez <A href="/inscription">la page d&apos;inscription</A>, puis saisissez le code reçu
        par e-mail. S&apos;il n&apos;arrive pas, regardez aussi dans les courriers indésirables.
      </>,
    ],
    [
      "Comment suivre une boutique ?",
      <>
        Connectez-vous, ouvrez la page de la boutique, puis touchez « Suivre ». Vous recevez ses
        nouveautés par e-mail, une fois par semaine au plus. Pour changer d&apos;avis :{" "}
        <A href="/compte/boutiques">Mes boutiques suivies</A>.
      </>,
    ],
    [
      "J'ai oublié mon mot de passe",
      <>
        Demandez un code sur la page <A href="/mot-de-passe-oublie">Mot de passe oublié</A>, puis
        choisissez un nouveau mot de passe.
      </>,
    ],
    [
      "Comment installer Kemdia sur mon téléphone ?",
      <>
        Sur Android, avec Chrome : ouvrez le menu ⋮, puis « Ajouter à l&apos;écran d&apos;accueil »
        ou « Installer l&apos;application ». Sur iPhone, avec Safari : touchez le bouton Partager
        (parfois rangé dans le menu ⋯), puis « Sur l&apos;écran d&apos;accueil ». L&apos;icône
        Kemdia ouvre ensuite le site comme une application. C&apos;est gratuit, et une connexion
        Internet reste nécessaire. Sur iPhone, l&apos;application peut vous demander de vous
        connecter une nouvelle fois.
      </>,
      "installer",
    ],
    [
      "Comment vendre sur Kemdia ?",
      <>
        Lisez <A href="/vendre">Vendre sur Kemdia</A>, puis envoyez votre demande de boutique. Vous
        recevez un e-mail quand l&apos;équipe a décidé.
      </>,
    ],
    [
      "Comment fermer ma boutique ?",
      <>
        Appelez le {SITE.supportPhone} : l&apos;équipe Kemdia la ferme avec vous.
        {salesOpen() && (
          <>
            {" "}
            Avant, archivez vos produits et terminez vos commandes. La fermeture définitive se fait{" "}
            {SHOP_CLOSURE_WAIT_DAYS} jours après votre dernière livraison, une fois vos ventes
            payées.
          </>
        )}
      </>,
    ],
    [
      "Un problème sur le site ?",
      <>
        Appelez le {SITE.supportPhone}, ou <A href="/signaler-un-probleme">signalez un problème</A>{" "}
        (compte nécessaire).
      </>,
    ],
  ];
  return (
    <>
      {questions.map(([question, answer, id]) => (
        <section key={question} id={id} className={id && "scroll-mt-48"}>
          <h2 className="text-ink-900 text-xl font-bold">{question}</h2>
          <p>{answer}</p>
        </section>
      ))}
    </>
  );
}
