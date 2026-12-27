// Sons du jeu, entièrement synthétisés avec Web Audio (aucun fichier à télécharger).
// Le navigateur n'autorise le son qu'après un geste de l'enfant : init() est appelé au premier clic.
let ctx, maitre, musique, effets, bruit, minuterie;
let musiqueActive = true, effetsActifs = true;
let prochainTemps = 0, pas = 0;

const VOLUME_MUSIQUE = 0.55;
const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

function note(freq, t, duree, { type = 'sine', vol = 0.2, vers = effets, attaque = 0.012, glisse = null } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (glisse) o.frequency.exponentialRampToValueAtTime(glisse, t + duree);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attaque);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  o.connect(g).connect(vers);
  o.start(t);
  o.stop(t + duree + 0.05);
}

function souffle(t, duree, f0, f1, vol, { q = 1, type = 'bandpass' } = {}) {
  const s = ctx.createBufferSource();
  s.buffer = bruit;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + duree * 0.5);
  f.frequency.exponentialRampToValueAtTime(f0, t + duree);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + duree * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  s.connect(f).connect(g).connect(effets);
  s.start(t, Math.random());
  s.stop(t + duree + 0.05);
}

// ---------- Musique de fond : boîte à musique douce, Do – La m – Fa – Sol ----------
const ACCORDS = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]];
const MELODIE = [
  72, 0, 76, 0, 79, 0, 76, 74, 72, 0, 69, 0, 72, 0, 0, 0,
  69, 0, 72, 0, 77, 0, 76, 74, 74, 0, 71, 0, 74, 0, 79, 0,
  76, 0, 79, 0, 84, 0, 81, 79, 76, 0, 72, 0, 76, 0, 0, 0,
  77, 0, 76, 0, 74, 0, 72, 71, 74, 0, 0, 0, 67, 0, 0, 0,
];
const CROCHE = 60 / 92 / 2;

function planifier() {
  if (!musiqueActive) { prochainTemps = ctx.currentTime + 0.1; return; }
  while (prochainTemps < ctx.currentTime + 0.3) {
    const mesure = Math.floor(pas / 8) % 4;
    const k = pas % 8;
    const accord = ACCORDS[mesure];
    if (k === 0 || k === 4) note(hz(accord[0] - 12), prochainTemps, CROCHE * 3.6, { vol: 0.14, vers: musique, attaque: 0.03 });
    note(hz(accord[[0, 1, 2, 1][k % 4]] + 12), prochainTemps, CROCHE * 1.5, { type: 'triangle', vol: 0.035, vers: musique });
    const m = MELODIE[pas % MELODIE.length];
    if (m) note(hz(m), prochainTemps, CROCHE * 2.8, { vol: 0.065, vers: musique, attaque: 0.025 });
    prochainTemps += CROCHE;
    pas++;
  }
}

export const Son = {
  init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    maitre = ctx.createGain(); maitre.gain.value = 0.9; maitre.connect(ctx.destination);
    musique = ctx.createGain(); musique.gain.value = musiqueActive ? VOLUME_MUSIQUE : 0; musique.connect(maitre);
    effets = ctx.createGain(); effets.gain.value = effetsActifs ? 1 : 0; effets.connect(maitre);
    bruit = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = bruit.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    prochainTemps = ctx.currentTime + 0.2;
    minuterie = setInterval(planifier, 100);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) ctx.suspend(); else ctx.resume();
    });
  },

  musique(active) {
    musiqueActive = active;
    if (musique) musique.gain.setTargetAtTime(active ? VOLUME_MUSIQUE : 0, ctx.currentTime, 0.2);
  },
  effets(actifs) {
    effetsActifs = actifs;
    if (effets) effets.gain.setTargetAtTime(actifs ? 1 : 0, ctx.currentTime, 0.05);
  },

  clic() {
    if (!ctx) return;
    note(520, ctx.currentTime, 0.09, { vol: 0.12, glisse: 820 });
  },

  juste() {
    if (!ctx) return;
    const t = ctx.currentTime;
    [72, 76, 79, 84].forEach((n, i) => note(hz(n), t + i * 0.08, 0.4, { type: 'triangle', vol: 0.22 }));
    [96, 100, 103, 108].forEach((n, i) => note(hz(n), t + 0.34 + i * 0.06, 0.3, { vol: 0.07 }));
  },

  faux() {
    if (!ctx) return;
    const t = ctx.currentTime;
    note(hz(64), t, 0.22, { vol: 0.18, glisse: hz(60) });
    note(hz(57), t + 0.2, 0.34, { vol: 0.15, glisse: hz(53) });
  },

  tampon() {
    if (!ctx) return;
    const t = ctx.currentTime;
    note(150, t, 0.18, { vol: 0.5, glisse: 55, attaque: 0.003 });
    souffle(t, 0.09, 900, 400, 0.35, { q: 0.6, type: 'lowpass' });
  },

  vent(duree = 2.4) {
    if (!ctx) return;
    const t = ctx.currentTime;
    souffle(t, duree, 280, 1100, 0.16, { q: 0.7 });
    souffle(t + 0.05, 0.6, 1800, 2600, 0.05, { q: 0.4 }); // brûleur de la montgolfière
  },

  envol() {
    if (!ctx) return;
    const t = ctx.currentTime;
    [67, 72, 76].forEach((n, i) => note(hz(n), t + i * 0.12, 0.3, { type: 'triangle', vol: 0.12 }));
  },

  victoire() {
    if (!ctx) return;
    const t = ctx.currentTime;
    const air = [[72, 0, 0.18], [76, 0.18, 0.18], [79, 0.36, 0.18], [84, 0.54, 0.4], [79, 0.98, 0.18], [84, 1.16, 0.9]];
    air.forEach(([n, d, l]) => { note(hz(n), t + d, l, { type: 'triangle', vol: 0.24 }); note(hz(n - 12), t + d, l, { type: 'square', vol: 0.04 }); });
    [60, 64, 67, 72].forEach((n) => note(hz(n), t + 1.16, 1.4, { type: 'triangle', vol: 0.09, attaque: 0.05 }));
    [96, 100, 103, 108, 103, 108].forEach((n, i) => note(hz(n), t + 1.3 + i * 0.09, 0.3, { vol: 0.06 }));
  },
};
