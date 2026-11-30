import { PRO_URL } from "../urls";

/* robots.txt de la page pro, servi sur pro.korvo-studio.fr/robots.txt
   (src/proxy.ts réécrit ce chemin vers /pro/robots.txt). La convention
   robots.ts n'existe qu'à la racine de app/, d'où ce Route Handler.
   Les routes de l'assistant n'ont rien à faire dans un index. */

export const dynamic = "force-static";

export function GET() {
  const body = ["User-agent: *", "Allow: /", "Disallow: /api/", "", `Sitemap: ${PRO_URL}/sitemap.xml`, ""].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
