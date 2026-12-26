import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from "@nestjs/common";
import { APP_CONFIG } from "../../../config/config.module.js";
import type { AppConfig } from "../../../config/env.js";
import { VendorNotifier } from "../application/vendor-notifier.service.js";
import { PrismaVendorNotices } from "./prisma-vendor-notices.js";

/** Après l'heure prévue : la transaction de la décision (10 s au plus) est terminée. */
const MARGIN_MS = 12_000;
const HOUR_MS = 60 * 60_000;

/**
 * E-mails des décisions de l'équipe (S9-T15, ADR-0078). Pas de passage chaque minute : il empêcherait la base Neon
 * gratuite de s'endormir (ADR-0068). La tâche se réveille quand un avis est écrit, puis à l'heure du prochain ; un
 * passage au démarrage reprend ceux d'avant. Désactivée pendant les tests.
 */
@Injectable()
export class VendorNoticeScheduler implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger("Avis aux vendeurs (e-mails)");
  private timer: NodeJS.Timeout | undefined;
  private wakeTime = Infinity;
  private running = false;

  constructor(
    @Inject(VendorNotifier) private readonly notifier: Pick<VendorNotifier, "sendPending">,
    @Inject(PrismaVendorNotices)
    private readonly outbox: Pick<PrismaVendorNotices, "nextAt" | "onAdded">,
    @Inject(APP_CONFIG) private readonly config: Pick<AppConfig, "NODE_ENV">,
  ) {}

  onApplicationBootstrap(): void {
    if (this.config.NODE_ENV === "test") return;
    this.outbox.onAdded = (dueAt) => this.wakeAt(dueAt.getTime() + MARGIN_MS);
    this.wakeAt(Date.now() + MARGIN_MS);
  }

  onModuleDestroy(): void {
    clearTimeout(this.timer);
    this.wakeTime = -Infinity;
  }

  /** Garde le réveil le plus proche. */
  private wakeAt(time: number): void {
    if (time >= this.wakeTime) return;
    clearTimeout(this.timer);
    this.wakeTime = time;
    this.timer = setTimeout(() => void this.run(), Math.max(0, time - Date.now()));
    this.timer.unref();
  }

  private async run(): Promise<void> {
    this.wakeTime = Infinity;
    if (this.running) return this.wakeAt(Date.now() + MARGIN_MS);
    this.running = true;
    try {
      const count = await this.notifier.sendPending();
      if (count > 0) this.logger.log(`e-mails de décisions envoyés : ${count}`);
      const next = await this.outbox.nextAt();
      if (next) this.wakeAt(Math.max(next.getTime(), Date.now()) + MARGIN_MS);
    } catch (error) {
      this.logger.warn(
        `passage impossible : ${error instanceof Error ? error.name : "erreur inconnue"}`,
      );
      // Base injoignable un moment : les avis attendent, on repasse
      this.wakeAt(Date.now() + HOUR_MS);
    } finally {
      this.running = false;
    }
  }
}
