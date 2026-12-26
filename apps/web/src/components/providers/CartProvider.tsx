"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { useOptionalToast } from "@/components/providers/ToastProvider";
import {
  CART_STORAGE_KEY,
  LEGACY_CART_STORAGE_KEYS,
  MAX_QTY_PER_LINE,
  cartCount,
  cartErrorMessage,
  cartReducer,
  cartSubtotal,
  emptyCart,
  fromServerCart,
  linesToMerge,
  parseStoredCart,
  type CartAction,
  type CartLine,
  type CartState,
} from "@/lib/cart";
import {
  addToServerCart,
  clearServerCart,
  removeFromServerCart,
  setServerCartQuantity,
  syncCart,
  type CartActionResult,
} from "@/lib/orders/cart-actions";

const STORAGE_KEY = CART_STORAGE_KEY;

/**
 * Où vit le panier (S5-T01, ADR-0023) :
 * - `local` : visiteur non connecté → navigateur (`localStorage`), comme depuis le S1 ;
 * - `server` : compte connecté → panier du compte dans l'API, le même sur tous ses appareils.
 */
export type CartMode = "local" | "server";

/** Modification faite pendant la lecture du panier du compte : rejouée quand on sait où vit le panier (S9-T28) */
type WaitingChange = { action: CartAction; send: () => Promise<CartActionResult> };

type CartApi = {
  state: CartState;
  hydrated: boolean;
  mode: CartMode;
  count: number;
  /** Total des lignes commandables (indicatif : la commande recalcule tout côté serveur) */
  subtotal: number;
  /** Connecté : le serveur a vérifié chaque ligne (BR-001) ; une ligne signalée bloque le passage en caisse */
  canCheckout: boolean;
  add: (line: Omit<CartLine, "quantity">, quantity?: number) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
  /**
   * Connecté : relit le panier du compte (après une commande, l'API en a retiré les articles commandés - S5-T07).
   * Sans effet pour le panier du navigateur.
   */
  reload: () => Promise<void>;
};

const CartContext = createContext<CartApi | null>(null);

type CartActions = Pick<CartApi, "add" | "setQuantity" | "remove" | "clear">;
/**
 * Actions seules, dans un contexte à part dont la valeur ne change jamais : les dizaines de boutons
 * « Ajouter au panier » d'une page ne se redessinent pas à chaque modification du panier (budget de performance S2-T08).
 */
const CartActionsContext = createContext<CartActions | null>(null);

function readLocal(): CartState {
  try {
    return parseStoredCart(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    // navigation privée / stockage bloqué : panier en mémoire uniquement
    return emptyCart;
  }
}

function writeLocal(state: CartState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* stockage bloqué : rien à faire */
  }
}

/** Identifiant d'une réunion (UUID v4) ; `crypto.randomUUID` n'existe qu'en HTTPS ou sur la machine locale. */
function newMergeId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const clampQuantity = (q: number) =>
  Math.max(1, Math.min(Number.isFinite(q) ? Math.floor(q) : 1, MAX_QTY_PER_LINE));

/**
 * @param signedIn indice posé par le layout : un cookie de session existe (rien n'est appelé pour le savoir).
 * Il change après une connexion ou une déconnexion (Next.js redessine le layout quand une action serveur
 * pose ou efface un cookie) : le panier se resynchronise alors.
 */
export function CartProvider({
  children,
  signedIn = false,
}: {
  children: React.ReactNode;
  signedIn?: boolean;
}) {
  const [state, dispatch] = useReducer(cartReducer, emptyCart);
  const [hydrated, setHydrated] = useState(false);
  const [mode, setMode] = useState<CartMode>("local");
  const { notify } = useOptionalToast();

  // Lus par les actions (stables) sans les recréer à chaque changement
  // `syncing` : panier du compte demandé, réponse attendue ; les modifications attendent dans `waiting` (ADR-0092)
  const modeRef = useRef<CartMode | "syncing">("local");
  const waiting = useRef<WaitingChange[]>([]);
  /** Panier du navigateur au début de l'attente (un autre onglet peut le vider entre-temps) */
  const beforeSync = useRef<CartState>(emptyCart);
  const confirmed = useRef<CartState>(emptyCart);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(0);
  const notifyRef = useRef(notify);
  useEffect(() => {
    notifyRef.current = notify;
  }, [notify]);

  const showLocal = useCallback((local: CartState) => {
    modeRef.current = "local";
    setMode("local");
    dispatch({ type: "hydrate", state: local });
  }, []);

  const showServer = useCallback((server: CartState) => {
    modeRef.current = "server";
    confirmed.current = server;
    setMode("server");
    dispatch({ type: "hydrate", state: server });
  }, []);

  /**
   * Connecté : la modification s'affiche tout de suite, puis l'API répond avec le panier vérifié.
   * Les demandes partent l'une après l'autre (dans l'ordre des clics) ; seule la dernière réponse redessine le panier.
   */
  const viaServer = useCallback(
    (optimistic: CartAction, call: () => Promise<CartActionResult>) => {
      dispatch(optimistic);
      pending.current++;
      queue.current = queue.current.then(async () => {
        let result: CartActionResult;
        try {
          result = await call();
        } catch {
          result = { ok: false, code: "INDISPONIBLE" };
        }
        pending.current--;
        if (modeRef.current !== "server") return;
        if (result.ok) {
          confirmed.current = fromServerCart(result.cart);
          if (pending.current === 0) dispatch({ type: "hydrate", state: confirmed.current });
        } else if (result.code === "SESSION_INVALIDE") {
          notifyRef.current(cartErrorMessage(result.code), "error");
          showLocal(readLocal());
        } else {
          notifyRef.current(cartErrorMessage(result.code), "error");
          dispatch({ type: "hydrate", state: confirmed.current });
        }
      });
    },
    [showLocal],
  );

  /** Fin de l'attente, panier du navigateur : il reçoit les modifications faites entre-temps. */
  const finishLocal = useCallback(() => {
    const changes = waiting.current.splice(0);
    showLocal(changes.reduce((cart, { action }) => cartReducer(cart, action), readLocal()));
    setHydrated(true);
  }, [showLocal]);

  /** Fin de l'attente, panier du compte : les modifications faites entre-temps lui sont envoyées, dans l'ordre. */
  const finishServer = useCallback(
    (server: CartState) => {
      showServer(server);
      for (const { action, send } of waiting.current.splice(0)) viaServer(action, send);
      setHydrated(true);
    },
    [showServer, viaServer],
  );

  // Chargement, puis à chaque connexion / déconnexion
  useEffect(() => {
    // Ancien panier (v1, sans variantes) : abandonné et effacé proprement (S3-T05)
    try {
      for (const key of LEGACY_CART_STORAGE_KEYS) window.localStorage.removeItem(key);
    } catch {
      /* stockage bloqué : rien à effacer */
    }
    if (!signedIn) {
      finishLocal();
      return;
    }
    const local = readLocal();
    modeRef.current = "syncing";
    beforeSync.current = local;
    let cancelled = false;
    // Réunion idempotente (relecture de sécurité du S5-T01) : le panier du navigateur garde un identifiant de réunion,
    // tiré une fois et renvoyé tel quel tant qu'il ne change pas. Double rendu, deuxième onglet, réponse perdue :
    // l'API n'applique qu'une fois la même réunion. Le panier du navigateur n'est vidé qu'après la réponse.
    let pending: CartState = local;
    if (local.lines.length && !local.mergeId) {
      pending = { ...local, mergeId: newMergeId() };
      writeLocal(pending);
    }
    syncCart(linesToMerge(pending), pending.mergeId)
      .catch(() => ({ status: "unavailable" as const }))
      .then((result) => {
        if (result.status === "signed-in") {
          // Réunie (ou déjà réunie) : le panier du navigateur n'a plus lieu d'être, sauf s'il a changé entre-temps
          if (pending.mergeId && readLocal().mergeId === pending.mergeId) writeLocal(emptyCart);
          if (cancelled) return;
          finishServer(fromServerCart(result.cart));
          if (result.ignored > 0) {
            notifyRef.current(
              result.ignored === 1
                ? "Un article de votre panier n'est plus disponible : il n'a pas été repris."
                : `${result.ignored} articles de votre panier ne sont plus disponibles : ils n'ont pas été repris.`,
              "error",
            );
          }
        } else {
          // Session refusée ou API injoignable : le panier du navigateur reste, avec son identifiant de réunion
          // (renvoyé au prochain chargement : s'il avait déjà été appliqué, rien ne double). Modifié pendant l'attente,
          // il perd cet identifiant : si seule la réponse s'était perdue, il est réuni deux fois (accepté, ADR-0023)
          if (cancelled) return;
          finishLocal();
        }
      });
    return () => {
      cancelled = true;
    };
  }, [signedIn, finishLocal, finishServer]);

  // Synchronisation entre onglets : panier du navigateur seulement
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && modeRef.current === "local") {
        dispatch({ type: "hydrate", state: readLocal() });
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Le panier du navigateur est enregistré ; JAMAIS celui du compte (il serait réuni une seconde fois), ni pendant
  // l'attente du panier du compte (la réunion en cours perdrait son identifiant, et serait refaite)
  useEffect(() => {
    if (hydrated && mode === "local" && modeRef.current === "local") writeLocal(state);
  }, [state, hydrated, mode]);

  /** Modification demandée par le client : appliquée là où vit le panier, ou mise en attente si on ne le sait pas encore. */
  const change = useCallback(
    (action: CartAction, send: () => Promise<CartActionResult>) => {
      if (modeRef.current === "server") return viaServer(action, send);
      if (modeRef.current === "syncing") waiting.current.push({ action, send });
      dispatch(action);
    },
    [viaServer],
  );

  const add = useCallback<CartApi["add"]>(
    (line, quantity = 1) => {
      const q = clampQuantity(quantity);
      change({ type: "add", line, quantity: q }, () => addToServerCart(line.variantId, q));
    },
    [change],
  );
  const setQuantity = useCallback<CartApi["setQuantity"]>(
    (variantId, quantity) => {
      const q = clampQuantity(quantity);
      change({ type: "setQuantity", variantId, quantity: q }, () =>
        setServerCartQuantity(variantId, q),
      );
    },
    [change],
  );
  const remove = useCallback(
    (variantId: string) =>
      change({ type: "remove", variantId }, () => removeFromServerCart(variantId)),
    [change],
  );
  const clear = useCallback(() => {
    if (modeRef.current !== "syncing") return change({ type: "clear" }, () => clearServerCart());
    // Panier du compte pas encore affiché : seuls les articles que le client voit sont retirés, un par un
    const seen = waiting.current.reduce(
      (cart, { action }) => cartReducer(cart, action),
      beforeSync.current,
    );
    for (const { variantId } of seen.lines) remove(variantId);
  }, [change, remove]);

  const reload = useCallback(async () => {
    if (modeRef.current !== "server") return;
    // Les modifications en cours passent d'abord (même file d'attente)
    await queue.current;
    let result: Awaited<ReturnType<typeof syncCart>>;
    try {
      result = await syncCart([], undefined);
    } catch {
      return;
    }
    if (modeRef.current !== "server") return;
    if (result.status === "signed-in") {
      confirmed.current = fromServerCart(result.cart);
      if (pending.current === 0) dispatch({ type: "hydrate", state: confirmed.current });
    } else if (result.status === "guest") {
      showLocal(readLocal());
    }
  }, [showLocal]);

  const api = useMemo<CartApi>(
    () => ({
      state,
      hydrated,
      mode,
      count: cartCount(state),
      subtotal: cartSubtotal(state),
      canCheckout: state.lines.length > 0 && state.lines.every((l) => !l.issue),
      add,
      setQuantity,
      remove,
      clear,
      reload,
    }),
    [state, hydrated, mode, add, setQuantity, remove, clear, reload],
  );

  const actions = useMemo<CartActions>(
    () => ({ add, setQuantity, remove, clear }),
    [add, setQuantity, remove, clear],
  );

  return (
    <CartActionsContext.Provider value={actions}>
      <CartContext.Provider value={api}>{children}</CartContext.Provider>
    </CartActionsContext.Provider>
  );
}

export function useCart(): CartApi {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart doit être utilisé dans <CartProvider>");
  return ctx;
}

export function useCartActions(): CartActions {
  const ctx = useContext(CartActionsContext);
  if (!ctx) throw new Error("useCartActions doit être utilisé dans <CartProvider>");
  return ctx;
}
