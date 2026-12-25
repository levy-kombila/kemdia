import { HttpStatus } from "@nestjs/common";
import { BusinessException } from "../../../http/business-exception.js";
import { BannerError, type BannerErrorCode } from "../domain/banner-error.js";

export const BANNER_ERROR_STATUS: Record<BannerErrorCode, number> = {
  PUBLICITE_INVALIDE: HttpStatus.UNPROCESSABLE_ENTITY,
  PUBLICITE_INTROUVABLE: HttpStatus.NOT_FOUND,
  TROP_DE_PUBLICITES: HttpStatus.CONFLICT,
  IMAGE_PUBLICITE_INVALIDE: HttpStatus.UNPROCESSABLE_ENTITY,
};

/** Exécute un cas d'utilisation ; une erreur métier devient une réponse HTTP avec son code. */
export async function withBannerErrors<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof BannerError) {
      const { code, message } = error;
      throw new BusinessException(
        BANNER_ERROR_STATUS[code],
        message.charAt(0).toUpperCase() + message.slice(1),
        code,
      );
    }
    throw error;
  }
}
