import { Controller, Get, Header, Inject, Res, VERSION_NEUTRAL } from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";
import type { Response } from "express";
import { APP_CONFIG } from "../config/config.module.js";
import type { AppConfig } from "../config/env.js";
import { DatabaseHealth, type DatabaseStatus } from "../database/database-health.js";
import type { Health } from "@kemdia/contracts";

export type HealthStatus = Health & { checks: { database: DatabaseStatus } };

/**
 * Contrôle de santé (`GET /api/health`), comme celui du site :
 * healthcheck Docker et test de fumée du pipeline. Aucune information sensible.
 *
 * - 200 : l'API et PostgreSQL répondent ;
 * - 503 : l'API tourne mais la base est indisponible (le conteneur est alors marqué « unhealthy »).
 */
@Controller({ path: "health", version: VERSION_NEUTRAL })
// Appelé par Docker et la supervision toutes les quelques secondes : jamais limité
@SkipThrottle()
export class HealthController {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly database: DatabaseHealth,
  ) {}

  /**
   * L'API tourne-t-elle ? Sans toucher à la base (S9-T05) : pour la sonde de l'hébergeur, qui passe toutes les quelques
   * secondes et empêcherait une base Neon gratuite de s'endormir. `/api/health` reste le contrôle complet.
   */
  @Get("live")
  @Header("Cache-Control", "no-store")
  live(): { status: "ok"; version: string } {
    return { status: "ok", version: this.config.APP_VERSION };
  }

  @Get()
  @Header("Cache-Control", "no-store")
  async check(@Res({ passthrough: true }) res: Response): Promise<HealthStatus> {
    const database = await this.database.check();
    const healthy = database === "ok";
    res.status(healthy ? 200 : 503);
    return {
      status: healthy ? "ok" : "degrade",
      version: this.config.APP_VERSION,
      environment: this.config.APP_ENV,
      checks: { database },
    };
  }
}
