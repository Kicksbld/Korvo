import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Développement seulement : autorise un téléphone du réseau local
  // (ex. http://192.168.1.184:3000/pro/fr) à charger les scripts du serveur
  // de dev. Sans effet en production.
  allowedDevOrigins: ["192.168.*.*"],
  images: {
    // 75 : qualité par défaut. 90 : captures d'écran des Réalisations (page pro),
    // où le texte fin se dégrade vite à la compression.
    // 60 : gravure du lac du hero (décorative, poids réduit pour le mobile).
    qualities: [60, 75, 90],
  },
  // La racine "/" sert le français (app/[lang]/) sans changer l'URL :
  // réécriture faite dans src/proxy.ts (voir le commentaire là-bas).
};

export default nextConfig;
