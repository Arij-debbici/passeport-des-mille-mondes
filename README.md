# Le Passeport des Mille Mondes — Version Web

Application web éducative pour enfants (6 ans et plus) : un tour du monde en montgolfière pour reconnaître **40 monuments célèbres** à partir de leur silhouette, découvrir leur photo, situer leur pays sur la carte et collectionner les tampons du passeport.

## Fonctionnalités

- **Page d'accueil dédiée** (`/`) présentant le jeu, les règles, un aperçu de monuments et le bouton **JOUER MAINTENANT**.
- **Jeu complet** (`/jeu`) avec 40 destinations, carte du monde interactive (`d3-geo` + `topojson-client`), animations GSAP, ciel étoilé, confettis, feux d'artifice et musique/effets sonores Web Audio.
- **Isolation des joueurs** : chaque navigateur conserve ses propres réglages audio (`pmm-sons`) et son carnet de voyages (`pmm-voyages`) dans `localStorage`, sans base de données ni partage de données entre visiteurs.
- **Prêt pour Render** : écoute sur `process.env.PORT` et `0.0.0.0`, `trust proxy` activé pour HTTPS, et endpoint de santé `/api/sante` (ainsi que `/healthz`).

## Lancer en local

Prérequis : **Node.js 18 ou supérieur**.

```bash
npm install
npm start
```

Ouvrir ensuite `http://localhost:3000` dans votre navigateur.

## Déployer sur Render via GitHub

1. **Créer un dépôt GitHub** et envoyer le contenu de ce dossier (`web-version`) :
   ```bash
   git init
   git add .
   git commit -m "Initial web version of Passeport des Mille Mondes (40 destinations)"
   git branch -M main
   git remote add origin https://github.com/<votre-compte>/<votre-depot>.git
   git push -u origin main
   ```
   *(Le fichier `.gitignore` exclut `node_modules/` : Render installera les dépendances proprement lors du build.)*

2. **Créer un Web Service sur Render** :
   - Connecter votre compte GitHub et sélectionner le dépôt.
   - Ou utiliser directement le fichier `render.yaml` via **New + → Blueprint**.
   - Sinon, renseigner manuellement :
     - **Environment / Runtime** : `Node`
     - **Build Command** : `npm install`
     - **Start Command** : `npm start`
     - **Health Check Path** : `/api/sante`
     - **Environment Variable** : `NODE_ENV=production`

3. Une fois le déploiement terminé, Render fournit une URL publique HTTPS (`https://<votre-service>.onrender.com`).

## Structure du projet

- `server.js` — Serveur Express (`0.0.0.0`, `process.env.PORT`), carte mondiale et API JSON.
- `data/destinations.json` — Base des 40 monuments (coordonnées, indices, descriptions).
- `data/credits-images.json` — Crédits et licences Wikimedia Commons des 40 photographies.
- `public/index.html` — Page d'accueil du site (`/`) avec bouton **JOUER MAINTENANT**.
- `public/jeu.html` — Interface du jeu (`/jeu`).
- `public/js/` — Logique du jeu (`app.js`), page d'accueil (`accueil.js`), carte (`carte.js`), silhouettes/tampons (`silhouettes.js`), ciel/fête (`ciel.js`), sons (`sons.js`).
- `public/css/` — Feuilles de style et polices locales (`Baloo 2`, `Nunito`).
- `render.yaml` — Configuration Render Blueprint.
