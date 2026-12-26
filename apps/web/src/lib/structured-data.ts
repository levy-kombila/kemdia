import { SITE, siteDescription, siteUrl } from "./site";

/** Nom, logo et contact du site pour Google (S9-T16), sur l'accueil seulement comme il le demande. */
export function siteJsonLd() {
  const url = `${siteUrl()}/`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${url}#site`,
        name: SITE.name,
        alternateName: [`${SITE.name}${SITE.domainSuffix}`],
        url,
        description: siteDescription(),
        inLanguage: "fr",
        publisher: { "@id": `${url}#organisation` },
      },
      {
        "@type": "Organization",
        "@id": `${url}#organisation`,
        name: SITE.name,
        url,
        logo: `${url}images/logo-kemdia.png`,
        areaServed: "GA",
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "customer service",
          telephone: SITE.supportPhone,
          availableLanguage: "fr",
        },
      },
    ],
  };
}

/** JSON sûr dans une balise `<script>` : « < » échappé, la balise ne peut pas être fermée. */
export const jsonForScript = (data: unknown): string =>
  JSON.stringify(data).replace(/</g, "\\u003c");
