// Serveur web du Passeport des Mille Mondes (compatible Render et hébergement Node.js).
// Sert la page d'accueil (/), le jeu (/jeu), les ressources statiques et l'API JSON des 40 destinations.
import express from 'express';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { geoNaturalEarth1, geoPath } from 'd3-geo';

const require = createRequire(import.meta.url);
const topojson = require('topojson-client');
const monde = require('world-atlas/countries-110m.json');

const racine = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const ETAPES_PAR_VOYAGE = 6;

const lireJson = async (f, defaut) => {
  try { return JSON.parse(await readFile(f, 'utf8')); } catch { return defaut; }
};

// ---------- Données ----------
const brutes = await lireJson(path.join(racine, 'data', 'destinations.json'), []);
const credits = await lireJson(path.join(racine, 'data', 'credits-images.json'), {});
const destinations = brutes.map(({ wiki, fichier, ...d }) => ({
  ...d,
  photo: credits[d.id]?.image ?? null,
  credit: credits[d.id] ? { auteur: credits[d.id].auteur, licence: credits[d.id].licence, source: credits[d.id].source } : null,
}));
const parId = new Map(destinations.map((d) => [d.id, d]));

// ---------- Carte du monde (calculée une seule fois au démarrage) ----------
function construireCarte() {
  const pays = topojson.feature(monde, monde.objects.countries).features.filter((f) => f.id !== '010'); // sans l'Antarctique
  const collection = { type: 'FeatureCollection', features: pays };
  const largeur = 1000;
  const projection = geoNaturalEarth1().fitWidth(largeur, collection);
  const chemin = geoPath(projection).digits(1);
  const [[, haut], [, bas]] = chemin.bounds(collection);
  const [tx, ty] = projection.translate();
  projection.translate([tx, ty - haut + 6]);
  const point = (lon, lat) => projection([lon, lat]).map((v) => Math.round(v * 10) / 10);
  return {
    largeur,
    hauteur: Math.ceil(bas - haut + 12),
    pays: pays.map((f) => ({ id: f.id ?? null, d: chemin(f) })),
    points: Object.fromEntries(destinations.map((d) => [d.id, point(d.lon, d.lat)])),
    depart: point(-35, 22), // au milieu de l'Atlantique
  };
}
const carte = construireCarte();

// ---------- Tirage au sort ----------
function melanger(tableau) {
  const t = [...tableau];
  for (let i = t.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [t[i], t[j]] = [t[j], t[i]];
  }
  return t;
}

function nouveauVoyage(n) {
  return melanger(destinations).slice(0, n).map((d) => {
    const leurres = melanger(destinations.filter((x) => x.id !== d.id)).slice(0, 2);
    return { ...d, choix: melanger([d, ...leurres]).map(({ id, nom }) => ({ id, nom })) };
  });
}

const texte = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// ---------- Application Express ----------
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // Derrière le proxy HTTPS de Render
app.use(express.json({ limit: '20kb' }));

// Endpoints de santé (Render healthCheckPath)
app.get('/api/sante', (_req, res) => res.json({ ok: true, destinations: destinations.length }));
app.get('/healthz', (_req, res) => res.json({ ok: true, destinations: destinations.length }));

app.get('/api/destinations', (_req, res) => {
  res.set('Cache-Control', 'public, max-age=3600');
  res.json(destinations);
});

app.get('/api/carte', (_req, res) => {
  res.set('Cache-Control', 'public, max-age=3600');
  res.json(carte);
});

app.get('/api/voyage', (req, res) => {
  const n = Math.min(Math.max(parseInt(req.query.etapes, 10) || ETAPES_PAR_VOYAGE, 3), destinations.length);
  res.set('Cache-Control', 'no-store');
  res.json({ etapes: nouveauVoyage(n) });
});

// Routes conservées pour compatibilité API sans stockage partagé entre joueurs :
// chaque navigateur conserve son propre historique en localStorage.
app.get('/api/voyages', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json([]);
});

app.post('/api/voyages', (req, res) => {
  const corps = req.body || {};
  const etapes = Array.isArray(corps.etapes) ? corps.etapes.slice(0, destinations.length) : [];
  if (!etapes.length || etapes.some((e) => !parId.has(e?.id))) {
    return res.status(400).json({ erreur: 'Le voyage doit contenir des destinations connues.' });
  }
  const voyage = {
    id: randomUUID(),
    date: new Date().toISOString(),
    prenom: texte(corps.prenom, 30),
    dureeSecondes: Math.max(0, Math.round(Number(corps.dureeSecondes) || 0)),
    etapes: etapes.map((e) => ({
      id: e.id,
      nom: parId.get(e.id).nom,
      pays: parId.get(e.id).pays,
      erreurs: Math.max(0, Math.min(2, parseInt(e.erreurs, 10) || 0)),
      souvenir: texte(e.souvenir, 140),
    })),
  };
  voyage.erreurs = voyage.etapes.reduce((s, e) => s + e.erreurs, 0);
  res.status(201).json(voyage);
});

app.use('/api', (_req, res) => res.status(404).json({ erreur: 'Route inconnue.' }));

// Bibliothèque d'animation 2D (GSAP) servie depuis node_modules
app.use('/vendor/gsap', express.static(path.join(racine, 'node_modules', 'gsap', 'dist'), { maxAge: '7d' }));

// Page du jeu
app.get('/jeu', (_req, res) => res.sendFile(path.join(racine, 'public', 'jeu.html')));

// Fichiers statiques du site (page d'accueil / -> public/index.html, images, polices, CSS, JS)
app.use('/images', express.static(path.join(racine, 'public', 'images'), { maxAge: '7d' }));
app.use('/fonts', express.static(path.join(racine, 'public', 'fonts'), { maxAge: '7d' }));
app.use(express.static(path.join(racine, 'public'), { maxAge: '1h' }));

export function demarrerServeur({ port = PORT, hote = HOST } = {}) {
  return new Promise((ok, echec) => {
    const serveur = app.listen(port, hote);
    serveur.once('error', echec);
    serveur.once('listening', () => {
      const reel = serveur.address().port;
      const sansPhoto = destinations.filter((d) => !d.photo).map((d) => d.id);
      console.log(`Passeport des Mille Mondes (web) prêt sur http://${hote}:${reel} (${destinations.length} destinations)`);
      if (sansPhoto.length) console.warn(`Photos manquantes : ${sansPhoto.join(', ')}`);
      ok({ serveur, port: reel });
    });
  });
}

const lanceDirectement = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (lanceDirectement) demarrerServeur();
