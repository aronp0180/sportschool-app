// Groepen: je deelt per oefening alleen je laatste keer, en ziet die van de anderen.
// De code van een groep is ook de plek in de database. Zonder code is een groep niet te vinden.
const CODETEKENS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // Zonder I, L, O, 0 en 1, want die lijken op elkaar.
let groepStand = null;           // { id, tijd, leden: [{ uid, naam, laatste }] }, ook bewaard voor als je geen bereik hebt
let groepVeld = { code: '', naam: '', ik: null }, groepMelding = '', groepBezig = false, zekerVerlaat = false, groepFout = false, groepHaalt = false;

const toonCode = c => c.slice(0, 4) + '-' + c.slice(4);
const nieuweCode = () => Array.from(crypto.getRandomValues(new Uint32Array(8)), n => CODETEKENS[n % CODETEKENS.length]).join('');
const groepsNaam = () => (G.naam || '').trim().slice(0, 20) || 'Naamloos';

// Per oefening de sets van de laatste keer.
function mijnOverzicht() {
  const laatste = new Map();
  for (const t of opDatum().reverse()) for (const o of t.oefeningen) {
    if (laatste.has(o.oefening)) continue;
    const { naam, eigen } = G.oefeningen[o.oefening];
    laatste.set(o.oefening, { id: o.oefening, naam, eigen: !!eigen, datum: t.datum, sets: o.sets.map(s => ({ kg: s.kg, reps: s.reps })) });
  }
  return [...laatste.values()];
}
const lidSchrijf = (id, naam, tekst) => ({ update: { name: `${DOCS}/groepen/${id}/leden/${A.uid}`, fields: { naam: { stringValue: naam }, laatste: { stringValue: tekst } } } });

// Zet je eigen overzicht in de groep, alleen als er iets is veranderd.
async function deelMetGroep() {
  if (!G.groep) return;
  const naam = groepsNaam(), tekst = tekstVan(mijnOverzicht()), h = hash(G.groep.id + naam + tekst);
  if (A.gedeeld === h) return;
  const s = sessie;
  try {
    await schrijfOnline([lidSchrijf(G.groep.id, naam, tekst)]);
    A.gedeeld = h;
    await bewaarAccount();
  } catch (e) { if (s !== sessie) throw e; }   // Lukt later vanzelf. Je trainingen zelf staan al online.
}

// Wat van anderen komt, wordt eerst gecontroleerd.
function leesLid(d) {
  const lijst = lees(d.fields?.laatste?.stringValue);
  return {
    uid: docId(d), naam: String(d.fields?.naam?.stringValue || 'Naamloos').slice(0, 20),
    laatste: (Array.isArray(lijst) ? lijst : []).filter(x => goedId(x?.id) && typeof x.naam === 'string' && /^\d{4}-\d\d-\d\d$/.test(x.datum)
      && Array.isArray(x.sets) && x.sets.length && x.sets.length < 50 && x.sets.every(s => goedGetal(s?.kg) && goedGetal(s.reps)))
  };
}
async function haalGroep() {
  if (!G.groep || !A.uid || groepHaalt) return;
  const id = G.groep.id;
  groepHaalt = true;
  try {
    const leden = [];
    let volgende = '';
    do {
      const d = await db(`/groepen/${id}/leden?pageSize=100${volgende && '&pageToken=' + encodeURIComponent(volgende)}`);
      leden.push(...(d.documents || []).map(leesLid));
      volgende = d.nextPageToken || '';
    } while (volgende);
    if (G.groep?.id === id) {
      groepStand = { id, tijd: Date.now(), leden };
      groepFout = false;
      opslag.schrijf('groep', groepStand).catch(() => {});
    }
  } catch { groepFout = true; }
  groepHaalt = false;
  if ((trainMenu === 'groep' || tab === 'groep') && !document.activeElement?.matches('input,textarea,select')) teken();
}

const dagenTerug = datum => {
  const n = Math.round((dagVan(dagSleutel(new Date())) - dagVan(datum)) / 864e5);
  return n < 1 ? 'vandaag' : n < 2 ? 'gisteren' : n < 7 ? n + ' dagen geleden' : kort(datum);
};
const gelijkeNaam = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
// Zelfde naam is dezelfde oefening. Anders telt de vaste code van de oefeningen die in de app zitten.
const zoekBij = (lijst, id) => lijst.find(x => gelijkeNaam(x.naam, G.oefeningen[id].naam)) || (/^b\d+$/.test(id) ? lijst.find(x => x.id === id) : undefined);

// Iedereen in de groep die deze oefening deed, de zwaarste set bovenaan.
function groepBij(id) {
  const anderen = (groepStand?.id === G.groep.id ? groepStand.leden : []).filter(l => l.uid !== A.uid);
  return [{ naam: groepsNaam(), ik: true, laatste: mijnOverzicht() }, ...anderen]
    .map(l => ({ ...l, keer: zoekBij(l.laatste, id) })).filter(l => l.keer)
    .map(l => ({ ...l, beste: besteVan(l.keer.sets) }))
    .sort((a, b) => beterDan(a.beste, b.beste) ? -1 : beterDan(b.beste, a.beste) ? 1 : 0);
}
const kilo = (kg, eigen) => (eigen ? '+' : '') + getal(kg) + ' kg';
function setsKort({ sets: L, eigen }) {
  const gelijk = L.every(s => s.kg === L[0].kg), los = s => eigen && !s.kg ? `${s.reps}` : `${getal(s.kg)} × ${s.reps}`;
  return gelijk ? L.map(s => s.reps).join(', ') + ' herhalingen' : L.map(los).join(', ');
}

const groepKnop = () => accountsAan && A.uid && G.groep ? `<button class="groepknop" data-doe="gOpen" aria-label="Zie wat je groep deed"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.2M18 14.5c2.2.8 3.5 2.8 3.5 5.5"/></svg>Groep</button>` : '';

// Het blad dat tijdens een oefening omhoog komt.
function groepBlad() {
  const id = nuOefening().oefening, lijst = groepBij(id), anderen = lijst.some(l => !l.ik);
  const stand = groepHaalt ? 'Bezig met ophalen...' : groepFout ? (groepStand?.id === G.groep.id ? `Geen verbinding. Stand van ${new Date(groepStand.tijd).toLocaleString('nl-NL', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}` : 'Ophalen lukt nu niet.') : '';
  return `<button class="naast donker" data-doe="gDicht" aria-label="Sluiten"></button><section class="blad" role="dialog" aria-modal="true" aria-labelledby="bladkop">
    <div class="rij"><span class="mut">${esc(G.groep.naam)}</span><button class="link" id="bladdicht" data-doe="gDicht">Sluiten</button></div>
    <h2 id="bladkop">${esc(G.oefeningen[id].naam)}</h2>
    <ol class="stand">${lijst.map((l, i) => `<li class="${l.ik ? 'ik' : ''}"><i>${i + 1}</i><span><b>${l.ik ? 'Jij' : esc(l.naam)}</b><small>${dagenTerug(l.keer.datum)}</small></span>
      <span class="keer"><strong>${l.keer.eigen && !l.beste.kg ? l.beste.reps + ' keer' : kilo(l.beste.kg, l.keer.eigen)}</strong><small>${setsKort(l.keer)}</small></span></li>`).join('')}</ol>
    ${anderen || groepHaalt || groepFout ? '' : '<p class="mut">Nog niemand anders in je groep deed deze oefening.</p>'}
    <p class="mut" role="status">${stand}</p></section>`;
}

function groepScherm() {
  const kop = (klein, groot) => `<div class="top">${klein ? `<p class="mut">${klein}</p>` : ''}<h1>${groot}</h1></div>`;
  const fout = groepMelding ? `<p role="alert">${esc(groepMelding)}</p>` : '';
  if (!A.uid || A.verlopen) return `${kop('', 'Train samen')}<div class="pad"><p class="mut">Word lid van een groep en zie tijdens elke oefening wat de anderen de laatste keer deden. Daar heb je een account voor nodig.</p>
    ${A.uid ? '' : '<button class="go" data-doe="aMaak">Account maken</button>'}<button class="${A.uid ? 'go' : 'alt'}" data-doe="aInlog">Inloggen</button></div>`;
  if (!G.groep) return `${kop('', 'Train samen')}<div class="pad">
    <label class="mut">Je naam in de groep<input class="veld" id="gik" maxlength="20" autocomplete="given-name" value="${esc(groepVeld.ik ?? G.naam ?? '')}"></label>${fout}
    <h2 class="ruim">Lid worden</h2><input class="veld code" id="gcode" aria-label="Code van de groep" placeholder="Code" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(groepVeld.code)}">
    <button class="go" data-doe="gWord" ${groepBezig ? 'disabled' : ''}>${groepBezig ? 'Even geduld...' : 'Lid worden'}</button>
    <h2 class="ruim">Zelf beginnen</h2><input class="veld" id="gnaam" aria-label="Naam van je groep" placeholder="Naam van je groep" maxlength="30" autocomplete="off" value="${esc(groepVeld.naam)}">
    <button class="alt" data-doe="gMaak" ${groepBezig ? 'disabled' : ''}>Groep maken</button>
    <p class="mut">De groep ziet je naam en per oefening je laatste keer. De rest blijft privé.</p></div>`;
  const leden = groepStand?.id === G.groep.id ? groepStand.leden : [], laatst = l => l.laatste.reduce((m, x) => x.datum > m ? x.datum : m, '');
  const rijen = [{ uid: A.uid, naam: groepsNaam(), laatste: mijnOverzicht() }, ...leden.filter(l => l.uid !== A.uid)].map(l => ({ ...l, dag: laatst(l) })).sort((a, b) => a.dag < b.dag ? 1 : a.dag > b.dag ? -1 : 0);
  return `${kop('Jouw groep', esc(G.groep.naam))}<div class="pad">
    <div>${rijen.map(l => `<div class="item rij"><b class="lid">${l.uid === A.uid ? 'Jij' : esc(l.naam)}</b><span class="mut">${l.dag ? dagenTerug(l.dag) : 'nog niet getraind'}</span></div>`).join('')}</div>
    ${groepFout ? '<p class="mut">Ophalen lukt nu niet. Je ziet de laatst bekende stand.</p>' : ''}
    <p class="mut">Tik tijdens een oefening op Groep om te zien wat de anderen deden.</p>
    <h2 class="ruim">Uitnodigen</h2><p class="groepcode" aria-label="Code van de groep">${toonCode(G.groep.id)}</p>
    <button class="go" data-doe="gDeel">Uitnodiging delen</button>
    <button class="alt" data-doe="gVerlaat" ${groepBezig ? 'disabled' : ''}>${zekerVerlaat ? 'Zeker weten? Tik nog een keer' : 'Groep verlaten'}</button></div>`;
}

// Regelt alles rond maken, lid worden en verlaten: één tegelijk, met een duidelijke melding als het misgaat.
async function groepKlus(klus) {
  if (groepBezig) return;
  groepBezig = true; groepMelding = '';
  teken();
  try { await klus(); }
  catch (e) { groepMelding = e instanceof AccountFout && e.code !== 'PERMISSION_DENIED' ? e.message : 'Dat lukt nu niet. Controleer je internet en probeer het nog eens.'; toast(groepMelding); }
  groepBezig = false;
  teken();
}
function pakNaam() {
  const ik = (groepVeld.ik ?? G.naam ?? '').trim().slice(0, 20);
  if (!ik) throw new AccountFout('Vul eerst je naam in.');
  return ik;
}
async function zetGroep(id, naam, ik, extra = []) {
  const tekst = tekstVan(mijnOverzicht());
  await schrijfOnline([...extra, lidSchrijf(id, ik, tekst)]);
  G.naam = ik;
  G.groep = { id, naam };
  groepVeld = { code: '', naam: '', ik: null };
  groepStand = null;
  A.gedeeld = hash(id + ik + tekst);
  await bewaarAccount();
  accountNu();
  haalGroep();
}
async function verlaatGroep() {
  if (!G.groep) return;
  const { id } = G.groep, leden = (await db(`/groepen/${id}/leden?pageSize=2&mask.fieldPaths=naam`)).documents || [], groep = await db(`/groepen/${id}`).catch(e => { if (e.code !== 'NOT_FOUND') throw e; });
  const alleen = leden.every(d => docId(d) === A.uid) && groep?.fields.eigenaar.stringValue === A.uid;
  await schrijfOnline([{ delete: `${DOCS}/groepen/${id}/leden/${A.uid}` }, ...(alleen ? [{ delete: `${DOCS}/groepen/${id}` }] : [])]);
  delete G.groep;
  delete A.gedeeld;
  groepStand = null;
  opslag.schrijf('groep', null).catch(() => {});
  await bewaarAccount();
}

Object.assign(DOE, {
  gOpen() { trainMenu = 'groep'; haalGroep(); },
  gDicht() { trainMenu = null; },
  gWord() {
    groepKlus(async () => {
      const ik = pakNaam(), code = groepVeld.code.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (code.length !== 8) throw new AccountFout('Een code heeft 8 tekens, bijvoorbeeld ABCD-2345.');
      const d = await db(`/groepen/${code}`).catch(e => { throw e.code === 'NOT_FOUND' ? new AccountFout('Er is geen groep met deze code.') : e; });
      const naam = String(d.fields.naam.stringValue).slice(0, 30);
      await zetGroep(code, naam, ik);
      toast(`Je zit nu in ${naam}`);
    });
    return false;
  },
  gMaak() {
    groepKlus(async () => {
      const ik = pakNaam(), naam = groepVeld.naam.trim().slice(0, 30), id = nieuweCode();
      if (!naam) throw new AccountFout('Geef je groep een naam.');
      await zetGroep(id, naam, ik, [{ update: { name: `${DOCS}/groepen/${id}`, fields: { naam: { stringValue: naam }, eigenaar: { stringValue: A.uid } } }, currentDocument: { exists: false } }]);
      toast('Je groep staat klaar');
    });
    return false;
  },
  gVerlaat() {
    if (!zekerVerlaat) { zekerVerlaat = true; return; }
    zekerVerlaat = false;
    groepKlus(async () => { await verlaatGroep(); accountNu(); toast('Je hebt de groep verlaten'); });
    return false;
  },
  gDeel() {
    const text = `Train mee in mijn groep ${G.groep.naam} op TrainClub. Open ${location.origin + location.pathname} en zet de app op je beginscherm. Maak daar een account en vul bij Groep deze code in: ${toonCode(G.groep.id)}`;
    if (navigator.share) navigator.share({ text }).catch(() => {});
    else navigator.clipboard.writeText(text).then(() => toast('Uitnodiging gekopieerd'), () => toast('Kopiëren is niet gelukt'));
    return false;
  }
});
document.addEventListener('input', e => {
  const veld = { gik: 'ik', gcode: 'code', gnaam: 'naam' }[e.target.id];
  if (veld) groepVeld[veld] = e.target.value;
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && trainMenu === 'groep') { trainMenu = null; teken(); } });
