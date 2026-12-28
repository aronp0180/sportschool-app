// Scherm "Trainen": training kiezen, sets afvinken en opslaan.
// G.bezig is de training die nu loopt. Die wordt na elke tik bewaard, dus je kunt de app altijd afsluiten.
let klaar = null, zekerSet = null, zekerWeg = false, slaatOp = false, volgers = [];
let trainMenu = null, zekerOver = false;   // trainMenu: null, 'menu', 'kies' of 'reeks'

const dagSleutel = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
const dagVan = s => { const [j, m, d] = s.split('-'); return new Date(j, m - 1, d); };
const sets = n => `${n} ${n === 1 ? 'set' : 'sets'}`;

// De sets van de laatste keer dat je deze oefening deed, in welke training dan ook.
function vorigeKeer(id) {
  for (let i = G.trainingen.length - 1; i >= 0; i--) {
    const o = G.trainingen[i].oefeningen.find(x => x.oefening === id);
    if (o) return o.sets;
  }
  return [];
}

// Eerst telt het gewicht, daarna de herhalingen.
function oordeel(nu, toen) {
  if (!toen) return '';
  if (nu.kg !== toen.kg) return nu.kg > toen.kg ? 'beter' : 'lager';
  return nu.reps > toen.reps ? 'beter' : nu.reps < toen.reps ? 'lager' : 'gelijk';
}
const TEKEN = { beter: '↑', gelijk: '=', lager: '↓', '': '' };
const UITLEG = { beter: ', beter dan vorige keer', gelijk: ', gelijk aan vorige keer', lager: ', lager dan vorige keer', '': '' };

function setTekst(s, id) {
  const r = s.reps ?? '–';
  if (G.oefeningen[id].eigen) return s.kg ? `+${getal(s.kg)} × ${r}` : `${r} keer`;
  return `${s.kg === null ? '–' : getal(s.kg)} × ${r}`;
}
function vorigeTekst(s, id) {
  if (G.oefeningen[id].eigen) return s.kg ? `+${getal(s.kg)} kg × ${s.reps}` : `${s.reps} keer`;
  return `${getal(s.kg)} kg × ${s.reps}`;
}

// De set waar je mee bezig bent. In het overzicht aan het eind is dat de set die je daar aantikt (G.bezig.pas).
// Zo weet de app na Verder trainen nog waar je was.
const nuPlek = () => G.bezig.afronden && G.bezig.pas || G.bezig;
const nuOefening = () => G.bezig.items[nuPlek().nu];
const nuSet = () => nuOefening().sets[nuPlek().set];
const eersteOpen = it => it.sets.findIndex(s => !s.klaar);
const helemaalKlaar = it => it.sets.every(s => s.klaar);
const moetNog = it => !it.over && !helemaalKlaar(it);
// De eerstvolgende oefening die nog open staat, of -1.
function volgendeOefening() {
  const { items, nu } = G.bezig, i = items.findIndex((x, j) => j > nu && moetNog(x));
  return i >= 0 ? i : items.findIndex((x, j) => j !== nu && moetNog(x));
}
// De set die je hiervoor afvinkte, op volgorde van de training. Staat er niets voor, dan de laatste die wel klaar is.
function vorigeGedaan() {
  const t = G.bezig, L = t.items.flatMap((it, nu) => it.over ? [] : it.sets.flatMap((s, set) => s.klaar ? [{ nu, set }] : []));
  return L.findLast(p => p.nu < t.nu || (p.nu === t.nu && p.set < t.set)) ?? (nuSet().klaar ? undefined : L.at(-1));
}
function naarOefening(i) { G.bezig.nu = i; G.bezig.set = Math.max(0, eersteOpen(nuOefening())); }

// Zet een oefening klaar met de gewichten en herhalingen van de vorige keer.
function maakOnderdeel(id, doel, kg) {
  const toen = vorigeKeer(id), eigen = G.oefeningen[id].eigen;
  return { oefening: id, doel, sets: Array.from({ length: doel.sets }, (_, i) => {
    const v = toen[i] || toen.at(-1);
    return { kg: v ? v.kg : kg ?? (eigen ? 0 : null), reps: v ? v.reps : doel.reps || null, klaar: false };
  }) };
}
// Alleen voor deze training: het vaste schema verandert niet.
function voegToeAanTraining(id) {
  neemOefening(id);
  const t = G.bezig, vast = G.schemas.flatMap(s => s.items).find(i => i.oefening === id), nieuw = maakOnderdeel(id, { sets: vast?.sets ?? 3, reps: vast?.reps ?? 10 }, vast?.kg);
  const plek = t.afronden ? t.items.length : t.nu + 1, meteen = t.afronden || !moetNog(nuOefening());
  t.items.splice(plek, 0, nieuw);
  t.afronden = false;
  if (meteen) naarOefening(plek); else toast('Toegevoegd. Komt na deze oefening');
  trainMenu = null;
}

function startScherm() {
  const vandaag = new Date(), maandag = new Date(vandaag.getFullYear(), vandaag.getMonth(), vandaag.getDate() - (vandaag.getDay() + 6) % 7);
  const week = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'].map((naam, i) => {
    const d = new Date(maandag.getFullYear(), maandag.getMonth(), maandag.getDate() + i), k = dagSleutel(d), raak = G.trainingen.some(t => t.datum === k);
    return `<div class="${raak ? 'raak ' : ''}${k === dagSleutel(vandaag) ? 'nu' : ''}">${naam}<i>${d.getDate()}</i>${raak ? '<span class="lees">getraind</span>' : ''}</div>`;
  }).join('');
  const wanneer = s => {
    const t = G.trainingen.findLast(x => x.schema === s.id);
    if (!t) return 'Nog niet gedaan';
    const n = Math.round((dagVan(dagSleutel(vandaag)) - dagVan(t.datum)) / 864e5);
    return n < 1 ? 'Vandaag gedaan' : n < 2 ? 'Gisteren gedaan' : n + ' dagen geleden';
  };
  const lijst = G.schemas.filter(s => s.items.length), naam = G.naam ? ' ' + esc(G.naam) : '';
  return `<div class="top"><div class="rij hoog"><div><p class="mut">${klaar ? 'Goed gedaan' + naam : naam ? 'Wat train je vandaag?' : ''}</p><h1 class="wie">${klaar ? 'Opgeslagen' : naam || 'Wat train je vandaag?'}</h1></div>${accountKnop()}</div>${klaar ? `<p class="mut onder8">${esc(klaar.naam)}: ${sets(klaar.sets)}.${klaar.records.length ? ` Nieuw record: ${esc(klaar.records.join(', '))}.` : ''}</p>` : ''}</div>${accountMelding()}
    <div class="week">${week}</div>
    <div class="dagen">${lijst.map(s => `<button class="dag" data-doe="tStart" data-w="${esc(s.id)}"><span><b>${esc(s.naam)}</b>${wanneer(s)}, ${s.items.length} ${s.items.length === 1 ? 'oefening' : 'oefeningen'}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>`).join('')
      || '<div class="pad"><p class="mut">Je hebt nog geen training. Maak er eerst een.</p><button class="go" data-tab="schemas">Naar mijn schema\'s</button>' + (accountsAan && !A.uid ? '<button class="alt" data-doe="aInlog">Inloggen of account maken</button>' : '') + '</div>'}</div>`;
}

// De grote knop naar de volgende oefening. De naam staat op een eigen regel en wordt afgekapt als hij niet past, zodat de knop altijd even hoog is.
const volgendeKnop = i => `<button class="go naar" data-doe="tOefening" data-w="${i}"><small>Volgende<i class="lees">:</i></small> <span>${esc(G.oefeningen[G.bezig.items[i].oefening].naam)}</span></button>`;

// Eén set als vakje, met een pijltje erbij als hij klaar is.
function setVak(x, i, id, toen, gekozen, doe = 'tSet', w = i) {
  const g = x.klaar ? oordeel(x, toen[i]) : '';
  return `<button data-doe="${doe}" data-w="${w}" class="${x.klaar ? 'klaar ' + g : ''} ${gekozen ? 'nu' : ''}" aria-label="Set ${i + 1}, ${setTekst(x, id)}${x.klaar ? ', klaar' + UITLEG[g] : ''}">${x.klaar ? '✓ ' : ''}set ${i + 1} ${TEKEN[g]}<b>${setTekst(x, id)}</b></button>`;
}
// Het gewicht of de herhalingen van de gekozen set, met een grote min en plus.
function regelaar(veld) {
  const kg = veld === 'kg', w = nuSet()[veld], naam = kg ? 'gewicht' : 'herhalingen';
  return `<div class="stap ${kg ? 'zwaar' + (zwaarder() ? ' voorstel' : '') : ''}"><button data-doe="tStap" data-v="${veld}" data-d="-1" aria-label="Minder ${naam}">−</button><label>${kg ? `<span id="tkgnaam">${kgNaam()}</span>` : 'herhalingen'}<input id="t${veld}" inputmode="${kg ? 'decimal' : 'numeric'}" autocomplete="off" placeholder="–" value="${w === null ? '' : getal(w)}"></label><button data-doe="tStap" data-v="${veld}" data-d="1" aria-label="Meer ${naam}">+</button></div>`;
}

function setScherm() {
  const t = G.bezig, it = nuOefening(), o = G.oefeningen[it.oefening], s = nuSet(), toen = vorigeKeer(it.oefening), alles = helemaalKlaar(it);
  const vorige = toen[t.set] || toen.at(-1);
  const volgende = volgendeOefening();
  const hoofdknop = !s.klaar ? `<button class="go" data-doe="tKlaar">Set ${t.set + 1} klaar</button>`
    : !alles ? '<button class="go" data-doe="tVerder">Verder met de volgende set</button>'
    : volgende >= 0 ? volgendeKnop(volgende)
    : '<button class="go" data-doe="tStop">Training afronden</button>';
  const eersteKeer = o.eigen ? 'Eerste keer' : s.kg === null ? 'Eerste keer, vul je gewicht in' : 'Eerste keer, controleer je gewicht';
  const terug = vorigeGedaan();
  return `<div class="top"><div class="rij"><span class="mut" id="waar">${esc(t.naam)}, ${t.nu + 1} van ${t.items.length}</span><span class="rust" id="rust" role="timer" aria-label="Rusttimer" hidden><i></i><b></b></span><span class="acties"><button class="link" data-doe="tMenu" aria-label="Meer keuzes" aria-expanded="${trainMenu === 'menu'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg></button><button class="link" data-doe="tStop">Stoppen</button></span></div>
    ${trainMenu === 'menu' ? menuBlok() : ''}<div class="balk">${t.items.map((x, i) => `<button data-doe="tOefening" data-w="${i}" aria-label="${esc(G.oefeningen[x.oefening].naam)}${x.over ? ', overgeslagen' : helemaalKlaar(x) ? ', klaar' : ''}" class="${i === t.nu ? 'nu' : x.over ? 'over' : helemaalKlaar(x) ? 'af' : ''}"><i></i></button>`).join('')}</div>
    <h1 class="oefening ${o.naam.length > 16 ? 'lang' : o.naam.length > 11 ? 'middel' : ''}">${esc(o.naam)}</h1><div class="rij onder8 vorige"><p class="mut">${vorige ? `Vorige keer: <b>${vorigeTekst(vorige, it.oefening)}</b>` : eersteKeer}</p>${uVraag(it.oefening)}${groepKnop()}</div></div>
    ${it.over ? `<div class="pad"><p>Overgeslagen. Van deze oefening wordt niets opgeslagen.</p>
      ${volgende >= 0 ? volgendeKnop(volgende) : '<button class="go" data-doe="tStop">Training afronden</button>'}
      <button class="alt" data-doe="tToch">Toch doen</button></div>` : `<div class="pad log"><div class="sets">${it.sets.map((x, i) => setVak(x, i, it.oefening, toen, i === t.set)).join('')}</div>
      <div class="rij mut doel"><span>Doel: ${it.doel.sets} × ${reps(it.doel.reps)}</span><span><button class="link" data-doe="tMin" ${it.sets.length < 2 ? 'disabled' : ''} aria-label="Set ${t.set + 1} verwijderen">${zekerSet === t.set ? 'Zeker?' : '− set ' + (t.set + 1)}</button><button class="link" data-doe="tPlus" ${it.sets.length > 11 ? 'disabled' : ''} aria-label="Set toevoegen">+ set</button></span></div>
      ${regelaar('kg')}${regelaar('reps')}
      ${terug ? `<div class="metterug"><button class="alt" data-doe="tVorige" aria-label="Terug naar set ${terug.set + 1} van ${esc(G.oefeningen[t.items[terug.nu].oefening].naam)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>Terug</button>${hoofdknop}</div>` : hoofdknop}<div class="onderknoppen">${s.klaar ? `<button class="link sla" data-doe="tOngedaan">Set ${t.set + 1} niet gedaan</button>` : ''}${alles ? '' : overslaKnop()}</div>${!s.klaar && volgende >= 0 ? `<p class="mut hierna">Hierna: ${esc(G.oefeningen[t.items[volgende].oefening].naam)}</p>` : ''}</div>`}${trainMenu === 'groep' && groepNu() ? groepBlad() : ''}`;
}

// Voorstel om zwaarder te gaan. Haalde je de vorige keer in alle sets je herhalingen, dan noemt de app de volgende stap uit je gewichtenreeks.
// Het voorstel staat boven het gewicht tot je de eerste set van de oefening afvinkt of zelf een ander gewicht kiest. Eén tik op plus neemt het over.
function zwaarder() {
  const it = nuOefening(), s = nuSet(), toen = vorigeKeer(it.oefening), v = toen[G.bezig.set] || toen.at(-1);
  if (it.over || !it.doel.reps || !v || toen.length < it.doel.sets || it.sets.some(x => x.klaar) || !toen.every(x => x.reps >= it.doel.reps) || !(s.kg > 0) || s.kg !== v.kg) return null;
  const n = volgendGewicht(reeksVan(it.oefening), s.kg, 1);
  return n > s.kg ? n : null;
}
// De tekst boven het gewicht: de eenheid, of het voorstel.
function kgNaam() {
  const n = zwaarder(), eigen = G.oefeningen[nuOefening().oefening].eigen;
  return n ? `<b>probeer ${eigen ? '+' : ''}${getal(n)} kilo</b>` : eigen ? 'extra gewicht (kg)' : 'kilo';
}

// Kleine knop onder de hoofdknop. Is de oefening al helemaal klaar, dan valt er niets over te slaan.
function overslaKnop() {
  const n = nuOefening().sets.filter(s => s.klaar).length;
  return `<button class="link sla" data-doe="tOver">${zekerOver ? `Zeker weten? Je ${n} ${n === 1 ? 'set vervalt' : 'sets vervallen'}` : 'Oefening overslaan'}</button>`;
}
function menuBlok() {
  return `<button class="naast" data-doe="tMenu" aria-label="Menu sluiten"></button><div class="menu"><button data-doe="tReeks">Gewichtenreeks</button><button data-doe="tKies">Oefening toevoegen</button>
    <div class="rij rusttijd"><span>Rusttimer</span><span class="teller"><button data-doe="rMin" aria-label="Korter rusten" ${instel.rust ? '' : 'disabled'}>−</button><b>${instel.rust ? klok(instel.rust) : 'uit'}</b><button data-doe="rPlus" aria-label="Langer rusten" ${instel.rust < 600 ? '' : 'disabled'}>+</button></span></div></div>`;
}
const kiesTrainLijst = () => kiesLijst(G.bezig, 'tVoeg', 'tEigen');
function kiesTrainScherm() {
  return `<div class="top"><div class="rij"><span class="mut">Alleen voor deze training</span><button class="link" data-doe="tKiesTerug">Terug</button></div><h1>Oefening toevoegen</h1></div>
    <div class="pad"><input class="veld" id="zoek" aria-label="Zoek een oefening" placeholder="Zoek of typ een nieuwe naam" value="${esc(scherm.zoek)}" autocomplete="off"><div id="lijst">${kiesTrainLijst()}</div></div>`;
}

const gedaan = t => t.items.map((it, nu) => ({ nu, over: it.over, oefening: it.oefening, sets: it.sets.map((s, i) => ({ ...s, i })).filter(s => s.klaar) })).filter(x => !x.over && x.sets.length);
const minuten = t => Math.max(1, Math.round(((t.laatst || t.start) - t.start) / 6e4));

// De set die je in het overzicht aantikte, met de knoppen om hem aan te passen.
const pasBlok = () => `<div class="pas">${regelaar('kg')}${regelaar('reps')}<button class="alt licht" data-doe="tPasKlaar">Klaar met aanpassen</button><button class="link" data-doe="tOngedaan">Set ${G.bezig.pas.set + 1} toch niet gedaan</button></div>`;
function afrondScherm() {
  const t = G.bezig, lijst = gedaan(t), n = lijst.reduce((a, x) => a + x.sets.length, 0), over = t.items.filter(x => x.over);
  return `<div class="top"><h1>${esc(t.naam)} afronden?</h1><p class="mut onder8">${n ? `${sets(n)} gedaan in ${minuten(t)} ${minuten(t) === 1 ? 'minuut' : 'minuten'}.` : 'Je hebt nog geen set afgevinkt.'}</p></div>
    <div class="pad">${n ? '<p class="mut">Klopt er iets niet? Tik op de set en pas hem aan.</p>' : ''}${lijst.map(x => {
      const toen = vorigeKeer(x.oefening), open = t.pas?.nu === x.nu;
      return `<div class="item"><h2>${esc(G.oefeningen[x.oefening].naam)}</h2><div class="sets">${x.sets.map(s => setVak(s, s.i, x.oefening, toen, open && t.pas.set === s.i, 'tPas', `${x.nu}.${s.i}`)).join('')}</div>${open ? pasBlok() : ''}</div>`;
    }).join('')}
      ${over.length ? `<p class="mut">Overgeslagen: ${over.map(x => esc(G.oefeningen[x.oefening].naam)).join(', ')}.</p>` : ''}
      ${n ? '<button class="go" data-doe="tBewaar">Opslaan</button>' : ''}<button class="alt" data-doe="tKies">Oefening toevoegen</button><button class="alt" data-doe="tTerug">Verder trainen</button>
      <button class="alt" data-doe="tWeg">${zekerWeg ? 'Zeker weten? Tik nog een keer' : 'Weggooien zonder opslaan'}</button></div>`;
}

// Maakt een lange naam of een lang getal kleiner, zodat het altijd past zonder een woord af te breken.
function pasMaten() {
  for (const el of document.querySelectorAll('.oefening,.stap input,.sets b')) {
    el.style.fontSize = '';
    let maat = parseFloat(getComputedStyle(el).fontSize);
    while (el.scrollWidth > el.clientWidth && maat > 12) el.style.fontSize = (maat -= 2) + 'px';
  }
  // Past de regel "Hierna" niet meer helemaal boven het menu, dan staat hij er niet. Een halve regel oogt slordig.
  const hierna = $('.hierna'), main = $('#main');
  if (hierna) { hierna.hidden = false; hierna.hidden = hierna.getBoundingClientRect().bottom + main.scrollTop > main.getBoundingClientRect().bottom + 1; }
}

const trainScherm = () => !G.bezig ? startScherm() : trainMenu === 'kies' ? kiesTrainScherm() : trainMenu === 'reeks' ? reeksScherm() : G.bezig.afronden ? afrondScherm() : setScherm();

// Een nieuw gewicht geldt ook voor de volgende sets die op hetzelfde gewicht stonden. Zo verbeter je een tikfout in één keer.
function zoekVolgers() {
  const s = nuSet();
  volgers = nuOefening().sets.filter((x, i) => i > nuPlek().set && !x.klaar && x.kg === s.kg);
}
function zetGewicht(kg) { nuSet().kg = kg; volgers.forEach(x => x.kg = kg); }

Object.assign(DOE, {
  tStart(b) {
    const s = G.schemas.find(x => x.id === b.dataset.w);
    G.bezig = { schema: s.id, naam: s.naam, start: Date.now(), nu: 0, set: 0, items: s.items.map(it => maakOnderdeel(it.oefening, { sets: it.sets, reps: it.reps }, it.kg)) };
    trainMenu = null;
    klaar = null;
  },
  tOefening(b) { naarOefening(+b.dataset.w); },
  tMenu() { trainMenu = trainMenu ? null : 'menu'; },
  tOver() {
    const it = nuOefening();
    if (it.sets.some(s => s.klaar) && !zekerOver) { zekerOver = true; return; }
    it.over = true;
    it.sets.forEach(s => s.klaar = false);
    trainMenu = null; zekerOver = false;
    toast('Overgeslagen');
    const i = volgendeOefening();
    if (i >= 0) naarOefening(i); else G.bezig.afronden = true;
  },
  tToch() { nuOefening().over = false; G.bezig.set = 0; },
  tKies() { trainMenu = 'kies'; scherm.zoek = ''; },
  tKiesTerug() { trainMenu = null; },
  tVoeg(b) { voegToeAanTraining(b.dataset.w); },
  tEigen() { voegToeAanTraining(maakOefening(hoofdletter(scherm.zoek.trim()).slice(0, 40))); },
  tSet(b) { G.bezig.set = +b.dataset.w; },
  tStap(b) {
    const s = nuSet(), d = +b.dataset.d;
    if (b.dataset.v === 'kg') { zoekVolgers(); zetGewicht(volgendGewicht(reeksVan(nuOefening().oefening), s.kg ?? 0, d)); }
    else s.reps = s.reps === null ? 10 : grens(s.reps + d, 1, 200);
  },
  tKlaar() {
    const it = nuOefening(), s = nuSet();
    if (s.kg === null) { toast('Vul eerst je gewicht in'); $('#tkg').focus(); return false; }
    if (s.reps === null) { toast('Vul in hoeveel herhalingen je deed'); $('#treps').focus(); return false; }
    s.klaar = true;
    G.bezig.laatst = Date.now();
    // Bij "max" is er de eerste keer nog geen aantal bekend. Neem dan dat van deze set over.
    it.sets.forEach(x => { x.kg ??= s.kg; x.reps ??= s.reps; });
    const open = eersteOpen(it);
    if (open >= 0) G.bezig.set = open;
    // De rusttimer start vanzelf, behalve na de allerlaatste set van de training.
    if (instel.rust && (open >= 0 || volgendeOefening() >= 0)) {
      G.bezig.rust = Date.now();
      if (!instel.rustGemeld) { instel.rustGemeld = true; bewaarInstel(); toast('De rusttimer loopt. Aanpassen of uitzetten kan via de drie puntjes.'); }
    } else delete G.bezig.rust;
  },
  tVorige() { const p = vorigeGedaan(); if (p) Object.assign(G.bezig, p); },
  // In het overzicht: een set aantikken om hem aan te passen. Nog een keer tikken sluit hem weer.
  tPas(b) {
    const [nu, set] = b.dataset.w.split('.').map(Number), p = G.bezig.pas;
    if (p?.nu === nu && p.set === set) { delete G.bezig.pas; return; }
    G.bezig.pas = { nu, set };
    bewaarGegevens();
    teken();
    $('.pas').scrollIntoView({ block: 'nearest' });
    return false;
  },
  tPasKlaar() { delete G.bezig.pas; },
  tVerder() { G.bezig.set = eersteOpen(nuOefening()); },
  tOngedaan() { nuSet().klaar = false; delete G.bezig.rust; delete G.bezig.pas; },
  rMin() { zetRust(-15); },
  rPlus() { zetRust(15); },
  tPlus() {
    const L = nuOefening().sets, z = L.at(-1);
    L.push({ kg: z.kg, reps: z.reps, klaar: false });
    G.bezig.set = eersteOpen(nuOefening());
  },
  tMin() {
    const L = nuOefening().sets, i = G.bezig.set;
    if (L[i].klaar && zekerSet !== i) { zekerSet = i; return; }
    L.splice(i, 1);
    const open = eersteOpen(nuOefening());
    G.bezig.set = open >= 0 ? open : L.length - 1;
    zekerSet = null;
  },
  tStop() { G.bezig.afronden = true; delete G.bezig.pas; zekerWeg = false; },
  tTerug() { G.bezig.afronden = false; delete G.bezig.pas; },
  tWeg() { if (!zekerWeg) { zekerWeg = true; return; } G.bezig = null; zekerWeg = false; },
  tBewaar() {
    if (slaatOp) return false;
    slaatOp = true;
    const t = G.bezig, oefeningen = gedaan(t).map(x => ({ oefening: x.oefening, sets: x.sets.map(s => ({ kg: s.kg, reps: s.reps })) }));
    // Lukte opslaan eerder niet, dan stond de training weer open. Hij houdt dan dezelfde code, zodat hij er niet dubbel in komt.
    const id = t.id ||= nieuwId();
    G.trainingen = G.trainingen.filter(x => x.id !== id);
    nietMeerGewist(id);
    const records = nieuweRecords(oefeningen).map(id => G.oefeningen[id].naam);
    G.trainingen.push({ id, schema: t.schema, naam: t.naam, datum: dagSleutel(new Date(t.start)), minuten: minuten(t), oefeningen });
    G.bezig = null;
    // Meld pas dat het is opgeslagen als het echt op de telefoon staat.
    bewaarGegevens().then(gelukt => {
      if (gelukt) klaar = { naam: t.naam, sets: oefeningen.reduce((a, x) => a + x.sets.length, 0), records };
      // Anders blijft de training open, zodat je het nog eens kunt proberen. Hij staat wel al bij je trainingen: zo gaat hij alvast naar je account.
      else G.bezig = t;
      slaatOp = false;
      teken();
      accountNu();
    });
    return false;
  }
});

// Scherm aan tijdens een training. De telefoon laat het scherm zelf weer los zodra de app uit beeld gaat.
// Daarom vraagt de app het opnieuw bij terugkomen en na elke tik. Na een kwartier zonder aanraking gaat het scherm weer gewoon uit.
// instel zijn de keuzes voor dit toestel. Ze gaan niet mee naar je account.
const SCHERM_RUST = 15 * 6e4, schermKan = 'wakeLock' in navigator;
let instel = { scherm: true, rust: 90 }, schermSlot = null, schermVraagt = false, schermFout = false, schermTik = Date.now(), schermTimer;
const bewaarInstel = () => opslag.schrijfLos('instel', instel).catch(() => {});
const schermMoet = () => schermKan && instel.scherm && !!G.bezig && !document.hidden && Date.now() - schermTik < SCHERM_RUST;
async function regelScherm() {
  if (!schermMoet()) { const s = schermSlot; schermSlot = null; s?.release().catch(() => {}); return; }
  if (schermSlot || schermVraagt) return;
  schermVraagt = true;
  try {
    const s = await navigator.wakeLock.request('screen');
    s.addEventListener('release', () => { if (schermSlot === s) schermSlot = null; });
    schermSlot = s;
    schermFout = false;
    schermWacht();
    if (!instel.gemeld) { instel.gemeld = true; bewaarInstel(); toast('Je scherm blijft aan tijdens de training. Uitzetten kan bij Account.'); }
  } catch { schermFout = true; }   // Bijvoorbeeld door de spaarstand. Bij de volgende tik probeert de app het opnieuw.
  schermVraagt = false;
  if (!schermMoet()) regelScherm();   // De training is intussen gestopt.
}
// Kijkt opnieuw zodra het kwartier na de laatste aanraking om is.
const schermWacht = () => { clearTimeout(schermTimer); schermTimer = setTimeout(regelScherm, schermTik + SCHERM_RUST + 1000 - Date.now()); };
function schermActief() {
  schermTik = Date.now();
  schermWacht();
  if (!schermSlot && !schermFout) regelScherm();   // Na een mislukte poging probeert de tik zelf het opnieuw, via teken().
}
for (const soort of ['pointerdown', 'keydown']) document.addEventListener(soort, schermActief, { capture: true, passive: true });
document.addEventListener('visibilitychange', regelScherm);
// De schakelaar bij Account.
function schermBlok() {
  if (!schermKan) return '<p class="mut">Het scherm aan houden tijdens het trainen kan niet in deze browser.</p>';
  return `<button class="rij deelknop" role="switch" aria-checked="${instel.scherm}" data-doe="iScherm"><span>Scherm aan tijdens het trainen<small class="mut">${instel.scherm && schermFout ? 'Dat lukte net niet. Dat kan door de spaarstand komen, of door een iPhone met iOS ouder dan 18.4.' : 'Je hoeft je telefoon niet steeds te ontgrendelen. Het kost wel batterij.'}</small></span><i></i></button>`;
}
DOE.iScherm = () => { instel.scherm = !instel.scherm; instel.gemeld = true; schermFout = false; bewaarInstel(); teken(); return false; };

// Rusttimer. Hij start zodra je een set afvinkt en telt af op de bovenste regel van het setscherm.
// G.bezig.rust is het tijdstip waarop de rust begon. Zo klopt de klok ook nadat de app even uit beeld was of opnieuw is gestart.
// instel.rust is de rusttijd in seconden voor dit toestel. Bij 0 staat de timer uit.
// De klok werkt alleen zijn eigen tekst bij. Het scherm wordt niet elke seconde opnieuw getekend.
const RUST_NA = 5 * 6e4;   // Zo lang blijft "Rust om" nog staan.
let rustKlok, rustOm = null;
const klok = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
function tekenRust() {
  clearTimeout(rustKlok);
  const t = G.bezig, ms = t?.rust && instel.rust ? t.rust + instel.rust * 1000 - Date.now() : -Infinity, loopt = ms >= -RUST_NA, om = ms <= 0;
  const el = $('#rust');
  if (el) {
    el.hidden = !loopt;
    $('#waar').hidden = loopt;
    if (loopt) {
      el.classList.toggle('om', om);
      if (om && rustOm === false) el.classList.add('net');   // Knippert alleen op het moment dat de rust om is.
      el.children[0].textContent = om ? 'Rust om' : 'Rust';
      el.children[1].textContent = om ? '+' + klok(Math.floor(-ms / 1000)) : klok(Math.ceil(ms / 1000));
    }
  }
  rustOm = loopt ? om : null;
  // Opnieuw zodra de volgende seconde ingaat.
  if (loopt) rustKlok = setTimeout(tekenRust, (om ? 1000 - (-ms % 1000) : ms % 1000 || 1000) + 20);
}
function zetRust(d) {
  instel.rust = grens(instel.rust + d, 0, 600);
  bewaarInstel();
}
document.addEventListener('visibilitychange', () => document.hidden || tekenRust());

document.addEventListener('focusin', e => {
  if (e.target.id !== 'tkg' && e.target.id !== 'treps') return;
  e.target.select();
  zoekVolgers();
});

// Laat je het vak van een set die klaar is leeg achter, dan komt het oude getal terug.
document.addEventListener('focusout', e => {
  const veld = { tkg: 'kg', treps: 'reps' }[e.target.id];
  if (veld && G.bezig && nuSet()?.klaar) e.target.value = getal(nuSet()[veld]);
});

function trainInvoer(e) {
  const t = e.target;
  if (t.id !== 'tkg' && t.id !== 'treps') return;
  const n = leesGetal(t.value), s = nuSet();
  // Een set die klaar is, houdt zijn oude getal zolang het vak leeg is of niet klopt. Anders sla je een lege set op.
  if (s.klaar && !(t.id === 'tkg' ? n !== undefined : n >= 1)) return;
  if (t.id === 'tkg') {
    zetGewicht(n === undefined ? null : Math.round(n * 100) / 100);
    // Typ je zelf een ander gewicht, dan verdwijnt het voorstel.
    $('#tkgnaam').innerHTML = kgNaam();
    t.closest('.stap').classList.toggle('voorstel', !!zwaarder());
  } else s.reps = n >= 1 ? Math.min(200, Math.round(n)) : null;
  // Werkt de vakjes van deze oefening bij, ook het pijltje.
  const it = nuOefening(), toen = vorigeKeer(it.oefening);
  for (const b of (t.closest('.item') || $('#main')).querySelectorAll('.sets button')) {
    const i = +b.dataset.w.split('.').at(-1);
    b.outerHTML = setVak(it.sets[i], i, it.oefening, toen, i === nuPlek().set, b.dataset.doe, b.dataset.w);
  }
  pasMaten();
  bewaarGegevens();
}
