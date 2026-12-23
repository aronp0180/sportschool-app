const $ = q => document.querySelector(q);
const icoon = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let tab = 'trainen', offline = false, geopend = 0, opslagFout = false, melding;

function toast(tekst) {
  $('#toast').textContent = tekst;
  clearTimeout(melding);
  melding = setTimeout(() => $('#toast').textContent = '', 3500);
}

function check(goed, titel, uitleg) {
  return `<div class="check"><i>${goed ? '✓' : '○'}</i><div><b>${titel}</b><p class="mut">${uitleg}</p></div></div>`;
}

const schermen = {
  trainen: () => `<div class="top"><h1>Je app staat klaar</h1></div>
    <div class="pad">
      <div>
        ${check(icoon(), 'Op je beginscherm', icoon() ? 'Je hebt de app via het icoon geopend.' : 'Tik in Safari op Deel en kies Zet op beginscherm.')}
        ${check(offline, 'Werkt zonder bereik', offline ? 'Zet je iPhone in vliegtuigstand en open de app opnieuw.' : 'Nog niet klaar. Open de app nog een keer met internet.')}
        ${check(!opslagFout && geopend > 1, 'Onthoudt gegevens', opslagFout ? 'Opslaan lukt niet op dit apparaat.' : `Je hebt de app ${geopend} keer geopend. Dit getal moet oplopen.`)}
      </div>
      <h2>Proefback-up</h2>
      <p class="mut">Kies Bewaar in Bestanden en daarna iCloud Drive. Controleer het bestand daarna hieronder.</p>
      <button class="go" id="bewaar">Proefbestand bewaren</button>
      <button class="alt" id="controleer">Proefbestand controleren</button>
      <input type="file" id="bestand" hidden>
    </div>`,
  schemas: () => `<div class="top"><h1>Mijn schema's</h1></div><p class="pad">Hier maak je in stap 2 je trainingen.</p>`,
  dashboard: () => `<div class="top"><h1>Dashboard</h1></div><p class="pad">Hier zie je in stap 5 je vooruitgang.</p>`
};

function teken() {
  $('#main').innerHTML = schermen[tab]();
  $('#nav').innerHTML = [['trainen', 'Trainen'], ['schemas', "Schema's"], ['dashboard', 'Dashboard']]
    .map(([k, t]) => `<button data-tab="${k}" ${k === tab ? 'aria-current="page"' : ''}>${t}</button>`).join('');
}

async function bewaar() {
  const nu = new Date();
  const datum = [nu.getFullYear(), nu.getMonth() + 1, nu.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  const inhoud = JSON.stringify({ app: 'trainingslog', versie: 1, proef: true, gemaakt: nu.toISOString() });
  const maak = (eind, soort) => new File([inhoud], `trainingslog-proef-${datum}.${eind}`, { type: soort });
  const bestand = [maak('json', 'application/json'), maak('txt', 'text/plain')].find(b => navigator.canShare?.({ files: [b] }));
  if (bestand) {
    try {
      await navigator.share({ files: [bestand] });
      toast('Controleer nu of het bestand er staat');
    } catch (e) {
      if (e.name !== 'AbortError') toast('Delen lukte niet: ' + e.name);
    }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(maak('json', 'application/json'));
  a.download = `trainingslog-proef-${datum}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  toast('Bestand gedownload');
}

async function controleer(bestand) {
  try {
    const g = JSON.parse(await bestand.text());
    if (g.app !== 'trainingslog') throw 0;
    toast('Gelukt: het proefbestand is goed leesbaar');
  } catch {
    toast('Dit is geen proefbestand van deze app');
  }
}

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.tab) { tab = b.dataset.tab; teken(); }
  else if (b.id === 'bewaar') bewaar();
  else if (b.id === 'controleer') $('#bestand').click();
});
document.addEventListener('change', e => {
  if (e.target.id === 'bestand' && e.target.files[0]) { controleer(e.target.files[0]); e.target.value = ''; }
});

(async () => {
  teken();
  try {
    geopend = (await opslag.lees('geopend') || 0) + 1;
    await opslag.schrijf('geopend', geopend);
  } catch { opslagFout = true; }
  // Vraag de telefoon om de gegevens niet zelf op te ruimen.
  try { await navigator.storage?.persist?.(); } catch {}
  teken();
  if ('serviceWorker' in navigator) {
    try {
      await navigator.serviceWorker.register('sw.js');
      await navigator.serviceWorker.ready;
      offline = true;
      teken();
    } catch {}
  }
})();
