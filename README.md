# Brique Lecture

Jeu de lecture en français (thème briques 3D) conçu pour un enfant de 6 ans sur téléphone Android en réseau local. **100 % jouable sans son.**

## Lancer sur réseau local (Android)

1. Installer les dépendances (première fois) :
   ```bash
   npm install
   ```
2. Démarrer le serveur de jeu :
   ```bash
   npm run dev
   ```
   *(ou `npm run build` puis `npm run preview`)*
3. Sur le téléphone Android connecté au même Wi-Fi, ouvrir l'adresse réseau affichée par Vite (`http://<IP-DU-PC>:5173`).
4. Tourner le téléphone en mode **paysage** et toucher le bouton **⛶** pour le plein écran.

## Tests & Build

- `npm test` — exécute les tests unitaires (décodabilité stricte des 48 mots français et 144 distracteurs, génération des 6 puzzles, physique 2.5D & 3 cœurs, sauvegarde).
- `npm run build` — vérifie TypeScript et produit le bundle de production dans `dist/`.

## Architecture

- `src/core/` — curriculum français (*méthode syllabique*), banque de mots décodables, générateur de puzzles, niveaux, catalogue de personnage, sauvegarde `localStorage`, physique 2.5D.
- `src/engine/` — scène Three.js 3D (runner 2.5D, tuyaux style Mario, 6 salles de puzzle thématiques, studio de personnage rotatif).
- `src/ui/` — interface tactile à grosses briques nettes, zéro chronomètre et zéro perte de cœur dans les puzzles.
