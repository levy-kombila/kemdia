import { Injectable } from "@nestjs/common";
import { TransactionContext } from "../../../database/transaction-context.js";

/**
 * Boutique en examen, ouverte ou suspendue : elle doit d'abord être fermée par l'équipe (commandes de clients en
 * cours, versements à venir ; une boutique suspendue peut encore avoir des commandes ouvertes — relecture S7-T08).
 */
const OPEN_SHOP = ["PENDING", "ACTIVE", "SUSPENDED"] as const;

/**
 * Données personnelles du module vendors (S7-T08, ADR-0047). Dans la transaction partagée (`TransactionContext`).
 */
@Injectable()
export class VendorsPersonalData {
  constructor(private readonly tx: TransactionContext) {}

  async blockers(accountId: string): Promise<string[]> {
    const open = await this.tx.db.shop.count({
      where: { ownerAccountId: accountId, status: { in: [...OPEN_SHOP] } },
    });
    return open > 0 ? ["BOUTIQUE_OUVERTE"] : [];
  }

  /** Boutique et dossier de vérification, SANS les pièces ni les numéros complets (chiffrés, jamais exportés). */
  async export(accountId: string): Promise<Record<string, unknown>> {
    const shop = await this.tx.db.shop.findUnique({
      where: { ownerAccountId: accountId },
      select: {
        id: true,
        name: true,
        status: true,
        statusReason: true,
        city: true,
        neighborhood: true,
        landmark: true,
        latitude: true,
        longitude: true,
        contactPhone: true,
        description: true,
        submittedAt: true,
        reviewedAt: true,
        // Logo et couverture (S9-T12) : ce qui a été envoyé, sans les octets
        images: { select: { kind: true, live: true, reason: true, submittedAt: true } },
        kycFile: {
          select: {
            status: true,
            holderKind: true,
            legalName: true,
            idType: true,
            idNumberEnd: true,
            rccmNumber: true,
            payoutMethod: true,
            payoutAccountEnd: true,
            payoutHolder: true,
            submittedAt: true,
            reviewedAt: true,
            rejectionReason: true,
          },
        },
      },
    });
    const follower = await this.tx.db.follower.findUnique({
      where: { accountId },
      select: {
        emails: true,
        lastEmailAt: true,
        follows: { select: { shopId: true, createdAt: true }, orderBy: { createdAt: "asc" } },
      },
    });
    const names = new Map(
      (
        await this.tx.db.shop.findMany({
          where: { id: { in: follower?.follows.map((f) => f.shopId) ?? [] } },
          select: { id: true, name: true },
        })
      ).map((s) => [s.id, s.name]),
    );
    // Boutiques suivies (S9-T17)
    const suivi = follower && {
      emails: follower.emails,
      dernierEmail: follower.lastEmailAt,
      boutiques: follower.follows.map((f) => ({
        nom: names.get(f.shopId) ?? null,
        depuis: f.createdAt,
      })),
    };
    if (!shop) return { boutique: null, suivi };
    const { id, ...boutique } = shop;
    // Avis pas encore envoyés par e-mail (S9-T15)
    const avis = await this.tx.db.vendorNotice.findMany({
      where: { shopId: id },
      select: { kind: true, subject: true, reason: true, createdAt: true },
    });
    return { boutique: { ...boutique, avis }, suivi };
  }

  /**
   * Boutique fermée gardée (elle figure dans des commandes passées) sans son téléphone de contact ni sa position (S9-T21) ; dossier de
   * vérification SUPPRIMÉ (pièces, nom légal, numéros chiffrés) : aucun versement ne dépend plus de lui.
   */
  async erase(accountId: string): Promise<void> {
    const db = this.tx.db;
    await db.follower.deleteMany({ where: { accountId } });
    const shop = await db.shop.findUnique({
      where: { ownerAccountId: accountId },
      select: { id: true },
    });
    if (!shop) return;
    await db.kycDocument.deleteMany({ where: { shopId: shop.id } });
    await db.shopImage.deleteMany({ where: { shopId: shop.id } });
    await db.vendorNotice.deleteMany({ where: { shopId: shop.id } });
    await db.kycFile.deleteMany({ where: { shopId: shop.id } });
    await db.shop.update({
      where: { id: shop.id },
      data: { contactPhone: null, landmark: null, latitude: null, longitude: null },
    });
  }
}
