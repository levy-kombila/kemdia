/**
 * Fenêtre « Installer l'application » du navigateur (S9-T18, ADR-0081).
 *
 * Chrome et Edge préviennent la page une seule fois, peu après son ouverture : l'évènement est gardé ici jusqu'à ce
 * que le visiteur touche « Installer l'application ». Safari et Firefox ne l'envoient jamais : `askToInstall`
 * répond alors `false` et le lien mène aux explications.
 */
interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
}

let pending: InstallPromptEvent | null = null;

// Écoute dès le chargement du script, pas dans un effet React : l'évènement arrive souvent avant l'hydratation
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // exigé pour pouvoir ouvrir la fenêtre plus tard, au moment choisi par le visiteur
    pending = event as InstallPromptEvent;
  });
  window.addEventListener("appinstalled", () => {
    pending = null;
  });
}

/**
 * Ouvre la fenêtre du navigateur si elle est disponible (elle ne sert qu'une fois) ; `false` sinon.
 * `onRefused` : le navigateur a refusé de l'ouvrir (à ne pas confondre avec le visiteur qui la ferme).
 */
export function askToInstall(onRefused: () => void): boolean {
  const event = pending;
  if (!event) return false;
  pending = null;
  event.prompt().catch(onRefused);
  return true;
}
