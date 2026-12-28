// Tip voor wie TrainClub nog in de browser opent: zet hem op je beginscherm.
// Een iPhone heeft daar geen knop voor, dus daar staan de stappen. Op Android kan het vaak met één tik.
const alsApp = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const opIphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
// Chrome heeft Deel in de adresbalk staan. Safari heeft hem vanaf iOS 27 achter de drie streepjes links, en daarvoor vaak achter de drie puntjes rechts.
const iphoneSoort = /CriOS/.test(navigator.userAgent) ? 'chrome' : +navigator.userAgent.match(/Version\/(\d+)/)?.[1] >= 27 ? 'streepjes' : 'puntjes';
const opAndroid = /Android/.test(navigator.userAgent);
let tipOpen = false, tipKomt = false, installeer = null, tipWeg = false;
try { tipWeg = !!localStorage.getItem('tipweg'); } catch {}

const magTip = () => (opIphone || opAndroid) && !alsApp();
const tipKnop = () => magTip() ? '<button class="link tipknop" data-doe="bOpen">Zet TrainClub op je beginscherm</button>' : '';
// Oranje melding boven het menu op Trainen. Hij schuift één keer omhoog, zodra het grote blad weg is.
let balkKomt = true;
function tipBalk() {
  if (!magTip() || tipWeg || tab !== 'trainen' || G.bezig || klaar || moetInloggen() || moetNaam()) return '';
  const komt = balkKomt && !tipOpen;
  if (komt) balkKomt = false;
  return `<div class="tip${komt ? ' komt' : ''}"><button data-doe="bOpen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v11M7.5 9.5l4.5 4.5 4.5-4.5M4 17v3.5h16V17"/></svg><span><b>Zet op je beginscherm</b><small>Dan opent hij als een echte app</small></span></button>
  <button data-doe="bWeg" aria-label="Tip verbergen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button></div>`;
}

// Doet de stappen voor op een getekende iPhone. De lijst eronder loopt mee. De tijden staan in app.css.
const DEELTEKEN = '<path class="lijntje" d="M89 142v9h11v-9M94.5 147v-13M91 137l3.5-3.5 3.5 3.5"/>';
const BALK = {
  chrome: `<rect class="vlak2" x="14" y="14" width="172" height="28" rx="14"/><rect class="grijs" x="66" y="25" width="60" height="6" rx="3"/><g transform="translate(74.5 -115)">${DEELTEKEN}</g>`,
  streepjes: '<rect class="vlak2" x="14" y="198" width="172" height="26" rx="13"/><rect class="grijs" x="70" y="208" width="60" height="6" rx="3"/><path class="lijntje" d="M27 206.5h14M27 211h14M27 215.5h9"/>',
  puntjes: '<rect class="vlak2" x="14" y="198" width="136" height="26" rx="13"/><rect class="grijs" x="52" y="208" width="60" height="6" rx="3"/><circle class="vlak2" cx="172" cy="211" r="14"/><path class="stip" d="M166 211h.01M172 211h.01M178 211h.01"/>'
};
const VOORDOEN = `<svg class="voordoen ${iphoneSoort}" viewBox="0 0 200 236" aria-hidden="true"><clipPath id="toestel"><rect width="200" height="236" rx="28"/></clipPath><clipPath id="deelblad"><rect y="46" width="200" height="220" rx="20"/></clipPath><g clip-path="url(#toestel)">
  <rect class="vlak0" width="200" height="236"/><image href="icon-180.png" x="68" y="58" width="64" height="64"/><text class="kop" x="100" y="148">TRAINCLUB</text>
  ${BALK[iphoneSoort]}
  <g class="v-menu"><g transform="translate(${iphoneSoort === 'streepjes' ? -58 : 0})"><rect class="vlak3" x="72" y="122" width="114" height="68" rx="16"/><rect class="v-rij een" x="77" y="128" width="104" height="30" rx="11"/>${DEELTEKEN}<text x="110" y="148">Deel</text><rect class="grijs" x="88" y="167" width="66" height="6" rx="3"/></g></g>
  <g class="v-deel"><rect class="vlak1" y="46" width="200" height="220" rx="20"/><g clip-path="url(#deelblad)"><g class="v-rol"><circle class="vlak3" cx="34" cy="84" r="16"/><circle class="vlak3" cx="78" cy="84" r="16"/><circle class="vlak3" cx="122" cy="84" r="16"/><circle class="vlak3" cx="166" cy="84" r="16"/>
    <rect class="vlak2" x="12" y="116" width="176" height="152" rx="16"/><rect class="grijs" x="28" y="132" width="80" height="6" rx="3"/><rect class="grijs" x="28" y="162" width="58" height="6" rx="3"/><rect class="grijs" x="28" y="192" width="94" height="6" rx="3"/>
    <rect class="v-rij twee" x="12" y="210" width="176" height="34" rx="10"/><text x="28" y="231">Zet op beginscherm</text><path class="lijntje" d="M165 221h12v12h-12zM171 224v6M168 227h6"/></g></g></g>
  <g class="v-voeg"><rect class="vlak1" y="24" width="200" height="240" rx="20"/><rect class="oranje" x="118" y="38" width="70" height="26" rx="13"/><text class="op" x="153" y="55">Voeg toe</text>
    <rect class="vlak2" x="12" y="78" width="176" height="52" rx="16"/><image href="icon-180.png" x="22" y="86" width="36" height="36" clip-path="inset(0 round 9px)"/><text x="70" y="108">TrainClub</text>
    <rect class="vlak2" x="12" y="140" width="176" height="42" rx="16"/><text x="24" y="165">Open als webapp</text><rect class="oranje" x="148" y="151" width="32" height="20" rx="10"/><circle class="wit" cx="170" cy="161" r="8"/></g>
  <g class="v-thuis"><rect class="vlak1" width="200" height="236"/>${[0, 1, 2, 3, 4, 5, 6].map(i => `<rect class="vlak3" x="${18 + i % 4 * 44}" y="${30 + (i >> 2) * 52}" width="32" height="32" rx="9"/>`).join('')}<rect class="vlak2" x="10" y="184" width="180" height="42" rx="16"/>
    <g class="v-app"><image href="icon-180.png" x="150" y="82" width="32" height="32" clip-path="inset(0 round 9px)"/><text class="label" x="166" y="126">TrainClub</text></g></g>
  <circle class="v-tik" r="13"/></g><rect class="rand" x="1" y="1" width="198" height="234" rx="27"/></svg>`;

// Komt bij het openen in de browser vanzelf omhoog, na het welkomstscherm. Hooguit één keer per bezoek en nooit tijdens een training of het inloggen.
// Wie is ingelogd en de tip heeft weggetikt, krijgt hem niet meer vanzelf.
function tipVanzelf() {
  try {
    if (opslagFout || !magTip() || (A.uid && tipWeg) || sessionStorage.getItem('tip')) return;
    setTimeout(() => {
      if (tipOpen || G.bezig || accScherm || accBezig || isDruk()) return;
      sessionStorage.setItem('tip', '1');
      tipOpen = tipKomt = balkKomt = true;
      teken();
    }, $('#welkom') ? WELKOM_MS + 200 : 600);
  } catch {}
}

function tipBlad() {
  if (!tipOpen) return '';
  const komt = tipKomt ? ' komt' : '';
  tipKomt = false;
  const teken = d => `<svg class="teken" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, deel = teken('M7 10H5v11h14V10h-2M12 15V3M8 7l4-4 4 4');
  const eerst = { chrome: `Tik op <b>Deel</b> ${deel} naast het adres`, streepjes: `Tik op ${teken('M3 6h18M3 12h18M3 18h12')} en dan op <b>Deel</b>`, puntjes: 'Tik op <b>Deel</b>, soms achter <b>•••</b>' };
  const stappen = opIphone
    ? [eerst[iphoneSoort], 'Kies <b>Zet op beginscherm</b>', 'Tik op <b>Voeg toe</b>']
    : ['Tik op de drie puntjes van je browser.', 'Kies <b>Installeren</b> of <b>Toevoegen aan startscherm</b>. Soms heet het <b>Installeren en snelkoppeling maken</b>.', 'Bevestig met <b>Installeren</b> of <b>Toevoegen</b>.'];
  return `<button class="naast donker${komt}" data-doe="bDicht" aria-label="Sluiten"></button><section class="blad tipblad${komt}" role="dialog" aria-modal="true" aria-labelledby="tipkop">
    <h2 id="tipkop">Zet TrainClub op je beginscherm</h2>
    ${installeer ? '<button class="go ruim" data-doe="bInstalleer">Installeren</button>' : `${opIphone ? VOORDOEN : ''}<ol class="doe${opIphone ? ' mee' : ''}">${stappen.map(s => `<li>${s}</li>`).join('')}</ol>`}
    ${opIphone ? `<p class="mut">Open TrainClub daarna vanaf je beginscherm en log daar ${A.uid ? 'nog één keer ' : ''}in.</p>` : ''}<button class="alt" data-doe="bDicht">Nu even niet</button></section>`;
}

const verbergTip = () => { tipWeg = true; try { localStorage.setItem('tipweg', '1'); } catch {} };
Object.assign(DOE, {
  bOpen() { tipOpen = true; },
  bDicht() { tipOpen = false; },
  bWeg() { verbergTip(); },
  bInstalleer() { installeer?.prompt(); installeer = null; tipOpen = false; }
});
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installeer = e; if (tipOpen) teken(); });
addEventListener('appinstalled', () => { verbergTip(); teken(); });
