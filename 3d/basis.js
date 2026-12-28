// Vaste beginhoudingen en rekenhulpjes voor bewegingen.js. Maten in meters, hoeken in graden.
// Het poppetje kijkt naar +z. x is naar buiten en geldt voor beide kanten, y is omhoog.
const RAD = Math.PI / 180, sin = g => Math.sin(g * RAD), cos = g => Math.cos(g * RAD), mix = (a, b, t) => a + (b - a) * t;
// Handgreep: waar de duim heen wijst.
export const OVER = [-1, 0, 0], ONDER = [1, 0, 0], NEUTR = [0, 0, 1], DUIMOP = [0, 1, 0];
export const HANG = { U: [.13, -1, .02], F: [.1, -1, .08], as: NEUTR };
export const HANGS = { U: [.13, -1, .02], F: [.06, -1, .1], as: OVER };
export const kant = (x = .13, z = -.015, y = 8) => ({ v: [x, .085, z], y });
export const STA = { b: [0, .955, 0], t: 0, a: HANG, l: kant() };
export const ZIT = { b: [0, .57, 0], t: 0, a: HANG, l: { v: [.19, .085, .4], y: 10 } };
export const LIG = { b: [0, .566, 0], t: -90, a: HANG, l: { v: [.235, .085, .6], kn: [.35, 1, .5], y: 8 } };
// Op de vloer, op de rug, knieën gebogen.
export const VLOER = { b: [0, .15, 0], t: -90, a: HANG, l: { v: [.13, .11, .5], kn: [0, 1, .3], y: 4 } };
export const mk = (basis, ...rest) => Object.assign({}, basis, ...rest);
export const paar = (basis, a, b) => [mk(basis, a), mk(basis, a, b)];
// Vector in de richting van de romp omzetten naar de ruimte, bij romphoek p.
export const draai = (p, [x, y, z]) => [x, y * cos(p) - z * sin(p), y * sin(p) + z * cos(p)];
export const plus = (a, b) => a.map((v, i) => v + b[i]), maal = (a, k) => a.map(v => v * k), norm = a => maal(a, 1 / Math.hypot(...a));
// Onderste stand van drukken met dumbbells: onderarm rechtop, bovenarm in richting U van de romp.
export const laagst = (p, U = [.8, -.52, -.2]) => plus(maal(draai(p, norm(U)), .285), [0, .333, 0]);

// Schuine of vlakke bank. hoek is de hoek van de leuning met de vloer.
export function bankhouding(hoek) {
  if (hoek === 0) return { ...LIG };
  if (hoek < 0) return { b: [0, .60, 0], t: -90 + hoek, a: HANG, l: { v: [.12, .37, .6], kn: [.1, 1, .4], ten: 12, y: 0 } };
  return { b: [0, .575, 0], t: -90 + hoek, k: -90 + hoek + Math.min(25, (90 - hoek) * .4), h: -90 + hoek + 8, a: HANG, l: { v: [.22, .085, .43], y: 10 } };
}
export const bankspul = hoek => hoek === 0 ? ['bank', { plat: { y: .45, van: -.8, tot: .3 } }] : hoek < 0 ? ['afloop'] : ['bank', {}];

// Opdrukken en plank: het lijf is een rechte lijn vanaf de tenen of de knieën. hs is de schouderhoogte.
export function plank({ hs, voet = .155, z = -.85, a, knie, l, buk = 0, ten = 68, h }) {
  const L = knie ? .945 : 1.35, y0 = knie ? .075 : voet, th = Math.asin(Math.max(-1, Math.min(1, (hs - y0) / L))) / RAD, bk = knie ? .43 : .885;
  const zz = knie ? z + .42 : z, p = 90 - th;
  const b = [0, y0 + bk * sin(th) + buk, zz + bk * cos(th)];
  return { b, t: p, h: h ?? p - 12, a, l: l || (knie ? { w: 1, dij: [.02, -sin(th) - .0, -cos(th)], sc: [0, .75, -.75], ten: 20 } : { v: [.1, voet, zz], kn: [0, -1, .1], ten, y: 0 }) };
}
// Kniebuigen met iets op de romp of in de handen dat recht boven het midden van de voet blijft.
// hy: heuphoogte, leun: romphoek, punt: plek van het gewicht ten opzichte van het bekkenmidden in rompassen [omhoog, naar voren].
export function hurk(hy, leun, punt, { zv = .035, voet = kant(.2, -.03, 14), kn = [.42, .15, 1], kantel = 4, ...rest } = {}) {
  const z = zv - (punt[0] * sin(leun) + punt[1] * cos(leun));
  return { b: [0, hy + .05, z], t: leun, k: leun - kantel, h: leun * .45, l: { ...voet, kn }, ...rest };
}
// Heffen vanaf de vloer: rechte armen, stang op hoogte sy recht onder de schouders. hy: heuphoogte.
export function hef(sy, hy, { zs = .11, w = .27, reik = .575, as = OVER, voet = kant(.13, -.015, 8), kn = [.15, .1, 1], ...rest } = {}) {
  const r = Math.sqrt(reik * reik - (w - .182) ** 2), ys = sy + r, by = hy + .05, c = Math.max(-1, Math.min(1, (ys - by) / .465)), leun = Math.acos(c) / RAD;
  const vz = leun < 14 ? 0 : -.01, bz = zs + vz - .465 * sin(leun);
  return { b: [0, by, bz], t: leun, k: leun - Math.min(6, leun * .15), h: leun * .5, a: { w: 1, g: [w, sy, zs], p: [.5, .2, -1], as }, l: { ...voet, kn }, ...rest };
}
export { sin, cos, mix, RAD };
