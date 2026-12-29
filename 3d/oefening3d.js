// Het 3D-voorbeeld van een oefening. Dit bestand wordt pas geladen na een tik op het plaatje.
// lijf.js: het poppetje. spullen.js: banken, stangen en machines. bewegingen.js: de houdingen per oefening.
import { T, V, M, blok, deel, maakPoppetje, lees, tussen, glad } from './lijf.js';
import { SPUL } from './spullen.js';
import { BEWEGING } from './bewegingen.js';
import { SPIER } from './spieren.js';
const RAD = Math.PI / 180, B0 = .1;

let letters = null;
async function naamPlaatje() {
  if (!letters) { const f = new FontFace('Anton', `url(${new URL('anton-latin-400-normal.woff2', import.meta.url)})`); letters = f.load().then(x => document.fonts.add(x), () => {}); }
  await letters; const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d');
  x.font = '200px Anton, Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText('TRAINCLUB', 512, 138);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
// De Train Club-ruimte: donkere vloer, muur met logo en naam. Bewust verder leeg.
// Een zachte lichtvlek: licht in het midden, donker naar de randen. Op de muur en de vloer geeft dat diepte, en donkere toestellen steken er beter tegen af.
function vlek(midden, rand, [u, v], [hx, hy]) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), k = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [waar, sterk] of [[0, 1], [.2, .9], [.4, .64], [.6, .34], [.8, .1], [1, 0]]) k.addColorStop(waar, midden + Math.round(sterk * 255).toString(16).padStart(2, '0'));
  g.fillStyle = rand; g.fillRect(0, 0, 256, 256); g.fillStyle = k; g.fillRect(0, 0, 256, 256);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.repeat.set(hx, hy); t.offset.set(.5 - hx * u, .5 - hy * v); return t;
}
async function maakRuimte(scene, wz, [mx, my, mg], [cx, cz]) {
  const tex = mg ? await naamPlaatje() : null, VLEK = 7;
  const muur = deel(new T.PlaneGeometry(40, 12), new T.MeshStandardMaterial({ map: vlek('#525257', '#19191b', [(cx + 20) / 40, 1.25 / 12], [40 / VLEK, 12 / VLEK]), roughness: .95, dithering: true }), 0, 6, wz);
  const vloer = deel(new T.PlaneGeometry(40, 16), new T.MeshStandardMaterial({ map: vlek('#38383b', '#0f0f10', [(cx + 20) / 40, (wz + 16 - cz) / 16], [40 / VLEK, 16 / VLEK]), roughness: 1, dithering: true }), 0, 0, wz + 8);
  vloer.rotation.x = -Math.PI / 2; muur.castShadow = vloer.castShadow = false;
  const wit = new T.MeshStandardMaterial({ color: '#f7f7f5', emissive: '#f7f7f5', emissiveIntensity: .28, roughness: .6 }), oranje = new T.MeshStandardMaterial({ color: '#ff5f00', emissive: '#ff4a00', emissiveIntensity: .12, roughness: .6 }), logo = new T.Group();
  for (const [rx, ry, b, h, m, d] of [[70, 164, 372, 48, wit, 20], [226, 170, 60, 238, wit, 19], [94, 124, 36, 128, oranje, 34], [140, 98, 44, 180, oranje, 34], [328, 98, 44, 180, oranje, 34], [382, 124, 36, 128, oranje, 34]]) logo.add(blok(b, h, d, 5, m, rx + b / 2 - 256, 253 - ry - h / 2, d / 2));
  const lijn = new T.Mesh(new T.BoxGeometry(40, .018, .012), new T.MeshBasicMaterial({ color: '#ff5f00' })).translateY(.09).translateZ(wz + .01);
  if (!mg) return scene.add(muur, vloer, lijn);
  logo.scale.setScalar(mg / 372); logo.position.set(mx, my, wz + .005);
  const naam = new T.Mesh(new T.PlaneGeometry(mg * 1.12, mg * .28), new T.MeshBasicMaterial({ map: tex, transparent: true, color: '#d8d8d4' })); naam.position.set(mx, my - mg * .6, wz + .01);
  scene.add(muur, vloer, logo, naam, lijn);
}

// Maakt van een oefening een functie die bij stand u alles op zijn plek zet.
function zetKlaar(o, g, pop) {
  const vast = o.f ? null : o.kf.map(p => lees(p)), n = o.f ? 1 : vast.length - 1;
  const spul = (o.eq || []).flatMap(([naam, ...a]) => SPUL[naam](g, ...a)).flat();
  return { n, zet(u) {
    const i = Math.min(Math.floor(u), n - 1), h = o.f ? lees(o.f(u)) : n ? tussen(vast[Math.max(i, 0)], vast[Math.max(i, 0) + 1], u - Math.max(i, 0)) : vast[0];
    const J = pop.houding(h); J.t = n ? u / n : 0; J.punten = []; J.dbas = o.dbas && V(...o.dbas(J.t)).normalize(); J.kbnaar = o.kbnaar && o.kbnaar(J.t); if (o.stang) J.stang = o.stang(J);
    for (const f of spul) f(J); return J;
  } };
}

export async function toon3D(canvas, id, { stil = false, mini } = {}) {
  const o = BEWEGING[id]; if (!o) throw Error('Geen beweging voor ' + id);
  const scene = new T.Scene(), r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.NeutralToneMapping;
  scene.background = new T.Color('#0b0b0c'); scene.add(new T.HemisphereLight('#ffffff', '#34343a', 1.2));
  const licht = new T.DirectionalLight('#fff6ee', 2.9); licht.castShadow = true; licht.shadow.mapSize.set(1024, 1024); licht.shadow.radius = 5; licht.shadow.bias = -.0012; licht.shadow.normalBias = .05;
  Object.assign(licht.shadow.camera, { left: -1.9, right: 1.9, top: 2, bottom: -1.9, near: 1, far: 10 });
  const rand = new T.DirectionalLight('#ffd9c0', .9); rand.position.set(-3, 2.2, -1.2);
  const pop = await maakPoppetje(), g = new T.Group(); g.rotation.y = (o.draai ?? 0) * RAD; g.add(pop); scene.add(g); g.updateMatrixWorld();
  if (mini === undefined) pop.spieren(SPIER[id]);   // de kleine plaatjes in de lijsten blijven rustig
  const film = zetKlaar(o, g, pop);

  // De camera zoekt zelf de afstand waarop de hele beweging in beeld past, met boven ruimte voor het logo.
  const cam = new T.PerspectiveCamera(30, 12 / 13, .1, 40), az0 = o.az ?? 18, el0 = o.el ?? 12; let az = az0, el = el0, afst = 4.5; const doel = V(0, .9, 0);
  if (mini !== undefined) film.zet(0); const P = [], J5 = []; for (let i = 0; i <= 8; i++) { const J = film.zet(mini !== undefined ? mini : film.n * i / 8 * .9999); J5.push(J); P.push(J.kruin, J.gezicht, J.bekken, ...J.greep, ...J.elb, ...J.knie, ...J.enkel, ...J.teen, ...J.sch, ...J.punten.map(p => p.clone())); }
  if (o.zie && mini === undefined) P.push(...o.zie.map(p => V(...p)));
  const W = P.map(p => g.localToWorld(p.clone())), plaats = () => { const a = az * RAD, e = el * RAD; cam.position.set(doel.x + Math.sin(a) * Math.cos(e) * afst, doel.y + Math.sin(e) * afst, doel.z + Math.cos(a) * Math.cos(e) * afst); cam.lookAt(doel); cam.updateMatrixWorld(); };
  const TOP = mini !== undefined ? .84 : o.top ?? .5, ONDER = mini !== undefined ? .86 : .74, vak = () => { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of W) { const q = p.clone().project(cam); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } return [x0, x1, y0, y1]; };
  for (let i = 0; i < 25; i++) { plaats(); const [x0, x1, y0, y1] = vak(), th = Math.tan(15 * RAD) * afst, re = V(1, 0, 0).applyQuaternion(cam.quaternion), up = V(0, 1, 0).applyQuaternion(cam.quaternion); doel.addScaledVector(re, (x0 + x1) / 2 * th * cam.aspect).addScaledVector(up, ((y0 + y1) / 2 - (TOP - ONDER) / 2) * th); afst *= Math.max((x1 - x0) / (mini !== undefined ? 1.8 : 1.62), (y1 - y0) / (TOP + ONDER)) ** .7; afst = Math.max(afst, mini !== undefined ? 2.25 : o.min ?? 3.1); }
  plaats();
  // De muur staat achter alles, het logo op de plek met de meeste ruimte.
  const wz = Math.min(-1.55, Math.min(...W.map(p => p.z)) - .55, o.muur ?? 0), pr = W.map(p => p.clone().project(cam)); let best = [-1];
  for (const x of o.logo !== undefined ? [o.logo] : [0, -.55, .55, -.3, .3]) { const ruim = Math.min(...pr.map(q => Math.hypot((q.x - x) * .8, Math.min(0, q.y - .5) ))) - (x ? .06 : 0) - (o.kolom && Math.sign(x) === o.kolom ? 1 : 0); if (ruim > best[0]) best = [ruim, x]; }
  const st = V(best[1] ?? 0, .72, .5).unproject(cam).sub(cam.position).normalize(), k = (wz - cam.position.z) / st.z, lp = cam.position.clone().addScaledVector(st, k), mg = k * Math.tan(15 * RAD) * .34;
  licht.position.set(doel.x + 1.4, 4.4, doel.z + 3); licht.target.position.set(doel.x, .7, doel.z); scene.add(licht, licht.target, rand);
  await maakRuimte(scene, wz, [lp.x, lp.y, mini !== undefined ? 0 : mg], [doel.x, doel.z]);

  const meet = () => { const b = canvas.clientWidth, h = canvas.clientHeight; if (!b || !h) return; r.setSize(b, h, false); cam.aspect = b / h; cam.updateProjectionMatrix(); };
  const teken = u => { const J = film.zet(u); plaats(); r.render(scene, cam); return J; };
  // De tijdlijn: [houding, seconden ernaartoe, seconden vasthouden]. Met 'lus' loopt de beweging gelijkmatig rond.
  const lijn = o.tijd || (film.n === 1 ? (o.f || o.kf.length > 1 ? [[1, 1.6, .3], [0, 1.5, .4]] : [[0, 3, 0]]) : [...Array.from({ length: film.n }, (_, i) => [i + 1, .9, .1]), ...Array.from({ length: film.n }, (_, i) => [film.n - 1 - i, .9, i === film.n - 1 ? .4 : .05])]);
  const rond = o.lus || lijn.reduce((a, [, x, y]) => a + x + y, 0);
  const standOp = s => { s %= rond; if (o.lus) return s / o.lus; let van = lijn.at(-1)[0]; for (const [naar, duur, vast] of lijn) { if (s < duur) return van + (naar - van) * glad(s / duur); s -= duur; if (s < vast) return naar; s -= vast; van = naar; } return van; };
  let klok = 0, vorig = 0, loopt = !stil, id2 = 0;
  const lus = nu => { id2 = requestAnimationFrame(lus); if (loopt) klok += Math.min((nu - (vorig || nu)) / 1000, .1); vorig = nu; teken(standOp(klok)); };
  let sleep = null; const nietWeg = () => sleep = null;
  canvas.addEventListener('pointerdown', e => { sleep = { x: e.clientX, y: e.clientY, az, el, ver: false }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!sleep) return; const dx = e.clientX - sleep.x, dy = e.clientY - sleep.y; if (Math.hypot(dx, dy) > 6) sleep.ver = true; az = Math.max(-72, Math.min(72, sleep.az - dx * .4)); el = Math.max(3, Math.min(55, sleep.el + dy * .3)); });
  canvas.addEventListener('pointerup', () => { if (sleep && !sleep.ver) { loopt = !loopt; canvas.dataset.stil = loopt ? '' : '1'; } sleep = null; }); canvas.addEventListener('pointercancel', nietWeg);
  const ro = new ResizeObserver(meet); ro.observe(canvas); meet();
  if (!canvas.dataset.test) id2 = requestAnimationFrame(lus);
  return { teken, standOp, rond, n: film.n, J5, spieren: c => pop.spieren(c), kijk(a, e, d) { az = a; el = e; if (d) afst = d; }, stop() { cancelAnimationFrame(id2); ro.disconnect(); scene.traverse(q => { q.geometry?.dispose(); q.material?.map?.dispose(); q.skeleton?.dispose(); }); r.dispose(); r.forceContextLoss(); } };
}
