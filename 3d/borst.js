import { OVER, ONDER, NEUTR, DUIMOP, HANG, STA, ZIT, LIG, VLOER, mk, paar, draai, plus, maal, norm, laagst, bankhouding, bankspul, plank, kant, mix, sin } from './basis.js';
const TD = [[1, 1.9, .25], [0, 1.25, .45]], LD = 72;
// Drukken met dumbbells op een bank.
const dbpers = (hoek, { U, top = [.0, .6, 0], as = [-.9, 0, -.42], as2 = as, eq = [], ...r } = {}) => { const p = bankhouding(hoek), pool = draai(p.t, [1, -.6, -.6]); return { draai: LD, el: 19, tijd: TD, kf: paar(p, { a: { g: top, p: pool, as } }, { a: { g: laagst(p.t, U), p: pool, as: as2 } }), eq: [bankspul(hoek), ['db'], ...eq], ...r }; };
// Drukken met een stang. w: halve greepbreedte, raak: waar de stang de borst raakt [omhoog, naar voren].
const stpers = (hoek, { w = .4, raak = [-.12, .145], as = OVER, pool = [1, -.7, -.7], eq = [], h = {}, recht, ...r } = {}) => {
  const p = mk(bankhouding(hoek), h), pl = draai(p.t, pool), on = draai(p.t, [w - .182, raak[0], raak[1]]), bo = [w - .182, Math.sqrt(.603 ** 2 - (w - .182) ** 2 - (recht ? on[2] ** 2 : 0)), recht ? on[2] : on[2] * .25];
  return { draai: LD, el: 17, tijd: TD, kf: paar(p, { a: { g: bo, p: pl, as } }, { a: { g: on, p: pl, as } }), eq: [bankspul(hoek), ['stang'], ...eq], ...r };
};
// Vlinderbeweging op een bank.
const fly = (hoek, eq = ['db'], r = {}) => { const p = bankhouding(hoek); return { draai: LD - 8, el: 20, tijd: [[1, 1.8, .2], [0, 1.4, .4]], kf: paar(p, { a: { U: [.12, -.12, 1], F: [-.06, .02, 1], as: DUIMOP } }, { a: { U: [.97, -.12, -.1], F: [.72, 0, .7], as: DUIMOP } }), eq: [bankspul(hoek), eq], ...r }; };
const push = ({ x = .30, zh = 0, hy = .045, laag = .2, hoog = .59, as = NEUTR, p = [1, .4, -.9], kf = {}, eq = [], ...r } = {}) => { const m = hs => { const q = plank({ hs, ...kf }); q.a = { w: 1, g: [x, hy, q.b[2] + (kf.knie ? .465 : .465) * 0 + 0 + zh], p, as }; return q; }; const a = m(hoog + hy), b = m(laag + hy); const zs = q => q.b[2] + .465 * sin(q.t); a.a.g[2] = b.a.g[2] = zs(b) - .06 + zh; return { draai: 62, el: 13, tijd: [[1, 1.5, .15], [0, 1.1, .35]], kf: [a, b], eq, ...r }; };
// Staand met twee kabels.
const STAP = mk(STA, { b: [0, .93, .02], t: 10, h: 2, l: { v: [.11, .085, .22], y: 4 }, l2: { v: [.12, .1, -.3], y: 6, ten: 18 } });
const kfly = (y, open, dicht, r = {}) => ({ draai: -12, tijd: [[1, 1.4, .35], [0, 1.6, .25]], kf: paar(STAP, { a: open }, { a: dicht }), eq: [['kabel', { van: [1.15, y, -.2], los: 1, greep: 'hendel' }]], ...r });
const machine = (hoek, onder, boven, r = {}) => { const p = mk(ZIT, { t: -6, h: -2, l: { v: [.2, .085, .42], y: 10 } }); return { draai: 80, tijd: [[1, 1.2, .3], [0, 1.6, .3]], kf: paar(p, { a: { r: 1, g: onder, p: [1, -.35, -.8], as: OVER } }, { a: { r: 1, g: boven, p: [1, -.4, -.5], as: OVER } }), eq: [['bank', { len: .8 }], ['hendels', { van: hoek }], ['zuil', { z: -.62, slag: .3 }]], ...r }; };
const dip = { b: [0, 1.17, 0], t: 10, h: 6, l: { dij: [.05, -1, .12], sc: [0, -.55, -.85], ten: 25 } };
const dipf = (x, diep = .2, eq = [['grepen', {}]], r = {}) => ({ draai: 72, tijd: [[1, 1.6, .2], [0, 1.2, .4]], kf: [mk(dip, { a: { w: 1, g: [x, 1.05, .02], p: [.35, .2, -1], as: NEUTR } }), mk(dip, { b: [0, 1.17 - diep, -.06], t: 26, h: 12, a: { w: 1, g: [x, 1.05, .02], p: [.35, .2, -1], as: NEUTR } })], eq, ...r });
const VL = mk(VLOER, { l: { v: [.15, .11, .52], kn: [0, 1, .3], y: 4 } });
const RAAK = [-.12, .145];

export default {
  b0: stpers(0), b27: stpers(32, { raak: [-.06, .14] }), b35: stpers(-16, { raak: [-.16, .14] }),
  b45: stpers(0, { w: .22, pool: [.35, -1, -.6], raak: [-.16, .145] }), b46: stpers(0, { w: .5, raak: [-.1, .145] }), b48: stpers(0, { w: .27, as: ONDER, pool: [.35, -1, -.5], raak: [-.2, .145] }),
  b47: stpers(0, { tijd: [[1, 1.9, 1.3], [0, 1.2, .4]] }), b55: stpers(0, { raak: [-.12, .185], tijd: [[1, 1.8, .9], [0, 1.1, .4]] }),
  b56: stpers(0, { raak: [-.12, .2], tijd: [[1, 1.6, .7], [0, 1.1, .4]], eq: [['rek', { y: .715, z: -.75, breed: .56 }]] }),
  b54: stpers(0, { h: { l: { dij: [.1, .12, 1], w: 1, sc: [.05, -.05, 1], ten: 20 } } }),
  b32: stpers(0, { recht: 1, eq: [['rails', { breed: .56 }]] }), b33: stpers(32, { recht: 1, raak: [-.06, .14], eq: [['rails', { breed: .56 }]] }),
  b26: dbpers(0), b1: dbpers(32), b36: dbpers(-16), b50: dbpers(0, { as: [0, 0, -1], U: [.45, -.85, -.25] }),
  b51: dbpers(0, { as: [0, 0, -1], top: [-.107, .575, .03], U: [.3, -.9, -.2], kf: paar(LIG, { a: { g: [-.107, .575, .03], p: [1, -.3, .5], as: [0, 0, -1] } }, { a: { g: [-.107, .24, .12], p: [1, -.4, .5], as: [0, 0, -1] } }) }),
  b49: { ...dbpers(0), kf: [0, 1].map(i => { const q = dbpers(0).kf[i]; return { ...q, a2: { U: [.35, -.8, .5], F: [-.9, -.35, .5], as: DUIMOP } }; }), eq: [bankspul(0), ['db', 0]], draai: -LD },
  b52: { ...stpers(0, { w: .4 }), kf: paar(VL, { a: { g: [.218, .56, .03], p: [1, -.6, .5], as: OVER } }, { a: { g: [.218, .262, .12], p: [1, -.75, .5], as: OVER } }), eq: [['mat'], ['stang']] },
  b53: { draai: LD, el: 19, tijd: TD, kf: paar(VL, { a: { g: [0, .6, 0], p: [1, -.6, .5], as: [-.9, 0, -.42] } }, { a: { g: [.2, .285, .15], p: [1, -.7, .5], as: [-.9, 0, -.42] } }), eq: [['mat'], ['db']] },
  b31: fly(0), b38: fly(32), b39: fly(-16), b42: fly(0, ['kabel', { van: [1.2, .35, -.5], los: 1, greep: 'hendel' }]),
  b2: { draai: 12, tijd: [[1, 1.3, .35], [0, 1.6, .25]], kf: paar(mk(ZIT, { t: -3 }), { a: { U: [.95, -.12, -.05], F: [.62, .0, .8], as: DUIMOP } }, { a: { U: [.35, -.1, .95], F: [-.28, .0, .95], as: DUIMOP } }), eq: [['bank', { len: .85 }], ['hendels', { van: [.2, 1.95, -.15] }], ['zuil', { z: -.62, h: 1.95, slag: .3 }]] },
  b29: machine([.44, .1, .34], [.17, -.13, .17], [.04, -.1, .575]), b34: machine([.44, .3, .5], [.17, -.04, .17], [.04, .2, .54]), b37: machine([.44, 1.9, .1], [.17, -.17, .17], [.04, -.32, .49]),
  b30: kfly(1.5, { U: [.95, -.18, .1], F: [.8, -.05, .6], as: DUIMOP }, { U: [.3, -.35, .9], F: [-.3, -.15, .95], as: DUIMOP }),
  b40: kfly(.3, { U: [.55, -.82, -.1], F: [.6, -.7, .35], as: [.0, .5, 1] }, { U: [.28, .02, 1], F: [-.3, .3, .9], as: DUIMOP }),
  b41: kfly(2.1, { U: [.95, .15, .05], F: [.8, .35, .5], as: DUIMOP }, { U: [.3, -.8, .55], F: [-.22, -.75, .62], as: [0, .6, .8] }),
  b43: { ...kfly(1.5), kf: paar(STAP, { a: { U: [.95, -.18, .1], F: [.8, -.05, .6], as: DUIMOP }, a2: { U: [.4, -.9, -.1], F: [-.75, -.2, .6], as: DUIMOP } }, { a: { U: [.3, -.35, .9], F: [-.4, -.15, .95], as: DUIMOP }, a2: { U: [.4, -.9, -.1], F: [-.75, -.2, .6], as: DUIMOP } }), eq: [['kabel', { van: [1.15, 1.5, -.2], kant: 0, greep: 'hendel' }]] },
  b44: { draai: 80, tijd: [[1, 1.1, .3], [0, 1.6, .3]], kf: paar(STAP, { a: { r: 1, g: [.13, -.1, .14], p: [1, -.4, -.8], as: OVER } }, { a: { r: 1, g: [-.03, -.05, .59], p: [1, -.4, -.4], as: OVER } }), eq: [['kabel', { van: [.62, 1.35, -.85], los: 1, greep: 'hendel' }]] },
  b57: { draai: 88, tijd: [[1, 1.1, .3], [0, 1.6, .3]], kf: paar(mk(STA, { b: [0, .93, -.04], t: 14, h: 4 }), { a: { w: 1, g: [.055, 1.16, .32], p: [.8, -1, -.3], as: DUIMOP } }, { a: { w: 1, g: [.055, 1.42, .57], p: [.8, -1, 0], as: DUIMOP } }), eq: [['landmine', { van: [0, .05, 1.75] }]], landmine: 1 },
  b58: { draai: 70, tijd: [[1, 1.2, .5], [0, 1.4, .3]], kf: paar(STA, { a: { r: 1, g: [-.155, -.12, .2], p: [1, -.4, -.3], as: DUIMOP } }, { a: { r: 1, g: [-.155, -.08, .56], p: [1, -.6, 0], as: DUIMOP } }), eq: [['schijf', { r: .14, plat: 'x' }]] },
  b59: { draai: LD, el: 15, tijd: [[1, 1.9, .3], [0, 1.4, .4]], kf: paar(LIG, { a: { U: [-.18, .08, 1], F: [-.3, .14, 1], as: [-.6, 0, .4] } }, { a: { U: [-.02, .95, .42], F: [-.42, 1, -.05], as: [-.6, .2, .4] } }), eq: [bankspul(0), ['dbop', [0, 0, 0]]], dbas: t => [0, mix(1, .1, t), mix(0, -1, t)] },
  b28: push(), b63: push({ x: .42 }), b62: push({ kf: { knie: 1 }, eq: [['mat', 0]] }),
  b60: push({ hy: .47, laag: .17, eq: [['kist', .42, .43, .4, .8]] }), b61: push({ kf: { voet: .56 }, hoog: .56, eq: [['kist', .42, -.95, .4, .6]] }),
  b66: push({ hy: .17, laag: .06, eq: [['grepen', { lang: .2, laag: 1 }]] }),
  b65: (() => { const o = push({ x: .12, kf: { l: { v: [.33, .155, -.85], kn: [0, -1, .1], ten: 68, y: 0 } } }); o.kf = o.kf.map(q => ({ ...q, a2: { U: [.35, -.8, -.55], F: [-.75, -.45, -.65], as: [0, 1, 0] } })); return o; })(),
  b64: (() => { const o = push({ x: .46, laag: .22, hoog: .54 }); const [a, b] = o.kf; const links = mk(b, { b: [.17, b.b[1], b.b[2]], a: { ...b.a }, a2: { ...b.a, g: [.46, .045, b.a.g[2]] } }), rechts = mk(links, { b: [-.17, b.b[1], b.b[2]] }); return { ...o, kf: [links, a, rechts], tijd: [[1, 1, .15], [2, 1.2, .2], [1, 1, .15], [0, 1.2, .2]] }; })(),
  b67: push({ hy: .3, x: .24, laag: .1, hoog: .575, eq: [['ringen', 1.9]] }),
  b3: dipf(.26), b68: dipf(.24, .2, [['ringen', 2.4]]),
};
