import { GABON_BOUNDS } from "@kemdia/contracts/constants";

/**
 * Positions GPS (S9-T21, ADR-0084). Tout est calculé dans le navigateur : la position d'un client n'est ni envoyée ni
 * enregistrée, et aucun service de cartes extérieur n'est appelé.
 */
export type Position = { lat: number; lng: number };

/** Centre (approché) de chaque ville du contrat, pour reconnaître la ville la plus proche. */
const CITY_CENTERS: Record<string, Position> = {
  libreville: { lat: 0.39, lng: 9.45 },
  "port-gentil": { lat: -0.72, lng: 8.78 },
  franceville: { lat: -1.63, lng: 13.58 },
  lambarene: { lat: -0.7, lng: 10.24 },
  oyem: { lat: 1.6, lng: 11.58 },
  moanda: { lat: -1.57, lng: 13.2 },
  mouila: { lat: -1.87, lng: 11.06 },
  tchibanga: { lat: -2.85, lng: 11.03 },
  koulamoutou: { lat: -1.13, lng: 12.48 },
  bitam: { lat: 2.08, lng: 11.5 },
  mitzic: { lat: 0.78, lng: 11.55 },
  lastourville: { lat: -0.82, lng: 12.71 },
  makokou: { lat: 0.57, lng: 12.86 },
};
/** Au-delà, aucune ville n'est proposée. Assez large pour Ntoum, comptée dans le Grand Libreville. */
const CITY_RADIUS_KM = 45;

/** Distance à vol d'oiseau, en kilomètres. */
export function distanceKm(a: Position, b: Position): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** « à 350 m », « à 1,2 km », « à 12 km ». */
export function distanceLabel(km: number): string {
  if (km < 0.1) return "à moins de 100 m";
  if (km < 0.95) return `à ${Math.round(km * 20) * 50} m`;
  return `à ${km.toLocaleString("fr-FR", { maximumFractionDigits: km < 10 ? 1 : 0 })} km`;
}

export function nearestCityId(position: Position): string | null {
  const [best] = Object.entries(CITY_CENTERS)
    .map(([id, center]) => ({ id, km: distanceKm(position, center) }))
    .sort((a, b) => a.km - b.km);
  return best && best.km <= CITY_RADIUS_KM ? best.id : null;
}

export function inGabon({ lat, lng }: Position): boolean {
  const B = GABON_BOUNDS;
  return lat >= B.latMin && lat <= B.latMax && lng >= B.lngMin && lng <= B.lngMax;
}

/** « 0.39240, 9.45360 » : la forme que Google Maps copie. */
export function formatPosition({ lat, lng }: Position): string {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

/** Lit « latitude, longitude » en degrés décimaux ; `null` si la forme est fausse ou hors du Gabon. */
export function parsePosition(raw: string): Position | null {
  const match =
    /^\(?\s*(-?\d{1,2}(?:\.\d{1,20})?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d{1,20})?)\s*\)?$/.exec(
      raw.trim(),
    );
  if (!match) return null;
  const position = { lat: Number(match[1]), lng: Number(match[2]) };
  return inGabon(position) ? position : null;
}

/** Lien ordinaire vers Google Maps : rien n'est chargé ni transmis tant que la personne ne clique pas. */
export function mapHref(position: Position): string {
  const query = encodeURIComponent(`${position.lat},${position.lng}`);
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

export type LocateFailure = "refused" | "unavailable" | "vague";
/** Un ordinateur sans GPS se situe parfois à des kilomètres : au-delà, une distance affichée serait fausse. */
export const MAX_ERROR_M = { shop: 1_000, city: 20_000 } as const;
export const LOCATE_MESSAGE: Record<LocateFailure, string> = {
  refused:
    "Vous n'avez pas autorisé la position. Vous pouvez changer cela dans les réglages de votre navigateur, ou continuer sans.",
  unavailable: "Position introuvable. Activez la localisation du téléphone, puis réessayez.",
  vague:
    "Position trop imprécise sur cet appareil. Réessayez avec un téléphone, ou choisissez dans la liste.",
};

/**
 * Demande la position : le navigateur demande d'abord l'accord de la personne. À appeler après un clic seulement.
 * `maxError` : erreur acceptée, en mètres.
 */
export function locate(
  maxError = Infinity,
): Promise<
  { ok: true; position: Position; accuracy: number } | { ok: false; reason: LocateFailure }
> {
  return new Promise((resolve) => {
    if (!("geolocation" in navigator)) return resolve({ ok: false, reason: "unavailable" });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve(
          coords.accuracy > maxError
            ? { ok: false, reason: "vague" }
            : {
                ok: true,
                position: { lat: coords.latitude, lng: coords.longitude },
                accuracy: Math.round(coords.accuracy),
              },
        ),
      (error) => resolve({ ok: false, reason: error.code === 1 ? "refused" : "unavailable" }),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  });
}
