// Gewichtenreeks: hoeveel kilo erbij komt of eraf gaat als je op + of − tikt.
// Een reeks is een korte tekst: het soort gewicht en daarna een vaste stap ("machine 2.5"),
// een vaste reeks ("dumbbell rek") of een eigen reeks ("machine 2;4;8;9").
// Je eigen keuze staat bij de oefening in G.oefeningen[id].reeks. Staat daar niets, dan geldt de standaard uit oefeningen.js.
const SOORTEN = {
  stang: ['Stang of schijven', [1, 2.5, 5, 10, 'schijf']],
  dumbbell: ['Dumbbells', ['rek', 1, 2, 2.5]],
  machine: ['Machine of kabel', [1, 2, 2.2, 2.3, 2.5, 3, 4.5, 5, 7, 10, 'oplopend']],
  kettlebell: ['Kettlebell', ['bellen', 2, 4]]
};
const EERSTE = { stang: '2.5', dumbbell: 'rek', machine: '2.5', kettlebell: 'bellen' };
const tot = (van, t, stap) => Array.from({ length: Math.round((t - van) / stap) + 1 }, (_, i) => van + i * stap);
const VASTE_REEKSEN = {
  schijf: ['losse schijf', [1.25, 2.5, 5, 10, 15, 20, 25]],
  rek: ['1 tot 10, dan per 2', [...tot(1, 10, 1), ...tot(12, 60, 2)]],
  bellen: ['per 2, vanaf 24 per 4', [...tot(4, 24, 2), ...tot(28, 48, 4)]],
  // Zes platen van 10 pond, daarna platen van 15 pond.
  oplopend: ['eerst 4,5, later 7', [4.5, 9.1, 13.6, 18.1, 22.7, 27.2, 34, 40.8, 47.6, 54.4, 61.2, 68, 74.8, 81.6, 88.5, 95.3]]
};
// Deze stappen zijn platen van 5 en 10 pond. In kilo's zijn ze afgerond, dus reken in ponden om niet steeds verder af te wijken.
const PONDEN = { 2.3: 5, 4.5: 10 };

// Maakt van "machine 2.5" een soort met een stap of een lijst. Geeft niets terug als de tekst niet klopt.
function leesReeks(code) {
  const [soort, w = ''] = String(code).split(' ');
  if (!Object.hasOwn(SOORTEN, soort)) return;
  if (Object.hasOwn(VASTE_REEKSEN, w)) return { soort, w, lijst: VASTE_REEKSEN[w][1] };
  const n = w.split(';').map(Number);
  if (!n.every(x => x > 0 && x < 1000)) return;
  if (n.length > 1) return { soort, w, lijst: n };
  return PONDEN[w] ? { soort, w, lijst: tot(1, 200, 1).map(i => Math.round(i * PONDEN[w] * 4.5359237) / 10) } : { soort, w, stap: n[0] };
}

function standaardReeks(id) {
  const vast = VAST.get(id);
  if (vast) return vast.reeks;
  const naam = kaal(G.oefeningen[id].naam);
  if (/kettlebell/.test(naam)) return 'kettlebell bellen';
  if (/dumbbell|dumbell|halters?\b/.test(naam)) return 'dumbbell rek';
  if (/smith/.test(naam)) return 'stang 2.5';
  return /machine|apparaat|kabel|cable|pulldown|pushdown|leg (press|curl|extension)/.test(naam) ? 'machine 2.5' : 'stang 2.5';
}
const reeksVan = id => leesReeks(G.oefeningen[id].reeks) || leesReeks(standaardReeks(id));

// Het volgende gewicht omhoog (d = 1) of omlaag (d = -1).
// Een gewicht dat bijna op een plaat ligt, telt als die plaat: 45 kilo op een machine met 45,4.
function volgendGewicht(r, kg, d) {
  const L = r.lijst;
  let n;
  if (!L) n = kg + d * r.stap;
  else {
    const laatste = L.at(-1), sprong = L.length > 1 ? laatste - L.at(-2) : laatste;
    // Boven de reeks gaat het door met de laatste stap.
    if (d > 0) n = L.find((x, i) => x > kg + (x - (L[i - 1] ?? 0)) / 4) ?? kg + sprong;
    else if (kg > laatste + sprong / 4) n = Math.max(laatste, kg - sprong);
    else n = L.findLast((x, i) => x < kg - ((L[i + 1] ?? x + sprong) - x) / 4) ?? 0;
  }
  return Math.round(grens(n, 0, 999) * 100) / 100;
}

// Leest wat je zelf typt: "3" is een vaste stap, "2, 4, 8, 9" is een reeks. Een komma zonder spatie is een kommagetal.
function leesEigen(tekst) {
  const n = tekst.trim().split(/[;\s]+|,\s+/).filter(Boolean).flatMap(x => x.split(',').length > 2 ? x.split(',') : [x]).filter(Boolean).map(x => x.replace(/,$/, '').replace(',', '.'));
  if (!n.length || n.length > 60 || !n.every(x => /^\d+(\.\d+)?$/.test(x) && +x > 0 && +x < 1000)) return;
  return [...new Set(n.map(x => Math.round(x * 100) / 100))].sort((a, b) => a - b).join(';');
}

let reeksTekst = '';
const reeksId = () => nuOefening().oefening;
function reeksVoorbeeld() {
  const r = reeksVan(reeksId()), nu = nuSet().kg ?? 0, L = [nu];
  while (L.length < 5 && L.at(-1) < 999) L.push(volgendGewicht(r, L.at(-1), 1));
  return `Met + ga je nu zo omhoog: <b>${L.map(getal).join(' → ')}</b>`;
}
const reeksNaam = r => `${SOORTEN[r.soort][0]}, ${VASTE_REEKSEN[r.w]?.[0] ?? (r.w.includes(';') ? r.w.split(';').map(x => getal(+x)).join(', ') : 'per ' + getal(+r.w))}`;
// Wat anderen in je groep bij deze oefening kozen. Eén tik neemt het over.
function reeksVanGroep(id, r) {
  const lijst = stappenInGroep({ id, naam: G.oefeningen[id].naam });
  return lijst.length ? `<p class="mut">In je groep</p><div class="lijn">${lijst.map(x => { const v = leesReeks(x.reeks); return `<button class="item rij keuze" data-doe="tReeksGroep" data-w="${esc(x.reeks)}" aria-pressed="${v.soort === r.soort && v.w === r.w}"><span>${reeksNaam(v)}</span><span class="mut">${esc(x.namen.join(', '))}</span></button>`; }).join('')}</div>` : '';
}
function reeksScherm() {
  const id = reeksId(), r = reeksVan(id), keuzes = SOORTEN[r.soort][1].map(String), standaard = leesReeks(standaardReeks(id));
  const zelf = !keuzes.includes(r.w);
  return `<div class="top"><div class="rij"><span class="mut">${esc(G.oefeningen[id].naam)}</span><button class="link" data-doe="tReeksKlaar">Terug</button></div><h1>Gewichtenreeks</h1></div>
    <div class="pad"><div class="keus soorten">${Object.entries(SOORTEN).map(([k, [naam]]) => `<button data-doe="tSoort" data-w="${k}" aria-pressed="${k === r.soort}">${naam}</button>`).join('')}</div>
      <p class="mut">Stappen in kilo's</p>
      <div class="stappen">${keuzes.map(w => `<button data-doe="tReeksKies" data-w="${w}" aria-pressed="${w === r.w}">${VASTE_REEKSEN[w]?.[0] ?? getal(+w)}</button>`).join('')}</div>
      ${reeksVanGroep(id, r)}
      <label class="mut">Staat jouw stap er niet bij? Typ één stap, of de getallen op het apparaat<input class="veld" id="eigenreeks" autocomplete="off" autocorrect="off" enterkeyhint="done" placeholder="3 of 2, 4, 8, 9" value="${esc(reeksTekst || (zelf ? r.w.split(';').map(x => getal(+x)).join(', ') : ''))}"></label>
      <p id="reeksuitleg" role="status">${reeksVoorbeeld()}</p>
      <button class="go" data-doe="tReeksKlaar">Klaar</button>
      ${r.soort === standaard.soort && r.w === standaard.w ? '' : '<button class="alt" data-doe="tReeksTerug">Terug naar de standaard</button>'}
      <p class="mut">De app onthoudt dit voor deze oefening. Wat je al hebt gelogd verandert niet.</p></div>`;
}

Object.assign(DOE, {
  tReeks() { trainMenu = 'reeks'; reeksTekst = ''; if (accountsAan) haalGroep(); },
  tReeksKlaar() { trainMenu = null; },
  tSoort(b) {
    const k = b.dataset.w, standaard = leesReeks(standaardReeks(reeksId()));
    if (k === reeksVan(reeksId()).soort) return false;
    reeksTekst = '';
    G.oefeningen[reeksId()].reeks = `${k} ${standaard.soort === k ? standaard.w : EERSTE[k]}`;
  },
  tReeksKies(b) { reeksTekst = ''; G.oefeningen[reeksId()].reeks = `${reeksVan(reeksId()).soort} ${b.dataset.w}`; },
  tReeksGroep(b) { reeksTekst = ''; G.oefeningen[reeksId()].reeks = b.dataset.w; },
  tReeksTerug() { reeksTekst = ''; delete G.oefeningen[reeksId()].reeks; }
});

// Bewaart je eigen reeks tijdens het typen, zonder het scherm opnieuw te tekenen.
document.addEventListener('input', e => {
  if (e.target.id !== 'eigenreeks') return;
  reeksTekst = e.target.value;
  const w = leesEigen(reeksTekst);
  if (w) {
    G.oefeningen[reeksId()].reeks = `${reeksVan(reeksId()).soort} ${w}`;
    document.querySelectorAll('.stappen button').forEach(b => b.setAttribute('aria-pressed', b.dataset.w === w));
    bewaarGegevens();
  }
  $('#reeksuitleg').innerHTML = w || !reeksTekst.trim() ? reeksVoorbeeld() : 'Gebruik alleen getallen, zoals 3 of 2, 4, 8, 9.';
});
document.addEventListener('keydown', e => { if (e.target.id === 'eigenreeks' && e.key === 'Enter') e.target.blur(); });
