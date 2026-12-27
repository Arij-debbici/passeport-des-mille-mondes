// Page d'accueil du Passeport des Mille Mondes : ciel étoilé, compteur des 40 destinations et galerie d'aperçu.
import { demarrerCiel } from './ciel.js';
import { dessin } from './silhouettes.js';

const VITRINE_IDS = [
  'eiffel',
  'burj',
  'machupicchu',
  'petra',
  'montsaintmichel',
  'taj',
  'fuji',
  'sydney',
];

const STAMP_PREVIEW = [
  { id: 'eiffel', pays: 'France', couleur: 'var(--rouge)' },
  { id: 'taj', pays: 'Inde', couleur: 'var(--bleu-encre)' },
  { id: 'petra', pays: 'Jordanie', couleur: 'var(--vert)' },
  { id: 'fuji', pays: 'Japon', couleur: 'var(--violet)' },
];

function afficherTamponsHero() {
  const conteneur = document.getElementById('hero-stamps');
  if (!conteneur) return;
  conteneur.innerHTML = '';
  for (const item of STAMP_PREVIEW) {
    const t = document.createElement('div');
    t.className = 'mini-tampon';
    t.style.color = item.couleur;
    t.innerHTML = dessin(item.id);
    const label = document.createElement('span');
    label.textContent = item.pays;
    t.appendChild(label);
    conteneur.appendChild(t);
  }
}

async function chargerVitrine() {
  const grille = document.getElementById('galerie-monuments');
  try {
    const rep = await fetch('/api/destinations');
    if (!rep.ok) throw new Error(rep.status);
    const destinations = await rep.json();

    const total = String(destinations.length);
    for (const id of ['nb-destinations-hero', 'nb-destinations-stat']) {
      const el = document.getElementById(id);
      if (el) el.textContent = total;
    }

    const parId = new Map(destinations.map((d) => [d.id, d]));
    const selection = VITRINE_IDS.map((id) => parId.get(id)).filter(Boolean);
    grille.innerHTML = '';

    for (const d of selection) {
      const card = document.createElement('article');
      card.className = 'landmark-card';

      const imgWrap = document.createElement('div');
      imgWrap.className = 'landmark-photo-wrap';
      if (d.photo) {
        const img = document.createElement('img');
        img.src = d.photo;
        img.alt = `${d.nom}, à ${d.ville} (${d.pays})`;
        img.loading = 'lazy';
        imgWrap.appendChild(img);
      }

      const body = document.createElement('div');
      body.className = 'landmark-body';

      const pays = document.createElement('span');
      pays.className = 'lieu';
      pays.textContent = `${d.ville} · ${d.pays}`;

      const titre = document.createElement('h3');
      titre.textContent = d.nom;

      const info = document.createElement('p');
      info.textContent = d.info;

      body.append(pays, titre, info);

      if (d.credit) {
        const cred = document.createElement('p');
        cred.className = 'landmark-credit';
        cred.textContent = `Photo : ${d.credit.auteur} (${d.credit.licence})`;
        body.appendChild(cred);
      }

      card.append(imgWrap, body);
      grille.appendChild(card);
    }
  } catch {
    if (grille) grille.innerHTML = '<p class="note">Découvre les 40 monuments directement en cliquant sur « JOUER MAINTENANT » !</p>';
  }
}

demarrerCiel();
afficherTamponsHero();
chargerVitrine();
