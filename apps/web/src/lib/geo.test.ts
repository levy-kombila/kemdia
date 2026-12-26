import { afterEach, describe, expect, it, vi } from "vitest";
import { CITIES } from "@kemdia/contracts/delivery";
import {
  distanceKm,
  distanceLabel,
  formatPosition,
  locate,
  mapHref,
  nearestCityId,
  parsePosition,
} from "./geo";

describe("positions GPS (S9-T21)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("ville la plus proche : Owendo et Ntoum comptent dans Libreville ; loin de tout, aucune", () => {
    expect(nearestCityId({ lat: 0.29, lng: 9.5 })).toBe("libreville");
    expect(nearestCityId({ lat: 0.39, lng: 9.77 })).toBe("libreville");
    expect(nearestCityId({ lat: -1.6, lng: 13.25 })).toBe("moanda");
    expect(nearestCityId({ lat: 48.85, lng: 2.35 })).toBeNull();
    expect(nearestCityId({ lat: -0.3, lng: 11.4 })).toBeNull();
  });

  it("chaque ville du contrat a son centre", () => {
    const centers = [
      [0.39, 9.45],
      [-0.72, 8.78],
      [-1.63, 13.58],
      [-0.7, 10.24],
      [1.6, 11.58],
      [-1.57, 13.2],
      [-1.87, 11.06],
      [-2.85, 11.03],
      [-1.13, 12.48],
      [2.08, 11.5],
      [0.78, 11.55],
      [-0.82, 12.71],
      [0.57, 12.86],
    ] as const;
    const found = centers.map(([lat, lng]) => nearestCityId({ lat, lng }));
    expect(found).toEqual(CITIES.map((c) => c.id));
  });

  it("distance et texte", () => {
    expect(distanceKm({ lat: 0.39, lng: 9.45 }, { lat: -0.72, lng: 8.78 })).toBeCloseTo(144, 0);
    expect(distanceLabel(0.04)).toBe("à moins de 100 m");
    expect(distanceLabel(0.36)).toBe("à 350 m");
    expect(distanceLabel(1.23)).toBe("à 1,2 km");
    expect(distanceLabel(12.4)).toBe("à 12 km");
  });

  it("lecture d'une position copiée ; forme fausse ou hors du Gabon refusée", () => {
    const expected = { lat: 0.3924, lng: 9.4536 };
    for (const text of ["0.3924, 9.4536", "(0.3924,9.4536)", " 0.3924 9.4536 "]) {
      expect(parsePosition(text)).toEqual(expected);
    }
    expect(parsePosition("-1.63, 13.58")).toEqual({ lat: -1.63, lng: 13.58 });
    for (const wrong of ["", "Glass", "0,3924, 9,4536", "9.4536, 0.3924", "48.85, 2.35", "0.39"]) {
      expect(parsePosition(wrong), wrong).toBeNull();
    }
    expect(parsePosition(formatPosition(expected))).toEqual(expected);
    expect(mapHref(expected)).toBe(
      "https://www.google.com/maps/search/?api=1&query=0.3924%2C9.4536",
    );
  });

  it("accord refusé, panne ou appareil sans GPS : jamais d'exception", async () => {
    const answer = (code: number) =>
      vi.stubGlobal("navigator", {
        geolocation: {
          getCurrentPosition: (_: unknown, fail: (e: { code: number }) => void) => fail({ code }),
        },
      });
    answer(1);
    expect(await locate()).toEqual({ ok: false, reason: "refused" });
    answer(3);
    expect(await locate()).toEqual({ ok: false, reason: "unavailable" });
    vi.stubGlobal("navigator", {
      geolocation: {
        getCurrentPosition: (done: (p: object) => void) =>
          done({ coords: { latitude: 0.39, longitude: 9.45, accuracy: 5_000 } }),
      },
    });
    expect(await locate(1_000)).toEqual({ ok: false, reason: "vague" });
    expect(await locate(20_000)).toMatchObject({ ok: true, accuracy: 5_000 });
    vi.stubGlobal("navigator", {});
    expect(await locate()).toEqual({ ok: false, reason: "unavailable" });
  });
});
