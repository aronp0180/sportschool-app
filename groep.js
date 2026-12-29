// Groepen: je deelt per oefening je laatste keer, je record en je vorige record, en je totalen per week. Losse trainingen deel je niet.
// Al je groepen, ook de groep TrainClub, zien je schema's, behalve die je privé houdt.
// De code van een groep is ook de plek in de database. Zonder code is een groep niet te vinden.
const CODETEKENS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // Zonder I, L, O, 0 en 1, want die lijken op elkaar.
// Je kunt in meer vriendengroepen tegelijk zitten. Daarnaast kun je lid zijn van de algemene groep, met iedereen die dat wil. Die heet in de app overal TrainClub (tot en met versie 79 stond er op de knop Iedereen). Die plek is langer dan een code, dus je komt er alleen met de knop.
const ALGEMEEN = { id: 'TRAINCLUB', naam: 'TrainClub' };
let groepStanden = {};           // Per groep { tijd, leden: [{ uid, naam, laatste }] }, ook bewaard voor als je geen bereik hebt
let groepKeuze = null;           // De code van een vriendengroep, 'algemeen' of 'nieuw'. Zonder keuze gaat je eerste vriendengroep voor.
let groepVeld = { code: '', naam: '', ik: null }, groepMelding = '', groepBezig = false, zekerVerlaat = false, groepFout = false, groepHaalt = false;

const mijnVrienden = () => groepenVan(G);
const keuzeNu = () => ['algemeen', 'nieuw'].includes(groepKeuze) || mijnVrienden().some(g => g.id === groepKeuze) ? groepKeuze : mijnVrienden()[0]?.id || 'algemeen';
const mijnGroepen = () => [...mijnVrienden(), ...(G.algemeen ? [ALGEMEEN] : [])];
// De groep die je nu bekijkt, of undefined als je daar geen lid van bent.
const groepNu = () => keuzeNu() === 'algemeen' ? (G.algemeen ? ALGEMEEN : undefined) : mijnVrienden().find(g => g.id === keuzeNu());
const standNu = () => groepStanden[groepNu()?.id];

const toonCode = c => c.slice(0, 4) + '-' + c.slice(4);
const nieuweCode = () => Array.from(crypto.getRandomValues(new Uint32Array(8)), n => CODETEKENS[n % CODETEKENS.length]).join('');
const groepsNaam = () => (G.naam || '').trim().slice(0, 20) || 'Naamloos';

// De maandag van de week waarin een dag valt, een aantal weken terug.
const maandagVan = (d, terug = 0) => dagSleutel(new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7 - terug * 7));

// Per week: aantal trainingen, kilo's (gewicht keer herhalingen) en nieuwe records. En hoeveel weken op rij je trainde.
function mijnWeken() {
  const weken = {}, beste = new Map();
  for (const t of opDatum()) {
    const w = weken[maandagVan(dagVan(t.datum))] ??= { n: 0, kg: 0, r: 0 }, vandaag = new Map();
    w.n++;
    for (const o of t.oefeningen) {
      w.kg += o.sets.reduce((a, s) => a + s.kg * s.reps, 0);
      const b = besteVan(o.sets);
      if (beterDan(b, vandaag.get(o.oefening))) vandaag.set(o.oefening, b);
    }
    // De allereerste keer telt niet als record, net als in je eigen dashboard.
    for (const [id, b] of vandaag) { if (beste.has(id) && beterDan(b, beste.get(id))) w.r++; if (beterDan(b, beste.get(id))) beste.set(id, b); }
  }
  const lijst = Object.keys(weken).sort();
  let reeks = 0;
  for (let i = lijst.length - 1; i >= 0 && lijst[i] === maandagVan(dagVan(lijst.at(-1)), reeks); i--) reeks++;
  return { weken: Object.fromEntries(lijst.slice(-5).map(w => [w, { ...weken[w], kg: Math.round(weken[w].kg) }])), reeks };
}
// Startgewichten gaan niet mee, want die zijn voor iedereen anders.
const mijnGedeeldeSchemas = () => G.schemas.filter(s => !s.prive && s.items.length).map(s => ({ id: s.id, naam: s.naam, items: s.items.map(i => ({ id: i.oefening, naam: G.oefeningen[i.oefening].naam, sets: i.sets, reps: i.reps })) }));
const mijnDeel = () => ({ laatste: mijnOverzicht(), ...mijnWeken(), schemas: mijnGedeeldeSchemas(), een: mijnEen() });

// Het PR-bord (sinds versie 81): per oefening het zwaarste gewicht dat je één keer tilde. Een set van 1 herhaling telt vanzelf mee.
// Een max die je buiten de app haalde, vul je zelf in. Die staat bij de oefening zelf (pr) en gaat zo mee naar je account en je andere apparaten.
// Het telt niet mee in de ranglijst: daar gaat het om trainingen.
const DATUM = /^\d{4}-\d\d-\d\d$/;
function mijnEen() {
  const uit = new Map(), zet = (id, kg, datum) => { if (kg > 0 && !(uit.get(id)?.kg >= kg)) uit.set(id, { kg, datum }); };
  for (const t of opDatum()) for (const o of t.oefeningen) for (const x of o.sets) if (x.reps === 1) zet(o.oefening, x.kg, t.datum);
  for (const [id, o] of Object.entries(G.oefeningen)) if (goedGetal(o.pr?.kg) && DATUM.test(o.pr.datum)) zet(id, o.pr.kg, o.pr.datum);
  return [...uit].map(([id, e]) => ({ id, naam: G.oefeningen[id].naam, eigen: !!G.oefeningen[id].eigen, ...e }));
}

// Je record, met erbij wat je record daarvoor was. De allereerste keer is er geen vorige.
const recordMetVorige = id => verloop(id).reduce((r, p) => beterDan(p, r) ? { ...p, ...(r && { vorige: { kg: r.kg, reps: r.reps } }) } : r, null);
// Per oefening de sets van de laatste keer, en je record.
function mijnOverzicht() {
  const laatste = new Map();
  for (const t of opDatum().reverse()) for (const o of t.oefeningen) {
    if (laatste.has(o.oefening)) continue;
    const { naam, eigen } = G.oefeningen[o.oefening];
    laatste.set(o.oefening, { id: o.oefening, naam, eigen: !!eigen, datum: t.datum, sets: o.sets.map(s => ({ kg: s.kg, reps: s.reps })), top: recordMetVorige(o.oefening) });
  }
  return [...laatste.values()];
}
const lidSchrijf = (id, naam, tekst) => ({ update: { name: `${DOCS}/groepen/${id}/leden/${A.uid}`, fields: { naam: { stringValue: naam }, laatste: { stringValue: tekst } } } });

// Zet je eigen overzicht in je groepen, alleen als er iets is veranderd.
async function deelMetGroep() {
  const naam = groepsNaam(), s = sessie;
  for (const { id } of mijnGroepen()) {
    const tekst = tekstVan(mijnDeel()), h = hash(id + naam + tekst);
    if (A.gedeeld?.[id] === h) continue;
    try {
      await schrijfOnline([lidSchrijf(id, naam, tekst)]);
      A.gedeeld = { ...Object(A.gedeeld), [id]: h };
      await bewaarAccount();
    } catch (e) { if (s !== sessie) throw e; }   // Lukt later vanzelf. Je trainingen zelf staan al online.
  }
}

// Wat van anderen komt, wordt eerst gecontroleerd.
function leesLid(d) {
  const deel = lees(d.fields?.laatste?.stringValue) || {}, lijst = deel.laatste, heel = n => Number.isInteger(n) && n >= 0 && n < 1e8;
  return {
    uid: docId(d), naam: String(d.fields?.naam?.stringValue || 'Naamloos').slice(0, 20),
    laatste: (Array.isArray(lijst) ? lijst : []).filter(x => goedId(x?.id) && typeof x.naam === 'string' && /^\d{4}-\d\d-\d\d$/.test(x.datum)
      && Array.isArray(x.sets) && x.sets.length && x.sets.length < 50 && x.sets.every(s => goedGetal(s?.kg) && goedGetal(s.reps))
      && goedGetal(x.top?.kg) && goedGetal(x.top.reps) && /^\d{4}-\d\d-\d\d$/.test(x.top.datum)
      && (x.top.vorige === undefined || (goedGetal(x.top.vorige?.kg) && goedGetal(x.top.vorige.reps)))),
    weken: Object.fromEntries(Object.entries(deel.weken || {}).filter(([w, x]) => /^\d{4}-\d\d-\d\d$/.test(w) && heel(x?.n) && heel(x.kg) && heel(x.r)).slice(-5)),
    reeks: heel(deel.reeks) ? deel.reeks : 0,
    een: (Array.isArray(deel.een) ? deel.een : []).filter(x => typeof x?.naam === 'string' && x.naam.trim() && goedId(x.id) && goedGetal(x.kg) && x.kg > 0 && DATUM.test(x.datum)).slice(0, 500),
    schemas: (Array.isArray(deel.schemas) ? deel.schemas : []).filter(s => s && goedId(s.id) && typeof s.naam === 'string' && Array.isArray(s.items) && s.items.length && s.items.length < 50
      && s.items.every(i => i && goedId(i.id) && typeof i.naam === 'string' && i.naam.trim() && heel(i.sets) && i.sets > 0 && i.sets <= 10 && heel(i.reps) && i.reps <= 50)).slice(0, 30)
  };
}
// De algemene groep kan groot worden. Die haalt de app hooguit één keer per uur op, met een grens aan het aantal leden.
// Op het scherm Schema's gaat het om al je groepen, anders om de groep die je bekijkt.
const groepDoelen = () => tab === 'schemas' ? mijnGroepen() : [groepNu()].filter(Boolean);
async function haalLeden(id) {
  const leden = [];
  let volgende = '';
  do {
    const d = await db(`/groepen/${id}/leden?pageSize=100${volgende && '&pageToken=' + encodeURIComponent(volgende)}`);
    leden.push(...(d.documents || []).map(leesLid));
    volgende = d.nextPageToken || '';
  } while (volgende && leden.length < 300);
  return leden;
}
async function haalGroep() {
  const doel = groepDoelen().map(g => g.id), ids = doel.filter(id => id !== ALGEMEEN.id || !(Date.now() - groepStanden[id]?.tijd < 36e5));
  if (!ids.length || !A.uid || groepHaalt) return;
  groepHaalt = true;
  const s = sessie;
  let fout = false;
  await Promise.all(ids.map(async id => {
    try {
      const leden = await haalLeden(id);
      if (s === sessie && mijnGroepen().some(g => g.id === id)) groepStanden[id] = { tijd: Date.now(), leden };
    } catch { fout = true; }
  }));
  groepHaalt = false;
  if (s === sessie) {
    groepFout = fout;
    opslag.schrijfLos('groep', groepStanden).catch(() => {});
    if (groepDoelen().some(g => !doel.includes(g.id))) haalGroep();   // Je koos intussen een andere groep.
  }
  if ((trainMenu === 'groep' || tab === 'groep' || scherm.groep) && !document.activeElement?.matches('input,textarea,select')) teken();
}

const dagenTerug = datum => {
  const n = Math.round((dagVan(dagSleutel(new Date())) - dagVan(datum)) / 864e5);
  return n < 1 ? 'vandaag' : n < 2 ? 'gisteren' : n < 7 ? n + ' dagen geleden' : kort(datum);
};
// Zelfde naam is dezelfde oefening. Anders telt de vaste code van de oefeningen die in de app zitten.
const zoekBij = (lijst, o) => lijst.find(x => zelfdeNaam(x.naam, o.naam)) || (/^b\d+$/.test(o.id) ? lijst.find(x => x.id === o.id) : undefined);

// Jij en de anderen in de groep die je bekijkt. Binnen één keer tekenen verandert dit niet, dus de app rekent het dan maar één keer uit.
let iedereenNu = null;
function iedereen() {
  const anderen = (standNu()?.leden || []).filter(l => l.uid !== A.uid);
  return iedereenNu ??= [{ uid: A.uid, naam: groepsNaam(), ik: true, ...mijnDeel() }, ...anderen];
}
// Iedereen in de groep die deze oefening deed, de zwaarste set bovenaan.
function groepBij(o, opRecord) {
  return iedereen()
    .map(l => ({ ...l, keer: zoekBij(l.laatste, o) })).filter(l => l.keer)
    .map(l => ({ ...l, beste: opRecord ? l.keer.top : besteVan(l.keer.sets), dag: opRecord ? l.keer.top.datum : l.keer.datum }))
    .sort((a, b) => beterDan(a.beste, b.beste) ? -1 : beterDan(b.beste, a.beste) ? 1 : 0);
}
// Iedereen in de groep met een PR van één herhaling op deze oefening, de zwaarste bovenaan. Bij gelijk gewicht wie het eerst was.
// Wat op de telefoon bewaard is van voor versie 81, heeft nog geen lijst "een".
const groepEenBij = o => iedereen().map(l => ({ ...l, e: zoekBij(l.een || [], o) })).filter(l => l.e).sort((a, b) => b.e.kg - a.e.kg || (a.e.datum < b.e.datum ? -1 : 1));
const kilo = (kg, eigen) => (eigen ? '+' : '') + getal(kg) + ' kg';
function setsKort({ sets: L, eigen }) {
  const gelijk = L.every(s => s.kg === L[0].kg), los = s => eigen && !s.kg ? `${s.reps}` : `${getal(s.kg)} × ${s.reps}`;
  return gelijk ? L.map(s => s.reps).join(', ') + ' herhalingen' : L.map(los).join(', ');
}

const groepKnop = () => accountsAan && A.uid && mijnGroepen().length ? `<button class="groepknop" data-doe="gOpen" aria-label="Zie wat je groep deed"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.2M18 14.5c2.2.8 3.5 2.8 3.5 5.5"/></svg>Groep</button>` : '';

// Het blad dat tijdens een oefening omhoog komt.
const kopEnIk = lijst => lijst.map((l, i) => ({ ...l, plek: i + 1 })).filter(l => l.plek <= 10 || l.ik);   // De beste tien, en jijzelf.
const standLijst = (lijst, opRecord) => `<ol class="stand">${kopEnIk(lijst).map(l => `<li class="${l.ik ? 'ik' : ''}"><i>${l.plek}</i><span><b>${l.ik ? 'Jij' : esc(l.naam)}</b><small>${dagenTerug(l.dag)}</small></span>
      <span class="keer"><strong>${l.keer.eigen && !l.beste.kg ? l.beste.reps + ' keer' : kilo(l.beste.kg, l.keer.eigen)}</strong><small>${opRecord ? (l.keer.eigen && !l.beste.kg ? 'zonder extra gewicht' : `${l.beste.reps} ${l.beste.reps === 1 ? 'herhaling' : 'herhalingen'}`) : setsKort(l.keer)}</small></span></li>`).join('')}</ol>`;
function groepBlad() {
  const id = nuOefening().oefening, lijst = groepBij({ id, naam: G.oefeningen[id].naam }), anderen = lijst.some(l => !l.ik);
  const stand = groepHaalt ? 'Bezig met ophalen...' : groepFout ? (standNu() ? `Geen verbinding. Stand van ${new Date(standNu().tijd).toLocaleString('nl-NL', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}` : 'Ophalen lukt nu niet.') : '';
  return `<button class="naast donker" data-doe="gDicht" aria-label="Sluiten"></button><section class="blad" role="dialog" aria-modal="true" aria-labelledby="bladkop">
    <div class="rij"><span class="mut">${mijnGroepen().length > 1 ? 'Vergelijk met' : esc(groepNu().naam)}</span><button class="link" id="bladdicht" data-doe="gDicht">Sluiten</button></div>${mijnGroepen().length > 1 ? groepWissel(true) : ''}
    <h2 id="bladkop">${esc(G.oefeningen[id].naam)}</h2>
    ${standLijst(lijst)}
    ${anderen || groepHaalt || groepFout ? '' : '<p class="mut">Nog niemand anders in je groep deed deze oefening.</p>'}
    <p class="mut" role="status">${stand}</p></section>`;
}

// De volgorde is ook de volgorde op het scherm. Kilo's zijn leuk om te zien, maar niet het belangrijkst: die staan achteraan.
const MATEN = {
  n: { knop: 'Trainingen', tekst: n => `${n}`, uitleg: 'Aantal trainingen.' },
  r: { knop: 'Records', tekst: n => `${n}`, uitleg: 'Nieuwe records. De eerste keer dat je een oefening doet, telt niet mee.' },
  reeks: { knop: 'Op rij', tekst: n => `${n} ${n === 1 ? 'week' : 'weken'}`, uitleg: 'Zoveel weken op rij minstens één keer getraind.' },
  kg: { knop: "Kilo's", tekst: n => `${groot(n)} kg`, uitleg: 'Gewicht keer herhalingen, van alle sets samen. Je eigen lichaamsgewicht telt niet mee.' }
};
const GETAL = new Intl.NumberFormat('nl-NL');
const groot = n => GETAL.format(Math.round(n));
// groepEen: het PR-bord van één herhaling staat aan. groepPr: de tekst in het veld PR invullen, of null als dat dicht is.
let groepMaat = 'n', groepWeken = 1, groepOefening = null, groepRecord = true, groepLid = null, groepEen = false, groepPr = null, prFout = '';

// De waarde van een lid in deze week, of in de laatste vier weken samen.
function waardeVan(l, maat) {
  const nu = new Date();
  // Een reeks loopt door zolang er vorige week nog getraind is.
  if (maat === 'reeks') return Object.keys(l.weken).some(w => w >= maandagVan(nu, 1)) ? l.reeks : 0;
  return Array.from({ length: groepWeken }, (_, i) => l.weken[maandagVan(nu, i)]?.[maat] || 0).reduce((a, b) => a + b, 0);
}
// Bovenaan: hoeveel de groep deze week samen deed, met de vier weken ervoor. Naast het aantal trainingen staan de nieuwe records.
// De kilo's staan daar klein onder: leuk om te zien, maar niet waar het om gaat.
function samenBlok() {
  const alle = iedereen(), nu = new Date(), som = (terug, maat) => alle.reduce((a, l) => a + (l.weken[maandagVan(nu, terug)]?.[maat] || 0), 0);
  const weken = [4, 3, 2, 1, 0].map(terug => ({ van: maandagVan(nu, terug), n: som(terug, 'n') })), hoogste = Math.max(3, ...weken.map(w => w.n)), n = weken[4].n;
  const r = som(0, 'r'), kg = som(0, 'kg');
  return `<div class="pad samenblok"><div class="cijfer"><p class="groot">${n}</p>${r || kg ? `<p class="sinds">${r ? `<b class="op">${r} ${r === 1 ? 'record' : 'records'}</b>` : ''}${kg ? `${groot(kg)} kg getild` : 'deze week'}</p>` : ''}</div>
    <p class="mut onderschrift">${n === 1 ? 'Training' : 'Trainingen'} van de groep deze week</p>
    <div><div class="weken vijf" role="img" aria-label="Trainingen van de groep per week: ${weken.map(w => `week van ${kort(w.van)}: ${w.n}`).join(', ')}">${weken.map((w, i) => { const h = Math.max(3, Math.round(w.n / hoogste * 64)); return `<div class="${i === 4 ? 'nu' : ''}"><b>${w.n || ''}</b><svg height="${h}"><rect width="100%" height="${h + 4}" rx="${w.n ? 4 : 1}"/></svg></div>`; }).join('')}</div>
    <div class="rij weekas"><span>${kort(weken[0].van)}</span><span>deze week</span></div></div></div>`;
}
const topTekst = x => x.eigen && !x.top.kg ? `${x.top.reps} keer` : `${kilo(x.top.kg, x.eigen)} × ${x.top.reps}`;
// Wat je ziet als je op iemand tikt: alle vier de cijfers, en de oefeningen die jullie allebei doen.
function lidDetail(l) {
  const ik = iedereen()[0], beide = l.ik ? [] : l.laatste.map(x => ({ x, y: zoekBij(ik.laatste, x) })).filter(p => p.y).slice(0, 4);
  return `<div class="cijfers">${Object.entries(MATEN).map(([k, m]) => `<div><b>${groot(waardeVan(l, k))}</b><small>${k === 'reeks' ? 'weken op rij' : m.knop.toLowerCase()}</small></div>`).join('')}</div>
    ${beide.length ? `<table class="beide"><tr><th>Records</th><th>${esc(l.naam)}</th><th>Jij</th></tr>${beide.map(({ x, y }) => `<tr><td>${esc(x.naam)}</td><td>${topTekst(x)}</td><td>${topTekst(y)}</td></tr>`).join('')}</table>` : l.ik ? '' : '<p class="mut geenbeide">Jullie hebben nog geen oefening gemeen.</p>'}`;
}
function vergelijkBlok() {
  const m = MATEN[groepMaat], lijst = iedereen().map(l => ({ ...l, w: waardeVan(l, groepMaat) })).sort((a, b) => b.w - a.w), hoogste = Math.max(1, lijst[0].w);
  const laatst = l => l.laatste.reduce((d, x) => x.datum > d ? x.datum : d, ''), periode = (w, t) => `<button data-doe="gWeken" data-w="${w}" aria-pressed="${groepWeken === w}">${t}</button>`;
  return `<div class="pad"><div class="rij"><h2>Ranglijst</h2><div class="periode" role="group" aria-label="Periode">${periode(1, 'Deze week')}${periode(4, '4 weken')}</div></div>
    <div class="keus vier maten" role="group" aria-label="Wat wil je vergelijken">${Object.entries(MATEN).map(([k, x]) => `<button data-doe="gMaat" data-w="${k}" aria-pressed="${k === groepMaat}">${x.knop}</button>`).join('')}</div>
    <ol class="stlijst rang">${kopEnIk(lijst).map(l => {
      const open = groepLid === l.uid;
      return `<li class="st ${open ? 'open' : ''} ${l.ik ? 'ik' : ''}"><button class="stkop" data-doe="gLid" data-w="${esc(l.uid)}" aria-expanded="${open}"><span class="plek">${l.plek}</span><span class="stnaam"><b>${l.ik ? 'Jij' : esc(l.naam)}</b><small>${laatst(l) ? `Laatst: ${dagenTerug(laatst(l))}` : 'Nog niet getraind'}</small></span><span class="stand2">${m.tekst(l.w)}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
      <div class="staaf"><svg width="${l.w / hoogste * 100}%" height="4" aria-hidden="true"><rect width="100%" height="4" rx="2"/></svg></div>${open ? lidDetail(l) : ''}</li>`;
    }).join('')}</ol>
    <p class="mut klein13">${m.uitleg}${groepMaat === 'reeks' ? '' : groepWeken === 1 ? ' Vanaf maandag.' : ' Deze week en de drie ervoor.'}</p></div>`;
}
// De nieuwste records van de laatste twee weken. Iemands eerste keer telt niet mee.
function recordsBlok() {
  const nu = new Date(), vandaag = dagSleutel(nu), grens = dagSleutel(new Date(nu.getFullYear(), nu.getMonth(), nu.getDate() - 13));
  const lijst = iedereen().flatMap(l => l.laatste.filter(x => x.top.vorige && x.top.datum >= grens && x.top.datum <= vandaag).map(x => ({ l, x }))).sort((a, b) => a.x.top.datum < b.x.top.datum ? 1 : a.x.top.datum > b.x.top.datum ? -1 : 0).slice(0, 5);
  if (!lijst.length) return '';
  const erbij = ({ kg, reps, vorige }) => kg > vorige.kg ? `+${getal(Math.round((kg - vorige.kg) * 100) / 100)} kg` : `+${reps - vorige.reps} ${reps - vorige.reps === 1 ? 'herhaling' : 'herhalingen'}`;
  return `<div class="pad"><h2>Nieuwe records</h2><ul class="stlijst nieuws">${lijst.map(({ l, x }) => `<li class="st"><span class="stdag"><b>${+x.top.datum.slice(8)}</b>${MAAND.format(dagVan(x.top.datum))}</span><span class="stnaam"><b>${l.ik ? 'Jij' : esc(l.naam)}</b><small>${esc(x.naam)}</small></span><span class="keer"><strong>${topTekst(x)}</strong><small>${erbij(x.top)}</small></span></li>`).join('')}</ul></div>`;
}
// Alle oefeningen die iemand in de groep deed. Wat de meeste mensen deden, staat bovenaan.
function groepsOefeningen() {
  const uit = [], zelfde = (u, x) => zelfdeNaam(u.naam, x.naam) || (u.id === x.id && /^b\d+$/.test(x.id));
  for (const l of iedereen()) {
    const gehad = [];   // Iemand telt per oefening één keer, ook als hij er een training én een ingevulde PR van heeft.
    for (const x of [...l.laatste, ...(l.een || [])]) {
      if (gehad.some(g => zelfde(g, x))) continue;
      gehad.push(x);
      const al = uit.find(u => zelfde(u, x));
      if (al) al.n++; else uit.push({ id: x.id, naam: x.naam, n: 1 });
    }
  }
  return uit.sort((a, b) => b.n - a.n || OP_NAAM.compare(a.naam, b.naam));
}
const gekozenGroepsOefening = () => { const alle = groepsOefeningen(); return alle.find(x => x.id === groepOefening) || alle[0]; };
function oefeningBlok() {
  const alle = groepsOefeningen();
  if (!alle.length) return '';
  const o = alle.find(x => x.id === groepOefening) || alle[0], lijst = groepBij(o, groepRecord);
  const keus = (doe, aan, tekst) => `<button data-doe="${doe}" aria-pressed="${aan}">${tekst}</button>`;
  return `<div class="pad"><h2>Per oefening</h2>
    <select class="veld" id="goefening" aria-label="Kies een oefening">${alle.map(x => `<option value="${esc(x.id)}" ${x === o ? 'selected' : ''}>${esc(x.naam)}${x.n > 1 ? ` (${x.n})` : ''}</option>`).join('')}</select>
    <div class="keus drie" role="group" aria-label="Wat wil je zien">${keus('gRecord', groepRecord && !groepEen, 'Record')}${keus('gLaatst', !groepRecord && !groepEen, 'Laatste keer')}${keus('gEen', groepEen, '1 herhaling')}</div>
    ${groepEen ? eenBlok(o) : lijst.length ? standLijst(lijst, groepRecord) : '<p class="mut">Hier heeft nog niemand een training van.</p>'}</div>`;
}
// Mijn eigen oefening die bij een oefening uit de groep hoort, als ik die al heb.
const mijnIdBij = o => Object.keys(G.oefeningen).find(id => zelfdeNaam(G.oefeningen[id].naam, o.naam)) || (/^b\d+$/.test(o.id) && G.oefeningen[o.id] ? o.id : undefined);
function eenBlok(o) {
  const lijst = groepEenBij(o), eigen = G.oefeningen[mijnIdBij(o)]?.pr;
  const rijen = kopEnIk(lijst).map(l => `<li class="${l.ik ? 'ik' : ''}"><i>${l.plek}</i><span><b>${l.ik ? 'Jij' : esc(l.naam)}</b><small>${dagenTerug(l.e.datum)}</small></span><span class="keer"><strong>${kilo(l.e.kg, l.e.eigen)}</strong></span></li>`).join('');
  const vorm = groepPr === null ? `<button class="alt" data-doe="gPrOpen">${eigen ? 'Mijn PR aanpassen' : 'PR invullen'}</button>`
    : `<div class="prvorm"><label class="mut" for="gpr">Je zwaarste enkele herhaling op ${esc(o.naam)}, in kilo</label><div class="rij"><input class="veld" id="gpr" inputmode="decimal" enterkeyhint="done" autocomplete="off" maxlength="6" placeholder="Kilo" value="${esc(groepPr)}"><button class="go klein" data-doe="gPrBewaar">Bewaren</button></div>
      ${prFout ? `<p role="alert">${esc(prFout)}</p>` : ''}<div class="rij">${eigen ? '<button class="link" data-doe="gPrWeg">Ingevulde PR wissen</button>' : '<span></span>'}<button class="link" data-doe="gPrDicht">Annuleren</button></div></div>`;
  return `${lijst.length ? `<ol class="stand">${rijen}</ol>` : '<p class="mut">Hier staat nog geen PR van één herhaling.</p>'}
    <p class="mut klein13">Het zwaarste gewicht dat je één keer tilde. Een set van 1 herhaling telt vanzelf mee. Haalde je je max buiten de app, vul hem dan zelf in.</p>${vorm}`;
}

function groepScherm() {
  const kop = (klein, groot) => `<div class="top">${klein ? `<p class="mut">${klein}</p>` : ''}<h1>${groot}</h1></div>`;
  const fout = groepMelding ? `<p role="alert">${esc(groepMelding)}</p>` : '';
  if (!A.uid || A.verlopen) return `${kop('', 'Train samen')}<div class="pad"><p class="mut">Word lid van een groep en zie tijdens elke oefening wat de anderen de laatste keer deden. Daar heb je een account voor nodig.</p>
    ${A.uid ? '' : '<button class="go" data-doe="aMaak">Account maken</button>'}<button class="${A.uid ? 'go' : 'alt'}" data-doe="aInlog">Inloggen</button></div>`;
  const naam = G.naam ? '' : `<label class="mut">Je naam in de groep<input class="veld" id="gik" maxlength="20" autocomplete="name" value="${esc(groepVeld.ik ?? '')}"></label>`;
  const uit = groepNu(), algemeen = keuzeNu() === 'algemeen';
  const ziet = `<p class="mut">De groep ziet je naam, je totalen per week en per oefening je record, je vorige record en je laatste keer. Ook je schema's worden gedeeld, zonder gewichten. Wil je dat niet, tik dan bij Schema's op het schema en houd het privé.${algemeen ? ' Iedereen met een account kan lid worden en dit dan zien.' : ''}</p>`;
  const deel = algemeen ? '' : '<button class="rond" data-doe="gDeel" aria-label="Uitnodiging delen"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9.5" cy="8" r="4"/><path d="M2.5 20.5c.5-4 3.3-6 7-6s6.5 2 7 6M19 7v6M16 10h6"/></svg></button>';
  const boven = `${uit ? `<div class="top"><div class="rij hoog"><h1 class="groepnaam">${esc(uit.naam)}</h1>${deel}</div></div>` : kop('', 'Train samen')}<div class="pad wissel">${groepWissel()}</div>`;
  if (!uit && algemeen) return `${boven}<div class="pad">${naam}${fout}<p>Vergelijk jezelf met iedereen die TrainClub gebruikt en ook lid is geworden.</p>
    <button class="go" data-doe="gAlgemeen" ${groepBezig ? 'disabled' : ''}>${groepBezig ? 'Even geduld...' : 'Lid worden'}</button>${ziet}</div>`;
  if (!uit) return `${boven}<div class="pad">${naam}${fout}
    ${mijnVrienden().length ? '<p>Je blijft ook lid van de groepen waar je al in zit.</p>' : ''}<h2${naam || fout || mijnVrienden().length ? ' class="ruim"' : ''}>Lid worden</h2><input class="veld code" id="gcode" aria-label="Code van de groep" placeholder="Code" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(groepVeld.code)}">
    <button class="go" data-doe="gWord" ${groepBezig ? 'disabled' : ''}>${groepBezig ? 'Even geduld...' : 'Lid worden'}</button>
    <h2 class="ruim">Zelf beginnen</h2><input class="veld" id="gnaam" aria-label="Naam van je groep" placeholder="Naam van je groep" maxlength="30" autocomplete="off" value="${esc(groepVeld.naam)}">
    <button class="alt" data-doe="gMaak" ${groepBezig ? 'disabled' : ''}>Groep maken</button>${ziet}</div>`;
  const nodig = algemeen ? '' : `<h2>Uitnodigen</h2><p class="groepcode" aria-label="Code van de groep">${toonCode(uit.id)}</p>
    <button class="go" data-doe="gDeel">Uitnodiging delen</button>`;
  // Ben je nog alleen, dan staat uitnodigen bovenaan.
  const alleen = !algemeen && standNu() && iedereen().length === 1;
  return `${boven}${alleen ? `<div class="pad"><p>Je bent nog de enige in deze groep. Deel de code en vergelijk jullie trainingen.</p>${nodig.replace('<h2>', '<h2 class="ruim">')}</div>` : ''}${samenBlok()}${vergelijkBlok()}${recordsBlok()}${oefeningBlok()}<div class="pad">
    ${groepFout ? '<p class="mut">Ophalen lukt nu niet. Je ziet de laatst bekende stand.</p>' : ''}
    ${algemeen && standNu() && !groepFout ? `<p class="mut klein13">De anderen worden hier één keer per uur bijgewerkt, voor het laatst op ${new Date(standNu().tijd).toLocaleString('nl-NL', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}. Je eigen stand klopt altijd.</p>` : ''}
    ${alleen ? '' : nodig}
    <button class="alt" data-doe="gVerlaat" ${groepBezig ? 'disabled' : ''}>${zekerVerlaat ? 'Zeker weten? Tik nog een keer' : 'Groep verlaten'}</button></div>`;
}
// Scherm "Uit je groep": de schema's die anderen in je groepen delen. Met één tik zet je er een kopie van bij je eigen schema's.
const vanWie = (l, s) => l.uid + '/' + s.id;
// Wie er een schema deelt, je vriendengroepen eerst. Wie in meer groepen van je zit, staat er één keer.
const naamVan = g => g.naam;
function vriendenMetSchemas() {
  const uit = new Map();
  for (const g of mijnGroepen()) for (const l of groepStanden[g.id]?.leden || []) {
    if (l.uid === A.uid || !l.schemas?.length) continue;
    if (uit.has(l.uid)) uit.get(l.uid).in.push(naamVan(g)); else uit.set(l.uid, { ...l, in: [naamVan(g)] });
  }
  return [...uit.values()];
}
function vriendenSchemas() {
  const groepen = mijnGroepen(), meer = groepen.length > 1;
  const kop = `<div class="top"><div class="rij"><span class="mut">${groepen.length === 1 ? esc(naamVan(groepen[0])) : "Schema's"}</span><button class="link" data-doe="terug">Terug</button></div><h1>Uit je groep${meer ? 'en' : ''}</h1></div>`;
  if (!groepen.length) return `${kop}<div class="pad"><p class="mut">Je zit nog niet in een groep. Daarin zie je elkaars schema's.</p><button class="go" data-doe="vGroep">Naar Groep</button></div>`;
  const leden = vriendenMetSchemas();
  const stand = groepHaalt ? 'Bezig met ophalen...' : groepFout ? `Ophalen lukt nu niet.${leden.length ? ' Je ziet de laatst bekende stand.' : ''}` : leden.length ? '' : "Niemand deelt hier nog een schema.";
  return `${kop}<div class="pad">${leden.map(l => `<div class="kop"><h2>${esc(l.naam)}</h2>${meer ? `<p class="mut">${l.in.map(esc).join(', ')}</p>` : ''}</div>${l.schemas.map(s => {
    const al = G.schemas.some(x => x.van === vanWie(l, s));
    return `<div class="item"><div class="rij"><div><b class="lid">${esc(s.naam)}</b></div><button class="alt klein" data-doe="vNeem" data-w="${esc(vanWie(l, s))}" aria-label="${esc(s.naam)} van ${esc(l.naam)} ${al ? 'is toegevoegd' : 'toevoegen'}" ${al ? 'disabled' : ''}>${al ? 'Toegevoegd' : 'Toevoegen'}</button></div>
      <p class="mut">${s.items.map(i => `${esc(i.naam)} ${i.sets} × ${reps(i.reps)}`).join(', ')}</p></div>`;
  }).join('')}`).join('')}<p class="mut" role="status">${stand}</p></div>`;
}
// Een kopie deel je niet vanzelf door, anders staat hetzelfde schema bij iedereen in de lijst.
function neemVanVriend(l, s) {
  const bezet = n => G.schemas.some(x => zelfdeNaam(x.naam, n)), basis = s.naam.trim().slice(0, 30) || 'Training';
  let naam = basis;
  for (let i = 1; bezet(naam); i++) { const erbij = ` (${l.naam.slice(0, 12)}${i > 1 ? ' ' + i : ''})`; naam = basis.slice(0, 30 - erbij.length) + erbij; }
  const items = s.items.map(i => ({ oefening: !zoekOefening(i.naam) && VAST.has(i.id) ? neemOefening(i.id) : pakOefening(i.naam.trim().slice(0, 40)), sets: i.sets, reps: i.reps }));
  G.schemas.push({ id: nieuwId(), naam, items, prive: true, van: vanWie(l, s) });
  return naam;
}

// De keuze tussen je groepen. Tijdens een oefening staan er alleen groepen waar je in zit.
function groepWissel(alleenMijn) {
  const vrienden = mijnVrienden(), knop = (w, t) => `<button data-doe="gKies" data-w="${esc(w)}" aria-pressed="${keuzeNu() === w}">${esc(t)}</button>`;
  return `<div class="groepen" role="group" aria-label="Welke groep">${vrienden.map(g => knop(g.id, g.naam)).join('')}${alleenMijn || vrienden.length ? '' : knop('nieuw', 'Vrienden')}${!alleenMijn || G.algemeen ? knop('algemeen', ALGEMEEN.naam) : ''}${!alleenMijn && vrienden.length ? knop('nieuw', '+ Groep') : ''}</div>`;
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
const zetVrienden = lijst => { G.groepen = lijst; delete G.groep; };
async function zetGroep(id, naam, ik, extra = []) {
  const tekst = tekstVan(mijnDeel());
  await schrijfOnline([...extra, lidSchrijf(id, ik, tekst)]);
  G.naam ||= ik;
  if (id === ALGEMEEN.id) G.algemeen = true; else zetVrienden([...mijnVrienden().filter(g => g.id !== id), { id, naam }]);
  groepKeuze = id === ALGEMEEN.id ? 'algemeen' : id;
  groepVeld = { code: '', naam: '', ik: null };
  delete groepStanden[id];
  A.gedeeld = { ...Object(A.gedeeld), [id]: hash(id + ik + tekst) };
  await bewaarAccount();
  accountNu();
  haalGroep();
}
async function verlaatGroep({ id }) {
  let alleen = false;
  if (id !== ALGEMEEN.id) {
    const leden = (await db(`/groepen/${id}/leden?pageSize=2&mask.fieldPaths=naam`)).documents || [], groep = await db(`/groepen/${id}`).catch(e => { if (e.code !== 'NOT_FOUND') throw e; });
    alleen = leden.every(d => docId(d) === A.uid) && groep?.fields.eigenaar.stringValue === A.uid;
  }
  await schrijfOnline([{ delete: `${DOCS}/groepen/${id}/leden/${A.uid}` }, ...(alleen ? [{ delete: `${DOCS}/groepen/${id}` }] : [])]);
  if (id === ALGEMEEN.id) delete G.algemeen; else zetVrienden(mijnVrienden().filter(g => g.id !== id));
  if (A.gedeeld) delete A.gedeeld[id];
  delete groepStanden[id];
  opslag.schrijfLos('groep', groepStanden).catch(() => {});
  await bewaarAccount();
}

Object.assign(DOE, {
  gOpen() { trainMenu = 'groep'; if (!groepNu()) groepKeuze = null; haalGroep(); },
  gDicht() { trainMenu = null; },
  vOpen() { scherm.groep = true; groepFout = false; haalGroep(); },
  vGroep() { scherm.groep = false; groepKeuze = 'nieuw'; tab = 'groep'; },
  vNeem(b) {
    for (const l of vriendenMetSchemas()) for (const s of l.schemas) if (vanWie(l, s) === b.dataset.w) toast(`${neemVanVriend(l, s)} staat bij je schema's`);
  },
  vPrive() { const s = huidig(); if (s.prive) delete s.prive; else s.prive = true; },
  gKies(b) { groepKeuze = b.dataset.w; groepMelding = ''; groepFout = false; groepOefening = groepLid = null; groepPr = null; haalGroep(); },
  gAlgemeen() {
    groepKlus(async () => { await zetGroep(ALGEMEEN.id, ALGEMEEN.naam, pakNaam()); toast('Je doet mee met iedereen'); });
    return false;
  },
  gWeken(b) { groepWeken = +b.dataset.w; },
  gMaat(b) { groepMaat = b.dataset.w; },
  gLid(b) { groepLid = groepLid === b.dataset.w ? null : b.dataset.w; },
  gRecord() { groepRecord = true; groepEen = false; groepPr = null; },
  gLaatst() { groepRecord = false; groepEen = false; groepPr = null; },
  gEen() { groepEen = true; },
  gPrOpen() { const o = gekozenGroepsOefening(), eigen = o && G.oefeningen[mijnIdBij(o)]?.pr; groepPr = eigen ? getal(eigen.kg) : ''; prFout = ''; },
  gPrDicht() { groepPr = null; prFout = ''; },
  gPrBewaar() {
    const o = gekozenGroepsOefening(), kg = Math.round(leesGetal((groepPr ?? '').trim()) * 100) / 100;
    if (!o) return;
    if (!(kg > 0) || !/^\d+([.,]\d+)?$/.test((groepPr ?? '').trim())) { prFout = 'Vul een gewicht in kilo in, bijvoorbeeld 100 of 82,5.'; return; }
    const id = mijnIdBij(o) || (!zoekOefening(o.naam) && VAST.has(o.id) ? neemOefening(o.id) : pakOefening(o.naam.trim().slice(0, 40)));
    G.oefeningen[id].pr = { kg, datum: dagSleutel(new Date()) };
    groepOefening = id;   // Jij staat vooraan in de groep, dus de oefening staat nu onder jouw eigen code in de lijst.
    groepPr = null; prFout = ''; toast('Je PR staat op het bord');
  },
  gPrWeg() { const o = gekozenGroepsOefening(), id = o && mijnIdBij(o); if (id) delete G.oefeningen[id].pr; groepPr = null; prFout = ''; },
  gWord() {
    groepKlus(async () => {
      const ik = pakNaam(), code = groepVeld.code.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (code.length !== 8) throw new AccountFout('Een code heeft 8 tekens, bijvoorbeeld ABCD-2345.');
      if (mijnVrienden().some(g => g.id === code)) throw new AccountFout('Je zit al in deze groep.');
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
    const weg = groepNu();
    groepKlus(async () => { await verlaatGroep(weg); groepKeuze = null; haalGroep(); accountNu(); toast('Je hebt de groep verlaten'); });
    return false;
  },
  gDeel() {
    const g = groepNu(), text = `Train mee in mijn groep ${g.naam} op TrainClub. Open ${location.origin + location.pathname} en zet de app op je beginscherm. Maak daar een account en vul bij Groep deze code in: ${toonCode(g.id)}`;
    if (navigator.share) navigator.share({ text }).catch(() => {});
    else navigator.clipboard.writeText(text).then(() => toast('Uitnodiging gekopieerd'), () => toast('Kopiëren is niet gelukt'));
    return false;
  }
});
document.addEventListener('input', e => {
  const veld = { gik: 'ik', gcode: 'code', gnaam: 'naam' }[e.target.id];
  if (veld) groepVeld[veld] = e.target.value;
  if (e.target.id === 'gpr') groepPr = e.target.value;
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && trainMenu === 'groep') { trainMenu = null; teken(); } });
document.addEventListener('change', e => { if (e.target.id === 'goefening') { groepOefening = e.target.value; groepPr = null; e.target.blur(); teken(); } });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'gpr') { e.preventDefault(); e.target.blur(); DOE.gPrBewaar(); bewaarGegevens(); teken(); } });
