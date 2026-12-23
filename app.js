const $ = q => document.querySelector(q);
const icoon = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let tab = 'trainen', offline = false, opslagFout = false, melding;

function toast(tekst) {
  $('#toast').textContent = tekst;
  clearTimeout(melding);
  melding = setTimeout(() => $('#toast').textContent = '', 3500);
}

function check(goed, titel, uitleg) {
  return `<div class="check"><i>${goed ? '✓' : '○'}</i><div><b>${titel}</b><p class="mut">${uitleg}</p></div></div>`;
}

const schermen = {
  trainen: trainScherm,
  schemas: schemaScherm,
  dashboard: () => instellen ? instelScherm() : `<div class="top"><h1>Dashboard</h1></div>
    <div class="pad">
      <p class="mut">Hier zie je in stap 5 je vooruitgang.</p>
      ${onlineBlok()}
      <label class="mut">Je naam, voor de begroeting<input class="veld" id="ikben" value="${esc(G.naam || '')}" maxlength="20" autocomplete="given-name"></label>
      ${wisBlok()}
      <div>
        ${check(icoon(), 'Op je beginscherm', icoon() ? 'Je hebt de app via het icoon geopend.' : 'Tik in Safari op Deel en kies Zet op beginscherm.')}
        ${check(offline, 'Werkt zonder bereik', offline ? 'Zet je iPhone in vliegtuigstand en open de app opnieuw.' : 'Nog niet klaar. Open de app nog een keer met internet.')}
        ${check(!opslagFout, 'Onthoudt gegevens', opslagFout ? 'Opslaan lukt niet op dit apparaat.' : 'Je gegevens staan op dit apparaat.')}
      </div>
    </div>`
};

let vorigScherm = '';
function teken() {
  const nu = [tab, scherm.open, scherm.kiezen, scherm.vertel, !!scherm.voorstel, G.bezig?.nu, G.bezig?.afronden, !!klaar, instellen, !!botsing].join(), hoogte = $('#main').scrollTop;
  $('#main').innerHTML = schermen[tab]();
  $('#nav').innerHTML = [['trainen', 'Trainen', 'M3 12h18M7 7v10M17 7v10M4 9.5v5M20 9.5v5'], ['schemas', "Schema's", 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01'], ['dashboard', 'Dashboard', 'M4 19V11M10 19V5M16 19v-6M21 19H3']]
    .map(([k, t, vorm]) => `<button data-tab="${k}" ${k === tab ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${vorm}"/></svg>${t}</button>`).join('');
  $('#main').scrollTop = nu === vorigScherm ? hoogte : 0;
  vorigScherm = nu;
}

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.doe !== 'tMin') zekerSet = null;
  if (b.dataset.doe !== 'oWis') zekerWis = false;
  if (b.dataset.doe !== 'oTerug') zekerTerug = false;
  if (b.dataset.doe !== 'oHoud') zekerHoud = false;
  if (b.dataset.tab) {
    klaar = null;
    if (b.dataset.tab === tab) { DOE.terug(); scherm.kiezen = false; }
    tab = b.dataset.tab;
    teken();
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
    G = await opslag.lees('gegevens') || G;
    online = await opslag.lees('online') || {};
    onlineStand = 'bezig';
  } catch { opslagFout = true; }
  teken();
  onlineNu();
  // Vraag de telefoon om de gegevens niet zelf op te ruimen.
  try { await navigator.storage?.persist?.(); } catch {}
  if ('serviceWorker' in navigator) {
    const bestond = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => bestond && toast('Nieuwe versie klaar. Sluit de app en open hem opnieuw'));
    try {
      const sw = await navigator.serviceWorker.register('sw.js');
      document.addEventListener('visibilitychange', () => document.hidden || sw.update().catch(() => {}));
      await navigator.serviceWorker.ready;
      offline = true;
      if (tab === 'dashboard' && !instellen) teken();
    } catch {}
  }
})();
