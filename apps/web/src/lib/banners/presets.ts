import type { BannerTheme } from "@kemdia/contracts/constants";

/** Ce que le formulaire d'une publicité montre au départ. */
export interface BannerDraft {
  title: string;
  subtitle: string | null;
  buttonLabel: string | null;
  link: string | null;
  theme: BannerTheme;
  startsOn: string | null;
  endsOn: string | null;
  published: boolean;
}

const MODELS: Record<
  BannerTheme,
  { title: string; subtitle: string; buttonLabel: string; link: string; days?: [string, string] }
> = {
  christmas: {
    title: "Joyeux Noël avec Kemdia",
    subtitle: "Trouvez des idées cadeaux chez les vendeurs du Gabon.",
    buttonLabel: "Voir les rayons",
    link: "/categories",
    days: ["12-01", "12-26"],
  },
  new_year: {
    title: "Bonne et heureuse année !",
    subtitle: "Toute l'équipe Kemdia vous souhaite le meilleur.",
    buttonLabel: "Découvrir Kemdia",
    link: "/categories",
    days: ["12-27", "01-10"],
  },
  independence: {
    title: "Bonne fête de l'Indépendance",
    subtitle: "Fiers du Gabon et de ses commerçants.",
    buttonLabel: "Voir les rayons",
    link: "/categories",
    days: ["08-10", "08-18"],
  },
  sales: {
    title: "Les promotions du moment",
    subtitle: "Des prix réduits, chez les vendeurs du Gabon.",
    buttonLabel: "Voir les promotions",
    link: "/promotions",
  },
  announcement: {
    title: "Ouvrez votre boutique sur Kemdia",
    subtitle: "Présentez vos produits à tout le Gabon.",
    buttonLabel: "Devenir vendeur",
    link: "/vendre",
  },
};

/** Dates de la fête en cours, sinon de la prochaine (« 12-27 » → « 01-10 » passe d'une année à l'autre). */
export function nextDates([start, end]: [string, string], today: string): [string, string] {
  const year = Number(today.slice(0, 4));
  for (const y of [year - 1, year]) {
    const last = `${end < start ? y + 1 : y}-${end}`;
    if (last >= today) return [`${y}-${start}`, last];
  }
  return [`${year + 1}-${start}`, `${end < start ? year + 2 : year + 1}-${end}`];
}

/** Publicité préremplie pour un événement, publiée dès l'enregistrement si l'équipe ne change rien. */
export function draftFor(theme: BannerTheme, now: Date = new Date()): BannerDraft {
  const { days, ...text } = MODELS[theme];
  // Libreville : UTC+1 toute l'année
  const today = new Date(now.getTime() + 60 * 60_000).toISOString().slice(0, 10);
  const [startsOn, endsOn] = days ? nextDates(days, today) : [null, null];
  return { ...text, theme, startsOn, endsOn, published: true };
}

/** « https://kemdia.com/promotions », collé depuis le navigateur, devient « /promotions ». */
export function siteLink(raw: string): string {
  const path = raw.trim().replace(/^https?:\/\/(?:www\.)?kemdia\.com(?=[/?#]|$)/i, "");
  return path === "" && raw.trim() ? "/" : path;
}
