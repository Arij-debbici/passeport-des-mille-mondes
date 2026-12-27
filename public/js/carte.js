// Carte du monde (tracés calculés par le serveur) et vol animé de la montgolfière avec GSAP.
const NS = 'http://www.w3.org/2000/svg';
const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
const gsap = window.gsap;

let svg, donnees, couches, ballon, ballonTilt;
let vue = { x: 0, y: 0, w: 1000, h: 500 };
let trajets = [];      // { a, c, b, fond, fait }
let reperes = [];      // { cercle, x, y }
let etiquettes = [];   // { texte, x, y }
let positionBallon = [0, 0];

function el(nom, attrs = {}, parent) {
  const e = document.createElementNS(NS, nom);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
}

// Unités de carte par pixel affiché : sert à garder ballon, repères et textes à taille constante à l'écran.
const echelle = () => vue.w / Math.max(svg.clientWidth || 0, 200);

function appliquerVue() {
  svg.setAttribute('viewBox', `${vue.x} ${vue.y} ${vue.w} ${vue.h}`);
  const s = echelle();
  for (const r of reperes) r.cercle.setAttribute('r', 7 * s);
  for (const t of etiquettes) {
    t.texte.setAttribute('font-size', 15 * s);
    t.texte.setAttribute('stroke-width', 4 * s);
    t.texte.setAttribute('y', t.y + 24 * s);
  }
  placerBallon(...positionBallon);
}

function placerBallon(x, y) {
  positionBallon = [x, y];
  const s = echelle() * 0.95;
  ballon.setAttribute('transform', `translate(${x} ${y}) scale(${s}) translate(0 -27)`);
}

// Cadre au rapport 2:1 englobant des points, avec une largeur minimale.
function cadrer(points, marge = 70, largeurMin = 300) {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  let x0 = Math.min(...xs) - marge, x1 = Math.max(...xs) + marge;
  let y0 = Math.min(...ys) - marge * 1.3, y1 = Math.max(...ys) + marge * 0.7;
  let w = Math.max(x1 - x0, largeurMin), h = y1 - y0;
  x0 = (x0 + x1) / 2 - w / 2;
  if (w / h < 2) { const nw = h * 2; x0 -= (nw - w) / 2; w = nw; }
  else { const nh = w / 2; y0 = (y0 + y1) / 2 - nh / 2; h = nh; }
  if (w < donnees.largeur) x0 = Math.min(Math.max(x0, 0), donnees.largeur - w);
  if (h < donnees.hauteur) y0 = Math.min(Math.max(y0, 0), donnees.hauteur - h);
  return { x: x0, y: y0, w, h };
}

const vueComplete = () => cadrer([[0, 0], [donnees.largeur, donnees.hauteur]], 0, donnees.largeur);

function deplacerVue(cible, duree) {
  return new Promise((fin) => {
    if (reduit || !duree) { Object.assign(vue, cible); appliquerVue(); return fin(); }
    gsap.to(vue, { ...cible, duration: duree, ease: 'power2.inOut', onUpdate: appliquerVue, onComplete: fin });
  });
}

// Arc qui bombe vers le nord entre deux points.
function arc(a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const d = Math.hypot(dx, dy) || 1;
  let nx = -dy / d, ny = dx / d;
  if (ny > 0) { nx = -nx; ny = -ny; }
  const k = Math.min(d * 0.3, 110);
  return { a, b, c: [(a[0] + b[0]) / 2 + nx * k, (a[1] + b[1]) / 2 + ny * k] };
}
const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
const pointArc = ({ a, b, c }, t) => lerp(lerp(a, c, t), lerp(c, b, t), t);
const dArc = ({ a, b, c }, t = 1) => {
  const c1 = lerp(a, c, t), p = pointArc({ a, b, c }, t);
  return `M${a[0]} ${a[1]}Q${c1[0]} ${c1[1]} ${p[0]} ${p[1]}`;
};

export async function initCarte() {
  donnees = await fetch('/api/carte').then((r) => { if (!r.ok) throw new Error('carte'); return r.json(); });
  svg = document.getElementById('carte');
  svg.innerHTML = '';
  couches = { pays: el('g', {}, svg), trajets: el('g', {}, svg), reperes: el('g', {}, svg), noms: el('g', {}, svg) };
  for (const p of donnees.pays) el('path', { d: p.d, class: 'pays', 'data-iso': p.id ?? '' }, couches.pays);

  ballon = el('g', { 'aria-hidden': 'true' }, svg);
  ballonTilt = el('g', {}, ballon);
  const corps = el('g', { class: 'ballon-corps flotte' }, ballonTilt);
  corps.innerHTML = `
    <path d="M0 -44C-22 -44 -27 -20 -15 -6L-7 5H7L15 -6C27 -20 22 -44 0 -44Z" fill="#c8402f" stroke="#2b2340" stroke-width="1.5"/>
    <path d="M0 -44C-9 -42 -10 -18 -4 5H4C10 -18 9 -42 0 -44Z" fill="#f2b441"/>
    <path d="M-7 5L-6 14M7 5L6 14" stroke="#2b2340" stroke-width="1.6"/>
    <rect x="-7" y="13" width="14" height="10" rx="2" fill="#8b5e3c" stroke="#2b2340" stroke-width="1.2"/>`;

  Object.assign(vue, vueComplete());
  positionBallon = donnees.depart;
  appliquerVue();
  window.addEventListener('resize', appliquerVue);
  return donnees;
}

export const pointDe = (id) => donnees.points[id];

// Prépare la carte pour un nouveau voyage : trajets en pointillés et escales encore inconnues.
export function preparerVoyage(etapes) {
  couches.trajets.innerHTML = couches.reperes.innerHTML = couches.noms.innerHTML = '';
  svg.querySelectorAll('.pays.visite, .pays.cible').forEach((p) => p.classList.remove('visite', 'cible'));
  trajets = []; reperes = []; etiquettes = [];
  let depuis = donnees.depart;
  for (const e of etapes) {
    const vers = donnees.points[e.id];
    const t = arc(depuis, vers);
    t.fond = el('path', { d: dArc(t), class: 'trajet' }, couches.trajets);
    t.fait = el('path', { d: dArc(t, 0), class: 'trajet fait' }, couches.trajets);
    trajets.push(t);
    reperes.push({ cercle: el('circle', { cx: vers[0], cy: vers[1], r: 5, class: 'repere inconnu' }, couches.reperes), x: vers[0], y: vers[1] });
    depuis = vers;
  }
  ballonTilt.setAttribute('transform', '');
  Object.assign(vue, vueComplete());
  positionBallon = donnees.depart;
  appliquerVue();
}

// Vol de la montgolfière vers l'escale n° i. Résout la promesse à l'arrivée.
export async function voler(i) {
  const t = trajets[i];
  if (!t) return;
  await deplacerVue(cadrer([t.a, t.b, t.c]), 1.1);
  const sens = Math.sign(t.b[0] - t.a[0]) || 1;
  const duree = reduit ? 0 : Math.min(3.2, 1.8 + Math.hypot(t.b[0] - t.a[0], t.b[1] - t.a[1]) / 400);
  await new Promise((fin) => {
    const avance = { p: 0 };
    const maj = () => {
      const p = pointArc(t, avance.p);
      t.fait.setAttribute('d', dArc(t, avance.p));
      ballonTilt.setAttribute('transform', `rotate(${Math.sin(avance.p * Math.PI) * 9 * sens})`);
      placerBallon(p[0], p[1]);
    };
    if (!duree) { avance.p = 1; maj(); return fin(); }
    gsap.to(avance, { p: 1, duration: duree, ease: 'sine.inOut', onUpdate: maj, onComplete: fin });
  });
  const r = reperes[i].cercle;
  r.classList.remove('inconnu');
  if (!reduit) gsap.fromTo(r, { attr: { r: 18 * echelle() } }, { attr: { r: 7 * echelle() }, duration: 0.6, ease: 'back.out(3)' });
  await deplacerVue(cadrer([t.b], 60, 340), 0.8);
}

// Après une bonne réponse : le pays se colore et son nom s'affiche sur la carte.
export function marquerVisite(i, destination) {
  for (const iso of String(destination.iso || '').split(',')) {
    const pays = svg.querySelector(`.pays[data-iso="${iso.trim()}"]`);
    if (pays) pays.classList.add('visite');
  }
  const [x, y] = donnees.points[destination.id];
  const texte = el('text', { x, y, class: 'nom-lieu' }, couches.noms);
  texte.textContent = destination.pays;
  etiquettes.push({ texte, x, y });
  appliquerVue();
}

export function vueMonde(duree = 1.4) {
  return deplacerVue(vueComplete(), duree);
}

export function tanguer() {
  const corps = ballon?.querySelector('.ballon-corps');
  if (!corps) return;
  corps.classList.remove('tangue');
  void corps.getBoundingClientRect();
  corps.classList.add('tangue');
}
