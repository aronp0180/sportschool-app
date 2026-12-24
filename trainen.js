// Scherm "Trainen": training kiezen, sets afvinken en opslaan.
// G.bezig is de training die nu loopt. Die wordt na elke tik bewaard, dus je kunt de app altijd afsluiten.
let klaar = null, zekerSet = null, zekerWeg = false, slaatOp = false, volgers = [];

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

const nuOefening = () => G.bezig.items[G.bezig.nu];
const nuSet = () => nuOefening().sets[G.bezig.set];
const eersteOpen = it => it.sets.findIndex(s => !s.klaar);
const helemaalKlaar = it => it.sets.every(s => s.klaar);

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
  return `<div class="top"><p class="mut">${klaar ? 'Goed gedaan' + naam : naam ? 'Welkom' + naam : ''}</p><h1>${klaar ? 'Opgeslagen' : 'Wat train je vandaag?'}</h1>${klaar ? `<p class="mut onder8">${esc(klaar.naam)}: ${sets(klaar.sets)}.${klaar.records.length ? ` Nieuw record: ${esc(klaar.records.join(', '))}.` : ''}</p>` : ''}</div>${onlineMelding()}
    <div class="week">${week}</div>
    <div class="dagen">${lijst.map(s => `<button class="dag" data-doe="tStart" data-w="${s.id}"><span><b>${esc(s.naam)}</b>${wanneer(s)}, ${s.items.length} ${s.items.length === 1 ? 'oefening' : 'oefeningen'}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>`).join('')
      || '<div class="pad"><p class="mut">Je hebt nog geen training. Maak er eerst een.</p><button class="go" data-tab="schemas">Naar mijn schema\'s</button></div>'}</div>`;
}

function setScherm() {
  const t = G.bezig, it = nuOefening(), o = G.oefeningen[it.oefening], s = nuSet(), toen = vorigeKeer(it.oefening), alles = helemaalKlaar(it);
  const vorige = toen[t.set] || toen.at(-1);
  const open = (x, i) => i !== t.nu && !helemaalKlaar(x);
  let volgende = t.items.findIndex((x, i) => i > t.nu && open(x, i));
  if (volgende < 0) volgende = t.items.findIndex(open);
  const hoofdknop = !s.klaar ? `<button class="go" data-doe="tKlaar">Set ${t.set + 1} klaar</button>`
    : !alles ? '<button class="go" data-doe="tVerder">Verder met de volgende set</button>'
    : volgende >= 0 ? `<button class="go" data-doe="tOefening" data-w="${volgende}">Volgende: ${esc(G.oefeningen[t.items[volgende].oefening].naam)}</button>`
    : '<button class="go" data-doe="tStop">Training afronden</button>';
  const eersteKeer = o.eigen ? 'Eerste keer' : s.kg === null ? 'Eerste keer, vul je gewicht in' : 'Eerste keer, controleer je gewicht';
  const regelaar = (veld, naam, w) => `<div class="stap ${veld === 'kg' ? 'zwaar' : ''}"><button data-doe="tStap" data-v="${veld}" data-d="-1" aria-label="Minder ${naam}">−</button><label>${veld === 'kg' ? (o.eigen ? 'extra gewicht (kg)' : 'kilo') : 'herhalingen'}<input id="t${veld}" inputmode="${veld === 'kg' ? 'decimal' : 'numeric'}" autocomplete="off" placeholder="–" value="${w === null ? '' : getal(w)}"></label><button data-doe="tStap" data-v="${veld}" data-d="1" aria-label="Meer ${naam}">+</button></div>`;
  return `<div class="top"><div class="rij"><span class="mut">${esc(t.naam)}, oefening ${t.nu + 1} van ${t.items.length}</span><button class="link" data-doe="tStop">Stoppen</button></div>
    <h1 class="oefening ${o.naam.length > 16 ? 'lang' : o.naam.length > 11 ? 'middel' : ''}">${esc(o.naam)}</h1><p class="mut onder8">${vorige ? `Vorige keer: <b>${vorigeTekst(vorige, it.oefening)}</b>` : eersteKeer}</p>
    <div class="balk">${t.items.map((x, i) => `<button data-doe="tOefening" data-w="${i}" aria-label="${esc(G.oefeningen[x.oefening].naam)}${helemaalKlaar(x) ? ', klaar' : ''}" class="${i === t.nu ? 'nu' : helemaalKlaar(x) ? 'af' : ''}"><i></i></button>`).join('')}</div></div>
    <div class="pad log"><div class="sets">${it.sets.map((x, i) => { const g = alles ? oordeel(x, toen[i]) : ''; return `<button data-doe="tSet" data-w="${i}" class="${x.klaar ? 'klaar ' + g : ''} ${i === t.set ? 'nu' : ''}" aria-label="Set ${i + 1}, ${setTekst(x, it.oefening)}${x.klaar ? ', klaar' + UITLEG[g] : ''}">${x.klaar ? '✓ ' : ''}set ${i + 1} ${TEKEN[g]}<b>${setTekst(x, it.oefening)}</b></button>`; }).join('')}</div>
      <div class="rij mut doel"><span>Doel: ${it.doel.sets} × ${reps(it.doel.reps)}</span><span><button class="link" data-doe="tMin" ${it.sets.length < 2 ? 'disabled' : ''} aria-label="Set ${t.set + 1} verwijderen">${zekerSet === t.set ? 'Zeker?' : '− set ' + (t.set + 1)}</button><button class="link" data-doe="tPlus" ${it.sets.length > 11 ? 'disabled' : ''} aria-label="Set toevoegen">+ set</button></span></div>
      ${regelaar('kg', 'gewicht', s.kg)}${regelaar('reps', 'herhalingen', s.reps)}
      ${hoofdknop}${s.klaar ? `<button class="alt" data-doe="tOngedaan">Set ${t.set + 1} niet gedaan</button>` : volgende >= 0 ? `<p class="mut hierna">Hierna: ${esc(G.oefeningen[t.items[volgende].oefening].naam)}</p>` : ''}</div>`;
}

const gedaan = t => t.items.map(it => ({ oefening: it.oefening, sets: it.sets.map((s, i) => ({ ...s, i })).filter(s => s.klaar) })).filter(x => x.sets.length);
const minuten = t => Math.max(1, Math.round(((t.laatst || t.start) - t.start) / 6e4));

function afrondScherm() {
  const t = G.bezig, lijst = gedaan(t), n = lijst.reduce((a, x) => a + x.sets.length, 0);
  return `<div class="top"><h1>${esc(t.naam)} afronden?</h1><p class="mut onder8">${n ? `${sets(n)} gedaan in ${minuten(t)} ${minuten(t) === 1 ? 'minuut' : 'minuten'}.` : 'Je hebt nog geen set afgevinkt.'}</p></div>
    <div class="pad">${lijst.map(x => { const toen = vorigeKeer(x.oefening); return `<div class="item"><h2>${esc(G.oefeningen[x.oefening].naam)}</h2><p class="mut">${x.sets.map(s => { const g = oordeel(s, toen[s.i]); return `<span class="uitslag ${g}">${setTekst(s, x.oefening)} ${TEKEN[g]}</span>`; }).join(', ')}</p></div>`; }).join('')}
      ${n ? '<button class="go" data-doe="tBewaar">Opslaan</button>' : ''}<button class="alt" data-doe="tTerug">Verder trainen</button>
      <button class="alt" data-doe="tWeg">${zekerWeg ? 'Zeker weten? Tik nog een keer' : 'Weggooien zonder opslaan'}</button></div>`;
}

// Maakt een lange naam of een lang getal kleiner, zodat het altijd past zonder een woord af te breken.
function pasMaten() {
  for (const el of document.querySelectorAll('.oefening,.stap input,.sets b')) {
    el.style.fontSize = '';
    let maat = parseFloat(getComputedStyle(el).fontSize);
    while (el.scrollWidth > el.clientWidth && maat > 12) el.style.fontSize = (maat -= 2) + 'px';
  }
}

const trainScherm = () => !G.bezig ? startScherm() : G.bezig.afronden ? afrondScherm() : setScherm();

// Een nieuw gewicht geldt ook voor de volgende sets die op hetzelfde gewicht stonden.
function zoekVolgers() {
  const s = nuSet();
  volgers = s.klaar ? [] : nuOefening().sets.filter((x, i) => i > G.bezig.set && !x.klaar && x.kg === s.kg);
}
function zetGewicht(kg) { nuSet().kg = kg; volgers.forEach(x => x.kg = kg); }

Object.assign(DOE, {
  tStart(b) {
    const s = G.schemas.find(x => x.id === b.dataset.w);
    G.bezig = { schema: s.id, naam: s.naam, start: Date.now(), nu: 0, set: 0, items: s.items.map(it => {
      const toen = vorigeKeer(it.oefening), eigen = G.oefeningen[it.oefening].eigen;
      return { oefening: it.oefening, doel: { sets: it.sets, reps: it.reps }, sets: Array.from({ length: it.sets }, (_, i) => {
        const v = toen[i] || toen.at(-1);
        return { kg: v ? v.kg : it.kg ?? (eigen ? 0 : null), reps: v ? v.reps : it.reps || null, klaar: false };
      }) };
    }) };
    klaar = null;
  },
  tOefening(b) { G.bezig.nu = +b.dataset.w; G.bezig.set = Math.max(0, eersteOpen(nuOefening())); },
  tSet(b) { G.bezig.set = +b.dataset.w; },
  tStap(b) {
    const s = nuSet(), d = +b.dataset.d;
    if (b.dataset.v === 'kg') { zoekVolgers(); zetGewicht(grens((s.kg ?? 0) + d * G.oefeningen[nuOefening().oefening].stap, 0, 999)); }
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
  },
  tVerder() { G.bezig.set = eersteOpen(nuOefening()); },
  tOngedaan() { nuSet().klaar = false; },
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
  tStop() { G.bezig.afronden = true; zekerWeg = false; },
  tTerug() { G.bezig.afronden = false; },
  tWeg() { if (!zekerWeg) { zekerWeg = true; return; } G.bezig = null; zekerWeg = false; },
  tBewaar() {
    if (slaatOp) return false;
    slaatOp = true;
    const t = G.bezig, oefeningen = gedaan(t).map(x => ({ oefening: x.oefening, sets: x.sets.map(s => ({ kg: s.kg, reps: s.reps })) }));
    const records = nieuweRecords(oefeningen).map(id => G.oefeningen[id].naam);
    G.trainingen.push({ id: nieuwId(), schema: t.schema, naam: t.naam, datum: dagSleutel(new Date(t.start)), minuten: minuten(t), oefeningen });
    G.bezig = null;
    // Meld pas dat het is opgeslagen als het echt op de telefoon staat.
    bewaarGegevens().then(gelukt => {
      if (gelukt) klaar = { naam: t.naam, sets: oefeningen.reduce((a, x) => a + x.sets.length, 0), records };
      else { G.trainingen.pop(); G.bezig = t; }
      slaatOp = false;
      teken();
      onlineNu();
    });
    return false;
  }
});

document.addEventListener('focusin', e => {
  if (e.target.id !== 'tkg' && e.target.id !== 'treps') return;
  e.target.select();
  zoekVolgers();
});

function trainInvoer(e) {
  const t = e.target;
  if (t.id !== 'tkg' && t.id !== 'treps') return;
  const n = leesGetal(t.value);
  if (t.id === 'tkg') zetGewicht(n === undefined ? null : Math.round(n * 100) / 100);
  else nuSet().reps = n >= 1 ? Math.min(200, Math.round(n)) : null;
  document.querySelectorAll('.sets b').forEach((b, i) => b.textContent = setTekst(nuOefening().sets[i], nuOefening().oefening));
  pasMaten();
  bewaarGegevens();
}
