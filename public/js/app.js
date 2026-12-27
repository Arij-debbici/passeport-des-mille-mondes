// Déroulement du jeu : accueil → vol sur la carte → question → photo + tampon → … → carnet de souvenirs.
import { dessin } from './silhouettes.js';
import { Son } from './sons.js';
import { demarrerCiel, confettis, feuxArtifice } from './ciel.js';
import { initCarte, preparerVoyage, voler, marquerVisite, vueMonde } from './carte.js';

const gsap = window.gsap;
const $ = (id) => document.getElementById(id);
const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pause = (ms) => new Promise((r) => setTimeout(r, reduit ? 0 : ms));
const NB = 6;
const ENCRES = ['var(--rouge)', 'var(--bleu-encre)', 'var(--vert)', 'var(--violet)'];

const etat = { etapes: [], i: 0, erreurs: 0, resultats: [], prenom: '', debut: 0, occupe: false };

// ---------- Réglages du son et historique (mémorisés séparément dans ce navigateur) ----------
const CLE_PREFS = 'pmm-sons';
const CLE_VOYAGES = 'pmm-voyages';
const VOYAGES_GARDES = 50;
const lirePrefs = () => { try { return JSON.parse(localStorage.getItem(CLE_PREFS)) || {}; } catch { return {}; } };
const ecrirePrefs = (p) => { try { localStorage.setItem(CLE_PREFS, JSON.stringify(p)); } catch { /* stockage indisponible */ } };
const lireVoyages = () => {
  try {
    const v = JSON.parse(localStorage.getItem(CLE_VOYAGES));
    return Array.isArray(v) ? v : [];
  } catch { return []; }
};
const ecrireVoyages = (voyages) => {
  try {
    localStorage.setItem(CLE_VOYAGES, JSON.stringify(voyages.slice(-VOYAGES_GARDES)));
    return true;
  } catch { return false; }
};

function brancherInterrupteur(bouton, cle, appliquer) {
  const prefs = lirePrefs();
  const actif = prefs[cle] !== false;
  bouton.setAttribute('aria-pressed', String(actif));
  appliquer(actif);
  bouton.addEventListener('click', () => {
    const nouveau = bouton.getAttribute('aria-pressed') !== 'true';
    bouton.setAttribute('aria-pressed', String(nouveau));
    appliquer(nouveau);
    Son.init();
    Son.clic();
    ecrirePrefs({ ...lirePrefs(), [cle]: nouveau });
  });
}

// ---------- Écrans ----------
const ECRANS = ['accueil', 'carte', 'question', 'fin'];
function montrer(nom) {
  for (const e of ECRANS) $('ecran-' + e).hidden = e !== nom;
  if (!reduit) gsap.fromTo('#ecran-' + nom, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out', clearProps: 'transform,opacity' });
}

// ---------- Passeport ----------
function preparerPasseport() {
  $('page').innerHTML = Array.from({ length: NB }, (_, k) => `<div class="case" id="case-${k}">${k + 1}</div>`).join('');
  majCompteur(0);
}
function majCompteur(n) {
  $('compteur').textContent = `${n} tampon${n > 1 ? 's' : ''} sur ${NB}`;
}
function creerTampon(k, d) {
  const t = document.createElement('div');
  t.className = 'tampon';
  t.style.setProperty('--rot', `${Math.round(Math.random() * 24 - 12)}deg`);
  t.style.color = ENCRES[k % ENCRES.length];
  t.innerHTML = dessin(d.id);
  const nom = document.createElement('span');
  nom.textContent = d.pays;
  t.appendChild(nom);
  return t;
}
function poserTampon(k, d) {
  const c = $('case-' + k);
  c.textContent = '';
  c.appendChild(creerTampon(k, d));
  majCompteur(k + 1);
}

// Le tampon part de la photo et vole jusqu'à sa case du passeport.
function envolerTampon(k, d) {
  return new Promise((fin) => {
    const depart = $('scene').getBoundingClientRect();
    const arrivee = $('case-' + k).getBoundingClientRect();
    const finir = () => { poserTampon(k, d); Son.tampon(); fin(); };
    if (reduit || !arrivee.width) return finir();
    const vol = creerTampon(k, d);
    vol.style.animation = 'none';
    Object.assign(vol.style, { position: 'fixed', inset: 'auto', left: `${arrivee.left}px`, top: `${arrivee.top}px`, width: `${arrivee.width}px`, height: `${arrivee.height}px`, zIndex: 60 });
    document.body.appendChild(vol);
    const dx = depart.left + depart.width / 2 - (arrivee.left + arrivee.width / 2);
    const dy = depart.top + depart.height / 2 - (arrivee.top + arrivee.height / 2);
    gsap.timeline({ onComplete: () => { vol.remove(); finir(); } })
      .fromTo(vol, { x: dx, y: dy, scale: 2.4, rotation: -35, opacity: 0 }, { opacity: 1, scale: 2, duration: 0.25 })
      .to(vol, { x: 0, y: 0, scale: 1.3, rotation: 10, duration: 0.75, ease: 'power2.inOut' })
      .to(vol, { scale: 1, rotation: 0, duration: 0.12, ease: 'power4.in' });
  });
}

// ---------- Vol sur la carte ----------
async function voyagerVers(i) {
  montrer('carte');
  $('carte-titre').textContent = i === 0 ? 'Décollage !' : 'En route !';
  $('carte-etape').textContent = `Destination ${i + 1} sur ${NB}`;
  $('carte-legende').textContent = 'La montgolfière vole vers un monument mystère…';
  Son.vent(3);
  await voler(i);
  $('carte-legende').textContent = 'Atterrissage ! Quel monument se cache ici ?';
  await pause(800);
}

// ---------- Question ----------
function poserQuestion() {
  const d = etat.etapes[etat.i];
  etat.erreurs = 0;
  $('etape').textContent = `Destination ${etat.i + 1} sur ${NB}`;
  $('silhouette').innerHTML = dessin(d.id);
  $('silhouette').hidden = false;
  const photo = $('photo');
  gsap.killTweensOf(photo);
  gsap.set(photo, { clearProps: 'all' });
  photo.hidden = true;
  $('credit').hidden = true;
  if (d.photo) { photo.src = d.photo; photo.alt = `${d.nom}, à ${d.ville} (${d.pays})`; }

  const choix = $('choix');
  choix.innerHTML = '';
  for (const c of d.choix) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'reponse';
    b.textContent = c.nom;
    b.addEventListener('click', () => choisir(b, c.id));
    choix.appendChild(b);
  }
  $('message').textContent = '';
  $('indice').hidden = true;
  $('revelation').hidden = true;
  $('zone-question').hidden = false;
  $('souvenir').value = '';
  montrer('question');
  if (!reduit) {
    gsap.fromTo('#silhouette', { y: -70, opacity: 0, scale: 0.8 }, { y: 0, opacity: 1, scale: 1, duration: 0.9, ease: 'bounce.out', clearProps: 'transform,opacity' });
    gsap.fromTo('.reponse', { y: 24, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.09, duration: 0.4, delay: 0.35, ease: 'back.out(2)', clearProps: 'transform,opacity' });
  }
}

function choisir(bouton, id) {
  if (etat.occupe || bouton.disabled) return;
  Son.init();
  const d = etat.etapes[etat.i];
  if (id === d.id) bonneReponse(bouton, d);
  else mauvaiseReponse(bouton, d);
}

function tanguer() {
  const corps = document.querySelector('#mini-ballon .ballon-corps');
  corps.classList.remove('tangue');
  void corps.getBoundingClientRect();
  corps.classList.add('tangue');
}

function mauvaiseReponse(bouton, d) {
  Son.faux();
  bouton.disabled = true;
  bouton.classList.add('faux');
  etat.erreurs++;
  tanguer();
  $('message').textContent = etat.erreurs === 1 ? 'Presque ! Regarde bien la silhouette et réessaie.' : 'Encore un essai, tu vas trouver !';
  if (etat.erreurs === 1) {
    $('indice').innerHTML = '<strong>Indice :</strong> ';
    $('indice').append(d.indice);
    $('indice').hidden = false;
    if (!reduit) gsap.from('#indice', { scale: 0.9, opacity: 0, duration: 0.4, ease: 'back.out(2)', clearProps: 'transform,opacity' });
  }
  if (!reduit) gsap.fromTo('#silhouette', { x: -10 }, { x: 0, duration: 0.6, ease: 'elastic.out(1, 0.3)', clearProps: 'transform' });
}

function attendreImage(img) {
  if (img.complete && img.naturalWidth) return Promise.resolve();
  return new Promise((r) => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); setTimeout(r, 2000); });
}

async function revelerPhoto(d) {
  const photo = $('photo');
  if (!reduit) await gsap.to('#silhouette', { scale: 1.18, duration: 0.22, yoyo: true, repeat: 1, ease: 'power1.out' });
  if (!d.photo) return;
  await attendreImage(photo);
  photo.hidden = false;
  if (d.credit) {
    const credit = $('credit');
    credit.textContent = `Photo : ${d.credit.auteur} · ${d.credit.licence} · `;
    const lien = document.createElement('a');
    lien.href = d.credit.source;
    lien.target = '_blank';
    lien.rel = 'noopener';
    lien.textContent = 'Wikimedia Commons';
    credit.appendChild(lien);
    credit.hidden = false;
  }
  if (reduit) return;
  gsap.fromTo(photo, { opacity: 0, scale: 1.25, filter: 'brightness(0)' }, { opacity: 1, scale: 1, filter: 'brightness(1)', duration: 1.3, ease: 'power2.out' });
  gsap.to(photo, { scale: 1.08, xPercent: -2, duration: 14, delay: 1.3, ease: 'none' }); // lent zoom façon documentaire
  await pause(500);
}

async function bonneReponse(bouton, d) {
  etat.occupe = true;
  Son.juste();
  bouton.classList.add('juste');
  document.querySelectorAll('.reponse').forEach((b) => {
    b.disabled = true;
    if (b !== bouton && !b.classList.contains('faux')) b.classList.add('eteint');
  });
  $('message').textContent = '';
  etat.resultats[etat.i] = { id: d.id, erreurs: etat.erreurs, souvenir: '' };

  const scene = $('scene');
  const r = scene.getBoundingClientRect();
  confettis(r.left + r.width / 2, r.top + r.height * 0.55, 90);
  scene.classList.remove('decouverte');
  void scene.offsetWidth;
  scene.classList.add('decouverte');

  await revelerPhoto(d);
  $('lieu').textContent = `${d.ville} · ${d.pays}`;
  $('bravo').textContent = `Bravo ! C'est ${d.article}.`;
  $('info').textContent = d.info;
  $('zone-question').hidden = true;
  $('revelation').hidden = false;
  await envolerTampon(etat.i, d);
  etat.occupe = false;
  $('btn-continuer').focus({ preventScroll: true });
}

async function continuer() {
  if (etat.occupe || !etat.resultats[etat.i]) return;
  etat.occupe = true;
  Son.clic();
  etat.resultats[etat.i].souvenir = $('souvenir').value.trim().slice(0, 140);
  const d = etat.etapes[etat.i];
  etat.i++;
  montrer('carte');
  marquerVisite(etat.i - 1, d);
  if (etat.i < NB) {
    await voyagerVers(etat.i);
    poserQuestion();
  } else {
    $('carte-titre').textContent = 'Tour du monde terminé !';
    $('carte-etape').textContent = '';
    $('carte-legende').textContent = 'Regarde tous les pays que tu as visités !';
    await vueMonde(1.6);
    await pause(1400);
    await terminer();
  }
  etat.occupe = false;
}

// ---------- Début et fin du voyage ----------
async function demarrerVoyage() {
  if (etat.occupe) return;
  etat.occupe = true;
  $('btn-partir').disabled = true;
  try {
    const rep = await fetch(`/api/voyage?etapes=${NB}`);
    if (!rep.ok) throw new Error(rep.status);
    etat.etapes = (await rep.json()).etapes;
  } catch {
    montrer('accueil');
    $('note-depart').textContent = 'Le serveur ne répond pas pour le moment. Recharge la page et réessaie.';
    $('btn-partir').disabled = false;
    etat.occupe = false;
    return;
  }
  for (const d of etat.etapes) if (d.photo) new Image().src = d.photo; // préchargement
  etat.i = 0;
  etat.resultats = [];
  etat.debut = Date.now();
  $('titulaire').textContent = etat.prenom ? `Passeport de ${etat.prenom}` : 'Des Mille Mondes';
  preparerPasseport();
  preparerVoyage(etat.etapes);
  Son.envol();
  await voyagerVers(0);
  poserQuestion();
  $('btn-partir').disabled = false;
  etat.occupe = false;
}

async function terminer() {
  Son.victoire();
  feuxArtifice(4500);
  const fautes = etat.resultats.reduce((s, r) => s + r.erreurs, 0);
  $('titre-fin').textContent = etat.prenom ? `Bravo ${etat.prenom}, tu as fait le tour du monde !` : 'Bravo, tu as fait le tour du monde !';
  $('score-fin').textContent = fautes === 0 ? 'Sans aucune erreur !' : `${NB} monuments trouvés`;

  const carnet = $('carnet');
  carnet.innerHTML = '';
  etat.etapes.forEach((d, k) => {
    const li = document.createElement('li');
    li.innerHTML = d.photo ? `<img src="${d.photo}" alt="">` : dessin(d.id);
    const bloc = document.createElement('div');
    const pays = document.createElement('span'); pays.className = 'pays'; pays.textContent = d.pays;
    const nom = document.createElement('strong'); nom.textContent = d.nom;
    const mot = document.createElement('span'); mot.className = 'mot';
    mot.textContent = etat.resultats[k]?.souvenir ? `« ${etat.resultats[k].souvenir} »` : 'Pas de souvenir écrit.';
    bloc.append(pays, nom, mot);
    li.appendChild(bloc);
    carnet.appendChild(li);
  });
  montrer('fin');
  if (!reduit) gsap.from('#carnet li', { y: 22, opacity: 0, stagger: 0.1, duration: 0.45, delay: 0.25, ease: 'back.out(1.6)', clearProps: 'transform,opacity' });

  const note = $('sauvegarde');
  const voyage = {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    date: new Date().toISOString(),
    prenom: etat.prenom,
    dureeSecondes: Math.max(0, Math.round((Date.now() - etat.debut) / 1000)),
    etapes: etat.etapes.map((d, k) => ({
      id: d.id,
      nom: d.nom,
      pays: d.pays,
      erreurs: etat.resultats[k]?.erreurs || 0,
      souvenir: etat.resultats[k]?.souvenir || '',
    })),
    erreurs: fautes,
  };
  const voyages = lireVoyages();
  voyages.push(voyage);
  if (ecrireVoyages(voyages)) {
    note.textContent = 'Voyage enregistré dans ton carnet de bord (sur ce navigateur).';
    chargerHistorique();
  } else {
    note.textContent = 'Le voyage n\'a pas pu être mémorisé : le stockage du navigateur est indisponible.';
  }
}

function chargerHistorique() {
  const voyages = lireVoyages().slice(-5).reverse();
  const ol = $('historique');
  ol.innerHTML = '';
  if (!voyages.length) { ol.innerHTML = '<li class="vide">Aucun voyage terminé pour l\'instant.</li>'; return; }
  for (const v of voyages) {
    const li = document.createElement('li');
    const qui = document.createElement('span');
    qui.textContent = `${v.prenom || 'Un voyageur'} · ${v.etapes.length} pays${v.erreurs === 0 ? ' · sans faute' : ''}`;
    const quand = document.createElement('span');
    quand.className = 'quand';
    quand.textContent = new Date(v.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    li.append(qui, quand);
    ol.appendChild(li);
  }
}

// ---------- Démarrage ----------
async function demarrer() {
  demarrerCiel();
  brancherInterrupteur($('btn-musique'), 'musique', (a) => Son.musique(a));
  brancherInterrupteur($('btn-effets'), 'effets', (a) => Son.effets(a));
  preparerPasseport();

  // Petite montgolfière dans le ciel de la question : elle tangue en cas d'erreur.
  $('scene').insertAdjacentHTML('beforeend', `
    <svg id="mini-ballon" class="mini-ballon" viewBox="-30 -48 60 76" aria-hidden="true"><g class="ballon-corps flotte">
      <path d="M0 -44C-22 -44 -27 -20 -15 -6L-7 5H7L15 -6C27 -20 22 -44 0 -44Z" fill="#c8402f"/>
      <path d="M0 -44C-9 -42 -10 -18 -4 5H4C10 -18 9 -42 0 -44Z" fill="#f2b441"/>
      <path d="M-7 5L-6 14M7 5L6 14" stroke="#2b2340" stroke-width="1.6"/>
      <rect x="-7" y="13" width="14" height="10" rx="2" fill="#8b5e3c"/></g></svg>`);
  document.querySelector('#mini-ballon .ballon-corps').addEventListener('animationend', (e) => { if (e.animationName === 'tangue') e.target.classList.remove('tangue'); });

  $('form-depart').addEventListener('submit', (e) => {
    e.preventDefault();
    Son.init();
    Son.clic();
    etat.prenom = $('prenom').value.trim().slice(0, 30);
    demarrerVoyage();
  });
  $('btn-continuer').addEventListener('click', continuer);
  $('btn-rejouer').addEventListener('click', () => { Son.clic(); demarrerVoyage(); });

  try {
    await initCarte();
  } catch {
    $('note-depart').textContent = 'Impossible de charger la carte du monde. Recharge la page et réessaie.';
  }
  fetch('/api/sante').then((r) => r.json()).then((s) => { $('nb-destinations').textContent = s.destinations; }).catch(() => {});
  chargerHistorique();
}

demarrer();
