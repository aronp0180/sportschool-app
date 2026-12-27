// Slaat je gegevens automatisch op in een privé-repository op GitHub.
// De telefoon blijft de hoofdplek. Zonder bereik wacht het opslaan tot er weer internet is.
// De sleutel staat alleen op dit apparaat en gaat nooit mee in de opgeslagen gegevens.
const PLEK = 'sportschool-gegevens', BESTAND = 'trainingslog.json', GITHUB = 'https://api.github.com';
const LINK_PLEK = `https://github.com/new?name=${PLEK}&visibility=private`;
const LINK_SLEUTEL = `https://github.com/settings/personal-access-tokens/new?name=${PLEK}&expires_in=none&contents=write`;

let online = {};                 // { sleutel, eigenaar, sha, laatst }
let onlineStand = 'uit';         // uit, bezig, goed, wacht, botsing of fout
let onlineFout = '', botsing = null, instellen = false, sleutelTekst = '', verbindt = false, zekerTerug = false, zekerHoud = false, zekerWis = false;
let onlineLoopt = false, onlineNogEens = false, onlineTimer;

class OnlineFout extends Error {}

function onlineTekst() {
  const { bezig, gewist, ...rest } = G;
  return JSON.stringify({ app: 'trainingslog', versie: 1, gegevens: rest }, null, 1);
}
// Dezelfde vingerafdruk die GitHub berekent. Zo is te zien of de online versie gelijk is.
async function vingerafdruk(tekst) {
  const inhoud = new TextEncoder().encode(tekst), kop = new TextEncoder().encode(`blob ${inhoud.length}\0`);
  const alles = new Uint8Array(kop.length + inhoud.length);
  alles.set(kop); alles.set(inhoud, kop.length);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-1', alles))].map(b => b.toString(16).padStart(2, '0')).join('');
}
function naarBase64(tekst) {
  let s = '';
  for (const b of new TextEncoder().encode(tekst)) s += String.fromCharCode(b);
  return btoa(s);
}

function vraag(pad, opties = {}, sleutel = online.sleutel) {
  return fetch(GITHUB + pad, {
    ...opties, cache: 'no-store', signal: AbortSignal.timeout(30000),
    headers: { Authorization: 'Bearer ' + sleutel, Accept: 'application/vnd.github+json', ...opties.headers }
  });
}
function legUit(r) {
  if (r.status === 401) return new OnlineFout('Je sleutel werkt niet meer. Maak een nieuwe.');
  if (r.status === 404) return new OnlineFout(`Je sleutel kan niet bij ${PLEK}. Kies die plek bij het maken van de sleutel.`);
  if (r.status === 403 && r.headers.get('x-ratelimit-remaining') !== '0') return new OnlineFout('Je sleutel mag niet opslaan. Zet Contents op Read and write.');
  return new Error('GitHub antwoordt met ' + r.status);
}
const bestandPad = () => `/repos/${online.eigenaar}/${PLEK}/contents/${BESTAND}`;

// Geeft de vingerafdruk van de online versie, of null als er nog niets staat.
async function onlineSha() {
  const r = await vraag(bestandPad());
  if (r.status === 404) return null;
  if (!r.ok) throw legUit(r);
  return (await r.json()).sha;
}
async function haalOnline() {
  const sha = await onlineSha();
  if (!sha) return null;
  const r = await vraag(`/repos/${online.eigenaar}/${PLEK}/git/blobs/${sha}`, { headers: { Accept: 'application/vnd.github.raw+json' } });
  if (!r.ok) throw legUit(r);
  let d;
  try { d = JSON.parse(await r.text()); } catch {}
  if (!klopt(d)) throw new OnlineFout('Het online bestand is niet leesbaar. Er is niets veranderd.');
  return { sha, gegevens: d.gegevens };
}
function klopt(d) {
  const g = d?.gegevens;
  if (d?.app !== 'trainingslog' || g?.versie !== 1 || !g.oefeningen || ![g.schemas, g.trainingen, g.gewicht].every(Array.isArray)) return false;
  const bekend = x => typeof g.oefeningen[x.oefening]?.naam === 'string';
  return g.schemas.every(s => Array.isArray(s.items) && s.items.every(bekend))
    && g.trainingen.every(t => /^\d{4}-\d\d-\d\d$/.test(t.datum) && Array.isArray(t.oefeningen) && t.oefeningen.every(x => bekend(x) && Array.isArray(x.sets)));
}

async function onthoudSha(sha) {
  online.sha = sha;
  online.laatst = Date.now();
  await opslag.schrijf('online', { ...online });
}

function onlineStraks() {
  if (!online.sleutel || A.uid) return;
  clearTimeout(onlineTimer);
  onlineTimer = setTimeout(onlineNu, 3000);
}
// Zet gegevens van online op dit apparaat. Een lopende training blijft staan, met de oefeningen die erbij horen.
async function neemOver(gegevens) {
  const vorige = G, nieuw = { ...gegevens, bezig: G.bezig || null };
  for (const x of nieuw.bezig?.items || []) nieuw.oefeningen[x.oefening] ??= vorige.oefeningen[x.oefening];
  G = nieuw;
  if (await bewaarGegevens()) return true;
  if (G === nieuw) G = vorige;
  return false;
}
// Kijkt of er online een nieuwere versie staat. Alleen als hier niets is veranderd, neemt de app die over.
// Geeft true als er daarna nog iets online gezet moet worden.
async function haalNieuwer(tekst) {
  const sha = await onlineSha();
  if (sha === online.sha) return false;
  if (!sha) { online.sha = undefined; return true; }
  const daar = await haalOnline();
  const druk = scherm.open || trainMenu || slaatOp || document.activeElement?.matches('input,textarea,select');
  if (!daar || druk || onlineTekst() !== tekst) return false;
  if (!await neemOver(daar.gegevens)) return false;
  await onthoudSha(daar.sha);
  toast('Bijgewerkt met je online gegevens');
  teken();
  return true;
}
const onlineKijk = () => { if (!document.hidden) onlineNu(true); };

async function onlineNu(kijk = false) {
  clearTimeout(onlineTimer);
  if (!online.sleutel || A.uid || botsing || opslagFout || opslag.oud || verbindt) return;
  if (onlineLoopt) { onlineNogEens = true; return; }
  onlineLoopt = true;
  try {
    for (let poging = 0; poging < 3; poging++) {
      if (!online.sleutel || A.uid) break;
      const tekst = onlineTekst(), sha = await vingerafdruk(tekst);
      if (sha === online.sha) { 
        zetStand('goed');
        if (!kijk || !await haalNieuwer(tekst)) break;
        // Zet daarna meteen de eigen schrijfwijze online, anders lijkt het alsof hier iets is veranderd.
        kijk = false;
        continue;
      }
      zetStand('bezig');
      const r = await vraag(bestandPad(), { method: 'PUT', body: JSON.stringify({ message: 'Trainingen bijgewerkt', content: naarBase64(tekst), ...(online.sha ? { sha: online.sha } : {}) }) });
      if (r.ok) { await onthoudSha((await r.json()).content.sha); continue; }
      if (r.status !== 409 && r.status !== 422) throw legUit(r);
      // Online staat iets anders dan verwacht. Kijk eerst wat, en overschrijf niets zonder te vragen.
      const daar = await haalOnline();
      if (!daar) online.sha = undefined;
      else if (daar.sha === sha) await onthoudSha(sha);
      else if (daar.sha !== online.sha) { botsing = daar; zetStand('botsing'); break; }
    }
  } catch (e) {
    if (e instanceof OnlineFout) zetStand('fout', e.message); else if (onlineStand !== 'goed') zetStand('wacht');
  }
  onlineLoopt = false;
  if (onlineStand === 'bezig') zetStand('wacht');
  if (onlineNogEens) { onlineNogEens = false; onlineStraks(); }
}

function zetStand(stand, fout = '') {
  const anders = stand !== onlineStand || fout !== onlineFout;
  onlineStand = stand; onlineFout = fout;
  const el = $('#onlinestand');
  if (el) el.textContent = standTekst();
  // Teken alleen opnieuw als er een keuze of melding bij komt en je niet aan het typen bent.
  if (anders && (stand === 'botsing' || stand === 'fout') && !G.bezig && !document.activeElement?.matches('input,textarea')) teken();
}
function standTekst() {
  if (!online.sleutel) return 'Je trainingen staan alleen op dit apparaat.';
  if (onlineStand === 'fout') return onlineFout;
  if (onlineStand === 'botsing') return 'Online staat een andere versie. Kies welke je wilt houden.';
  if (onlineStand === 'wacht') return 'Staat op je telefoon. Gaat vanzelf online zodra het lukt.';
  if (onlineStand === 'goed') return 'Alles staat online' + (online.laatst ? ', bijgewerkt op ' + new Date(online.laatst).toLocaleString('nl-NL', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '') + '.';
  return 'Bezig met online opslaan...';
}
// Melding op het startscherm als er iets van je nodig is.
function onlineMelding() {
  if (online.sleutel && ['fout', 'botsing'].includes(onlineStand)) return `<div class="pad"><p role="alert">Online opslaan staat stil. ${esc(standTekst())}</p><button class="alt" data-tab="account">Bekijken</button></div>`;
  return klaar ? `<p class="mut pad" id="onlinestand">${esc(standTekst())}</p>` : '';
}

const telling = g => { const n = g.trainingen.length, t = g.trainingen.at(-1); return `${n} ${n === 1 ? 'training' : 'trainingen'} en ${g.schemas.length} ${g.schemas.length === 1 ? 'schema' : "schema's"}${t ? ', laatst getraind op ' + dagVan(t.datum).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' }) : ''}`; };

function onlineBlok() {
  if (botsing) return `<h2>Welke versie wil je houden?</h2>
    <p><b>Online:</b> ${telling(botsing.gegevens)}.</p><p><b>Dit apparaat:</b> ${telling(G)}.</p>
    <button class="go" data-doe="oTerug">${zekerTerug ? 'Zeker weten? Dit apparaat wordt vervangen' : 'Online versie terugzetten'}</button>
    <button class="alt" data-doe="oHoud">${zekerHoud ? 'Zeker weten? De online versie wordt vervangen' : 'Versie van dit apparaat houden'}</button>`;
  return `<h2>Online opslaan</h2><p class="mut" id="onlinestand">${esc(standTekst())}</p>
    <button class="${online.sleutel && onlineStand !== 'fout' ? 'alt' : 'go'}" data-doe="oInstellen">${online.sleutel ? 'Nieuwe sleutel invullen' : 'Online opslaan instellen'}</button>`;
}
function instelScherm() {
  const link = (url, t) => `<a class="alt knop" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${t}</a>`;
  return `<div class="top"><div class="rij"><span class="mut">Eenmalig</span><button class="link" data-doe="oSluit">Terug</button></div><h1>Online opslaan</h1></div><div class="pad">
    <div class="item"><h2>1. Maak een privéplek</h2><p class="mut">Alles staat al ingevuld. Controleer dat Private gekozen is en tik onderaan op Create repository. Heb je de plek al, sla dit dan over.</p></div>
    ${link(LINK_PLEK, 'Plek maken op GitHub')}
    <div class="item"><h2>2. Maak een sleutel</h2><p class="mut">Kies bij Repository access voor Only select repositories en daarna ${PLEK}. Tik onderaan op Generate token en kopieer de sleutel.</p></div>
    ${link(LINK_SLEUTEL, 'Sleutel maken op GitHub')}
    <div class="item"><h2>3. Plak de sleutel hier</h2><p class="mut">Deel hem met niemand. Hij blijft alleen op dit apparaat.</p></div>
    <input class="veld" id="sleutel" type="password" aria-label="Sleutel" placeholder="github_pat_..." autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(sleutelTekst)}">
    ${onlineFout ? `<p role="alert">${esc(onlineFout)}</p>` : ''}
    <button class="go" data-doe="oVerbind" ${verbindt ? 'disabled' : ''}>${verbindt ? 'Bezig met verbinden...' : 'Verbinden'}</button></div>`;
}
function wisBlok() {
  const n = G.trainingen.length;
  return n ? `<h2>Testtrainingen wissen</h2><p class="mut">Wist alle opgeslagen trainingen (${n}). Je schema's en oefeningen blijven staan.</p>
    <button class="alt" data-doe="oWis">${zekerWis ? 'Zeker weten? Tik nog een keer' : 'Alle trainingen wissen'}</button>` : '';
}

async function verbind() {
  const sleutel = sleutelTekst.trim(), oud = online;
  onlineFout = '';
  if (!/^(github_pat_|ghp_)\w+$/.test(sleutel)) { onlineFout = 'Dit is geen sleutel van GitHub. Hij begint met github_pat_.'; return teken(); }
  if (opslagFout) { onlineFout = 'Opslaan lukt niet op dit apparaat.'; return teken(); }
  verbindt = true;
  teken();
  try {
    const wie = await vraag('/user', {}, sleutel);
    if (!wie.ok) throw wie.status === 401 ? new OnlineFout('GitHub herkent deze sleutel niet. Kopieer hem nog een keer.') : legUit(wie);
    const eigenaar = (await wie.json()).login;
    const plek = await vraag(`/repos/${eigenaar}/${PLEK}`, {}, sleutel);
    if (!plek.ok) throw legUit(plek);
    if ((await plek.json()).private !== true) throw new OnlineFout(`${PLEK} is openbaar. Zet de plek op GitHub eerst op Private.`);
    online = { sleutel, eigenaar, sha: oud.eigenaar === eigenaar ? oud.sha : undefined, laatst: oud.laatst };
    const daar = await haalOnline(), hier = await vingerafdruk(onlineTekst());
    botsing = null;
    if (!daar) online.sha = undefined;
    else if (daar.sha === hier) online.sha = hier;
    else if (daar.sha !== online.sha) botsing = daar;
    await opslag.schrijf('online', { ...online });
    instellen = false; sleutelTekst = '';
    onlineStand = botsing ? 'botsing' : 'bezig';
    toast('Verbonden met GitHub');
  } catch (e) {
    online = oud;
    onlineFout = e instanceof OnlineFout ? e.message : 'Verbinden lukt niet. Controleer je internet en probeer het nog eens.';
  }
  verbindt = false;
  teken();
  if (!instellen) onlineNu();
}

Object.assign(DOE, {
  oInstellen() { instellen = true; onlineFout = ''; },
  oSluit() { instellen = false; sleutelTekst = ''; onlineFout = ''; onlineNu(); },
  oVerbind() { if (!verbindt) verbind(); return false; },
  oHoud() { if (!zekerHoud) { zekerHoud = true; return; } zekerHoud = false; online.sha = botsing.sha; botsing = null; zekerTerug = false; onlineStand = 'bezig'; onlineNu(); },
  oTerug() {
    if (!zekerTerug && (G.trainingen.length || G.schemas.length || G.bezig)) { zekerTerug = true; return; }
    const daar = botsing;
    neemOver(daar.gegevens).then(async gelukt => {
      if (!gelukt) return teken();
      botsing = null; zekerTerug = false;
      try { await onthoudSha(daar.sha); } catch {}
      toast('Teruggezet');
      teken();
      onlineNu();
    });
    return false;
  },
  oWis() { if (!zekerWis) { zekerWis = true; return; } verwijderTrainingen(G.trainingen.map(t => t.id)); zekerWis = false; toast('Je trainingen zijn gewist'); }
});

document.addEventListener('input', e => { if (e.target.id === 'sleutel') sleutelTekst = e.target.value; });
addEventListener('online', onlineKijk);
document.addEventListener('visibilitychange', () => document.hidden ? onlineNu() : onlineKijk());
