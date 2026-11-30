"use client";

import { useEffect } from "react";
import { previewPath } from "@/app/pro/urls";

/* Les liens internes (logo, FR / EN, mentions légales) sont écrits pour le
   sous-domaine : "/", "/en". Sans sous-domaine (aperçus Vercel, test sur
   téléphone via http://192.168.x.x:3000/pro/fr), "/" mène au portfolio.
   Dans ce cas seulement (adresse en /pro…), on réécrit ces liens vers
   /pro/fr, /pro/en. Sur pro.korvo-studio.fr, ce composant ne fait rien. */

export function PreviewLinks() {
  useEffect(() => {
    if (!window.location.pathname.startsWith("/pro/")) return;
    for (const link of document.querySelectorAll<HTMLAnchorElement>("a[data-pro-link]")) {
      const path = link.getAttribute("href");
      if (path?.startsWith("/") && !path.startsWith("/pro/")) link.setAttribute("href", previewPath(path));
    }
  }, []);
  return null;
}
