import * as contract from "@kemdia/contracts/constants";
import { describe, expect, it } from "vitest";
import { BANNER_RULES, BANNER_THEMES } from "../src/modules/marketing/domain/banner.js";
import { BANNER_ERROR_STATUS } from "../src/modules/marketing/interface/banner-http-errors.js";

describe("Publicités : domaine et contrat alignés", () => {
  it("mêmes limites, thèmes et codes d'erreur", () => {
    expect(BANNER_RULES).toEqual(contract.BANNER_LIMITS);
    expect(BANNER_THEMES).toEqual(contract.BANNER_THEMES);
    expect(Object.keys(BANNER_ERROR_STATUS).sort()).toEqual(
      [...contract.BANNER_ERROR_CODES].sort(),
    );
  });
});
