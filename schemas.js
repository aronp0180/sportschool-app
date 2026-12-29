// Scherm "Schema's": trainingen maken en aanpassen.
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const getal = n => String(Math.round(n * 100) / 100).replace('.', ',');
const leesGetal = t => { const n = parseFloat(String(t).replace(',', '.')); return n >= 0 && n < 1000 ? n : undefined; };
const nieuwId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const grens = (n, min, max) => Math.min(max, Math.max(min, n));
const hoofdletter = t => t.charAt(0).toUpperCase() + t.slice(1);

// Een vaste oefening komt pas in je gegevens als je hem kiest. De eerste 26 zitten er vanaf het begin in.
// Hoeveel kilo er per tik bij komt staat in gewichten.js. Stap is de oude vaste stap en blijft staan voor oudere gegevens. Eigen = oefening met je eigen gewicht.
const VAST = new Map(OEFENINGEN.map(o => [o.id, o]));
function neemOefening(id) {
  const { naam, groep, stap, eigen } = VAST.get(id) || {};
  if (naam) G.oefeningen[id] ??= { naam, groep, stap, eigen };
  return id;
}

function nieuweGegevens() {
  const g = { versie: 1, oefeningen: {}, schemas: [], trainingen: [], gewicht: [] };
  for (let i = 0; i < 26; i++) {
    const { naam, groep, stap, eigen } = VAST.get('b' + i);
    g.oefeningen['b' + i] = { naam, groep, stap, eigen };
  }
  return g;
}

let G = nieuweGegevens();
let scherm = { open: null, kiezen: false, zoek: '', zeker: false };
// Schema's verwijderen in het overzicht. veegOpen is het schema waarvan de knop Verwijder in beeld is geveegd.
// opruimen is de stand waarin elke rij een knop Verwijder heeft, voor wie niet veegt.
let veegOpen = null, veeg = null, veegTik = 0, opruimen = false, zekerSchema = null;
const VEEG_BREED = 148;

let wachtrij = Promise.resolve();
function bewaarGegevens() {
  // Lukte het lezen niet, overschrijf dan nooit wat er al staat.
  if (opslagFout) { toast('Opslaan is niet gelukt'); return Promise.resolve(false); }
  const kopie = JSON.parse(JSON.stringify(G));
  wachtrij = wachtrij.then(() => opslag.schrijf('gegevens', kopie)).then(() => { accountStraks(); return true; }, () => {
    // Lukt bewaren op de telefoon niet, dan gaat het wel alvast naar je account.
    if (!opslag.oud) { toast('Opslaan is niet gelukt'); accountStraks(); }
    return false;
  });
  return wachtrij;
}

// Vergelijkt namen zonder op accenten, hoofdletters, streepjes of spaties te letten.
const kaal = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const zelfdeNaam = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase() || (!!kaal(a) && kaal(a) === kaal(b));
// Je eigen oefeningen gaan voor, daarna de vaste die je nog niet hebt.
function zoekOefening(naam) {
  return Object.keys(G.oefeningen).find(id => zelfdeNaam(G.oefeningen[id].naam, naam))
    || OEFENINGEN.find(o => !G.oefeningen[o.id] && zelfdeNaam(o.naam, naam))?.id;
}
function maakOefening(naam) {
  const id = nieuwId();
  G.oefeningen[id] = { naam, groep: 'Eigen', stap: 2.5, eigen: /pull-?\s?ups?|chin-?\s?ups?|push-?\s?ups?|optrek|opdruk|\bdips?\b/i.test(naam) };
  return id;
}

const pakOefening = naam => { const id = zoekOefening(naam); return id ? neemOefening(id) : maakOefening(naam); };

// Herhalingen 0 betekent: zoveel als je kunt.
const reps = n => n || 'max';

// De manieren om aan een schema te komen: [actie, titel, uitleg]. Ze staan in het blad onder "Nieuw schema", en los op het scherm zolang je nog geen schema hebt.
const nieuwOpties = () => [
  ...(chatAan ? [['cOpen', 'Maak met AI', 'Vertel wat je wilt trainen']] : []),
  ['stOpen', "Standaard schema's", 'Full body, push/pull of split'],
  ...(accountsAan && A.uid ? [['vOpen', 'Uit je groep', 'Neem een schema van een ander']] : []),
  ['nieuw', 'Zelf maken', 'Begin leeg en kies je oefeningen']
];
const nieuwKeuzes = () => `<div class="opties">${nieuwOpties().map(([doe, titel, uitleg]) => `<button class="optie" data-doe="${doe}"><span><b>${titel}</b><small>${uitleg}</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`).join('')}</div>`;
const nieuwBlad = () => `<button class="naast donker" data-doe="sNieuwDicht" aria-label="Sluiten"></button><section class="blad" role="dialog" aria-modal="true" aria-labelledby="nieuwkop">
  <div class="rij"><h2 id="nieuwkop">Nieuw schema</h2><button class="link" data-doe="sNieuwDicht">Sluiten</button></div>${nieuwKeuzes()}</section>`;

function schemaScherm() {
  if (scherm.chat) return chatScherm();
  const s = G.schemas.find(x => x.id === scherm.open);
  if (s) return scherm.kiezen ? kiesScherm(s) : bewerkScherm(s);
  if (scherm.standaard) return standaardScherm();
  if (scherm.groep) return vriendenSchemas();
  return `<div class="top"><h1>Schema's</h1></div><div class="pad">
    ${G.schemas.length ? '<button class="go" id="nieuwknop" data-doe="sNieuw" aria-haspopup="dialog">Nieuw schema</button>' : `<p class="mut">Je hebt nog geen schema. Hoe wil je beginnen?</p>${nieuwKeuzes()}`}
    ${G.schemas.length ? `<div class="rij kop"><h2>Mijn schema's</h2><button class="link" data-doe="sOpruimen">${opruimen ? 'Klaar' : 'Verwijderen'}</button></div>` : ''}
    ${G.schemas.map(x => { const open = veegOpen === x.id, wat = x => x.items.map(i => esc(G.oefeningen[i.oefening].naam)).join(', ') || 'Nog geen oefeningen'; return `<div class="veeg${open ? ' open' : ''}" data-veeg="${esc(x.id)}"><button class="veegweg" data-doe="sVeegWeg" data-w="${esc(x.id)}" ${open ? '' : 'tabindex="-1" aria-hidden="true"'}>Verwijder</button>
      ${opruimen ? `<div class="item rij"><div><b class="lid">${esc(x.naam)}</b><p class="mut">${wat(x)}</p></div><button class="alt klein rood" data-doe="sWeg" data-w="${esc(x.id)}" aria-label="${esc(x.naam)} verwijderen">${zekerSchema === x.id ? 'Zeker?' : 'Verwijder'}</button></div>`
        : `<button class="item rij schemarij" data-doe="open" data-w="${esc(x.id)}" aria-label="${esc(x.naam)} aanpassen"><span><b class="lid">${esc(x.naam)}</b><span class="mut">${wat(x)}</span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>`}</div>`; }).join('')}
    ${G.schemas.length && !opruimen ? '<p class="mut klein13">Tik op een schema om het aan te passen. Veeg naar links om het te verwijderen.</p>' : ''}</div>${scherm.nieuw && G.schemas.length ? nieuwBlad() : ''}`;
}

// Zet de knop Verwijder van één schema in beeld, of van geen enkel. Zonder het scherm opnieuw te tekenen, zodat het schuiven soepel blijft.
function zetVeeg(id) {
  veegOpen = id;
  for (const rij of document.querySelectorAll('.veeg')) {
    const open = rij.dataset.veeg === id, knop = rij.querySelector('.veegweg');
    rij.classList.toggle('open', open);
    if (open) { knop.removeAttribute('tabindex'); knop.removeAttribute('aria-hidden'); } else { knop.tabIndex = -1; knop.setAttribute('aria-hidden', 'true'); }
  }
}
// Haalt een schema weg. Het is meteen bewaard. De rij klapt eerst dicht, daarna tekent de app het scherm opnieuw.
// Je trainingen met dit schema blijven in je geschiedenis staan.
function haalSchemaWeg(id) {
  const rij = [...document.querySelectorAll('.veeg')].find(r => r.dataset.veeg === id);
  G.schemas = G.schemas.filter(x => x.id !== id);
  veegOpen = null; zekerSchema = null;
  if (!G.schemas.length) opruimen = false;
  bewaarGegevens();
  toast('Schema verwijderd');
  if (!rij || matchMedia('(prefers-reduced-motion: reduce)').matches) return teken();
  rij.style.height = rij.offsetHeight + 'px';
  void rij.offsetHeight;   // De browser legt de hoogte vast, zodat het dichtklappen te zien is.
  rij.classList.add('dicht');
  rij.style.height = '0';
  setTimeout(() => { if (!document.activeElement?.matches('input,textarea,select')) teken(); }, 220);
}

// Het vinkje om een schema niet te delen, bij Aanpassen. Zonder groep is er niets te delen.
const deelMet = () => { const n = mijnVrienden().length; return [...(n ? [n === 1 ? esc(mijnVrienden()[0].naam) : n + ' groepen'] : []), ...(G.algemeen ? [ALGEMEEN.naam] : [])].join(' en '); };
const priveVink = s => A.uid && mijnGroepen().length ? `<button class="rij deelknop" role="checkbox" aria-checked="${!!s.prive}" data-doe="vPrive"><span>Schema privé houden<small class="mut">${s.prive ? 'Alleen jij ziet dit schema.' : `Nu zichtbaar voor ${deelMet()}, zonder je gewichten.`}</small></span><svg class="vink" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>` : '';

function bewerkScherm(s) {
  const teller = (i, veld, w, naam) => `<span class="teller"><button data-doe="tel" data-w="${i}" data-v="${veld}" data-d="-1" aria-label="Minder ${naam}">−</button><b>${w}</b><button data-doe="tel" data-w="${i}" data-v="${veld}" data-d="1" aria-label="Meer ${naam}">+</button></span>`;
  return `<div class="top"><div class="rij"><span class="mut">Training</span><button class="link" data-doe="terug">Klaar</button></div><h1 id="titel">${esc(s.naam)}</h1></div><div class="pad">
    <label class="mut">Naam van de training<input class="veld" id="naam" value="${esc(s.naam)}" maxlength="30" autocomplete="off"></label>
    ${s.items.map((it, i) => { const o = G.oefeningen[it.oefening]; return `<div class="item oefrij"><div class="rij">${uPlaat(it.oefening)}<input class="veld naam" data-naam="${i}" aria-label="Naam van oefening ${i + 1}" value="${esc(o.naam)}" maxlength="40" autocomplete="off">
      <span class="teller"><button class="greep" data-doe="greep" data-w="${i}" ${s.items.length > 1 ? '' : 'disabled'} aria-label="${esc(o.naam)} verslepen, of verplaats met de pijltjestoetsen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8h12M6 12h12M6 16h12"/></svg></button><button data-doe="weg" data-w="${i}" aria-label="${esc(o.naam)} verwijderen">×</button></span></div>
      <div class="drie"><div>${teller(i, 'sets', it.sets, 'sets')}<small>sets</small></div><div>${teller(i, 'reps', reps(it.reps), 'herhalingen')}<small>herhalingen</small></div>
      <label><input class="veld kg" data-kg="${i}" inputmode="decimal" autocomplete="off" placeholder="–" value="${it.kg === undefined ? '' : getal(it.kg)}"><small>${o.eigen ? 'extra kg' : 'start kg'}</small></label></div></div>`; }).join('')}
    <button class="go" data-doe="kies">Oefening toevoegen</button>
    ${priveVink(s)}
    <button class="alt" data-doe="verwijder">${scherm.zeker ? 'Zeker weten? Tik nog een keer' : 'Training verwijderen'}</button></div>`;
}

// Bij zoeken maakt het ook niet uit of je iets aan elkaar schrijft of een s achter een woord zet.
const metAaneen = t => kaal(t) + ' ' + t.split(',').map(x => kaal(x).replaceAll(' ', '')).join(' ');
const zoekwoorden = t => kaal(t).split(' ').filter(Boolean).map(w => w.length > 3 ? w.replace(/s$/, '') : w);

// Alles wat je kunt kiezen: eerst wat je al gebruikt, dan de rest per spiergroep.
function keuzes(s) {
  const gebruikt = new Set([...G.schemas.flatMap(x => x.items), ...G.trainingen.flatMap(t => t.oefeningen)].map(x => x.oefening));
  const namen = new Set(Object.values(G.oefeningen).map(o => kaal(o.naam)));
  const vast = OEFENINGEN.filter(o => G.oefeningen[o.id] || !namen.has(kaal(o.naam))).map(o => ({ ...o, ...G.oefeningen[o.id] }));
  const zelf = Object.entries(G.oefeningen).filter(([id]) => !VAST.has(id)).map(([id, o]) => ({ id, zoek: '', ...o }));
  const alle = [...zelf, ...vast].filter(o => !s.items.some(i => i.oefening === o.id));
  return [...alle.filter(o => gebruikt.has(o.id)).map(o => ({ ...o, kop: 'Gebruik je al' })), ...alle.filter(o => !gebruikt.has(o.id)).map(o => ({ ...o, kop: o.groep }))];
}
function kiesLijst(s, voeg = 'voegtoe', eigen = 'eigen') {
  const q = scherm.zoek.trim(), woorden = zoekwoorden(q), alle = keuzes(s);
  const raak = tekst => { const t = metAaneen(tekst); return woorden.every(w => t.includes(w)); };
  // Bij zoeken staat een treffer in de naam boven een treffer in de extra zoekwoorden.
  const inNaam = alle.filter(o => raak(o.naam)), elders = woorden.length ? alle.filter(o => !inNaam.includes(o) && raak(`${o.naam},${o.groep},${o.zoek}`)) : [];
  return [...inNaam, ...elders].map((o, i, L) => `${!woorden.length && o.kop !== L[i - 1]?.kop ? `<h2 class="kop">${esc(o.kop)}</h2>` : ''}<div class="item kr">${uPlaat(o.id)}<button class="rij keuze" data-doe="${voeg}" data-w="${esc(o.id)}"><span>${esc(o.naam)}</span><span class="mut">${esc(o.groep)}</span></button></div>`).join('')
    + (q && !zoekOefening(q) ? `<button class="go onder" data-doe="${eigen}">Voeg "${esc(scherm.zoek.trim())}" toe</button>` : '');
}
function kiesScherm(s) {
  return `<div class="top"><div class="rij"><span class="mut">${esc(s.naam)}</span><button class="link" data-doe="kiesterug">Terug</button></div><h1>Oefening kiezen</h1></div>
    <div class="pad"><input class="veld" id="zoek" aria-label="Zoek een oefening" placeholder="Zoek of typ een nieuwe naam" value="${esc(scherm.zoek)}" autocomplete="off"><div id="lijst">${kiesLijst(s)}</div></div>`;
}

// Zet een goedgekeurd voorstel in je schema's. Een training met dezelfde naam wordt vervangen.
function neemSchemas(voorstel) {
  for (const t of voorstel) {
    const items = t.items.map(i => ({ oefening: i.id ? neemOefening(i.id) : pakOefening(i.naam), sets: i.sets, reps: i.reps, ...(i.kg === undefined ? {} : { kg: i.kg }) }));
    const oud = G.schemas.find(x => x.naam.toLowerCase() === t.naam.toLowerCase());
    if (oud) oud.items = items; else G.schemas.push({ id: nieuwId(), naam: t.naam, items });
  }
}

const huidig = () => G.schemas.find(x => x.id === scherm.open);
const DOE = {
  open(b) { scherm.open = b.dataset.w; scherm.zeker = false; },
  sNieuw() { scherm.nieuw = true; },
  sNieuwDicht() {},
  terug() { scherm.open = null; scherm.chat = false; scherm.groep = false; scherm.standaard = false; scherm.zeker = false; },
  nieuw() { const id = nieuwId(); G.schemas.push({ id, naam: 'Nieuwe training', items: [] }); scherm.open = id; scherm.zeker = false; },
  kies() { scherm.kiezen = true; scherm.zoek = ''; },
  kiesterug() { scherm.kiezen = false; },
  voegtoe(b) { huidig().items.push({ oefening: neemOefening(b.dataset.w), sets: 3, reps: 10 }); scherm.kiezen = false; },
  eigen() { huidig().items.push({ oefening: maakOefening(hoofdletter(scherm.zoek.trim()).slice(0, 40)), sets: 3, reps: 10 }); scherm.kiezen = false; },
  tel(b) { const it = huidig().items[b.dataset.w], v = b.dataset.v; it[v] = grens(it[v] + +b.dataset.d, v === 'sets' ? 1 : 0, v === 'sets' ? 10 : 50); },
  greep() { toast('Houd vast en sleep omhoog of omlaag'); return false; },
  weg(b) { huidig().items.splice(b.dataset.w, 1); },
  verwijder() { if (!scherm.zeker) { scherm.zeker = true; return; } G.schemas = G.schemas.filter(x => x.id !== scherm.open); scherm.open = null; scherm.zeker = false; },
  sOpruimen() { opruimen = !opruimen; },
  sVeegWeg(b) { haalSchemaWeg(b.dataset.w); return false; },
  sWeg(b) { if (zekerSchema !== b.dataset.w) { zekerSchema = b.dataset.w; return; } haalSchemaWeg(b.dataset.w); return false; }
};

document.addEventListener('keydown', e => { if (e.key === 'Escape' && scherm.nieuw) { scherm.nieuw = false; teken(); } });

// Vegen: sleep een schema naar links en de knop Verwijder schuift van rechts in beeld. Omhoog en omlaag blijft gewoon scrollen.
// Zet een rij na het slepen weer vast: open of dicht.
function veegVast(v, open) {
  v.rij.classList.remove('sleept');
  v.knop.style.transform = '';
  zetVeeg(open ? v.id : null);
}
document.addEventListener('pointerdown', e => {
  if (!e.isPrimary) return;                          // Een tweede vinger doet niet mee.
  veegTik = 0;                                       // Een nieuwe aanraking: de tik die nu volgt telt gewoon.
  if (veeg?.sleept) veegVast(veeg, veeg.van);        // Een veeg die nooit is afgemaakt.
  veeg = null;
  const rij = e.target.closest?.('.veeg');
  if (veegOpen && rij?.dataset.veeg !== veegOpen) zetVeeg(null);   // Een tik ergens anders schuift de rij weer dicht.
  if (!rij || opruimen || (e.pointerType === 'mouse' && e.button)) return;
  veeg = { rij, knop: rij.querySelector('.veegweg'), opKnop: !!e.target.closest('.veegweg'), id: rij.dataset.veeg, pointer: e.pointerId, x: e.clientX, y: e.clientY, van: veegOpen === rij.dataset.veeg ? -VEEG_BREED : 0, nu: 0, sleept: false };
});
document.addEventListener('pointermove', e => {
  if (!veeg || e.pointerId !== veeg.pointer) return;
  if (e.pointerType === 'mouse' && !(e.buttons & 1)) return veegKlaar(e);   // De muisknop is buiten het venster losgelaten.
  const dx = e.clientX - veeg.x, dy = e.clientY - veeg.y;
  if (!veeg.sleept) {
    if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { veeg = null; return; }   // Je scrolt.
    if (Math.abs(dx) < 10) return;
    veeg.sleept = true;
    veeg.rij.classList.add('sleept');
  }
  veeg.nu = grens(veeg.van + dx, -VEEG_BREED, 0);
  veeg.knop.style.transform = `translateX(${VEEG_BREED + veeg.nu}px)`;
});
function veegKlaar(e) {
  if (!veeg || e.pointerId !== veeg.pointer) return;
  const v = veeg, los = e.type === 'pointerup';
  veeg = null;
  // Een gewone tik op de open rij schuift hem dicht en drukt verder niets in. Een tik op de rode knop zelf telt wel gewoon.
  if (!v.sleept) { if (los && veegOpen === v.id && !v.opKnop) { zetVeeg(null); veegTik = Date.now(); } return; }
  // Breekt de telefoon het vegen af, dan blijft de rij zoals hij was.
  veegVast(v, los ? v.nu < -VEEG_BREED / 2 : v.van);
  veegTik = Date.now();
}
document.addEventListener('pointerup', veegKlaar);
document.addEventListener('pointercancel', veegKlaar);
// Chrome rolt na het vegen in gedachten nog even door en slikt dan de eerstvolgende tik in, juist de tik op Verwijder.
// Handelt de app de beweging naar opzij zelf af, dan gebeurt dat niet. Omhoog en omlaag blijft van de browser.
function veegBeweging(e) {
  if (!veeg || !e.cancelable) return;
  const t = e.touches[0];
  if (veeg.sleept || Math.abs(t.clientX - veeg.x) > Math.abs(t.clientY - veeg.y)) e.preventDefault();
}
// Alleen de rijen zelf en de sleepknopjes luisteren zo mee, na elke keer tekenen. Dan blijft scrollen in de rest van de app zo vlot als het was.
function koppelVeeg() {
  for (const rij of document.querySelectorAll('.veeg')) rij.addEventListener('touchmove', veegBeweging, { passive: false });
  for (const greep of document.querySelectorAll('.greep')) greep.addEventListener('touchmove', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
}
// De tik die de browser meteen na het vegen nog meldt, mag geen knop indrukken.
document.addEventListener('click', e => { if (Date.now() - veegTik < 400) { veegTik = 0; e.stopPropagation(); e.preventDefault(); } }, true);

// Oefeningen op volgorde slepen, met het knopje met de drie streepjes. Alleen dat knopje sleept, dus scrollen gaat overal elders gewoon door.
let sleep = null;
const RAND = 80;   // Zo dicht bij de rand van het scherm schuift de lijst vanzelf mee, in pixels.

function verplaats(van, naar) { const L = huidig().items; L.splice(naar, 0, L.splice(van, 1)[0]); }

function sleepBegin() {
  document.activeElement?.blur();   // Het toetsenbord gaat dicht. Wat je typte is al bewaard.
  const main = $('#main'), boven = main.getBoundingClientRect().top;
  sleep.main = main;
  sleep.rijen = [...document.querySelectorAll('.oefrij')];
  // De plek van elke rij in de lijst, los van hoe ver je bent gescrold.
  sleep.vak = sleep.rijen.map(r => { const b = r.getBoundingClientRect(); return { top: b.top - boven + main.scrollTop, hoog: b.height }; });
  sleep.stap = sleep.vak[sleep.van].hoog + sleep.vak[1].top - sleep.vak[0].top - sleep.vak[0].hoog;   // De rij met de ruimte ertussen.
  sleep.scroll = main.scrollTop;
  sleep.bezig = true;
  sleep.rijen[sleep.van].classList.add('sleept');
  main.classList.add('ordent');
  sleep.beeld = requestAnimationFrame(sleepBeeld);
}
// Zet de rij onder je vinger en laat de andere rijen plaatsmaken.
function sleepZet() {
  const { vak, van, rijen, main } = sleep, ik = vak[van], laatste = vak[vak.length - 1];
  const wil = sleep.y - sleep.y0 + main.scrollTop - sleep.scroll;
  sleep.dy = grens(wil, vak[0].top - ik.top, laatste.top + laatste.hoog - ik.top - ik.hoog);
  const top = ik.top + sleep.dy, onder = top + ik.hoog;
  sleep.naar = van;
  rijen.forEach((r, i) => {
    if (i === van) { r.style.transform = `translateY(${sleep.dy}px)`; return; }
    const midden = vak[i].top + vak[i].hoog / 2, plek = i < van && top < midden ? 1 : i > van && onder > midden ? -1 : 0;
    sleep.naar -= plek;
    r.style.transform = plek ? `translateY(${plek * sleep.stap}px)` : '';
  });
  return wil - sleep.dy;   // Hoe ver je vinger voorbij het begin of het eind van de lijst is.
}
// Bij de rand van het scherm schuift de lijst mee, sneller naarmate je dichter bij de rand komt.
function sleepBeeld() {
  if (!sleep?.bezig) return;
  const b = sleep.main.getBoundingClientRect(), over = sleepZet();
  const omhoog = grens(b.top + RAND - sleep.y, 0, RAND), omlaag = grens(sleep.y - b.bottom + RAND, 0, RAND);
  if (omhoog && over >= 0) sleep.main.scrollTop -= Math.ceil(omhoog / 6);
  else if (omlaag && over <= 0) sleep.main.scrollTop += Math.ceil(omlaag / 6);
  sleep.beeld = requestAnimationFrame(sleepBeeld);
}
document.addEventListener('pointerdown', e => {
  if (!e.isPrimary || (e.pointerType === 'mouse' && e.button)) return;
  if (sleep) sleepLos(false);                        // Een sleep die nooit is afgemaakt.
  const greep = e.target.closest?.('.greep');
  if (!greep || greep.disabled) return;
  sleep = { van: +greep.dataset.w, pointer: e.pointerId, y0: e.clientY, y: e.clientY };
  greep.setPointerCapture(e.pointerId);
});
document.addEventListener('pointermove', e => {
  if (!sleep || e.pointerId !== sleep.pointer) return;
  sleep.y = e.clientY;
  if (!sleep.bezig && Math.abs(sleep.y - sleep.y0) > 5) sleepBegin();
});
// Loslaten: bewaar de nieuwe volgorde en laat de rij naar zijn plek glijden. Breekt de telefoon het slepen af, dan blijft alles zoals het was.
function sleepLos(goed) {
  const s = sleep;
  if (!s.bezig) { sleep = null; return; }
  cancelAnimationFrame(s.beeld);
  sleepZet();
  sleep = null;
  veegTik = Date.now();                              // De tik na het slepen telt niet.
  s.main.classList.remove('ordent');
  // Is het scherm intussen opnieuw getekend, dan kloppen de rijen niet meer.
  if (!s.rijen[s.van].isConnected) return;
  const naar = goed ? s.naar : s.van, zag = s.rijen[s.van].getBoundingClientRect().top;
  if (naar !== s.van) { verplaats(s.van, naar); bewaarGegevens(); }
  teken();
  const rij = document.querySelectorAll('.oefrij')[naar];
  if (!rij || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  rij.animate([{ transform: `translateY(${zag - rij.getBoundingClientRect().top}px)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
}
document.addEventListener('pointerup', e => { if (sleep && e.pointerId === sleep.pointer) { sleep.y = e.clientY; sleepLos(true); } });
document.addEventListener('pointercancel', e => { if (sleep && e.pointerId === sleep.pointer) sleepLos(false); });
// Zonder slepen: met de pijltjestoetsen als het knopje gekozen is.
document.addEventListener('keydown', e => {
  const greep = e.target.closest?.('.greep'), d = { ArrowUp: -1, ArrowDown: 1 }[e.key];
  if (!greep || !d || sleep) return;
  e.preventDefault();
  const van = +greep.dataset.w, naar = van + d;
  if (naar < 0 || naar >= huidig().items.length) return;
  verplaats(van, naar);
  bewaarGegevens();
  teken();
  document.querySelectorAll('.greep')[naar].focus();
});

// Bewaart wat je typt meteen, zonder het scherm opnieuw te tekenen.
function schemaInvoer(e) {
  const t = e.target;
  if (t.id === 'zoek') { scherm.zoek = t.value; $('#lijst').innerHTML = chat.inlaad?.kies ? kiesOverzetLijst() : tab === 'trainen' ? kiesTrainLijst() : kiesLijst(huidig()); return; }
  if (t.id === 'naam') { huidig().naam = t.value.trim() || 'Naamloos'; $('#titel').textContent = huidig().naam; }
  else if (t.dataset.naam) G.oefeningen[huidig().items[t.dataset.naam].oefening].naam = t.value.trim() || 'Naamloos';
  else if (t.dataset.kg) { const it = huidig().items[t.dataset.kg], n = leesGetal(t.value); if (n === undefined) delete it.kg; else it.kg = n; }
  else return;
  bewaarGegevens();
}
