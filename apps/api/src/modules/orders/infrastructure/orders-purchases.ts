import { Injectable } from "@nestjs/common";
import { TransactionContext } from "../../../database/transaction-context.js";

/**
 * Commandes passées, vues par les autres modules. Achats vérifiés pour les avis (S8-T01, ADR-0056) : une commande du compte contenant l'une de ces offres a-t-elle été
 * LIVRÉE ? (une commande annulée, en route ou en préparation ne compte pas)
 */
@Injectable()
export class OrdersPurchases {
  constructor(private readonly tx: TransactionContext) {}

  /**
   * Commandes d'une boutique qui ferme (S9-T31). Pas terminée : ni livrée ni annulée, ou livrée sans que l'argent soit
   * encaissé (paiement à la livraison).
   */
  async summaryForShop(shopId: string): Promise<{
    orders: number;
    unfinished: number;
    delivered: number;
    deliveredAmount: number;
    lastDeliveredAt: Date | null;
  }> {
    const db = this.tx.db;
    const orders = await db.orderShopPart.count({ where: { shopId } });
    const unfinished = await db.orderShopPart.count({
      where: {
        shopId,
        order: {
          OR: [
            { status: { notIn: ["DELIVERED", "CANCELLED"] } },
            { status: "DELIVERED", paidAt: null },
          ],
        },
      },
    });
    const delivered = await db.orderShopPart.aggregate({
      where: { shopId, order: { status: "DELIVERED" } },
      _count: true,
      _sum: { subtotal: true },
    });
    const last = await db.orderStatusChange.findFirst({
      where: { status: "DELIVERED", order: { shopParts: { some: { shopId } } } },
      orderBy: { at: "desc" },
      select: { at: true },
    });
    return {
      orders,
      unfinished,
      delivered: delivered._count,
      deliveredAmount: delivered._sum.subtotal ?? 0,
      lastDeliveredAt: last?.at ?? null,
    };
  }

  async hasDelivered(accountId: string, productIds: readonly string[]): Promise<boolean> {
    if (!productIds.length) return false;
    const found = await this.tx.db.order.findFirst({
      where: {
        accountId,
        status: "DELIVERED",
        items: { some: { productId: { in: [...productIds] } } },
      },
      select: { id: true },
    });
    return found !== null;
  }
}
