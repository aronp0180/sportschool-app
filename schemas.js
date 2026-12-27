// Scherm "Schema's": trainingen maken, inspreken en aanpassen.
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
let scherm = { open: null, kiezen: false, zoek: '', vertel: false, tekst: '', voorstel: null, fout: '', zeker: false };

let wachtrij = Promise.resolve();
function bewaarGegevens() {
  // Lukte het lezen niet, overschrijf dan nooit wat er al staat.
  if (opslagFout) { toast('Opslaan is niet gelukt'); return Promise.resolve(false); }
  const kopie = JSON.parse(JSON.stringify(G));
  wachtrij = wachtrij.then(() => opslag.schrijf('gegevens', kopie)).then(() => { onlineStraks(); accountStraks(); return true; }, () => { toast('Opslaan is niet gelukt'); return false; });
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
const WOORDEN = { een: 1, 'één': 1, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8, negen: 9, tien: 10, twaalf: 12, vijftien: 15, twintig: 20 };
function maakLeesbaar(t) {
  const w = Object.keys(WOORDEN).join('|');
  return t
    .replace(new RegExp(`(^|\\s)(${w})(?=\\s+(?:keer|maal|sets?)(?:\\s|$))`, 'gi'), (_, v, x) => v + WOORDEN[x.toLowerCase()])
    .replace(new RegExp(`(keer|maal|sets? van)\\s+(${w})(?![a-zà-ÿ])`, 'gi'), (_, v, x) => v + ' ' + WOORDEN[x.toLowerCase()])
    // "side raise, 9 kilo, 3 keer 12" wordt "side raise 3 keer 12 met 9 kilo"
    .replace(/([a-zà-ÿ]),?\s*(?:met\s+)?(\d+(?:[.,]\d+)?)\s*(?:kg|kilo),?\s*(\d+\s*(?:x|×|keer|maal|sets?(?:\s+van)?)\s*(?:\d+|max[a-z]*))/gi, '$1 $3 met $2 kilo');
}

// Herkent zinnen als "Borst: bankdrukken 4 keer 8 met 80 kilo, dips 3 x 10".
function herken(tekst) {
  const blokken = maakLeesbaar(tekst).split(/(?=\bdag\s*(?:\d|een|één|twee|drie|vier|vijf)\b)|\n\s*\n|\n(?=[^:\n,]{2,40}:)/i);
  const zin = /([a-zà-ÿ][^,.;:\n\d]*?)\s*(\d+)\s*(?:x|×|keer|maal|sets?(?:\s+van)?)\s*(\d+|max[a-z]*)(?:\s*(?:herhalingen|reps))?(?:\s*(?:met|op)?\s*(\d+(?:[.,]\d+)?)\s*(?:kg|kilo))?/gi;
  return blokken.map(blok => {
    const kop = blok.match(/^\s*(?:dag\s*\S+\s*)?([^:,]*)[:,]/i);
    const heeftKop = kop && !/\d\s*(x|×|keer|maal|sets?)/i.test(kop[1]);
    const rest = heeftKop ? blok.slice(kop[0].length) : blok;
    const items = [...rest.matchAll(zin)].slice(0, 20).map(m => ({
      naam: hoofdletter(m[1].replace(/^(?:(?:en|dan|daarna|plus)\s+)+/i, '').trim()).slice(0, 40),
      sets: grens(+m[2], 1, 10), reps: /^m/i.test(m[3]) ? 0 : grens(+m[3], 1, 50), kg: m[4] ? leesGetal(m[4]) : undefined
    }));
    return { naam: hoofdletter((heeftKop && kop[1].trim()) || 'Nieuwe training').slice(0, 30), items };
  }).filter(t => t.items.length);
}

const OPDRACHT = 'Zet mijn trainingsschema om naar deze vorm, één training per regel, zonder verdere uitleg:\nNaam training: oefening 4 keer 8 met 80 kilo, oefening 3 keer 12 met 22,5 kilo\nLaat "met ... kilo" weg als ik geen gewicht noem. Schrijf "4 keer max" als ik zoveel mogelijk herhalingen doe. Houd mijn eigen namen voor de oefeningen aan. Mijn schema:\n';

function schemaScherm() {
  if (scherm.chat) return chatScherm();
  if (scherm.vertel) return vertelScherm();
  const s = G.schemas.find(x => x.id === scherm.open);
  if (s) return scherm.kiezen ? kiesScherm(s) : bewerkScherm(s);
  return `<div class="top"><h1>Mijn schema's</h1></div><div class="pad">
    ${G.schemas.map(x => `<div class="item rij"><div><h2>${esc(x.naam)}</h2><p class="mut">${x.items.map(i => esc(G.oefeningen[i.oefening].naam)).join(', ') || 'Nog geen oefeningen'}</p></div>
      <button class="alt klein" data-doe="open" data-w="${x.id}">Aanpassen</button></div>`).join('') || '<p class="mut">Je hebt nog geen trainingen. Spreek je schema in of maak zelf een training.</p>'}
    ${chatAan ? '<button class="go" data-doe="cOpen">Maak met AI</button>' : ''}
    <button class="${chatAan ? 'alt' : 'go'}" data-doe="vertel">Vertel je schema</button>
    <button class="alt" data-doe="nieuw">Zelf een training maken</button></div>`;
}

function vertelScherm() {
  const v = scherm.voorstel;
  return `<div class="top"><div class="rij"><span class="mut">Nieuw schema</span><button class="link" data-doe="terug">Terug</button></div><h1>${v ? 'Klopt dit zo?' : 'Vertel je schema'}</h1></div><div class="pad">
    ${v ? v.map(t => `<div class="item"><h2>${esc(t.naam)}</h2>${t.items.map(i => `<div class="rij regel"><span>${esc(i.naam)}</span><b>${i.sets} × ${reps(i.reps)}${i.kg ? ', ' + getal(i.kg) + ' kg' : ''}</b></div>`).join('')}</div>`).join('') + `
      <p class="mut">Een training met dezelfde naam wordt vervangen. De rest blijft staan.</p>
      <button class="go" data-doe="gebruik">Dit schema gebruiken</button><button class="alt" data-doe="tekst">Tekst aanpassen</button>`
    : `<p>Tik in het vak en druk op de microfoon van je toetsenbord. Zeg het zo: borst, bankdrukken 4 keer 8 met 80 kilo.</p>
      <textarea class="veld" id="tekst" rows="8" aria-label="Je schema" placeholder="Borst en triceps: bankdrukken 4 keer 8 met 80 kilo, dips 3 keer 10">${esc(scherm.tekst)}</textarea>
      ${scherm.fout ? `<p role="alert">${esc(scherm.fout)}</p>` : ''}
      <button class="go" data-doe="maak">Maak mijn schema</button>
      <button class="alt" data-doe="kopieer">Kopieer opdracht voor Claude</button>
      <p class="mut">Praat je liever vrijuit? Plak de opdracht in de Claude-app, vertel je schema en plak het antwoord hierboven.</p>`}</div>`;
}

function bewerkScherm(s) {
  const teller = (i, veld, w, naam) => `<span class="teller"><button data-doe="tel" data-w="${i}" data-v="${veld}" data-d="-1" aria-label="Minder ${naam}">−</button><b>${w}</b><button data-doe="tel" data-w="${i}" data-v="${veld}" data-d="1" aria-label="Meer ${naam}">+</button></span>`;
  return `<div class="top"><div class="rij"><span class="mut">Training</span><button class="link" data-doe="terug">Klaar</button></div><h1 id="titel">${esc(s.naam)}</h1></div><div class="pad">
    <label class="mut">Naam van de training<input class="veld" id="naam" value="${esc(s.naam)}" maxlength="30" autocomplete="off"></label>
    ${s.items.map((it, i) => { const o = G.oefeningen[it.oefening]; return `<div class="item"><div class="rij"><input class="veld naam" data-naam="${i}" aria-label="Naam van oefening ${i + 1}" value="${esc(o.naam)}" maxlength="40" autocomplete="off">
      <span class="teller"><button data-doe="omhoog" data-w="${i}" ${i ? '' : 'disabled'} aria-label="${esc(o.naam)} omhoog">↑</button><button data-doe="weg" data-w="${i}" aria-label="${esc(o.naam)} verwijderen">×</button></span></div>
      <div class="drie"><div>${teller(i, 'sets', it.sets, 'sets')}<small>sets</small></div><div>${teller(i, 'reps', reps(it.reps), 'herhalingen')}<small>herhalingen</small></div>
      <label><input class="veld kg" data-kg="${i}" inputmode="decimal" autocomplete="off" placeholder="–" value="${it.kg === undefined ? '' : getal(it.kg)}"><small>${o.eigen ? 'extra kg' : 'start kg'}</small></label></div></div>`; }).join('')}
    <button class="go" data-doe="kies">Oefening toevoegen</button>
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
  return [...inNaam, ...elders].map((o, i, L) => `${!woorden.length && o.kop !== L[i - 1]?.kop ? `<h2 class="kop">${esc(o.kop)}</h2>` : ''}<button class="item rij keuze" data-doe="${voeg}" data-w="${o.id}"><span>${esc(o.naam)}</span><span class="mut">${esc(o.groep)}</span></button>`).join('')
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
  terug() { scherm.open = null; scherm.vertel = false; scherm.chat = false; scherm.voorstel = null; scherm.zeker = false; },
  nieuw() { const id = nieuwId(); G.schemas.push({ id, naam: 'Nieuwe training', items: [] }); scherm.open = id; scherm.zeker = false; },
  vertel() { scherm.vertel = true; scherm.voorstel = null; scherm.fout = ''; },
  maak() {
    const v = herken(scherm.tekst);
    scherm.voorstel = v.length ? v : null;
    scherm.fout = v.length ? '' : 'Ik herken hier nog geen oefeningen in. Zeg het zo: bankdrukken 4 keer 8 met 80 kilo.';
  },
  tekst() { scherm.voorstel = null; },
  kopieer() { navigator.clipboard.writeText(OPDRACHT).then(() => toast('Gekopieerd. Plak het in de Claude-app'), () => toast('Kopiëren is niet gelukt')); return false; },
  gebruik() {
    neemSchemas(scherm.voorstel);
    scherm = { ...scherm, vertel: false, voorstel: null, tekst: '', open: null };
    toast('Je schema staat klaar');
  },
  kies() { scherm.kiezen = true; scherm.zoek = ''; },
  kiesterug() { scherm.kiezen = false; },
  voegtoe(b) { huidig().items.push({ oefening: neemOefening(b.dataset.w), sets: 3, reps: 10 }); scherm.kiezen = false; },
  eigen() { huidig().items.push({ oefening: maakOefening(hoofdletter(scherm.zoek.trim()).slice(0, 40)), sets: 3, reps: 10 }); scherm.kiezen = false; },
  tel(b) { const it = huidig().items[b.dataset.w], v = b.dataset.v; it[v] = grens(it[v] + +b.dataset.d, v === 'sets' ? 1 : 0, v === 'sets' ? 10 : 50); },
  omhoog(b) { const L = huidig().items, i = +b.dataset.w; L.splice(i - 1, 0, L.splice(i, 1)[0]); },
  weg(b) { huidig().items.splice(b.dataset.w, 1); },
  verwijder() { if (!scherm.zeker) { scherm.zeker = true; return; } G.schemas = G.schemas.filter(x => x.id !== scherm.open); scherm.open = null; scherm.zeker = false; }
};

// Bewaart wat je typt meteen, zonder het scherm opnieuw te tekenen.
function schemaInvoer(e) {
  const t = e.target;
  if (t.id === 'tekst') { scherm.tekst = t.value; scherm.fout = ''; $('[role=alert]')?.remove(); return; }
  if (t.id === 'zoek') { scherm.zoek = t.value; $('#lijst').innerHTML = tab === 'trainen' ? kiesTrainLijst() : kiesLijst(huidig()); return; }
  if (t.id === 'naam') { huidig().naam = t.value.trim() || 'Naamloos'; $('#titel').textContent = huidig().naam; }
  else if (t.dataset.naam) G.oefeningen[huidig().items[t.dataset.naam].oefening].naam = t.value.trim() || 'Naamloos';
  else if (t.dataset.kg) { const it = huidig().items[t.dataset.kg], n = leesGetal(t.value); if (n === undefined) delete it.kg; else it.kg = n; }
  else return;
  bewaarGegevens();
}
