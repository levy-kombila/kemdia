import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Params } from "nestjs-pino";
import type { AppConfig } from "../config/env.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Identifiant de requête : celui du relais (Caddy) s'il est bien formé, sinon un nouveau UUID. */
export function requestId(req: IncomingMessage): string {
  const header = req.headers["x-request-id"];
  return typeof header === "string" && UUID.test(header) ? header : randomUUID();
}

/** Chemin sans la chaîne de requête : `?q=…` peut contenir un numéro de téléphone ou un e-mail. */
export function pathOnly(url: string | undefined): string {
  return (url ?? "/").split("?")[0] ?? "/";
}

/**
 * Chemin journalisé : sans chaîne de requête, et sans l'identifiant de la variante d'un panier
 * (`/api/v1/cart/items/{variantId}`) — le journal ne doit pas dire ce que contient le panier d'un client (S5-T01).
 */
export function loggedPath(url: string | undefined): string {
  return pathOnly(url).replace(/^(\/api\/v1\/cart\/items\/)[^/]+/, "$1{variantId}");
}

/**
 * Journaux au format JSON (une ligne par événement), lisibles par n'importe quel outil de surveillance.
 * Règle : **aucune donnée personnelle** — ni corps de requête, ni en-têtes, ni paramètres d'URL, ni adresse IP complète.
 */
export function loggerParams(config: AppConfig): Params {
  return {
    pinoHttp: {
      level: config.LOG_LEVEL,
      base: { service: "kemdia-api", version: config.APP_VERSION, env: config.APP_ENV },
      genReqId: (req, res) => {
        const id = requestId(req);
        res.setHeader("X-Request-Id", id);
        return id;
      },
      // Le contrôle de santé est appelé toutes les 30 s : on ne le journalise pas
      autoLogging: {
        ignore: (req) => ["/api/health", "/api/health/live"].includes(pathOnly(req.url)),
      },
      customLogLevel: (_req, res, error) =>
        error || res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info",
      serializers: {
        req: (req: IncomingMessage & { id?: string }) => ({
          id: req.id,
          method: req.method,
          path: loggedPath(req.url),
        }),
        res: (res: ServerResponse) => ({ statusCode: res.statusCode }),
      },
      // Filet de sécurité si un développeur journalise un objet sensible par erreur
      redact: {
        paths: [
          "password",
          "*.password",
          "token",
          "*.token",
          "otp",
          "*.otp",
          "ticket",
          "*.ticket",
          "passwordHash",
          "*.passwordHash",
          // Double authentification (S6-T03) : secret TOTP et codes de secours. (« code » n'est pas masqué : ce nom
          // sert aussi aux codes d'erreur ; un code TOTP ne vaut que 30 s et une seule fois.)
          "secret",
          "*.secret",
          "recoveryCodes",
          "*.recoveryCodes",
          "secretBox",
          "*.secretBox",
          '["api-key"]',
          '*["api-key"]',
          "authorization",
          "*.authorization",
          "cookie",
          "*.cookie",
          "phone",
          "*.phone",
          "email",
          "*.email",
        ],
        censor: "[masqué]",
      },
      transport:
        config.NODE_ENV === "development"
          ? { target: "pino-pretty", options: { singleLine: true, translateTime: "HH:MM:ss" } }
          : undefined,
    },
  };
}
