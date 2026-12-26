import { randomUUID } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { TransactionContext } from "../../../database/transaction-context.js";
import type { DueNotice, VendorNoticeOutbox } from "../application/ports.js";
import {
  NOTICE_MAX_ATTEMPTS,
  noticeDelayMs,
  type VendorNotice,
  type VendorNoticeKind,
} from "../domain/vendor-notice.js";

type DbKind = Uppercase<VendorNoticeKind>;
interface Row {
  id: string;
  kind: DbKind;
  subject: string | null;
  reason: string | null;
  attempts: number;
}

/** Avis en attente (schéma `vendors`, S9-T15) : une ligne par boutique et par sujet, effacée une fois envoyée. */
@Injectable()
export class PrismaVendorNotices implements VendorNoticeOutbox {
  /** Prévient la tâche d'envoi qu'un avis sera à envoyer à cette heure (posé par `VendorNoticeScheduler`). */
  onAdded: (dueAt: Date) => void = () => undefined;

  constructor(private readonly tx: TransactionContext) {}

  async add(shopId: string, notice: VendorNotice, now: Date): Promise<void> {
    const data = {
      id: randomUUID(),
      kind: notice.kind.toUpperCase() as DbKind,
      subject: notice.subject?.slice(0, 120) ?? null,
      reason: notice.reason?.slice(0, 300) ?? null,
      attempts: 0,
      nextAt: new Date(now.getTime() + noticeDelayMs(notice.kind)),
      createdAt: now,
    };
    await this.tx.db.vendorNotice.upsert({
      where: { shopId_topic: { shopId, topic: notice.topic } },
      create: { shopId, topic: notice.topic, ...data },
      update: data,
    });
    // Hors de la transaction : un minuteur créé dedans garderait un client de base déjà fermé
    this.tx.outside(() => this.onAdded(data.nextAt));
  }

  async cancel(shopId: string, topic: string): Promise<void> {
    await this.tx.db.vendorNotice.deleteMany({ where: { shopId, topic } });
  }

  async nextAt(): Promise<Date | null> {
    const { _min } = await this.tx.db.vendorNotice.aggregate({
      where: { attempts: { lt: NOTICE_MAX_ATTEMPTS } },
      _min: { nextAt: true },
    });
    return _min.nextAt;
  }

  async dueShops(now: Date, limit: number): Promise<string[]> {
    const rows = await this.tx.db.vendorNotice.groupBy({
      by: ["shopId"],
      where: { nextAt: { lte: now }, attempts: { lt: NOTICE_MAX_ATTEMPTS } },
      _min: { nextAt: true },
      orderBy: { _min: { nextAt: "asc" } },
      take: limit,
    });
    return rows.map((row) => row.shopId);
  }

  /** Essais étalés sur plus de 24 h : le quota journalier de Brevo se remet à zéro entre-temps. Une seule instruction : deux instances de l'API ne réservent jamais le même avis. */
  async claim(shopId: string, now: Date): Promise<DueNotice[]> {
    const rows = await this.tx.db.$queryRaw<(Row & { created_at: Date })[]>`
      UPDATE vendors.vendor_notices
      SET attempts = attempts + 1,
          next_at = ${now}::timestamptz + CASE attempts
            WHEN 0 THEN interval '2 minutes'
            WHEN 1 THEN interval '1 hour'
            WHEN 2 THEN interval '6 hours'
            ELSE interval '24 hours' END
      WHERE shop_id = ${shopId}::uuid
        AND attempts < ${NOTICE_MAX_ATTEMPTS}
        AND (next_at <= ${now}::timestamptz OR attempts = 0)
      RETURNING id::text, kind::text, subject, reason, attempts::int, created_at`;
    return rows
      .sort((a, b) => a.created_at.getTime() - b.created_at.getTime())
      .map(({ id, kind, subject, reason, attempts }) => ({
        id,
        kind: kind.toLowerCase() as VendorNoticeKind,
        subject,
        reason,
        attempts,
      }));
  }

  async remove(ids: readonly string[]): Promise<void> {
    await this.tx.db.vendorNotice.deleteMany({ where: { id: { in: [...ids] } } });
  }

  async purge(before: Date): Promise<number> {
    const { count } = await this.tx.db.vendorNotice.deleteMany({
      where: { createdAt: { lt: before } },
    });
    return count;
  }
}
