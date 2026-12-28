// Het 3D-voorbeeld van een oefening. Dit bestand wordt pas geladen na een tik op het vraagteken.
// Het poppetje en de ruimte zijn voor elke oefening gelijk. De houdingen en spullen per oefening staan in bewegingen.js.
import * as T from './three.js';
const V = (x, y, z) => new T.Vector3(x, y, z), mix = (a, b, t) => a + (b - a) * t, glad = t => t * t * (3 - 2 * t);
const spiegel = (v, s) => V(v.x * s, v.y, v.z);

// Rusthouding van het poppetje, in meters. Dezelfde getallen als in lichaam.py.
const eenheid = (x, y, z) => V(x, y, z).normalize();
const R = { SH: V(.182, 1.435, -.005), U: eenheid(.72, -.5, .48), F: eenheid(.35, -.25, .9), HIP: V(.092, .92, 0), KN: V(.105, .49, .005), AN: V(.108, .085, -.015), RUG: V(0, 1.08, 0), NEK: V(0, 1.5, -.015), BEK: V(0, .97, 0) };
R.EL = R.SH.clone().addScaledVector(R.U, .285); R.WR = R.EL.clone().addScaledVector(R.F, .255);
R.H = V(-1, .45, 0); R.H.addScaledVector(R.F, -R.H.dot(R.F)).normalize();
const GREEP = .078;

// Draaiing die richting a op b legt en as p op q.
function stand(a, p) {
  const x = a.clone().normalize(), z = x.clone().cross(p).normalize(), y = z.clone().cross(x);
  return new T.Matrix4().makeBasis(x, y, z);
}
const draai = (a, p, b, q) => new T.Quaternion().setFromRotationMatrix(stand(b, q).multiply(stand(a, p).transpose()));
// Plek van elleboog of knie: twee vaste lengtes, gebogen richting pool.
function buig(van, naar, l1, l2, pool) {
  const d = naar.clone().sub(van), D = Math.min(d.length(), (l1 + l2) * .9995); d.normalize();
  const a = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(l1 * l1 - a * a, 0));
  const p = pool.clone().addScaledVector(d, -pool.dot(d)).normalize();
  return { mid: van.clone().addScaledVector(d, a).addScaledVector(p, h), eind: van.clone().addScaledVector(d, D) };
}

let bestand = null;   // één keer ophalen, daarna hergebruiken
async function maakPoppetje() {
  const buf = await (bestand ??= fetch(new URL('poppetje.bin', import.meta.url)).then(r => { if (!r.ok) throw Error('poppetje ' + r.status); return r.arrayBuffer(); }).catch(e => { bestand = null; throw e; })), kop = new Uint32Array(buf, 0, 2), n = kop[0], m = kop[1];
  let o = 8; const los = (Soort, k, per) => { const b = new Soort(buf.slice(o, o + k * per * Soort.BYTES_PER_ELEMENT)); o += b.byteLength; if (per === 1) return b; const uit = new Soort(b.length); for (let i = 0; i < k; i++) for (let j = 0; j < per; j++) uit[i * per + j] = b[j * k + i]; return uit; };
  const pos = Float32Array.from(los(Int16Array, n, 3), v => v / 16000), idx = los(Uint16Array, m, 1), nor = los(Int8Array, n, 3), bi = los(Uint8Array, n, 4), bw = los(Uint8Array, n, 4);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3, true));
  g.setAttribute('skinIndex', new T.BufferAttribute(bi, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(bw, 4, true)); g.setIndex(new T.BufferAttribute(idx, 1));
  const mat = new T.MeshStandardMaterial({ color: '#dcdad5', roughness: .62 });
  // Broekje en schoenen zijn kleur op het lijf, met een scherpe rand.
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRust;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRust=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRust;').replace('#include <color_fragment>', `
      float e=fwidth(vRust.y)+.0004,ro=1.-step(.25,abs(vRust.x));
      float broek=smoothstep(.655-e,.655+e,vRust.y)*(1.-smoothstep(1.035-e,1.035+e,vRust.y))*ro;
      float band=smoothstep(1.012-e,1.012+e,vRust.y)*broek;
      float schoen=1.-smoothstep(.118-e,.118+e,vRust.y),zool=1.-smoothstep(.022-e,.022+e,vRust.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.030,.030,.034),broek);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.09,0.),max(band,schoen));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.85),zool);`);
  };
  const lijst = Array.from({ length: 15 }, () => new T.Bone());
  const rust = [R.BEK, R.RUG, R.NEK]; for (const s of [1, -1]) rust.push(...[R.SH, R.EL, R.WR, R.HIP, R.KN, R.AN].map(v => spiegel(v, s)));
  const mesh = new T.SkinnedMesh(g, mat); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
  lijst.forEach((b, i) => { b.position.copy(rust[i]); mesh.add(b); }); mesh.updateMatrixWorld(true);
  mesh.bind(new T.Skeleton(lijst));


  // Zet het poppetje in een houding (zie bewegingen.js) en geeft de plek van alle gewrichten terug, voor de spullen.
  mesh.houding = h => {
    const zet = (i, p, q) => { lijst[i].position.copy(p); lijst[i].quaternion.copy(q); };
    const op = (v, van, p, q) => v.clone().sub(van).applyQuaternion(q).add(p);
    const J = { bekken: h.b, bekkenQ: h.kQ, rompQ: h.tQ, greep: [], as: [], hand: [], sch: [], elb: [], pols: [], heup: [], knie: [], enkel: [], voetQ: [], scheenQ: [] };
    zet(0, h.b, h.kQ);
    const rug = op(R.RUG, R.BEK, h.b, h.kQ); zet(1, rug, h.tQ);
    const nek = op(R.NEK, R.RUG, rug, h.tQ); zet(2, nek, h.hQ); J.rug = rug; J.nek = nek; J.kruin = op(V(0, 1.78, 0), R.NEK, nek, h.hQ); J.gezicht = op(V(0, 1.66, .1), R.NEK, nek, h.hQ);
    J.romp = v => op(Array.isArray(v) ? V(...v) : v, R.RUG, rug, h.tQ); J.bek = v => op(Array.isArray(v) ? V(...v) : v, R.BEK, h.b, h.kQ);
    [1, -1].forEach((s, k) => {
      const b = 3 + k * 6, a = h.arm[k], be = h.been[k], naar = (v, q) => spiegel(v, s).applyQuaternion(q);
      const sch = op(spiegel(R.SH, s).add(spiegel(a.sch, s)), R.RUG, rug, h.tQ);
      let U, F, D, el, po, as;
      if (a.U) {
        U = naar(a.U, h.tQ).normalize(); F = naar(a.F, h.tQ).normalize(); as = naar(a.as, h.tQ).normalize(); D = a.D ? naar(a.D, h.tQ).normalize() : F.clone();
        el = sch.clone().addScaledVector(U, .285); po = el.clone().addScaledVector(F, .255);
      } else {
        const g = a.w ? spiegel(a.g, s) : spiegel(a.g, s).add(sch), pool = spiegel(a.p, s); as = spiegel(a.as, s).normalize();
        D = a.D ? spiegel(a.D, s) : g.clone().sub(sch); let r;
        for (let i = 0; i < (a.D ? 1 : 10); i++) {
          D.addScaledVector(as, -D.dot(as)).normalize();
          r = buig(sch, g.clone().addScaledVector(D, -GREEP), .285, .255, pool);
          if (!a.D) D = r.eind.clone().sub(r.mid);
        }
        D.addScaledVector(as, -D.dot(as)).normalize(); el = r.mid; po = r.eind; U = el.clone().sub(sch).normalize(); F = po.clone().sub(el).normalize();
      }
      if (Math.abs(D.dot(as)) > .985) D.add(V(.01, .3, .2)); 
      as.addScaledVector(D, -as.dot(D)).normalize();
      const rU = spiegel(R.U, s), rF = spiegel(R.F, s), rH = spiegel(R.H, s), rs = rU.clone().cross(rF), ns = U.clone().cross(F);
      // Is de arm bijna gestrekt, dan bepaalt de greep hoe de elleboog draait.
      if (a.U && ns.length() < .12) { const z = U.clone().cross(as); ns.lerp(z.multiplyScalar(.12), 1 - ns.length() / .12); }
      const qa = draai(rF, rs, F, ns), qh = draai(rF, rH, D, as), qf = draai(rF, rH, F, as);
      zet(b, sch, draai(rU, rs, U, ns)); zet(b + 1, el, qa.clone().slerp(qf, .55)); zet(b + 2, po, qh);
      J.greep.push(po.clone().addScaledVector(D, GREEP)); if (a.g) J.mis = Math.max(J.mis || 0, J.greep[k].distanceTo(a.w ? spiegel(a.g, s) : spiegel(a.g, s).add(sch))); J.as.push(as); J.hand.push(D); J.sch.push(sch); J.elb.push(el); J.pols.push(po);

      const heup = op(spiegel(R.HIP, s), R.BEK, h.b, h.kQ), l1 = R.HIP.distanceTo(R.KN), l2 = R.KN.distanceTo(R.AN), X = V(1, 0, 0);
      let kn, en, dij, sc;
      if (be.dij) { const q = be.w ? new T.Quaternion() : h.kQ; dij = naar(be.dij, q).normalize(); sc = naar(be.sc, q).normalize(); kn = heup.clone().addScaledVector(dij, l1); en = kn.clone().addScaledVector(sc, l2); }
      else { const v = spiegel(be.v, s), r = buig(heup, v, l1, l2, spiegel(be.kn, s)); kn = r.mid; en = r.eind; dij = kn.clone().sub(heup).normalize(); sc = en.clone().sub(kn).normalize(); J.misB = Math.max(J.misB || 0, en.distanceTo(v)); }
      const n = dij.clone().cross(sc), nx = X.clone().applyQuaternion(h.kQ);
      if (n.length() < .15) n.lerp(nx.addScaledVector(dij, -nx.dot(dij)).normalize().multiplyScalar(.15), 1 - n.length() / .15);
      n.normalize();
      zet(b + 3, heup, draai(spiegel(R.KN.clone().sub(R.HIP), s), X, dij, n));
      const qs = draai(spiegel(R.AN.clone().sub(R.KN), s), X, sc, n); zet(b + 4, kn, qs);
      const vq = be.dij ? qs.clone().multiply(Q(be.ten)) : Q(be.ten, be.y * s); zet(b + 5, en, vq);
      J.heup.push(heup); J.knie.push(kn); J.enkel.push(en); J.voetQ.push(vq); J.scheenQ.push(qs);
    });
    J.teen = J.enkel.map((e, i) => V(0, -.05, .16).applyQuaternion(J.voetQ[i]).add(e));
    return J;
  };
  return mesh;
}

// Materialen en bouwstenen voor de spullen.
const M = {}; const mat = (naam, kleur, ruw = .6, metaal = 0) => M[naam] = new T.MeshStandardMaterial({ color: kleur, roughness: ruw, metalness: metaal });
mat('zwart', '#1b1b1e', .55); mat('leer', '#232327', .5); mat('staal', '#b9b9bd', .32, .25); mat('frame', '#55555c', .5); mat('oranje', '#ff5f00', .5); mat('wit', '#f7f7f5', .5);
const deel = (geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
// Blok met ronde randen.
function blok(b, h, d, r = .012, m = M.frame, x, y, z) {
  const s = new T.Shape(), w = b / 2 - r, t = h / 2 - r, k = Math.min(r * 1.5, w, t);
  s.moveTo(-w + k, -t); s.lineTo(w - k, -t); s.quadraticCurveTo(w, -t, w, -t + k); s.lineTo(w, t - k); s.quadraticCurveTo(w, t, w - k, t); s.lineTo(-w + k, t); s.quadraticCurveTo(-w, t, -w, t - k); s.lineTo(-w, -t + k); s.quadraticCurveTo(-w, -t, -w + k, -t);
  const g = new T.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 4, curveSegments: 6 }); g.translate(0, 0, -d / 2 + r);
  return deel(g, m, x, y, z);
}
// Rol langs de x-as met afgeronde randen.
function rol(straal, lengte, m, x = 0, y = 0, z = 0, r = Math.min(.01, lengte / 3, straal / 2)) {
  const p = [[0, -lengte / 2], [straal - r, -lengte / 2], [straal - r * .3, -lengte / 2 + r * .3], [straal, -lengte / 2 + r], [straal, lengte / 2 - r], [straal - r * .3, lengte / 2 - r * .3], [straal - r, lengte / 2], [0, lengte / 2]].map(q => new T.Vector2(...q));
  const g = new T.LatheGeometry(p, 48); g.rotateZ(-Math.PI / 2); return deel(g, m, x, y, z);
}
const groep = (...o) => { const g = new T.Group(); g.add(...o); return g; };
const dumbbell = () => groep(rol(.0145, .15, M.staal), ...[1, -1].flatMap(s => [rol(.068, .075, M.zwart, s * .1, 0, 0, .014), rol(.0695, .012, M.oranje, s * .1), rol(.03, .004, M.staal, s * .139)]));
const barbell = () => groep(rol(.0145, 1.42, M.staal), ...[1, -1].flatMap(s => [rol(.024, .3, M.staal, s * .8), rol(.034, .02, M.staal, s * .665), rol(.215, .05, M.zwart, s * .705, 0, 0, .014), rol(.217, .012, M.oranje, s * .705), rol(.075, .056, M.frame, s * .705), rol(.165, .036, M.zwart, s * .752, 0, 0, .01), rol(.055, .04, M.frame, s * .754)]));


const Q = (x, y = 0) => new T.Quaternion().setFromAxisAngle(V(1, 0, 0), x * Math.PI / 180).premultiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), y * Math.PI / 180));
// Stand van romp of bekken: [voorover, draaien om de eigen as, zijwaarts buigen, hele lijf om de staande as], in graden.
const lijfQ = a => { const [p, d = 0, z = 0, y = 0] = Array.isArray(a) ? a : [a], r = Math.PI / 180, as = (x, y2, z2, h) => new T.Quaternion().setFromAxisAngle(V(x, y2, z2), h * r); return as(0, 1, 0, y).multiply(as(1, 0, 0, p)).multiply(as(0, 1, 0, d)).multiply(as(0, 0, 1, z)); };

// Van een houding uit bewegingen.js naar vaste vormen.
const vec = a => V(a[0], a[1], a[2]);
function lees(p) {
  const tQ = lijfQ(p.t), kQ = lijfQ(p.k ?? p.t), hQ = lijfQ(p.h ?? p.t);
  const arm = [p.a, p.a2 || p.a].map((a, k) => {
    const s = k ? -1 : 1, uit = { sch: vec(a.sch || [0, 0, 0]) };
    if (a.U) return { ...uit, U: vec(a.U).normalize(), F: vec(a.F).normalize(), as: vec(a.as).normalize(), D: a.D && vec(a.D).normalize() };
    // r: ten opzichte van de eigen schouder, in de richting van de romp. Anders in de richting van de ruimte. w: vaste plek in de ruimte.
    const d = v => a.r ? spiegel(spiegel(vec(v), s).applyQuaternion(tQ), s) : vec(v);
    return { ...uit, w: !!a.w, g: d(a.g), p: d(a.p).normalize(), as: d(a.as).normalize(), D: a.D && d(a.D).normalize() };
  });
  const been = [p.l, p.l2 || p.l].map(l => l.dij ? { w: !!l.w, dij: vec(l.dij).normalize(), sc: vec(l.sc).normalize(), ten: l.ten || 0 } : { v: vec(l.v), kn: vec(l.kn || [.15, .1, 1]), y: l.y ?? 8, ten: l.ten || 0 });
  return { b: vec(p.b), tQ, kQ, hQ, arm, been };
}
function boog(a, b, t) { const h = a.angleTo(b); if (h < 1e-4) return a.clone(); if (h > 3.1) return a.clone().lerp(b, t).normalize(); const s = Math.sin(h); return a.clone().multiplyScalar(Math.sin((1 - t) * h) / s).addScaledVector(b, Math.sin(t * h) / s); }
const RICHTING = new Set(['U', 'F', 'as', 'D', 'p', 'dij', 'sc', 'kn']);
function tussen(a, b, t) {
  const deel2 = (x, y) => { const u = {}; for (const k in x) u[k] = x[k] === undefined || y[k] === undefined ? x[k] : x[k].isVector3 ? (RICHTING.has(k) && k !== 'kn' ? boog(x[k], y[k], t) : x[k].clone().lerp(y[k], t)) : typeof x[k] === 'number' ? mix(x[k], y[k], t) : x[k]; return u; };
  return { b: a.b.clone().lerp(b.b, t), tQ: a.tQ.clone().slerp(b.tQ, t), kQ: a.kQ.clone().slerp(b.kQ, t), hQ: a.hQ.clone().slerp(b.hQ, t), arm: a.arm.map((x, i) => deel2(x, b.arm[i])), been: a.been.map((x, i) => deel2(x, b.been[i])) };
}

export { T, V, M, mix, deel, blok, rol, groep, dumbbell, barbell, Q, lijfQ, lees, tussen, maakPoppetje, spiegel, glad };
