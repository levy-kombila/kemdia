/**
 * Livraison au Gabon (phase 1) : zones, villes, quartiers, frais - S5-T02, ADR-0024.
 * Barèmes repris de l'ancien projet (scripts/insert_location_data.py), déplacés du site vers le contrat :
 * l'API calcule ici le montant FACTURÉ, le site la même estimation d'affichage. S7-T01 : le barème des zones est
 * réglable par un administrateur (paramètre `zones`) ; changer une ville ou un supplément = une PR.
 *
 * Quartiers (S9-T21, ADR-0084) : liste officielle des arrondissements, loi du 27 juin 2025 (Journal officiel n° 72 Ter),
 * ajoutée aux noms déjà connus du site : un nom déjà enregistré par une boutique ou une commande ne se retire jamais.
 * « Libreville » couvre le Grand Libreville : « Akanda - … », « Owendo - … », « Ntoum - … ».
 *
 * Ce fichier n'importe RIEN (utilisable par le navigateur et par la couche application de l'API).
 */

export const ZONE_IDS = ["zone_1", "zone_2", "zone_3", "zone_4"] as const;
export type ZoneId = (typeof ZONE_IDS)[number];

export type DeliveryZone = {
  id: ZoneId;
  label: string;
  baseFee: number;
  freeThreshold: number;
  daysMin: number;
  daysMax: number;
};

export type City = {
  id: string;
  name: string;
  zone: ZoneId;
  surcharge: number;
  neighborhoods: readonly string[];
};

export const COUNTRY = { code: "GA", name: "Gabon", currency: "XAF", phoneCode: "+241" } as const;

const ZONE_LIST: Record<ZoneId, DeliveryZone> = {
  zone_1: {
    id: "zone_1",
    label: "Libreville / Grand Libreville",
    baseFee: 0,
    freeThreshold: 25000,
    daysMin: 1,
    daysMax: 2,
  },
  zone_2: {
    id: "zone_2",
    label: "Grandes villes",
    baseFee: 2000,
    freeThreshold: 50000,
    daysMin: 2,
    daysMax: 3,
  },
  zone_3: {
    id: "zone_3",
    label: "Villes secondaires",
    baseFee: 3000,
    freeThreshold: 75000,
    daysMin: 3,
    daysMax: 4,
  },
  zone_4: {
    id: "zone_4",
    label: "Zones éloignées",
    baseFee: 4000,
    freeThreshold: 100000,
    daysMin: 4,
    daysMax: 7,
  },
};

const CITY_LIST: City[] = [
  {
    id: "libreville",
    name: "Libreville",
    zone: "zone_1",
    surcharge: 0,
    neighborhoods: [
      "Abénélang",
      "ACAE",
      "Adzébé-Sibang",
      "Aéroport",
      "Akanda - 1er Campement",
      "Akanda - Avormbam",
      "Akanda - Bolokobouet",
      "Akanda - Cap Caravane",
      "Akanda - Cap Esterias",
      "Akanda - Cité Amissa",
      "Akanda - Gabaga",
      "Akanda - Iyalala",
      "Akanda - Makwengue",
      "Akanda - Malibé 1",
      "Akanda - Malibé 2",
      "Akanda - Marseille",
      "Akanda - Mveng-Ayong",
      "Akanda - Santa-Clara",
      "Akébé",
      "Akébé Frontière",
      "Akébé Plaine",
      "Akébé-Ville",
      "Akémindjogoni",
      "Akougbe",
      "Alénakiri",
      "Alibandeng",
      "Ambilambani",
      "Ambowé",
      "Ancienne Sobraga",
      "Angondjé",
      "Archevêché",
      "Atong-Abé",
      "Atsib-Ntsos",
      "Avéa",
      "Avenue de Cointet",
      "Awendjé",
      "Awendjé II",
      "Awendjé Zone B2",
      "Bambouchine",
      "Bangos",
      "Baraka",
      "Baraka Mission",
      "Bas de Gué-Gué",
      "Batavéa",
      "Batterie IV",
      "Beau-Séjour",
      "Bel-Air",
      "Belle-Vue",
      "Belle-Vue 2",
      "Belles Peintures",
      "Bessieux",
      "Bisségué",
      "Bizango-Rail",
      "Camp Baraka",
      "Camp Boirot",
      "Camp de Gaulle",
      "Camp des Boys",
      "Carrefour Boulingui",
      "Carrefour Hassan",
      "Chambre de Commerce",
      "Charbonnages",
      "CHUL",
      "Cinq Palmiers",
      "Cité Damas",
      "Cité de la Caisse",
      "Cité de la Démocratie",
      "Cité Mebiame",
      "Cité Pompidou",
      "Cocotiers",
      "Cosmopark",
      "Damien",
      "Derrière l'Hôpital",
      "Derrière l'Hôpital militaire",
      "Derrière la Prison",
      "Derrière Mbolo",
      "Diba-Diba",
      "Dragon",
      "École Normale",
      "ENA",
      "Fonction Publique",
      "FOPI",
      "Glass",
      "Golf",
      "Gros Bouquet",
      "Gué-Gué",
      "Hauts de Gué-Gué",
      "Hollando",
      "Hôtel de Ville",
      "IAI",
      "INJS",
      "IUSO",
      "Jean-Paul II",
      "Jeanne Ebori",
      "Jeanne et Blanche",
      "Kalikak",
      "Kinguélé",
      "La Campagne",
      "La Peyrie",
      "Lac Bleu",
      "Lalala",
      "Lalala à droite",
      "Lalala à gauche",
      "Lalala Dakar",
      "Likouala",
      "London",
      "Louis",
      "Marché Bananes",
      "Melen",
      "Mikolongo",
      "Mindoubé",
      "Mont-Bouët",
      "Montagne Sainte",
      "Montalier",
      "Nkembo",
      "Nkembo Marché",
      "Nkembo Messanza",
      "Nombakélé-Nord",
      "Nombakélé-Sud",
      "Ntoum",
      "Ntoum - Akamaguê",
      "Ntoum - Alarmitang",
      "Ntoum - Andock-Assi",
      "Ntoum - Andzong",
      "Ntoum - Assora",
      "Ntoum - Ayémé",
      "Ntoum - Ayémé-Maritime",
      "Ntoum - Ayémé-Plaine",
      "Ntoum - Bikélé",
      "Ntoum - Bissobinam",
      "Ntoum - Bizango-Bibere",
      "Ntoum - Centre",
      "Ntoum - Dame-Oyem",
      "Ntoum - Dzobermitang",
      "Ntoum - Egneng Melen",
      "Ntoum - Essassa",
      "Ntoum - Gnambour",
      "Ntoum - Matoto",
      "Ntoum - Mebba",
      "Ntoum - Mekoma",
      "Ntoum - Mekonanam",
      "Ntoum - Meyang",
      "Ntoum - Mveng-Ayong",
      "Ntoum - Nkan'n",
      "Ntoum - Nkok",
      "Ntoum - Nkoltang",
      "Ntoum - Nzogmitang",
      "Ntoum - Okolassi",
      "Ntoum - Otong-Akok",
      "Ntoum - Rails",
      "Ntoum - Sonadeci",
      "Ntoum - Tchad",
      "Ntoum - Zone économique de Nkok",
      "Nze Mkre",
      "Nzeng-Ayong",
      "Nzeng-Miang",
      "Okala Sud",
      "Oloumi",
      "Ondogo 1",
      "Ondogo 2",
      "Ongongo",
      "Oveng",
      "Owendo",
      "Owendo - Akournam 1",
      "Owendo - Akournam 2",
      "Owendo - Awoungou",
      "Owendo - Cité OCTRA",
      "Owendo - Cité SNI",
      "Owendo - Igoumié",
      "Owendo - Île Coniquet",
      "Owendo - Mbila-Nyambi",
      "Owendo - Pointe Claire",
      "Owendo - Port",
      "Owendo - Service Civique",
      "Owendo - Virié",
      "Ozangué",
      "Ozoungué",
      "Petit-Paris",
      "Peyrie Dakar",
      "Pierre de Mbigou",
      "PK5",
      "PK6",
      "PK7",
      "PK8",
      "PK9",
      "PK10",
      "PK11",
      "PK12",
      "Plaine Niger",
      "Plaine Orety",
      "Plein Ciel",
      "Pont Deemin",
      "Port-Môle",
      "Poste Centrale",
      "Présidence",
      "Quaben",
      "Rio",
      "Rio Cuvette",
      "Sablière",
      "Saint-Benoît",
      "Saint-Michel",
      "Saint-Nicolas",
      "Sainte-Anne",
      "SGA",
      "Sibang Arboretum",
      "Sibang Nkol-Ogoum",
      "Sociga",
      "Soduco",
      "Sorbonne",
      "Sotega",
      "Stade Omnisports",
      "STFO",
      "Tahiti",
      "Terre Nouvelle",
      "Toulon",
      "Trois-Quartiers",
      "Université Omar Bongo",
      "Vallée Sainte-Marie",
      "Venez-Voir",
      "Waterman",
      "Zone industrielle d'Oloumi",
    ],
  },
  {
    id: "port-gentil",
    name: "Port-Gentil",
    zone: "zone_2",
    surcharge: 0,
    neighborhoods: [
      "3 Métis",
      "25 Logements",
      "Abela",
      "Aéroport",
      "Agripog",
      "ASECNA",
      "Bac Aviation",
      "Bac Aviation 1",
      "Badamier",
      "Balise 1",
      "Balise 3",
      "Banco",
      "Base Logistique Elf-Gabon",
      "Base Travaux Publics",
      "Boule-Noire",
      "Boule-Noire 2",
      "Camp Namina",
      "Canal Evasion",
      "Carrefour Azokri",
      "Carrefour Château d'eau",
      "Carrefour Hassan",
      "Carrefour Léon Mba",
      "Carrefour Mini Prix",
      "Carrefour Ngadi",
      "Carrefour SEEG",
      "Centre",
      "CFG",
      "Cimetière Lazaret",
      "Cité Akosso",
      "Cité Shell",
      "Club Hippique",
      "Commissariat central",
      "Derrière l'hôpital de Ntchengué",
      "Derrière le lycée d'État",
      "Douanes",
      "École Abbé Yoya",
      "Est",
      "Exodus",
      "Favom",
      "Grand Village 1",
      "Grand Village 2",
      "Hôpital de Ntchengué",
      "Iguiri",
      "Île Mandji",
      "Île Mandji 2",
      "Izamba",
      "Mandji",
      "Matanda",
      "Matiti 1",
      "Matiti 2",
      "Mosquée 1",
      "Mosquée 2",
      "Nord",
      "Océan 1",
      "Océan 2",
      "Omboué central",
      "OPRAG",
      "Orovati",
      "Ouest",
      "Pas à pas",
      "Petit Paris",
      "Printemps",
      "Prison Centrale",
      "Quartier Chic",
      "Quartier Sud 1",
      "Quartier Sud 2",
      "Quartier Sud 3",
      "Remboué",
      "Roger Buttin",
      "Rombintchozo",
      "Route du Cap Lopez",
      "Salsa 1",
      "SBOM",
      "SGA",
      "Sindara",
      "Sogara",
      "Sud",
      "Tchengué",
      "Transfo",
      "Village des pêcheurs",
      "Zone industrielle du Port",
    ],
  },
  {
    id: "franceville",
    name: "Franceville",
    zone: "zone_2",
    surcharge: 500,
    neighborhoods: [
      "Akou",
      "Allélé",
      "Angoubou",
      "Ayassi",
      "Bakou",
      "Bapili",
      "Bateke",
      "Carrière",
      "Centre-Ville",
      "Corniche 1",
      "Corniche 2",
      "Dialogue",
      "Djaka",
      "Djakana",
      "Djoueri",
      "Engala",
      "Epimbi",
      "Grand-Village",
      "Kessala",
      "La Paix",
      "Léconi",
      "Lékeye",
      "Maba",
      "Maboukou",
      "Makana",
      "Mangoungou",
      "Massoukou",
      "Matébélé 1",
      "Matébélé 2",
      "Mbaya",
      "Menaye",
      "Mimboumba",
      "Mingara",
      "Montagne-Sainte",
      "Mouyondzi",
      "Ndjole",
      "Ngobounda",
      "Ngoungoulou",
      "Ombele Mvouna",
      "Onangui",
      "Ondimba",
      "Ondouama",
      "Ondzeyi",
      "Ondzieni",
      "Ongali",
      "Ongouegne",
      "Patinoire",
      "Pickas",
      "Yéné",
      "Yockot",
    ],
  },
  {
    id: "lambarene",
    name: "Lambaréné",
    zone: "zone_2",
    surcharge: 0,
    neighborhoods: [
      "Abongo",
      "Adouma",
      "Agnidzouma",
      "Atongowanga",
      "Atsié",
      "Centre-Ville",
      "Château",
      "Dakar",
      "Faisceau Hertzien",
      "Grand-Village 1",
      "Grand-Village 2",
      "Isaac",
      "Lalala",
      "Magnang",
      "Malébé",
      "Massima",
      "Mbilandzambi",
      "Météré",
      "Mitoumili",
      "Moussamoukougou",
      "Petit-Paris 1",
      "Petit-Paris 2",
      "Petit-Paris 3",
      "Point-V",
      "Rive Droite",
      "Rive Gauche",
      "Sainte-Thérèse",
    ],
  },
  {
    id: "oyem",
    name: "Oyem",
    zone: "zone_3",
    surcharge: 0,
    neighborhoods: [
      "Adjougou",
      "Adzabilone",
      "Akoakam 1",
      "Akoakam 2",
      "Akoakam Haoussa",
      "Akok",
      "Akok-Barrage-Ndzomossi",
      "Andome",
      "Angone 1",
      "Angone 2",
      "Bouloungou",
      "Centre",
      "Cité Économique",
      "Derrière l'Hôpital",
      "Elone-Abenelang",
      "Endome",
      "Essong 1",
      "Essong 2",
      "Essong 3",
      "Ewot-Mekok",
      "Keng-Akok",
      "Mekaga",
      "Mekom Nkodje",
      "Methui",
      "Mfoul",
      "Minka Nfoua",
      "Minko",
      "Monaco",
      "Mont-Miyélé",
      "Mvengue",
      "Ndava'a",
      "Ngouéma",
      "Nkolmvom",
      "Nkomayat",
      "Ntem",
      "Rond-Point Mimbang",
      "Vallée Sud",
    ],
  },
  {
    id: "moanda",
    name: "Moanda",
    zone: "zone_3",
    surcharge: 0,
    neighborhoods: [
      "Alliance",
      "Baka",
      "Bangadi",
      "Belle Vue 1",
      "Belle Vue 2",
      "Centre-Ville",
      "Cités Comilog",
      "Douanes",
      "Lékolo",
      "Leyima",
      "Miosso Téléphérique",
      "Moanda Tséghé",
      "Mont Moanda",
      "Montagne-Sainte",
      "Moukaba",
      "Moukagnissi",
      "Moukondo",
      "Mounana",
      "Onkoula",
      "Quartier Commercial",
    ],
  },
  {
    id: "mouila",
    name: "Mouila",
    zone: "zone_3",
    surcharge: 0,
    neighborhoods: [
      "Baleka",
      "Bavanga",
      "Bouala",
      "Centre",
      "Didjanou",
      "Dikongo",
      "Diouronda",
      "Divindet",
      "Dourouni 1",
      "Dourouni 2",
      "Douyé",
      "Mabanda",
      "Mandjiassango",
      "Mangui",
      "Minembe",
      "Motoboko",
      "Mouila-Ville",
      "Moukoumouna",
      "Moukoundza",
      "Moutzanoupinza",
      "Ngounié",
      "Ngoyina",
      "Pambou",
      "Tsouka",
    ],
  },
  {
    id: "tchibanga",
    name: "Tchibanga",
    zone: "zone_3",
    surcharge: 500,
    neighborhoods: [
      "Batsiengui",
      "Bibora",
      "Centre",
      "Château",
      "Dougnegn",
      "Ibanga",
      "Ingara",
      "Mavoundi",
      "Mayumba",
      "Mindzanzala",
      "Moukalaba",
      "Moukenga",
      "Ndabilila",
      "Nyanga",
      "Pola",
    ],
  },
  {
    id: "koulamoutou",
    name: "Koulamoutou",
    zone: "zone_3",
    surcharge: 500,
    neighborhoods: [
      "Babambo",
      "Bakélé",
      "Bambomo",
      "Bataillon",
      "Bikouala",
      "Bouenguidi",
      "Bouvendo",
      "Centre",
      "Dakar",
      "Grand Village",
      "Jardin-Four",
      "Konadembé",
      "Koungou",
      "Lébombi",
      "Libongui",
      "Litsébé",
      "Mabimbi",
      "Makadium",
      "Mandji",
      "Mayang",
      "Mayéla",
      "Mibaka",
      "Mikalo",
      "Mikoumou",
      "Moukouagna",
      "Moussesse",
      "Mpassa",
      "Nzéla",
      "Ogooué-Lolo",
      "Pembembe",
      "Poungou-Poungou",
      "Soka",
    ],
  },
  {
    id: "bitam",
    name: "Bitam",
    zone: "zone_3",
    surcharge: 0,
    neighborhoods: ["Bitam-Ville", "Centre", "Mongomo", "Ntem"],
  },
  {
    id: "mitzic",
    name: "Mitzic",
    zone: "zone_3",
    surcharge: 0,
    neighborhoods: ["Centre", "Mitzic-Ville", "Woleu"],
  },
  {
    id: "lastourville",
    name: "Lastourville",
    zone: "zone_3",
    surcharge: 0,
    neighborhoods: ["Centre", "Lastour", "Offoué"],
  },
  {
    id: "makokou",
    name: "Makokou",
    zone: "zone_4",
    surcharge: 0,
    neighborhoods: [
      "Allarmintang",
      "Andock",
      "Bienvenue",
      "Central 1",
      "Central 2",
      "Centre",
      "Ebandangoye 1",
      "Ebandangoye 2",
      "Edoung Avion",
      "Ekowong",
      "Envouang",
      "Epassendjé 1",
      "Epassendjé 2",
      "Essik",
      "Haoussa",
      "Ivindo",
      "Iyoko Ngota",
      "Liboumba",
      "Loa-Loa",
      "Mayiga",
      "Mbeza",
      "Mbolo 1",
      "Mbolo 2",
      "Mbolo 3",
      "Mbolo-Edock",
      "Mbouala",
      "Mvadi",
      "Ngouabi",
      "Nzeng Ayong",
      "Nzing-Meyong",
      "Ogooué",
      "Pont Liboumba",
      "Zoatab 2",
      "Zouma",
    ],
  },
];

/** Gel profond : l'API facture à partir de ces barèmes, aucun code ne doit pouvoir les modifier en cours de route. */
function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    for (const inner of Object.values(value)) deepFreeze(inner);
    Object.freeze(value);
  }
  return value;
}

/** Barème des 4 zones (frais, gratuité, délais). */
export type DeliveryTariffTable = Readonly<Record<ZoneId, Readonly<DeliveryZone>>>;

/**
 * Barème par défaut. S7-T01 (ADR-0040) : l'API lit le barème réglé par un administrateur (module shipping) ; ces
 * valeurs servent de point de départ et de secours. Les suppléments par ville, eux, restent dans ce fichier.
 */
export const ZONES: DeliveryTariffTable = deepFreeze(ZONE_LIST);
export const CITIES: readonly Readonly<City>[] = deepFreeze(CITY_LIST);

export function getCity(id: string | null | undefined): City | undefined {
  return id ? CITIES.find((c) => c.id === id) : undefined;
}

export type DeliveryEstimate = {
  fee: number;
  isFree: boolean;
  daysMin: number;
  daysMax: number;
  freeThreshold: number;
  /** Montant restant pour obtenir la livraison gratuite (0 si déjà atteint) */
  remainingForFree: number;
};

export function estimateDelivery(
  cityId: string,
  subtotal: number,
  zones: DeliveryTariffTable = ZONES,
): DeliveryEstimate | null {
  const city = getCity(cityId);
  if (!city) return null;
  const zone = zones[city.zone];
  const safeSubtotal = Math.max(0, Math.round(subtotal));
  const reachedFree = safeSubtotal >= zone.freeThreshold;
  const rawFee = zone.baseFee + city.surcharge;
  const fee = reachedFree ? 0 : rawFee;
  return {
    fee,
    isFree: fee === 0,
    daysMin: zone.daysMin,
    daysMax: zone.daysMax,
    freeThreshold: zone.freeThreshold,
    remainingForFree: reachedFree ? 0 : zone.freeThreshold - safeSubtotal,
  };
}

// --- Paiement à la livraison (BR-011) ---

/**
 * Valeurs PROVISOIRES (question ouverte n° 1 de regles-metier.md, pas encore fixée par le client) :
 * Grand Libreville uniquement, commande (livraison comprise) jusqu'à 100 000 FCFA. Réglage serveur au S5-T04.
 */
export const COD_ZONES: readonly ZoneId[] = ["zone_1"];
export const COD_MAX_TOTAL = 100_000;

export type CodAvailability = { allowed: true } | { allowed: false; reason: string };

export interface CodRule {
  readonly zones: readonly ZoneId[];
  readonly maxTotal: number;
}

/** Réglage par défaut (valeurs provisoires) ; l'API lit le réglage de l'administrateur en base (S5-T04, BR-011). */
export const DEFAULT_COD_RULE: CodRule = Object.freeze({
  zones: COD_ZONES,
  maxTotal: COD_MAX_TOTAL,
});

/** Montant lisible : « 100 000 » (espace entre les milliers). */
const amountText = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

export function codAvailability(
  cityId: string,
  total: number,
  rule: CodRule = DEFAULT_COD_RULE,
): CodAvailability {
  const city = getCity(cityId);
  if (rule.zones.length === 0) return { allowed: false, reason: "Pas disponible pour le moment." };
  if (!city || !rule.zones.includes(city.zone))
    return {
      allowed: false,
      reason:
        rule.zones.length === 1 && rule.zones[0] === "zone_1"
          ? "Disponible uniquement dans le Grand Libreville pour le moment."
          : "Pas disponible dans cette ville pour le moment.",
    };
  if (total > rule.maxTotal)
    return {
      allowed: false,
      reason: `Disponible pour les commandes jusqu'à ${amountText(rule.maxTotal)} FCFA.`,
    };
  return { allowed: true };
}

// --- Adresse de livraison ---

/** Point de repère : au Gabon, on se repère plus souvent ainsi que par numéro de rue. */
export const LANDMARK_MIN = 5;
export const LANDMARK_MAX = 200;
/** Quartier absent de la liste : la personne le précise dans le repère. */
export const OTHER_NEIGHBORHOOD = "Autre quartier";

/**
 * Nom de quartier écrit comme dans la liste. Le 26 décembre 2026, « Owendo - Port » s'écrivait avec un tiret cadratin
 * (U+2014) : un navigateur ou un lien peut encore l'envoyer (S9-T24).
 */
export function neighborhoodName(value: string): string {
  return value.trim().replace(/ \u2014 /g, " - ");
}
