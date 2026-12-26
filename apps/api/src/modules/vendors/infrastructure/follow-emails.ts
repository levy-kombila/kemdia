import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from "@nestjs/common";
import { APP_CONFIG } from "../../../config/config.module.js";
import type { AppConfig } from "../../../config/env.js";
import { FollowNotifier } from "../application/follow-notifier.service.js";

const HOUR_MS = 60 * 60_000;

/** Chaque heure, avec les autres ménages (la base Neon gratuite dort entre-temps, ADR-0068). Désactivé en test. */
@Injectable()
export class FollowNewsScheduler implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger("Boutiques suivies (e-mails)");
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(
    @Inject(FollowNotifier) private readonly notifier: Pick<FollowNotifier, "sendPending">,
    @Inject(APP_CONFIG) private readonly config: Pick<AppConfig, "NODE_ENV">,
  ) {}

  onApplicationBootstrap(): void {
    if (this.config.NODE_ENV === "test") return;
    this.timer = setInterval(() => void this.run(), HOUR_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  private async run(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const count = await this.notifier.sendPending();
      if (count > 0) this.logger.log(`e-mails de nouveautés envoyés : ${count}`);
    } catch (error) {
      this.logger.warn(
        `passage impossible : ${error instanceof Error ? error.name : "erreur inconnue"}`,
      );
    } finally {
      this.running = false;
    }
  }
}
