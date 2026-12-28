const $ = q => document.querySelector(q);
let tab = 'trainen', opslagFout = false, melding, dienst = null, nieuweVersie = false, vernieuwt = false;

function toast(tekst) {
  $('#toast').textContent = tekst;
  clearTimeout(melding);
  melding = setTimeout(() => $('#toast').textContent = '', 3500);
}

const schermen = {
  trainen: trainScherm,
  schemas: schemaScherm,
  groep: groepScherm,
  dashboard: dashboardScherm,
  account: accountPagina
};

function tekenMenu() {
  $('#nav').innerHTML = [['trainen', 'Trainen', 'M3 12h18M7 7v10M17 7v10M4 9.5v5M20 9.5v5'], ['schemas', "Schema's", 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01'], ...(accountsAan ? [['groep', 'Groep', 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.2M18 14.5c2.2.8 3.5 2.8 3.5 5.5']] : []), ['dashboard', 'Dashboard', 'M4 19V11M10 19V5M16 19v-6M21 19H3']]
    .map(([k, t, vorm]) => `<button data-tab="${k}" ${k === tab ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${vorm}"/></svg>${t}</button>`).join('');
}

// Kan de app bij de start niet bij de opslag van het apparaat, dan zegt hij dat. Anders lijkt het alsof alles weg is.
const opslagScherm = () => `<div class="top"><h1>Opslaan lukt niet</h1></div><div class="pad"><p>De app kan nu niet bij de opslag van dit apparaat. Je trainingen zijn niet weg.</p>
  <p class="mut">Sluit de app helemaal af en open hem opnieuw. In een privévenster kan de app niets bewaren. Gebruik dan een gewoon venster.</p><button class="go" id="opnieuw">Opnieuw proberen</button></div>`;

let vorigScherm = '';
function tekenScherm() {
  const nu = [tab, scherm.open, scherm.kiezen, scherm.chat, chat.inlaad?.kies, scherm.groep, scherm.standaard, scherm.stSoort, G.bezig?.nu, G.bezig?.afronden, trainMenu === 'kies', trainMenu === 'reeks', !!klaar, accScherm, groepNu()?.id, keuzeNu(), A.uid, moetInloggen(), moetNaam()].join(), hoogte = $('#main').scrollTop;
  $('#main').innerHTML = (opslagFout ? opslagScherm() : moetInloggen() ? startInlogScherm() : moetNaam() ? naamScherm() : schermen[tab]()) + tipBlad();
  $('#nav').hidden = opslagFout || moetInloggen() || moetNaam();
  $('#nieuw').innerHTML = nieuwBalk();
  tekenMenu();
  $('#main').scrollTop = nu === vorigScherm ? hoogte : 0;
  vorigScherm = nu;
  tekenGrafiek();
  pasMaten();
  koppelVeeg();
  tekenRust();
}
// Kan een scherm door een fout niet getekend worden, dan blijft de app bruikbaar: je kunt naar een ander scherm, vernieuwen en een kopie bewaren.
function teken() {
  iedereenNu = null;
  try { tekenScherm(); }
  catch (e) {
    console.error(e);
    $('#main').innerHTML = `<div class="top"><h1>Er ging iets mis</h1></div><div class="pad"><p class="mut">Dit scherm kan nu niet getoond worden. Je trainingen staan nog op je telefoon. Tik op App vernieuwen. Helpt dat niet, bewaar dan een kopie.</p>
      <button class="go" id="opnieuw">App vernieuwen</button><button class="alt" data-doe="kBewaar">Kopie bewaren</button></div>`;
    $('#nav').hidden = false;
    tekenMenu();
  }
  iedereenNu = null;
  regelScherm();
}

// Haalt de nieuwste versie op en start de app opnieuw. Je gegevens en een lopende training blijven staan.
async function vernieuw() {
  if (vernieuwt) return;
  vernieuwt = true;
  toast('Bezig met vernieuwen...');
  try {
    if (!nieuweVersie) {
      if (!dienst) throw 0;
      await dienst.update();
      const sw = dienst.installing || dienst.waiting;
      if (!sw) { toast('Je hebt al de nieuwste versie'); vernieuwt = false; accountKijk(); return; }
      await new Promise((ok, fout) => {
        const kijk = () => sw.state === 'activated' ? ok() : sw.state === 'redundant' && fout();
        sw.addEventListener('statechange', kijk);
        setTimeout(fout, 30000);
        kijk();
      });
    }
    await wachtrij;
    location.reload();
  } catch {
    vernieuwt = false;
    toast('Vernieuwen lukt niet. Controleer je internet');
  }
}
// Balk onderaan zodra er een nieuwe versie is, maar niet tijdens een training.
const nieuwBalk = () => opslag.oud ? '<button class="nieuw" id="vers">Je gebruikte TrainClub in een ander tabblad. Tik om hier verder te gaan</button>'
  : nieuweVersie && !G.bezig ? '<button class="nieuw" id="vernieuw">Nieuwe versie klaar. Tik om te vernieuwen</button>' : tipBalk();

// Een ander tabblad van de app heeft intussen iets bewaard. Dit tabblad toont dan oude gegevens en slaat niets meer op.
// Het laadt zichzelf opnieuw zodra je ernaar kijkt: hooguit eens per tien seconden vanzelf, anders met een tik.
// Zonder bereik kan dat alleen als de app al op het toestel staat.
function herlaadVers() {
  if (document.hidden) return;
  let vanzelf = false;
  try {
    vanzelf = (navigator.onLine || !!navigator.serviceWorker?.controller) && Date.now() - sessionStorage.getItem('vers') > 10000;
    if (vanzelf) sessionStorage.setItem('vers', Date.now());
  } catch {}
  if (vanzelf) location.reload(); else $('#nieuw').innerHTML = nieuwBalk();
}
opslag.verouderd = herlaadVers;
// Heeft de telefoon de opslag gewist terwijl de app nog openstond, dan zet de app alles wat hij nog weet er meteen weer in.
opslag.leeg = () => { if (A.uid) bewaarAccount().catch(() => {}); else bewaarGegevens(); };
const kijkVers = () => { if (!document.hidden) opslag.oud ? herlaadVers() : opslag.kijk(); };
document.addEventListener('visibilitychange', kijkVers);
addEventListener('focus', kijkVers);
addEventListener('pageshow', e => { if (e.persisted) kijkVers(); });

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (opslag.oud) return location.reload();
  if (b.id === 'opnieuw') return void wachtrij.then(() => location.reload());   // Eerst het laatste bewaren afmaken.
  if (b.dataset.uitleg) return void uitlegOpen(b);
  if (b.id === 'uitlegtekst') return void uitlegTekst();
  if (b.id === 'uitlegdicht' || b.id === 'uitlegnaast') return uitlegSluit();
  if (b.dataset.doe !== 'tOver') zekerOver = false;
  if (b.dataset.doe !== 'tMin') zekerSet = null;
  if (b.dataset.doe !== 'dVerwijder') zekerVerwijder = null;
  if (b.dataset.doe !== 'wWeg') zekerWeging = null;
  if (b.dataset.doe !== 'sWeg') zekerSchema = null;
  if (b.dataset.doe !== 'sVeegWeg') veegOpen = null;
  if (b.dataset.doe !== 'sWeg' && b.dataset.doe !== 'sOpruimen') opruimen = false;
  scherm.nieuw = false;   // Elke tik sluit het blad Nieuw schema. De knop zelf opent het hierna.
  if (b.dataset.doe !== 'aUit') zekerUit = false;
  if (b.dataset.doe !== 'aLeeg') zekerLeeg = false;
  if (b.dataset.doe !== 'gVerlaat') zekerVerlaat = false;
  if (b.dataset.doe !== 'aGoogleWeg') zekerWegG = false;
  if (b.id === 'vernieuw' || b.id === 'ververs') vernieuw();
  else if (b.dataset.tab) {
    klaar = null; trainMenu = null; groepMelding = ''; scherm.groep = false; scherm.standaard = false;
    if (accScherm && !accBezig) { DOE.aSluit(); accScherm = null; }
    if (b.dataset.tab === tab) { DOE.terug(); scherm.kiezen = false; }
    if (b.dataset.tab === 'account' && tab !== 'account') vanTab = tab;
    tab = b.dataset.tab;
    teken();
    if (tab === 'groep') haalGroep();
  }
  else if (b.dataset.doe) {
    if (DOE[b.dataset.doe](b) === false) return;
    bewaarGegevens();
    teken();
  }
});
document.addEventListener('input', schemaInvoer);
document.addEventListener('input', trainInvoer);
document.addEventListener('change', e => {
  if (e.target.id === 'ikben') { G.naam = e.target.value.trim(); bewaarGegevens(); teken(); }
});

(async () => {
  try {
    const bewaard = await opslag.leesAlles(['gegevens', 'account', 'groep', 'instel']);
    G = bewaard.gegevens || G;
    A = accountsAan && bewaard.account || {};
    // Zijn de trainingen weg maar het account niet, haal dan alles opnieuw op.
    if (A.uid && !bewaard.gegevens) A = { uid: A.uid, email: A.email, vernieuw: A.vernieuw, bekend: {} };
    groepStanden = bewaard.groep || {};
    if (groepStanden.leden) groepStanden = {};   // Zo bewaarde een oudere versie het.
    Object.assign(instel, bewaard.instel);
  } catch { opslagFout = true; }
  teken();
  welkom();
  tipVanzelf();
  await terugVanGoogle();
  accountKijk();
  document.fonts?.ready.then(pasMaten);
  // Vraag de telefoon om de gegevens niet zelf op te ruimen.
  try { await navigator.storage?.persist?.(); } catch {}
  if ('serviceWorker' in navigator) {
    const bestond = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!bestond) return;
      nieuweVersie = true;
      $('#nieuw').innerHTML = nieuwBalk();
    });
    try {
      const sw = dienst = await navigator.serviceWorker.register('sw.js');
      document.addEventListener('visibilitychange', () => document.hidden || sw?.update().catch(() => {}));
    } catch {}
  }
})();
