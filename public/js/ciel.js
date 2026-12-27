// Animations 2D sur canevas : le ciel de nuit en arrière-plan, puis confettis et feux d'artifice.
const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
const COULEURS_FETE = ['#f2b441', '#c8402f', '#2f8f5b', '#2f5ea8', '#6b3fa0', '#f8eedb', '#ee9a6a'];
const hasard = (a, b) => a + Math.random() * (b - a);

function preparer(canvas) {
  const g = canvas.getContext('2d');
  const dim = { l: 0, h: 0 };
  const ajuster = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    dim.l = window.innerWidth;
    dim.h = window.innerHeight;
    canvas.width = Math.round(dim.l * dpr);
    canvas.height = Math.round(dim.h * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  ajuster();
  return { g, dim, ajuster };
}

// ---------- Ciel de nuit : étoiles qui scintillent, nuages qui dérivent, étoiles filantes ----------
export function demarrerCiel() {
  const canvas = document.getElementById('ciel');
  const { g, dim, ajuster } = preparer(canvas);
  let etoiles = [], nuages = [], filantes = [];

  const peupler = () => {
    etoiles = Array.from({ length: Math.round((dim.l * dim.h) / 4500) }, () => ({
      x: hasard(0, dim.l), y: hasard(0, dim.h), r: hasard(0.4, 1.7), phase: hasard(0, 6.28), vitesse: hasard(0.6, 2.2),
    }));
    nuages = Array.from({ length: 6 }, () => ({
      x: hasard(-200, dim.l), y: hasard(0.1, 0.9) * dim.h, taille: hasard(0.6, 1.5), vitesse: hasard(5, 14), alpha: hasard(0.035, 0.08),
    }));
  };
  peupler();
  window.addEventListener('resize', () => { ajuster(); peupler(); if (reduit) dessiner(0); });

  const nuage = (n) => {
    g.fillStyle = `rgba(190,205,255,${n.alpha})`;
    g.beginPath();
    for (const [dx, dy, r] of [[0, 0, 40], [36, -14, 32], [72, 0, 38], [34, 10, 40]]) {
      g.moveTo(n.x + (dx + r) * n.taille, n.y + dy * n.taille);
      g.arc(n.x + dx * n.taille, n.y + dy * n.taille, r * n.taille, 0, Math.PI * 2);
    }
    g.fill();
  };

  let avant = performance.now();
  function dessiner(t) {
    const dt = Math.min((t - avant) / 1000, 0.1);
    avant = t;
    g.clearRect(0, 0, dim.l, dim.h);
    g.fillStyle = '#f7e7b0';
    for (const e of etoiles) {
      g.globalAlpha = reduit ? 0.7 : 0.3 + 0.7 * Math.abs(Math.sin((t / 1000) * e.vitesse + e.phase));
      g.beginPath();
      g.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    for (const n of nuages) {
      n.x += n.vitesse * dt;
      if (n.x > dim.l + 160) n.x = -220;
      nuage(n);
    }
    if (Math.random() < dt * 0.15) filantes.push({ x: hasard(0, dim.l * 0.7), y: hasard(0, dim.h * 0.4), vx: hasard(420, 620), vy: hasard(160, 260), vie: 1 });
    filantes = filantes.filter((f) => (f.vie -= dt * 1.3) > 0);
    for (const f of filantes) {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      const queue = g.createLinearGradient(f.x, f.y, f.x - f.vx * 0.18, f.y - f.vy * 0.18);
      queue.addColorStop(0, `rgba(255,244,200,${f.vie})`);
      queue.addColorStop(1, 'rgba(255,244,200,0)');
      g.strokeStyle = queue;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(f.x, f.y);
      g.lineTo(f.x - f.vx * 0.18, f.y - f.vy * 0.18);
      g.stroke();
    }
    if (!reduit) requestAnimationFrame(dessiner);
  }
  requestAnimationFrame(dessiner);
}

// ---------- Fête : confettis et feux d'artifice ----------
let fete = null;
let particules = [];
let enCours = false;

function boucleFete() {
  const { g, dim } = fete;
  let avant = performance.now();
  enCours = true;
  const etape = (t) => {
    const dt = Math.min((t - avant) / 1000, 0.05);
    avant = t;
    g.clearRect(0, 0, dim.l, dim.h);
    particules = particules.filter((p) => (p.vie -= dt) > 0 && p.y < dim.h + 40);
    for (const p of particules) {
      p.vy += p.gravite * dt;
      p.vx *= 1 - p.frein * dt;
      p.vy *= 1 - p.frein * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      g.globalAlpha = Math.min(1, p.vie * 1.5);
      g.fillStyle = p.couleur;
      if (p.papier) {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.fillRect(-p.l / 2, -p.h / 2 * Math.abs(Math.cos(p.rot * 1.7)), p.l, p.h * Math.abs(Math.cos(p.rot * 1.7)) + 1);
        g.restore();
      } else {
        g.beginPath();
        g.arc(p.x, p.y, p.l, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    if (particules.length) requestAnimationFrame(etape);
    else { enCours = false; g.clearRect(0, 0, dim.l, dim.h); }
  };
  requestAnimationFrame(etape);
}

function lancer() {
  if (!fete) {
    fete = preparer(document.getElementById('fete'));
    window.addEventListener('resize', fete.ajuster);
  }
  if (!enCours) boucleFete();
}

// Gerbe de confettis depuis un point de l'écran (coordonnées de la fenêtre).
export function confettis(x, y, nombre = 70) {
  if (reduit) return;
  for (let i = 0; i < nombre; i++) {
    const angle = hasard(-Math.PI * 0.95, -Math.PI * 0.05);
    const vitesse = hasard(280, 720);
    particules.push({
      papier: true, x, y, vx: Math.cos(angle) * vitesse, vy: Math.sin(angle) * vitesse,
      gravite: 900, frein: 1.6, rot: hasard(0, 6.28), vr: hasard(-9, 9), l: hasard(7, 12), h: hasard(10, 16),
      couleur: COULEURS_FETE[i % COULEURS_FETE.length], vie: hasard(1.8, 2.8),
    });
  }
  lancer();
}

// Feux d'artifice pour la fin du voyage.
export function feuxArtifice(duree = 4000) {
  if (reduit) return;
  const debut = performance.now();
  const gerbe = () => {
    if (!fete) lancer();
    const { dim } = fete;
    const x = hasard(0.15, 0.85) * dim.l, y = hasard(0.12, 0.45) * dim.h;
    const couleur = COULEURS_FETE[Math.floor(Math.random() * COULEURS_FETE.length)];
    for (let i = 0; i < 56; i++) {
      const angle = (i / 56) * Math.PI * 2;
      const v = hasard(160, 300);
      particules.push({ papier: false, x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, gravite: 160, frein: 1.2, rot: 0, vr: 0, l: hasard(1.6, 2.8), h: 0, couleur, vie: hasard(1.1, 1.7) });
    }
    lancer();
    if (performance.now() - debut < duree) setTimeout(gerbe, hasard(250, 520));
  };
  gerbe();
}
