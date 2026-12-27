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

let vorigScherm = '';
function teken() {
  const nu = [tab, scherm.open, scherm.kiezen, scherm.chat, scherm.groep, G.bezig?.nu, G.bezig?.afronden, trainMenu === 'kies', trainMenu === 'reeks', !!klaar, instellen, !!botsing, accScherm, groepNu()?.id, keuzeNu(), A.uid, moetInloggen(), moetNaam()].join(), hoogte = $('#main').scrollTop;
  $('#main').innerHTML = (moetInloggen() ? startInlogScherm() : moetNaam() ? naamScherm() : schermen[tab]()) + tipBlad();
  $('#nav').hidden = moetInloggen() || moetNaam();
  $('#nieuw').innerHTML = nieuwBalk();
  $('#nav').innerHTML = [['trainen', 'Trainen', 'M3 12h18M7 7v10M17 7v10M4 9.5v5M20 9.5v5'], ['schemas', "Schema's", 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01'], ...(accountsAan ? [['groep', 'Groep', 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.2M18 14.5c2.2.8 3.5 2.8 3.5 5.5']] : []), ['dashboard', 'Dashboard', 'M4 19V11M10 19V5M16 19v-6M21 19H3']]
    .map(([k, t, vorm]) => `<button data-tab="${k}" ${k === tab ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${vorm}"/></svg>${t}</button>`).join('');
  $('#main').scrollTop = nu === vorigScherm ? hoogte : 0;
  vorigScherm = nu;
  tekenGrafiek();
  pasMaten();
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
      if (!sw) { toast('Je hebt al de nieuwste versie'); vernieuwt = false; onlineKijk(); return; }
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
const nieuwBalk = () => nieuweVersie && !G.bezig ? '<button class="nieuw" id="vernieuw">Nieuwe versie klaar. Tik om te vernieuwen</button>' : tipBalk();

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.doe !== 'tOver') zekerOver = false;
  if (b.dataset.doe !== 'tMin') zekerSet = null;
  if (b.dataset.doe !== 'dVerwijder') zekerVerwijder = null;
  if (b.dataset.doe !== 'oWis') zekerWis = false;
  if (b.dataset.doe !== 'oTerug') zekerTerug = false;
  if (b.dataset.doe !== 'oHoud') zekerHoud = false;
  if (b.dataset.doe !== 'aUit') zekerUit = false;
  if (b.dataset.doe !== 'aLeeg') zekerLeeg = false;
  if (b.dataset.doe !== 'gVerlaat') zekerVerlaat = false;
  if (b.dataset.doe !== 'aGoogleWeg') zekerWegG = false;
  if (b.id === 'vernieuw' || b.id === 'ververs') vernieuw();
  else if (b.dataset.tab) {
    klaar = null; trainMenu = null; groepMelding = ''; scherm.groep = false;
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
    const bewaard = await opslag.lees('gegevens');
    G = bewaard || G;
    online = await opslag.lees('online') || {};
    A = accountsAan && await opslag.lees('account') || {};
    // Zijn de trainingen weg maar het account niet, haal dan alles opnieuw op.
    if (A.uid && !bewaard) A = { uid: A.uid, email: A.email, vernieuw: A.vernieuw, bekend: {} };
    groepStanden = await opslag.lees('groep') || {};
    if (groepStanden.leden) groepStanden = {};   // Zo bewaarde een oudere versie het.
    onlineStand = 'bezig';
  } catch { opslagFout = true; }
  teken();
  welkom();
  tipVanzelf();
  onlineKijk();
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
      document.addEventListener('visibilitychange', () => document.hidden || sw.update().catch(() => {}));
    } catch {}
  }
})();
