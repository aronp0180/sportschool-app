// Accounts en opslaan per account, via Firebase. De telefoon blijft de hoofdplek.
// Elke training staat apart online. Schema's, oefeningen en je naam staan samen in "basis".
const accountsAan = !!(FIREBASE.apiKey && FIREBASE.projectId);
const INLOG = 'https://identitytoolkit.googleapis.com/v1/accounts', SLEUTELS = 'https://securetoken.googleapis.com/v1/token';
const DB = 'https://firestore.googleapis.com/v1/', DOCS = `projects/${FIREBASE.projectId}/databases/(default)/documents`;

// A = { uid, email, google, vernieuw, token, tot, verlopen, vanaf, bekend, basis, basisTijd, gedeeld, laatst }
// bekend en basis onthouden wat er online staat. Zo is te zien wat hier of ergens anders is veranderd.
let A = {};
let sessie = 0;                  // Verandert bij in- en uitloggen, zodat oud werk stopt.
let accStand = 'bezig', accFout = '', accLoopt = false, accNogEens = false, accTimer, accDicht = false;
let accScherm = null;            // null, 'inlog', 'maak', 'vergeten', 'anders', 'weg' of 'leeg'
let accVeld = { email: '', ww: '' }, accMelding = '', accBezig = false, accNieuw = null, privacyOpen = false;
let zekerUit = false, zekerLeeg = false, zekerWegG = false, wisTekst = '';
let accInfo = '', wwZien = false, netGemaakt = false, mailMislukt = false;   // Net gemaakt: het scherm met je naam legt dan uit wat er is gebeurd.

class AccountFout extends Error {}
const FOUTEN = {
  EMAIL_EXISTS: 'Er is al een account met dit e-mailadres. Log hieronder in.', INVALID_IDP_RESPONSE: 'Inloggen met Google is niet gelukt. Probeer het nog eens.', MISSING_OR_INVALID_NONCE: 'Inloggen met Google is niet gelukt. Probeer het nog eens.',
  INVALID_LOGIN_CREDENTIALS: 'E-mailadres of wachtwoord klopt niet.', EMAIL_NOT_FOUND: 'E-mailadres of wachtwoord klopt niet.', INVALID_PASSWORD: 'E-mailadres of wachtwoord klopt niet.',
  INVALID_EMAIL: 'Dit is geen geldig e-mailadres.', MISSING_EMAIL: 'Vul je e-mailadres in.',
  WEAK_PASSWORD: 'Kies een langer wachtwoord.', PASSWORD_DOES_NOT_MEET_REQUIREMENTS: 'Kies een sterker wachtwoord.',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'Te vaak geprobeerd. Wacht even en probeer het opnieuw.', USER_DISABLED: 'Dit account is geblokkeerd.',
  OPERATION_NOT_ALLOWED: 'Inloggen met e-mail staat nog niet aan in Firebase.'
};

// Korte vingerafdruk van een tekst, om te zien of er iets is veranderd.
function hash(t) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909);
  b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909);
  return (b >>> 0).toString(36) + (a >>> 0).toString(36);
}

async function inlogVraag(actie, inhoud) {
  const r = await fetch(`${INLOG}:${actie}?key=${FIREBASE.apiKey}`, { method: 'POST', signal: AbortSignal.timeout(30000), headers: { 'Content-Type': 'application/json', 'X-Firebase-Locale': 'nl' }, body: JSON.stringify(inhoud) });
  const d = await r.json();
  if (r.ok) return d;
  const code = String(d.error?.message).split(' ')[0];
  throw FOUTEN[code] ? new AccountFout(FOUTEN[code]) : new Error(code);
}
const tokens = d => ({ token: d.idToken || d.id_token, vernieuw: d.refreshToken || d.refresh_token, tot: Date.now() + (d.expiresIn || d.expires_in) * 1000 });

async function geldigToken() {
  if (A.token && A.tot > Date.now() + 60000) return A.token;
  const s = sessie, r = await fetch(`${SLEUTELS}?key=${FIREBASE.apiKey}`, { method: 'POST', signal: AbortSignal.timeout(30000), body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: A.vernieuw }) });
  const d = await r.json();
  if (s !== sessie) throw new Error('gestopt');
  if (!r.ok) {
    if (/TOKEN_EXPIRED|USER_NOT_FOUND|USER_DISABLED|INVALID_REFRESH_TOKEN/.test(d.error?.message)) { A.verlopen = true; await bewaarAccount(); throw new AccountFout('Log opnieuw in om verder online op te slaan.'); }
    throw new Error('Token vernieuwen lukt niet');
  }
  Object.assign(A, tokens(d));
  await bewaarOfDoor();
  return A.token;
}

// Vraag aan de database. Geeft het antwoord, of een fout met de naam die Google eraan geeft.
async function db(pad, inhoud, methode = inhoud ? 'POST' : 'GET') {
  const s = sessie, token = await geldigToken();
  const r = await fetch(DB + DOCS + pad, { method: methode, cache: 'no-store', signal: AbortSignal.timeout(30000), headers: { Authorization: 'Bearer ' + token, ...(inhoud ? { 'Content-Type': 'application/json' } : {}) }, body: inhoud && JSON.stringify(inhoud) });
  const d = await r.json().catch(() => ({}));
  if (s !== sessie) throw new Error('gestopt');
  if (r.ok) return d;
  const code = (Array.isArray(d) ? d[0] : d)?.error?.status || 'HTTP_' + r.status;
  const fout = code === 'PERMISSION_DENIED' ? new AccountFout('Geen toegang tot de online opslag. Controleer de beveiligingsregels.')
    : code === 'RESOURCE_EXHAUSTED' ? new AccountFout('De gratis limiet van vandaag is op. Morgen gaat het vanzelf verder.') : new Error(code);
  fout.code = code;
  throw fout;
}
const schrijfOnline = writes => db(':commit', { writes });

// Bewaart je gegevens en de stand van online in één keer. Anders kan een training ten onrechte als gewist gelden.
function bewaarAccount() {
  if (opslagFout) return Promise.reject(new Error('opslag'));
  const kopie = structuredClone({ gegevens: G, account: A });
  const klus = wachtrij.then(() => opslag.schrijfAlles(kopie));
  wachtrij = klus.catch(() => {});
  return klus;
}

// Tijdens het online zetten: lukt bewaren op de telefoon niet, dan gaat de app toch door, zodat alles in elk geval in je account staat.
// Alleen een tabblad met oude gegevens stopt.
const bewaarOfDoor = () => bewaarAccount().catch(e => { if (opslag.oud || opslagFout) throw e; });

// Je vriendengroepen. Een oudere versie bewaarde er maar één, in "groep".
const groepenVan = b => (Array.isArray(b?.groepen) ? b.groepen : b?.groep ? [b.groep] : []).filter(g => goedId(g?.id) && typeof g.naam === 'string');
const basisVan = g => ({ versie: 1, oefeningen: g.oefeningen, schemas: g.schemas, gewicht: g.gewicht, naam: g.naam || undefined, groepen: groepenVan(g), algemeen: g.algemeen || undefined });
const tekstVan = x => JSON.stringify(x);

// Voegt twee versies samen. "oud" is wat er de vorige keer online stond.
// Is iets alleen hier veranderd, dan telt hier. Is er geen oude versie, dan telt "daar".
function voegSamen(oud, hier, daar) {
  const kies = (o, h, d) => h === undefined ? d : d === undefined ? h : !oud || tekstVan(h) === tekstVan(o) ? d : h;
  const oefeningen = {};
  for (const id of new Set([...Object.keys(daar.oefeningen), ...Object.keys(hier.oefeningen)])) oefeningen[id] = kies(oud?.oefeningen[id], hier.oefeningen[id], daar.oefeningen[id]);
  const vind = (g, id) => g?.schemas.find(s => s.id === id), schemas = [];
  for (const d of daar.schemas) {
    const h = vind(hier, d.id), o = vind(oud, d.id);
    if (h) schemas.push(kies(o, h, d));
    else if (!o || tekstVan(o) !== tekstVan(d)) schemas.push(d);
  }
  for (const h of hier.schemas) {
    const o = vind(oud, h.id);
    if (!vind(daar, h.id) && (!o || tekstVan(o) !== tekstVan(h))) schemas.push(h);
  }
  const los = veld => !oud ? daar[veld] ?? hier[veld] : tekstVan(hier[veld]) === tekstVan(oud[veld]) ? daar[veld] : hier[veld];
  // Een groep die ergens is verlaten, komt niet terug. Schreef een oudere versie "daar", dan kent die niet al je groepen.
  const had = groepenVan(oud), mijn = groepenVan(hier), hun = groepenVan(daar), bij = (lijst, g) => lijst.some(x => x.id === g.id);
  const groepen = [...mijn.filter(g => bij(hun, g) || !bij(had, g) || !daar.groepen), ...hun.filter(g => !bij(mijn, g) && !bij(had, g))];
  // Lichaamsgewicht gaat per dag, zoals de schema's per stuk: wat op één plek veranderde telt, en wat ergens is weggehaald komt niet terug.
  const perDag = g => new Map((g?.gewicht || []).map(w => [w.datum, w])), wOud = perDag(oud), wHier = perDag(hier), wDaar = perDag(daar), gewicht = [];
  for (const [dag, d] of wDaar) {
    const h = wHier.get(dag), o = wOud.get(dag);
    if (h) gewicht.push(kies(o, h, d));
    else if (!o || tekstVan(o) !== tekstVan(d)) gewicht.push(d);
  }
  for (const [dag, h] of wHier) {
    const o = wOud.get(dag);
    if (!wDaar.has(dag) && (!o || tekstVan(o) !== tekstVan(h))) gewicht.push(h);
  }
  gewicht.sort((a, b) => a.datum < b.datum ? -1 : 1);
  return { oefeningen, schemas, gewicht, naam: los('naam'), groepen, algemeen: los('algemeen') };
}

// Controleert gegevens die van buiten komen, voordat de app ze gebruikt.
const goedId = id => /^[\w-]{1,40}$/.test(id), goedGetal = n => typeof n === 'number' && n >= 0 && n < 1000;
const goedeTraining = t => goedId(t?.id) && typeof t.naam === 'string' && /^\d{4}-\d\d-\d\d$/.test(t.datum) && Array.isArray(t.oefeningen)
  && t.oefeningen.every(o => goedId(o.oefening) && Array.isArray(o.sets) && o.sets.length && o.sets.every(s => goedGetal(s.kg) && goedGetal(s.reps)));
const goedeBasis = b => b?.versie === 1 && !!b.oefeningen && Object.entries(b.oefeningen).every(([id, o]) => goedId(id) && typeof o?.naam === 'string' && goedGetal(o.stap))
  && Array.isArray(b.gewicht) && b.gewicht.every(w => /^\d{4}-\d\d-\d\d$/.test(w?.datum) && goedGetal(w.kg)) && Array.isArray(b.schemas) && b.schemas.every(s => goedId(s.id) && typeof s.naam === 'string' && Array.isArray(s.items) && s.items.every(i => goedId(i.oefening) && goedGetal(i.sets) && goedGetal(i.reps)));
const lees = t => { try { return JSON.parse(t); } catch {} };

// Zorgt dat elke training en elk schema een bekende oefening heeft, en dat de trainingen op volgorde staan.
function maakHeel() {
  const vul = o => { G.oefeningen[o.oefening] ??= { naam: 'Onbekende oefening', groep: 'Eigen', stap: 2.5, eigen: false }; };
  G.trainingen.forEach(t => t.oefeningen.forEach(vul));
  G.schemas.forEach(s => s.items.forEach(vul));
  G.trainingen.sort((a, b) => a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0);
}

const docId = d => d.name.split('/').pop();
const docWeg = d => !!d.fields.weg?.booleanValue;
const docTekst = d => d.fields.json?.stringValue || '';
// Is dit iets wat dit apparaat nog niet kent?
function isNieuws(d) {
  const id = docId(d), weet = A.bekend[id.slice(2)];
  return id === 'basis' ? docTekst(d) !== A.basis : docWeg(d) ? weet !== undefined : weet !== hash(docTekst(d));
}

// Verwerkt wat er online is veranderd. Geeft true als er iets te verwerken was.
function neemWijzigingen(docs) {
  const nieuws = docs.filter(isNieuws);
  const basis = nieuws.find(d => docId(d) === 'basis'), daar = basis && lees(docTekst(basis));
  if (basis && !goedeBasis(daar)) throw new AccountFout("Je online schema's zijn niet leesbaar. Er is niets veranderd.");
  if (basis) {
    Object.assign(G, voegSamen(A.basis ? lees(A.basis) : null, basisVan(G), daar));
    A.basis = docTekst(basis);
  }
  for (const d of docs) {
    // Kijk de volgende keer een minuut terug, zodat er niets tussendoor glipt.
    const vanaf = new Date(new Date(d.fields.gewijzigd.timestampValue) - 60000).toISOString();
    if (!(A.vanaf > vanaf)) A.vanaf = vanaf;
    if (docId(d) === 'basis') A.basisTijd = d.updateTime;
  }
  const gewist = new Set(G.gewist);
  for (const d of nieuws) {
    if (d === basis) continue;
    const tid = docId(d).slice(2), i = G.trainingen.findIndex(t => t.id === tid), weet = A.bekend[tid];
    if (docWeg(d)) {
      if (i >= 0) G.trainingen.splice(i, 1);
      delete A.bekend[tid];
      nietMeerGewist(tid);
      continue;
    }
    const t = lees(docTekst(d));
    if (!goedeTraining(t) || t.id !== tid) continue;
    if (i < 0 && weet !== undefined) continue;   // Hier verwijderd, dat gaat zo online.
    if (i < 0 && gewist.has(tid)) { A.bekend[tid] = hash(docTekst(d)); continue; }   // Hier verwijderd voordat de app wist dat hij online stond.
    if (i < 0) G.trainingen.push(t);
    else if (weet === undefined || hash(tekstVan(G.trainingen[i])) === weet) G.trainingen[i] = t;
    A.bekend[tid] = hash(docTekst(d));
  }
  if (nieuws.length) maakHeel();
  return nieuws.length > 0;
}

// De app onthoudt welke trainingen jij hebt verwijderd. Alleen die worden ook online gewist.
// Mist er een training zonder dat jij hem verwijderde, dan haalt de app hem terug uit je account.
function verwijderTrainingen(ids) {
  const weg = new Set(ids);
  G.trainingen = G.trainingen.filter(t => !weg.has(t.id));
  if (A.uid) G.gewist = [...new Set([...(G.gewist || []), ...ids])];
}
function nietMeerGewist(tid) {
  if (!G.gewist) return;
  G.gewist = G.gewist.filter(id => id !== tid);
  if (!G.gewist.length) delete G.gewist;
}
function haalKwijtTerug() {
  const hier = new Set(G.trainingen.map(t => t.id)), gewist = new Set(G.gewist);
  const kwijt = Object.keys(A.bekend).filter(tid => !hier.has(tid) && !gewist.has(tid));
  for (const tid of kwijt) delete A.bekend[tid];
  if (kwijt.length) delete A.vanaf;   // Haalt alles opnieuw op. Wat de app al kent, slaat hij over.
  return kwijt.length > 0;
}

// Wat er hier anders is dan online.
function verschil() {
  const basis = tekstVan(basisVan(G)), lijst = [], hier = new Set(), gewist = new Set(G.gewist);
  if (basis !== A.basis) lijst.push({ id: 'basis', tekst: basis });
  for (const t of G.trainingen) {
    const tekst = tekstVan(t), h = hash(tekst);
    hier.add(t.id);
    if (A.bekend[t.id] !== h) lijst.push({ id: 't_' + t.id, tid: t.id, tekst, h });
  }
  for (const tid of Object.keys(A.bekend)) if (!hier.has(tid) && gewist.has(tid)) lijst.push({ id: 't_' + tid, tid, weg: true });
  return lijst;
}

async function zetVerschil() {
  const lijst = verschil();
  for (let i = 0; i < lijst.length; i += 200) {
    const deel = lijst.slice(i, i + 200);
    const antwoord = await schrijfOnline(deel.map(x => ({
      update: { name: `${DOCS}/gebruikers/${A.uid}/gegevens/${x.id}`, fields: x.weg ? { weg: { booleanValue: true } } : { json: { stringValue: x.tekst } } },
      updateTransforms: [{ fieldPath: 'gewijzigd', setToServerValue: 'REQUEST_TIME' }],
      // Is de basis intussen ergens anders veranderd, dan weigert de database en voegt de app eerst samen.
      ...(x.id === 'basis' ? { currentDocument: A.basisTijd ? { updateTime: A.basisTijd } : { exists: false } } : {})
    })));
    deel.forEach((x, j) => {
      if (x.id === 'basis') { A.basis = x.tekst; A.basisTijd = antwoord.writeResults[j].updateTime; }
      else if (x.weg) { delete A.bekend[x.tid]; nietMeerGewist(x.tid); }
      else A.bekend[x.tid] = x.h;
    });
    await bewaarOfDoor();
  }
}

const isDruk = () => scherm.open || trainMenu || tipOpen || slaatOp || veeg?.sleept || document.activeElement?.matches('input,textarea,select');

function accountStraks() {
  if (!A.uid) return;
  clearTimeout(accTimer);
  accTimer = setTimeout(() => { if (A.uid && (accStand !== 'goed' || verschil().length)) accountNu(); }, 3000);
}
async function accountNu() {
  clearTimeout(accTimer);
  if (!A.uid || A.verlopen || accDicht || opslagFout || opslag.oud) return;
  if (accLoopt) { accNogEens = true; return; }
  accLoopt = true;
  const s = sessie;
  try {
    for (let poging = 0, kwijt = false, vanaf = A.vanaf; ; poging++) {
      kwijt = haalKwijtTerug() || kwijt;
      if (accStand !== 'goed' || verschil().length) zetAccStand('bezig');
      const docs = (await db(`/gebruikers/${A.uid}:runQuery`, { structuredQuery: {
        from: [{ collectionId: 'gegevens' }], orderBy: [{ field: { fieldPath: 'gewijzigd' } }],
        where: { fieldFilter: { field: { fieldPath: 'gewijzigd' }, op: 'GREATER_THAN', value: { timestampValue: A.vanaf || '1970-01-01T00:00:00Z' } } }
      } })).filter(x => x.document).map(x => x.document);
      // Ben je net iets aan het aanpassen, wacht dan met overnemen.
      if (isDruk() && docs.some(isNieuws)) { zetAccStand('wacht'); accTimer = setTimeout(accountNu, 15000); break; }
      if (neemWijzigingen(docs)) { await bewaarOfDoor(); if (s !== sessie) break; if (!isDruk()) teken(); }
      if (opslag.oud) break;
      // Staat er online nog helemaal niets, dan is dit een nieuw account. Dat krijgt één keer een voorbeeldschema.
      if (!A.basis && !docs.length && !A.voorbeeld && !G.naam && !G.schemas.length && !G.trainingen.length) {
        zetVoorbeeld(); A.voorbeeld = true;
        await bewaarOfDoor();
        if (s !== sessie) break;
        if (!isDruk()) teken();
      }
      try { await zetVerschil(); }
      catch (e) { if (poging < 3 && ['FAILED_PRECONDITION', 'ALREADY_EXISTS', 'ABORTED'].includes(e.code)) continue; throw e; }
      A.laatst = Date.now();
      // Is er niets veranderd, dan hoeft de telefoon niet alles opnieuw te bewaren. Dat gebeurt anders bij elke blik op de app.
      if (kwijt || A.vanaf !== vanaf) await bewaarOfDoor();
      zetAccStand('goed');
      if (A.naam && !G.naam) { G.naam = A.naam; delete A.naam; await bewaarAccount(); bewaarGegevens(); if (!isDruk()) teken(); }   // Google weet je naam al.
      if (moetNaam() && !$('#mijnnaam')) { teken(); if (netGemaakt) toast(''); }   // De melding hing anders voor de titel.
      await deelMetGroep();
      break;
    }
  } catch (e) {
    if (s === sessie) zetAccStand(e instanceof AccountFout ? 'fout' : 'wacht', e instanceof AccountFout ? e.message : '');
  }
  accLoopt = false;
  if (accNogEens) { accNogEens = false; accountStraks(); }
}
const accountKijk = () => { if (!document.hidden) { accountNu(); kijkBevestigd(); } };

// Een nieuw account met e-mail krijgt een mail om het adres te bevestigen. Zonder bevestiging werkt alles gewoon.
const stuurBevestiging = token => inlogVraag('sendOobCode', { requestType: 'VERIFY_EMAIL', idToken: token });
async function kijkBevestigd() {
  if (!A.uid || !A.onbevestigd || A.verlopen) return;
  const s = sessie;
  try {
    const d = await inlogVraag('lookup', { idToken: await geldigToken() });
    if (s !== sessie || !d.users?.[0]?.emailVerified) return;
    A.onbevestigd = false;
    await bewaarOfDoor();
    if (tab === 'account' && !isDruk()) teken();
  } catch {}
}

function zetAccStand(stand, fout = '') {
  const anders = stand !== accStand || fout !== accFout;
  accStand = stand; accFout = fout;
  const el = $('#accstand');
  if (el) el.textContent = accTekst();
  if (anders && stand === 'fout' && !G.bezig && !isDruk()) teken();
}
function accTekst() {
  if (!A.uid) return 'Je trainingen staan alleen op dit apparaat.';
  if (A.verlopen) return 'Log opnieuw in om verder online op te slaan.';
  if (accStand === 'fout') return accFout;
  if (accStand === 'wacht') return 'Staat op je telefoon. Gaat vanzelf online zodra het lukt.';
  if (accStand === 'goed') return 'Alles staat online' + (A.laatst ? ', bijgewerkt op ' + new Date(A.laatst).toLocaleString('nl-NL', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '') + '.';
  return 'Bezig met online opslaan...';
}
const accProbleem = () => !!A.uid && (A.verlopen || accStand === 'fout');
function accountMelding() {
  if (accProbleem()) return `<div class="pad"><p role="alert">Online opslaan staat stil. ${esc(accTekst())}</p><button class="alt" data-tab="account">Bekijken</button></div>`;
  return klaar ? `<p class="mut pad" id="accstand">${esc(accTekst())}</p>` : '';
}

function accountBlok() {
  if (!A.uid) return `<p class="mut">Met een account staan je trainingen ook online. Je kunt ze dan terughalen op een andere telefoon.</p>
    <button class="go" data-doe="aMaak">Account maken</button><button class="alt" data-doe="aInlog">Inloggen</button>`;
  return `<p class="mail">${esc(A.email)}</p><p class="mut" id="accstand">${esc(accTekst())}</p>
    ${A.onbevestigd && !A.verlopen ? '<p class="mut">Je e-mailadres is nog niet bevestigd. Tik op de link in de mail. Kijk ook bij ongewenste mail.</p><button class="alt" data-doe="aBevestig">Stuur de mail opnieuw</button>' : ''}
    ${A.verlopen ? '<button class="go" data-doe="aInlog">Opnieuw inloggen</button>' : ''}
`;
}
// Uitloggen staat onderaan het scherm, bij Account verwijderen.
const uitlogBlok = () => `<button class="alt ruim" data-doe="aUit">${zekerUit ? (zekerUit === 'vuil' ? 'Nog niet alles staat online. Toch uitloggen?' : 'Zeker weten? Tik nog een keer') : 'Uitloggen'}</button>
    ${zekerUit ? '<p class="mut">Je trainingen gaan van dit apparaat af. Wat online staat, blijft in je account.</p>' : ''}`;
function kopieBlok() {
  return `<h2 class="ruim">Kopie</h2><p class="mut">Bewaar af en toe zelf een bestand met al je trainingen, bijvoorbeeld in iCloud Drive of Google Drive.</p>
    <button class="alt" data-doe="kBewaar">Kopie bewaren</button>`;
}
// De tekst van zo'n kopie: alles behalve een training die nog loopt.
function kopieTekst() {
  const { bezig, gewist, ...rest } = G;
  return JSON.stringify({ app: 'trainingslog', versie: 1, gegevens: rest }, null, 1);
}
// Opnieuw beginnen staat alleen in beeld als er iets te wissen valt. De uitleg en de bevestiging staan op een eigen scherm.
function leegBlok() {
  return G.trainingen.length || G.schemas.length || G.gewicht.length ? `<h2 class="ruim">Opnieuw beginnen</h2><p class="mut">Wist al je trainingen${G.gewicht.length ? ", al je schema's en je lichaamsgewicht" : " en al je schema's"}.${A.uid ? ' Je account blijft bestaan.' : ''}</p>
    <button class="alt" data-doe="leegOpen">Alles leeghalen</button>` : '';
}

// Het accountscherm open je met de knop rechtsboven op Trainen en Dashboard.
let vanTab = 'trainen';
const accountKnop = () => '<button class="rond" data-tab="account" aria-label="Account en instellingen"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.6-4 3.6-6 7.5-6s6.9 2 7.5 6"/></svg></button>';
function accountPagina() {
  if (accScherm) return accountScherm();
  return `<div class="top"><div class="rij"><span class="mut">Account</span><button class="link" data-tab="${vanTab}">Terug</button></div><h1 class="wie">${esc(G.naam || 'Instellingen')}</h1></div>
    <div class="pad">${accountsAan ? accountBlok() : ''}
      <label class="mut">Je naam<input class="veld" id="ikben" value="${esc(G.naam || '')}" maxlength="30" autocomplete="name"></label>
      ${kopieBlok()}<h2 class="ruim">App</h2>${schermBlok()}<button class="alt" id="ververs">App vernieuwen</button>${leegBlok()}
      ${A.uid ? `${uitlogBlok()}<button class="alt" data-doe="aWeg">Account verwijderen</button>` : ''}</div>`;
}

const PRIVACY = `<div class="uitleg mut"><p>De app bewaart je e-mailadres, je naam, je trainingen en, als je dat bijhoudt, je lichaamsgewicht. Dat is nodig om je account te laten werken. Er zijn geen advertenties en je gegevens worden niet verkocht.</p>
  <p>Alles staat bij Firebase, een dienst van Google. Andere gebruikers kunnen er niet bij. De maker van de app kan er als beheerder technisch wel bij.</p>
  <p>Word je lid van een groep, dan ziet die groep je naam, je totalen per week en per oefening je record, je vorige record en je laatste keer. Elke groep ziet ook je schema's: de naam, de oefeningen, de sets en de herhalingen, zonder gewichten. Wil je dat niet, tik dan bij Schema's op het schema en houd het privé. Je lichaamsgewicht ziet een groep niet. Van de groep TrainClub kan iedereen met een account lid worden, dus ook mensen die je niet kent. Je kunt een groep altijd verlaten.</p>
  <p>Gebruik je de AI, dan gaan je berichten, je schema's en een samenvatting van je trainingen naar Google Gemini: je oefeningen, sets, herhalingen en gewichten van 12 weken. Wil je je trainingen niet meesturen, zet dat dan uit in de chat. Je naam, je e-mailadres en je lichaamsgewicht gaan niet mee. Zet je trainingen over uit Strong of Hevy, dan leest de app het bestand zelf. Alleen als je de AI laat helpen, gaan de namen van onbekende oefeningen naar Google.</p>
  <p>Bij Account kun je een kopie van je gegevens bewaren en je account met alles erin verwijderen.</p></div>`;

const googleKnop = (doe, t) => `<button class="google" type="button" data-doe="${doe}" data-tekst="${t}" ${accBezig ? 'disabled' : ''}><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>${accBezig ? 'Even geduld...' : t}</button>`;

function accountScherm() {
  const kop = (klein, groot) => `<div class="top"><div class="rij"><span class="mut">${klein}</span><button class="link" data-doe="aSluit">Terug</button></div><h1>${groot}</h1></div>`;
  const fout = accMelding ? `<p role="alert">${esc(accMelding)}</p>` : accInfo ? `<p role="status">${esc(accInfo)}</p>` : '';
  const email = `<label class="mut">E-mailadres<input class="veld" id="aemail" type="email" autocomplete="username" autocapitalize="off" spellcheck="false" value="${esc(accVeld.email)}"></label>`;
  const ww = nieuw => `<div class="wwveld"><label class="mut">Wachtwoord${nieuw ? ', minstens 8 tekens' : ''}<input class="veld" id="aww" type="${wwZien ? 'text' : 'password'}" autocomplete="${nieuw ? 'new' : 'current'}-password" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(accVeld.ww)}"></label><button class="link" type="button" data-doe="aToon" aria-label="${wwZien ? 'Verberg' : 'Toon'} wachtwoord">${wwZien ? 'Verberg' : 'Toon'}</button></div>`;
  const knop = t => `<button class="go" type="submit" data-tekst="${t}" ${accBezig ? 'disabled' : ''}>${accBezig ? 'Even geduld...' : t}</button>`;
  if (accScherm === 'anders') return `${kop('Let op', 'Ander account')}<div class="pad"><p>Op dit apparaat staan nog trainingen van <span class="mail">${esc(A.email)}</span>. Ga je verder, dan verdwijnen die hier. Wat al online stond, blijft in dat account.</p>
    <button class="alt" data-doe="aLeeg">${zekerLeeg ? 'Zeker weten? Tik nog een keer' : 'Verder met het andere account'}</button></div>`;
  if (accScherm === 'leeg') {
    if (G.bezig) return `${kop('Opnieuw beginnen', 'Alles leeghalen')}<div class="pad"><p>Je bent nog aan het trainen. Rond je training eerst af of gooi hem weg. Daarna kun je alles leeghalen.</p></div>`;
    return `${kop('Opnieuw beginnen', 'Alles leeghalen')}<form class="pad" id="leegform" novalidate>
      <p>Je wist al je trainingen (${G.trainingen.length})${G.gewicht.length ? `, al je schema's (${G.schemas.length}) en je lichaamsgewicht (${G.gewicht.length} ${G.gewicht.length === 1 ? 'meting' : 'metingen'})` : ` en al je schema's (${G.schemas.length})`}${A.uid ? ', op dit apparaat en in je account' : ''}. Dit kun je niet terugdraaien.</p>
      <p class="mut">${A.uid ? 'Je account, je naam en je groepen blijven.' : 'Je naam blijft.'} De oefeningen die je zelf hebt toegevoegd blijven ook in de lijst staan.${A.uid && mijnGroepen().length ? ' In je groepen begin je weer op nul.' : ''}</p>
      <p class="mut">Wil je je trainingen later nog kunnen terugzien? Bewaar dan eerst een kopie.</p>
      <button class="alt" type="button" data-doe="kBewaar">Kopie bewaren</button>
      <label class="mut">Typ WIS om te bevestigen<input class="veld" id="wistekst" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done" value="${esc(wisTekst)}"></label>
      ${fout}<button class="go" type="submit">Alles wissen</button></form>`;
  }
  if (accScherm === 'vergeten') return `${kop('Account', 'Wachtwoord vergeten')}<form class="pad" id="accform" novalidate><p class="mut">Je krijgt een mail met een link om een nieuw wachtwoord te kiezen.</p>${email}${fout}${knop('Stuur de mail')}</form>`;
  if (accScherm === 'weg') return `${kop('Account', 'Account verwijderen')}<form class="pad" id="accform" novalidate><p>Je account en alles wat online staat, worden gewist. Ook je trainingen op dit apparaat verdwijnen, en je gaat uit je groep. Dit kun je niet terugdraaien.</p><p class="mut">Wil je je trainingen houden? Tik dan eerst bij Account op Kopie bewaren.</p>
    ${A.google ? `${fout}<p class="mut">Google vraagt je eerst om te bevestigen dat jij het bent. Daarna wordt je account meteen verwijderd.</p>${googleKnop('aGoogleWeg', zekerWegG ? 'Zeker weten? Tik nog een keer' : 'Bevestigen en verwijderen')}` : `${ww()}${fout}${knop('Definitief verwijderen')}`}</form>`;
  const maak = accScherm === 'maak', google = FIREBASE.googleId ? `${googleKnop('aGoogle', 'Doorgaan met Google')}<p class="mut of">of met e-mail</p>` : '';
  return `${kop('Account', maak ? 'Account maken' : 'Inloggen')}<form class="pad" id="accform" novalidate>${google}${email}${ww(maak)}${fout}${knop(maak ? 'Account maken' : 'Inloggen')}
    ${maak ? `<button class="alt" type="button" data-doe="aInlog">Ik heb al een account</button><button class="link links" type="button" data-doe="aPrivacy" aria-expanded="${privacyOpen}">Wat gebeurt er met mijn gegevens?</button>${privacyOpen ? PRIVACY : ''}`
      : '<button class="alt" type="button" data-doe="aMaak">Account maken</button><button class="link links" type="button" data-doe="aVergeten">Wachtwoord vergeten?</button>'}</form>`;
}

// Zonder account kom je alleen op het startscherm. Een lopende training mag je eerst afmaken.
const moetInloggen = () => accountsAan && !A.uid && !opslagFout && !G.bezig && !klaar;
// Vraagt na het inloggen eenmalig je naam, behalve als Google die al gaf. Dat kan pas als bekend is dat die nog niet in je account staat.
let naamVeld = null;
const moetNaam = () => !!A.uid && !!A.basis && !G.naam && !A.naam && !G.bezig && !klaar;
const naamScherm = () => `<div class="top"><p class="mut">Welkom bij TrainClub</p><h1>Hoe heet je?</h1></div><form class="pad" id="naamform" novalidate>
  ${netGemaakt ? `<p>Je account is gemaakt. Je bent meteen ingelogd.</p>${mailMislukt ? '' : `<p class="mut" id="mailzin">Je krijgt een mail op <span class="mail">${esc(A.email)}</span>. Tik daarin op de link om je adres te bevestigen. Dat mag ook later. Kijk ook bij ongewenste mail.</p>`}` : ''}
  <label class="mut">Je naam<input class="veld" id="mijnnaam" maxlength="30" autocomplete="name" enterkeyhint="done" value="${esc(naamVeld ?? '')}"></label>
  <button class="go" type="submit">Verder</button><p class="mut">Je ziet je naam op het startscherm. Word je lid van een groep, dan ziet die groep hem ook.</p></form>`;
function bewaarNaam() {
  const naam = (naamVeld ?? '').trim().slice(0, 30);
  if (!naam) return toast('Vul je naam in');
  G.naam = naam; naamVeld = null; netGemaakt = false; tab = 'trainen';
  document.activeElement?.blur();
  bewaarGegevens();
  teken();
}

function startInlogScherm() {
  if (accScherm) return accountScherm();
  return `<div class="welkom"><div><svg viewBox="60 90 392 326" aria-hidden="true"><path d="M84 164h344a14 14 0 0 1 14 14v20a14 14 0 0 1-14 14H286v182a14 14 0 0 1-14 14h-32a14 14 0 0 1-14-14V212H84a14 14 0 0 1-14-14v-20a14 14 0 0 1 14-14z"/><g><rect x="140" y="98" width="44" height="180" rx="14"/><rect x="94" y="124" width="36" height="128" rx="14"/><rect x="328" y="98" width="44" height="180" rx="14"/><rect x="382" y="124" width="36" height="128" rx="14"/></g></svg>
    <h1>TrainClub</h1><p class="mut">Log je trainingen en vergelijk met je groep.</p></div>
    <div class="pad">${accMelding ? `<p role="alert">${esc(accMelding)}</p>` : ''}
    ${FIREBASE.googleId ? `${googleKnop('aGoogle', 'Doorgaan met Google')}<p class="mut of">of met e-mail</p>` : ''}
    <button class="alt licht" data-doe="aMaak">Account maken</button><button class="alt licht" data-doe="aInlog">Inloggen</button>${tipKnop()}</div></div>`;
}

// Koppelt dit apparaat aan een account en haalt daarna alles op.
// Wat er nog zonder account op dit apparaat stond, gaat niet mee.
async function koppel(nieuw) {
  sessie++;
  if (!A.uid) tab = 'trainen';
  G = nieuweGegevens();
  groepStanden = {}; groepKeuze = null;
  A = { ...nieuw, bekend: {} };
  accNieuw = null; accScherm = null; accVeld = { email: '', ww: '' }; accMelding = ''; accStand = 'bezig'; accFout = ''; zekerLeeg = false; klaar = null;
  await bewaarAccount();
  toast(netGemaakt ? 'Je account is gemaakt' : 'Je bent ingelogd');
  teken();
  accountNu();
}

// Bepaalt wat er na het inloggen moet gebeuren. "wat" is 'inlog', 'maak' of 'weg'.
async function verwerkInlog(nieuw, wat) {
  if (wat === 'weg') return verwijderAccount(nieuw);
  if (A.uid === nieuw.uid) {
    Object.assign(A, nieuw, { verlopen: false });
    accScherm = null; accVeld = { email: '', ww: '' };
    await bewaarAccount();
    toast('Je bent weer ingelogd');
    accountNu();
  }
  else if (A.uid) { accNieuw = nieuw; accScherm = 'anders'; }
  else await koppel(nieuw);
}

// Inloggen met Google gaat via een gewone doorverwijzing. Een los venster werkt vaak niet vanaf het beginscherm van een iPhone.
// Google stuurt je terug met een bewijs in het adres. "state" en "nonce" zorgen dat alleen een zelf gestarte inlog telt.
const terugAdres = () => new URL('./', location.href).href;
const willekeurig = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
const sha256 = async t => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), b => b.toString(16).padStart(2, '0')).join('');

// Sluit je het venster van Google, dan blijft deze pagina soms gewoon staan. Dan moeten de knoppen weer werken.
// Alleen de knoppen veranderen, zodat het toetsenbord open blijft als je al aan het typen bent.
const WACHT_OP_GOOGLE = 8000;
let googleTimer;
function googleVrij() {
  clearTimeout(googleTimer);
  if (accBezig !== 'google') return;
  accBezig = false;
  for (const b of document.querySelectorAll('#main button[data-tekst]')) { b.disabled = false; b.lastChild.data = b.dataset.tekst; }
}

async function naarGoogle(wat) {
  if (accBezig) return;
  accBezig = true; accMelding = '';
  teken();
  try {
    const poging = { state: willekeurig(), nonce: willekeurig(), wat, tijd: Date.now() };
    await wachtrij;
    await opslag.schrijfLos('google', poging);
    location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
      client_id: FIREBASE.googleId, redirect_uri: terugAdres(), response_type: 'id_token', scope: 'openid email profile', hl: 'nl',
      state: poging.state, nonce: await sha256(poging.nonce), ...(A.uid ? { login_hint: A.email } : { prompt: 'select_account' })
    }));
    accBezig = 'google';
    googleTimer = setTimeout(googleVrij, WACHT_OP_GOOGLE);
  } catch { accBezig = false; accMelding = 'Dat lukt nu niet. Probeer het nog eens.'; teken(); }
}

// Verwerkt het antwoord van Google bij het openen van de app.
async function terugVanGoogle() {
  const uit = new URLSearchParams(location.hash.slice(1));
  if (!accountsAan || !uit.has('state') || !(uit.has('id_token') || uit.has('error'))) return;
  googleVrij();
  history.replaceState(null, '', location.pathname);   // Het bewijs hoort niet in het adres te blijven staan.
  const poging = await opslag.lees('google').catch(() => {});
  await opslag.schrijfLos('google', null).catch(() => {});
  naarAccount(poging?.wat === 'weg' && A.uid ? 'weg' : 'inlog');
  if (!poging || poging.state !== uit.get('state') || Date.now() - poging.tijd > 9e5) {
    accMelding = 'Deze inlog hoort niet bij dit scherm. Open de app vanaf je beginscherm en probeer het nog eens. Blijft dit gebeuren, gebruik dan e-mail en wachtwoord.';
    return teken();
  }
  if (uit.has('error')) { accMelding = uit.get('error') === 'access_denied' ? '' : 'Inloggen met Google is niet gelukt. Probeer het nog eens.'; return teken(); }
  accBezig = true;
  teken();
  try {
    const bewijs = uit.get('id_token'), inhoud = lees(atob((bewijs.split('.')[1] || '').replace(/-/g, '+').replace(/_/g, '/')));
    if (inhoud?.nonce !== await sha256(poging.nonce)) throw new AccountFout(FOUTEN.MISSING_OR_INVALID_NONCE);
    const d = await inlogVraag('signInWithIdp', { postBody: new URLSearchParams({ id_token: bewijs, providerId: 'google.com', nonce: poging.nonce }).toString(), requestUri: terugAdres(), returnSecureToken: true, returnIdpCredential: true });
    if (!d.idToken) throw new AccountFout('Er is al een account met dit e-mailadres. Log in met je wachtwoord.');
    netGemaakt = !!d.isNewUser; mailMislukt = true;   // Google heeft het adres al bevestigd, dus er komt geen mail.
    await verwerkInlog({ uid: d.localId, email: d.email, google: true, onbevestigd: false, naam: (d.displayName || '').slice(0, 30), ...tokens(d) }, poging.wat === 'maak' && !d.isNewUser ? 'inlog' : poging.wat);
  } catch (e) { accMelding = e instanceof AccountFout ? e.message : 'Dat lukt nu niet. Controleer je internet en probeer het nog eens.'; }
  accBezig = false;
  teken();
}

async function accountVerstuur() {
  if (accBezig) return;
  const wat = accScherm, email = (wat === 'weg' ? A.email : accVeld.email).trim(), ww = accVeld.ww;
  accMelding = !/^\S+@\S+\.\S+$/.test(email) ? 'Vul je e-mailadres in.' : wat !== 'vergeten' && !ww ? 'Vul je wachtwoord in.' : wat === 'maak' && ww.length < 8 ? 'Kies een wachtwoord van minstens 8 tekens.' : opslagFout ? 'Opslaan lukt niet op dit apparaat.' : '';
  if (accMelding) return teken();
  accBezig = true; accInfo = '';
  teken();
  try {
    if (wat === 'vergeten') {
      try { await inlogVraag('sendOobCode', { requestType: 'PASSWORD_RESET', email }); }
      catch (e) { if (e.message !== FOUTEN.EMAIL_NOT_FOUND) throw e; }
      accScherm = 'inlog';
      accInfo = 'Bestaat er een account met dit e-mailadres, dan krijg je nu een mail. Kijk ook bij ongewenste mail.';
    } else {
      const d = await inlogVraag(wat === 'maak' ? 'signUp' : 'signInWithPassword', { email, password: ww, returnSecureToken: true });
      netGemaakt = wat === 'maak'; mailMislukt = false;
      if (netGemaakt) stuurBevestiging(d.idToken).catch(() => { mailMislukt = true; $('#mailzin')?.remove(); });
      const bevestigd = lees(atob((d.idToken.split('.')[1] || '').replace(/-/g, '+').replace(/_/g, '/')))?.email_verified;
      await verwerkInlog({ uid: d.localId, email: d.email, google: false, onbevestigd: !bevestigd, ...tokens(d) }, wat);
    }
  } catch (e) {
    accMelding = e instanceof AccountFout ? e.message : 'Dat lukt nu niet. Controleer je internet en probeer het nog eens.';
    if (wat === 'maak' && accMelding === FOUTEN.EMAIL_EXISTS) accScherm = 'inlog';   // Je gegevens blijven ingevuld.
    if (wat === 'inlog' && accMelding === FOUTEN.INVALID_LOGIN_CREDENTIALS && FIREBASE.googleId) accMelding += ' Heb je je account met Google gemaakt? Gebruik dan de knop van Google.';
  }
  accBezig = false;
  teken();
}

// Opnieuw beginnen: wist alle trainingen, alle schema's en je lichaamsgewicht, ook in je account. Je account, je naam, je groepen en je oefeningen blijven.
// Elke training gaat via verwijderTrainingen. Zo geldt hij ook online als gewist en komt hij niet terug.
function leegAlles() {
  if (G.bezig) return;
  if (wisTekst.trim().toUpperCase() !== 'WIS') { accMelding = 'Typ het woord WIS in het vak.'; return teken(); }
  verwijderTrainingen(G.trainingen.map(t => t.id));
  G.schemas = []; G.gewicht = [];
  DOE.terug(); scherm.kiezen = false;
  wisTekst = ''; accScherm = null; accMelding = ''; klaar = null; tab = 'trainen';
  document.activeElement?.blur();
  bewaarGegevens();
  teken();
  toast('Alles is leeggehaald');
}

async function verwijderAccount(nieuw) {
  if (nieuw.uid !== A.uid) throw new AccountFout('Dit is een ander account.');
  accDicht = true;
  try {
    while (accLoopt) await new Promise(ok => setTimeout(ok, 100));
    Object.assign(A, nieuw, { verlopen: false });
    for (const g of mijnGroepen()) await verlaatGroep(g);
    for (;;) {
      const d = await db(`/gebruikers/${A.uid}/gegevens?pageSize=300&mask.fieldPaths=weg`);
      if (!d.documents?.length) break;
      await schrijfOnline(d.documents.map(x => ({ delete: x.name })));
    }
    // Lukt de laatste stap niet, dan zet de app alles later weer online.
    A = { uid: A.uid, email: A.email, token: A.token, vernieuw: A.vernieuw, tot: A.tot, bekend: {} };
    await bewaarAccount();
    await inlogVraag('delete', { idToken: A.token });
    sessie++;
    G = nieuweGegevens(); groepStanden = {}; groepKeuze = null; klaar = null;
    A = {}; accScherm = null; accVeld = { email: '', ww: '' };
    await bewaarAccount();
    toast('Je account is verwijderd');
  } finally { accDicht = false; }
}

const naarAccount = welk => { accScherm = welk; accMelding = accInfo = ''; wwZien = false; privacyOpen = false; tab = 'account'; };
Object.assign(DOE, {
  aMaak() { naarAccount('maak'); },
  aInlog() { if (A.uid) accVeld.email = A.email; naarAccount('inlog'); },
  aVergeten() { naarAccount('vergeten'); },
  aGoogle() { naarGoogle(accScherm === 'maak' ? 'maak' : 'inlog'); return false; },
  aGoogleWeg() { if (!zekerWegG) { zekerWegG = true; return; } naarGoogle('weg'); return false; },
  aPrivacy() { privacyOpen = !privacyOpen; },
  // Verandert alleen het veld, zodat het toetsenbord open blijft.
  aToon(b) {
    wwZien = !wwZien;
    $('#aww').type = wwZien ? 'text' : 'password';
    b.textContent = wwZien ? 'Verberg' : 'Toon';
    b.setAttribute('aria-label', b.textContent + ' wachtwoord');
    return false;
  },
  aBevestig(b) {
    b.disabled = true;
    geldigToken().then(stuurBevestiging).then(() => toast('De mail is verstuurd'), e => toast(e instanceof AccountFout ? e.message : 'Dat lukt nu niet. Controleer je internet')).finally(() => b.disabled = false);
    return false;
  },
  aSluit() { accScherm = accScherm === 'vergeten' ? 'inlog' : null; accNieuw = null; accMelding = accInfo = ''; accVeld.ww = ''; wwZien = false; zekerLeeg = false; wisTekst = ''; },
  aLeeg() { if (!zekerLeeg) { zekerLeeg = true; return; } koppel(accNieuw); return false; },
  aWeg() { accVeld.ww = ''; naarAccount('weg'); },
  // Kijkt eerst of er nog iets nieuws in je account staat, zodat de aantallen kloppen.
  leegOpen() { wisTekst = ''; naarAccount('leeg'); accountNu(); },
  aUit() {
    const vuil = G.bezig || verschil().length ? 'vuil' : 'schoon';
    if (zekerUit !== vuil) { zekerUit = vuil; if (vuil === 'vuil') accountNu(); return; }
    sessie++;
    G = nieuweGegevens(); A = {}; groepStanden = {}; groepKeuze = null; zekerUit = false; klaar = null;
    bewaarAccount().then(() => toast('Je bent uitgelogd'), () => toast('Opslaan is niet gelukt'));
    teken();
    return false;
  },
  kBewaar() {
    const naam = `trainclub-${dagSleutel(new Date())}.json`, bestand = new File([kopieTekst()], naam, { type: 'application/json' });
    if (/iPhone|iPad|Android/.test(navigator.userAgent) && navigator.canShare?.({ files: [bestand] })) navigator.share({ files: [bestand] }).catch(e => { if (e.name !== 'AbortError') toast('Bewaren is niet gelukt'); });
    else {
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(bestand), download: naam });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }
    return false;
  }
});

document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'accform') accountVerstuur(); if (e.target.id === 'naamform') bewaarNaam(); if (e.target.id === 'leegform') leegAlles(); });
document.addEventListener('input', e => { if (e.target.id === 'aemail') accVeld.email = e.target.value; if (e.target.id === 'aww') accVeld.ww = e.target.value; if (e.target.id === 'mijnnaam') naamVeld = e.target.value; if (e.target.id === 'wistekst') wisTekst = e.target.value; });
addEventListener('online', accountKijk);
// Terug met de terugknop vanaf Google: maak de knoppen weer bruikbaar.
addEventListener('pageshow', e => { googleVrij(); if (e.persisted && accScherm) { accBezig = false; teken(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) return accountStraks(); googleVrij(); accountKijk(); });
// Komt het antwoord van Google binnen terwijl deze pagina nog openstaat, dan laadt de app niet opnieuw.
addEventListener('hashchange', terugVanGoogle);
