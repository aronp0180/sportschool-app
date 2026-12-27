// Tip voor wie TrainClub nog in de browser opent: zet hem op je beginscherm.
// Een iPhone heeft daar geen knop voor, dus daar staan de stappen. Op Android kan het vaak met één tik.
const alsApp = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const opIphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const opAndroid = /Android/.test(navigator.userAgent);
let tipOpen = false, installeer = null, tipWeg = false;
try { tipWeg = !!localStorage.getItem('tipweg'); } catch {}

const magTip = () => (opIphone || opAndroid) && !alsApp();
const tipKnop = () => magTip() ? '<button class="link tipknop" data-doe="bOpen">Zet TrainClub op je beginscherm</button>' : '';
const tipBalk = () => magTip() && !tipWeg ? `<div class="tip"><button data-doe="bOpen"><b>Zet TrainClub op je beginscherm</b><span class="mut">Dan opent hij als een echte app</span></button>
  <button data-doe="bWeg" aria-label="Tip verbergen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button></div>` : '';

function tipBlad() {
  if (!tipOpen) return '';
  const stappen = opIphone
    ? ['Tik op <b>Deel</b>. Zie je dat niet, tik dan eerst op de drie puntjes.', 'Scroll omlaag en kies <b>Zet op beginscherm</b>.', 'Laat <b>Open als webapp</b> aan staan en tik op <b>Voeg toe</b>.']
    : ['Tik rechtsboven op de drie puntjes.', 'Kies <b>Installeren</b> of <b>Toevoegen aan startscherm</b>.'];
  return `<button class="naast donker" data-doe="bDicht" aria-label="Sluiten"></button><section class="blad" role="dialog" aria-modal="true" aria-labelledby="tipkop">
    <div class="rij"><span class="mut">Als app</span><button class="link" data-doe="bDicht">Sluiten</button></div>
    <h2 id="tipkop">Op je beginscherm</h2>
    ${installeer ? '<button class="go ruim" data-doe="bInstalleer">Installeren</button>' : `<ol class="doe">${stappen.map(s => `<li>${s}</li>`).join('')}</ol>`}
    ${opIphone ? `<p class="mut">Open TrainClub daarna vanaf je beginscherm en log daar ${A.uid ? 'nog één keer ' : ''}in.</p>` : ''}</section>`;
}

const verbergTip = () => { tipWeg = true; try { localStorage.setItem('tipweg', '1'); } catch {} };
Object.assign(DOE, {
  bOpen() { tipOpen = true; },
  bDicht() { tipOpen = false; },
  bWeg() { verbergTip(); },
  bInstalleer() { installeer?.prompt(); installeer = null; tipOpen = false; }
});
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installeer = e; });
addEventListener('appinstalled', () => { verbergTip(); teken(); });
