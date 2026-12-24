"use client";

import { Check, Clock, ShoppingCart } from "lucide-react";
import { useState } from "react";
import { useCartActions } from "@/components/providers/CartProvider";
import { useSalesOpen } from "@/components/providers/SalesProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { cn } from "@/lib/cn";
import type { CartLine } from "@/lib/cart";
import { SALES_CLOSED_LABEL } from "@/lib/sales";

type Props = {
  line: Omit<CartLine, "quantity">;
  quantity?: number;
  variant?: "icon" | "full";
  className?: string;
  /** Texte du bouton (variante « full ») */
  label?: string;
  /** Appelé après l'ajout (ex. « Acheter maintenant » → page panier) */
  onAdded?: () => void;
  tone?: "primary" | "secondary";
};

export function AddToCartButton({
  line,
  quantity = 1,
  variant = "full",
  className,
  label = "Ajouter au panier",
  onAdded,
  tone = "primary",
}: Props) {
  const { add } = useCartActions();
  const { notify } = useToast();
  const [done, setDone] = useState(false);
  const outOfStock = line.maxQuantity <= 0;

  const salesOpen = useSalesOpen();
  const disabled = outOfStock || !salesOpen;

  function onClick() {
    if (disabled) return;
    add(line, quantity);
    notify(`${quantity} × « ${line.title} » ajouté au panier`);
    setDone(true);
    window.setTimeout(() => setDone(false), 1500);
    onAdded?.();
  }

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={
          !salesOpen
            ? `Commande de « ${line.title} » : bientôt disponible`
            : outOfStock
              ? "Rupture de stock"
              : `Ajouter « ${line.title} » au panier`
        }
        title={salesOpen ? undefined : SALES_CLOSED_LABEL}
        className={cn(
          "bg-brand-600 hover:bg-brand-700 disabled:bg-ink-200 disabled:text-ink-500 grid size-10 place-items-center rounded-full text-white shadow-sm transition disabled:cursor-not-allowed",
          done && "bg-success-600 hover:bg-success-600",
          className,
        )}
      >
        {done ? (
          <Check className="size-5" aria-hidden />
        ) : (
          <ShoppingCart className="size-5" aria-hidden />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "disabled:bg-ink-200 disabled:text-ink-500 inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 font-semibold shadow-sm transition disabled:cursor-not-allowed",
        tone === "primary"
          ? "bg-brand-600 hover:bg-brand-700 text-white"
          : "bg-accent-400 hover:bg-accent-300 text-ink-900",
        done && "bg-success-600 hover:bg-success-600 text-white",
        className,
      )}
    >
      {!salesOpen ? (
        <Clock className="size-5" aria-hidden />
      ) : done ? (
        <Check className="size-5" aria-hidden />
      ) : (
        <ShoppingCart className="size-5" aria-hidden />
      )}
      {!salesOpen
        ? SALES_CLOSED_LABEL
        : outOfStock
          ? "Rupture de stock"
          : done
            ? "Ajouté au panier"
            : label}
    </button>
  );
}
