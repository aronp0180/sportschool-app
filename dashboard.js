// Scherm "Dashboard": trainingen per week, grafiek, lichaamsgewicht, records en geschiedenis.
let gekozen = null, wijze = 'kg', toonTabel = false, toonAantal = 10, openTraining = null, zekerVerwijder = null;
let weegOpen = false, weegTekst = '', toonWegingen = false, weegAantal = 30, zekerWeging = null;

// Eén vaste opmaak voor datums en voor sorteren op naam. Die elke keer opnieuw laten maken is veel trager.
const DAG_KORT = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short', timeZone: 'UTC' }), DAG_JAAR = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const OP_NAAM = new Intl.Collator('nl');
const kort = datum => { const [j, m, d] = datum.split('-'); return (j === String(new Date().getFullYear()) ? DAG_KORT : DAG_JAAR).format(Date.UTC(j, m - 1, d)); };
const beterDan = (a, b) => !b || a.kg > b.kg || (a.kg === b.kg && a.reps > b.reps);
const besteVan = lijst => lijst.reduce((b, s) => beterDan(s, b) ? s : b, null);
const opDatum = () => [...G.trainingen].sort((a, b) => a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0);

// De beste set per dag: het zwaarste gewicht en daarbij de meeste herhalingen.
function verloop(id) {
  const dagen = new Map();
  for (const t of opDatum()) for (const o of t.oefeningen) {
    if (o.oefening !== id) continue;
    const b = besteVan(o.sets);
    if (b && beterDan(b, dagen.get(t.datum))) dagen.set(t.datum, b);
  }
  return [...dagen].map(([datum, s]) => ({ datum, ...s }));
}
// Het record is de beste set ooit, met de dag waarop je die voor het eerst haalde.
const record = id => verloop(id).reduce((r, p) => beterDan(p, r) ? p : r, null);

// Oefeningen met een nieuw record in deze training. De allereerste keer telt niet mee.
function nieuweRecords(oefeningen) {
  return [...new Set(oefeningen.map(o => o.oefening))].filter(id => {
    const oud = besteVan(G.trainingen.flatMap(t => t.oefeningen).filter(o => o.oefening === id).flatMap(o => o.sets));
    return oud && beterDan(besteVan(oefeningen.filter(o => o.oefening === id).flatMap(o => o.sets)), oud);
  });
}

function gedaneOefeningen() {
  const ids = new Set();
  for (const t of opDatum().reverse()) for (const o of t.oefeningen) ids.add(o.oefening);
  return [...ids];
}

// Alle herhalingen van een oefening per dag, met de sets erbij. Bij twee keer op een dag telt de beste.
const totaal = sets => sets.reduce((a, s) => a + s.reps, 0);
function herhalingen(id) {
  const dagen = new Map();
  for (const t of opDatum()) for (const o of t.oefeningen) {
    if (o.oefening === id && totaal(o.sets) > totaal(dagen.get(t.datum) || [])) dagen.set(t.datum, o.sets);
  }
  return [...dagen].map(([datum, sets]) => ({ datum, sets, w: totaal(sets) }));
}
// Geschatte 1RM: het gewicht dat je naar schatting één keer kunt tillen. Volgens Epley is dat gewicht keer (1 + herhalingen / 30).
// Bij één herhaling is het gewoon het gewicht zelf. Het blijft een schatting, daarom afgerond op hele kilo's.
const rm = s => Math.round(s.reps > 1 ? s.kg * (1 + s.reps / 30) : s.kg);
// De hoogste schatting per dag, met de set waar die uit komt.
function schatting(id) {
  const dagen = new Map();
  for (const t of opDatum()) for (const o of t.oefeningen) {
    if (o.oefening !== id) continue;
    for (const x of o.sets) if (x.kg > 0 && !(rm(x) <= dagen.get(t.datum)?.w)) dagen.set(t.datum, { ...x, w: rm(x) });
  }
  return [...dagen].map(([datum, x]) => ({ datum, ...x }));
}
// wijze is wat je koos: 'kg' (zwaarste set), 'reps' (herhalingen samen) of 'rm' (geschatte 1RM).
// Zonder extra gewicht valt er geen gewicht te tonen. Dan zie je altijd je herhalingen.
// Bij een oefening met je eigen lichaamsgewicht zegt een 1RM over alleen het extra gewicht niets. Die keuze is er dan niet.
function grafiekData() {
  const zwaarste = verloop(gekozen), zonderGewicht = zwaarste.every(p => p.kg === 0), kanRm = !zonderGewicht && !G.oefeningen[gekozen].eigen;
  const soort = zonderGewicht ? 'reps' : wijze === 'rm' && !kanRm ? 'kg' : wijze;
  return { soort, opReps: soort === 'reps', zonderGewicht, kanRm, punten: soort === 'reps' ? herhalingen(gekozen) : soort === 'rm' ? schatting(gekozen) : zwaarste.map(p => ({ ...p, w: p.kg })) };
}
const metEenheid = (w, opReps) => opReps ? `${w}` : `${G.oefeningen[gekozen].eigen ? '+' : ''}${getal(w)} kg`;
// Bijvoorbeeld "80 kg: 8, 8, 8, 7". Bij verschillende gewichten staat elke set apart.
function perSet(sets) {
  const { kg } = sets[0];
  if (!sets.every(s => s.kg === kg)) return sets.map(s => setTekst(s, gekozen)).join(', ');
  return (G.oefeningen[gekozen].eigen && !kg ? '' : `${G.oefeningen[gekozen].eigen ? '+' : ''}${getal(kg)} kg: `) + sets.map(s => s.reps).join(', ');
}
const puntTekst = (p, soort) => soort === 'reps' ? perSet(p.sets) : soort === 'rm' ? `${getal(p.w)} kg, uit ${vorigeTekst(p, gekozen)}` : vorigeTekst(p, gekozen);

function weekBlok() {
  const nu = new Date(), dag = (nu.getDay() + 6) % 7;
  const weken = Array.from({ length: 8 }, (_, i) => {
    const grens = x => dagSleutel(new Date(nu.getFullYear(), nu.getMonth(), nu.getDate() - dag - (7 - i) * 7 + x)), van = grens(0), tot = grens(7);
    return { label: +van.slice(8) + '/' + +van.slice(5, 7), n: G.trainingen.filter(t => t.datum >= van && t.datum < tot).length };
  });
  const hoogste = Math.max(3, ...weken.map(w => w.n)), n = weken[7].n;
  return `<div class="top"><div class="rij hoog"><h1>${n} ${n === 1 ? 'training' : 'trainingen'} deze week</h1>${accountKnop()}</div>
    <div class="weken" role="img" aria-label="Trainingen per week: ${weken.map(w => `week van ${w.label}: ${w.n}`).join(', ')}">${weken.map((w, i) => { const h = Math.round(w.n / hoogste * 66); return `<div class="${i === 7 ? 'nu' : ''}"><b>${w.n}</b><svg width="10" height="${h}"><rect width="10" height="${h + 4}" rx="4"/></svg><span>${w.label}</span></div>`; }).join('')}</div>
    <p class="mut klein13">Per week, met de maandag eronder</p></div>`;
}

function grafiekBlok() {
  const ids = gedaneOefeningen();
  if (!ids.length) return '<p class="pad mut">Na je eerste training zie je hier je vooruitgang.</p>';
  if (!ids.includes(gekozen)) gekozen = ids[0];
  const { punten, soort, opReps, zonderGewicht, kanRm } = grafiekData(), eerste = punten[0], laatste = punten.at(-1), verschil = Math.round((laatste.w - eerste.w) * 100) / 100;
  const namen = [...ids].sort((a, b) => OP_NAAM.compare(G.oefeningen[a].naam, G.oefeningen[b].naam));
  return `<div class="pad"><h2>Vooruitgang</h2>
    <select class="veld" id="oefening" aria-label="Kies een oefening">${namen.map(id => `<option value="${esc(id)}" ${id === gekozen ? 'selected' : ''}>${esc(G.oefeningen[id].naam)}</option>`).join('')}</select>
    ${zonderGewicht ? '' : `<div class="keus ${kanRm ? 'trio' : ''}" role="group" aria-label="Wat wil je zien"><button data-doe="dGewicht" aria-pressed="${soort === 'kg'}">Gewicht</button><button data-doe="dReps" aria-pressed="${opReps}">Herhalingen</button>${kanRm ? `<button data-doe="dRm" aria-pressed="${soort === 'rm'}" aria-label="Geschatte 1RM">1RM</button>` : ''}</div>`}
    <div><p class="groot">${metEenheid(laatste.w, opReps)}</p><p class="mut">${opReps ? 'Herhalingen samen' : soort === 'rm' ? 'Geschatte 1RM' : 'Zwaarste set'} op ${kort(laatste.datum)}${punten.length > 1 ? `, ${verschil ? `${verschil > 0 ? '+' : '−'}${getal(Math.abs(verschil))}${opReps ? '' : ' kg'}` : 'gelijk'} sinds ${kort(eerste.datum)}` : ''}</p>${opReps ? `<p class="mut"><b>${perSet(laatste.sets)}</b> per set</p>` : soort === 'rm' ? `<p class="mut">Uit <b>${vorigeTekst(laatste, gekozen)}</b>. Een schatting van wat je één keer kunt tillen.</p>` : ''}</div>
    ${punten.length > 1 ? `<div class="grafiek"><svg id="grafiek" role="img" aria-label="Verloop van ${esc(G.oefeningen[gekozen].naam)}, van ${metEenheid(eerste.w, opReps)} naar ${metEenheid(laatste.w, opReps)}"></svg><div id="tip" hidden></div></div>
      <button class="link links" data-doe="dTabel" aria-expanded="${toonTabel}">${toonTabel ? 'Verberg tabel' : 'Toon als tabel'}</button>
      ${toonTabel ? `<table><tr><th>Datum</th><th>${opReps ? 'Per set' : soort === 'rm' ? 'Geschatte 1RM' : 'Beste set'}</th></tr>${[...punten].reverse().map(p => `<tr><td>${kort(p.datum)}</td><td>${puntTekst(p, soort)}</td></tr>`).join('')}</table>` : ''}`
    : '<p class="mut">De grafiek verschijnt na je tweede keer.</p>'}</div>`;
}

function recordBlok() {
  const lijst = gedaneOefeningen().map(id => ({ id, ...record(id) })).sort((a, b) => a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : 0);
  return lijst.length ? `<div class="pad"><h2>Records</h2><div>${lijst.map(r => `<div class="item rij"><span>${esc(G.oefeningen[r.id].naam)}<br><span class="mut">${kort(r.datum)}</span></span><b class="waarde">${vorigeTekst(r, r.id)}</b></div>`).join('')}</div></div>` : '';
}

function geschiedenisBlok() {
  const lijst = opDatum().reverse();
  if (!lijst.length) return '';
  return `<div class="pad"><h2>Geschiedenis</h2><div>${lijst.slice(0, toonAantal).map(t => {
    const open = openTraining === t.id;
    return `<div class="lijn"><button class="rij keuze" data-doe="dOpen" data-w="${esc(t.id)}" aria-expanded="${open}"><span>${esc(t.naam)}<br><span class="mut">${kort(t.datum)}${t.minuten ? `, ${t.minuten} min` : ''}</span></span><span class="mut" aria-hidden="true">${open ? '−' : '+'}</span></button>
      ${open ? `${t.oefeningen.map(o => `<p class="oef">${esc(G.oefeningen[o.oefening].naam)}<br><span class="mut">${o.sets.map(s => `<span class="heel">${setTekst(s, o.oefening)}</span>`).join(', ')}</span></p>`).join('')}
        <button class="alt" data-doe="dVerwijder" data-w="${esc(t.id)}">${zekerVerwijder === t.id ? 'Zeker weten? Tik nog een keer' : 'Deze training verwijderen'}</button>` : ''}</div>`;
  }).join('')}</div>${lijst.length > toonAantal ? '<button class="alt" data-doe="dMeer">Toon meer</button>' : ''}</div>`;
}

// Lichaamsgewicht bijhouden is een keuze. Wie het niet gebruikt, ziet alleen onderaan het dashboard een knop.
// G.gewicht is een lijst met per dag één meting, { datum, kg }, op volgorde van datum. Hij gaat mee naar je account. Een groep ziet hem niet.
const houdtGewichtBij = () => G.gewicht.length > 0 || weegOpen;
function gewichtBlok() {
  const L = G.gewicht;
  if (!houdtGewichtBij()) return '<div class="pad"><h2>Lichaamsgewicht</h2><p class="mut">Je kunt hier ook je eigen gewicht bijhouden. Je ziet het dan in een grafiek. Alleen jij ziet het.</p><button class="alt" data-doe="wOpen">Lichaamsgewicht bijhouden</button></div>';
  const eerste = L[0], laatste = L.at(-1), verschil = laatste ? Math.round((laatste.kg - eerste.kg) * 10) / 10 : 0, alVandaag = laatste?.datum === dagSleutel(new Date());
  return `<div class="pad"><h2>Lichaamsgewicht</h2>
    ${laatste ? `<div><p class="groot">${getal(laatste.kg)} kg</p><p class="mut">Op ${kort(laatste.datum)}${L.length > 1 ? `, ${verschil ? `${verschil > 0 ? '+' : '−'}${getal(Math.abs(verschil))} kg` : 'gelijk'} sinds ${kort(eerste.datum)}` : ''}</p></div>` : ''}
    <form id="weegform" novalidate><label class="mut" for="wkg">${alVandaag ? 'Vandaag opnieuw gewogen? (kg)' : 'Je gewicht vandaag (kg)'}</label>
      <div class="weeg"><input class="veld" id="wkg" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${esc(weegTekst)}" placeholder="${laatste ? getal(laatste.kg) : 'bijvoorbeeld 82,4'}"><button class="alt klein" type="submit">Opslaan</button></div></form>
    ${L.length > 1 ? `<div class="grafiek"><svg id="weeggrafiek" role="img" aria-label="Verloop van je lichaamsgewicht, van ${getal(eerste.kg)} kg naar ${getal(laatste.kg)} kg"></svg><div id="weegtip" hidden></div></div>` : L.length ? '<p class="mut">De grafiek verschijnt na je tweede meting.</p>' : ''}
    ${L.length ? `<button class="link links" data-doe="wLijst" aria-expanded="${toonWegingen}">${toonWegingen ? 'Verberg metingen' : 'Toon metingen'}</button>
      ${toonWegingen ? `<div>${[...L].reverse().slice(0, weegAantal).map(w => `<div class="item rij meting"><span>${kort(w.datum)}</span><b class="waarde">${getal(w.kg)} kg</b><button class="link" data-doe="wWeg" data-w="${esc(w.datum)}" aria-label="${zekerWeging === w.datum ? 'Zeker weten? Tik nog een keer om de meting' : 'Meting'} van ${kort(w.datum)} ${zekerWeging === w.datum ? 'te verwijderen' : 'verwijderen'}">${zekerWeging === w.datum ? 'Zeker?' : 'Verwijder'}</button></div>`).join('')}</div>
        ${L.length > weegAantal ? '<button class="alt" data-doe="wMeer">Toon meer</button>' : ''}` : ''}` : ''}</div>`;
}
// Bewaart het gewicht van vandaag. Een tweede keer op dezelfde dag vervangt de eerste.
function bewaarWeging() {
  const veld = $('#wkg'), n = leesGetal(veld.value);
  if (!(n >= 20 && n <= 400)) { toast('Vul je gewicht in kilo in, bijvoorbeeld 82,4'); veld.focus(); return; }
  const datum = dagSleutel(new Date());
  G.gewicht = [...G.gewicht.filter(w => w.datum !== datum), { datum, kg: Math.round(n * 10) / 10 }].sort((a, b) => a.datum < b.datum ? -1 : 1);
  weegOpen = false;
  weegTekst = '';
  veld.blur();
  bewaarGegevens();
  toast('Gewicht opgeslagen');
  teken();
}
document.addEventListener('submit', e => { if (e.target.id === 'weegform') { e.preventDefault(); bewaarWeging(); } });
// Wat je typt blijft staan als het scherm tussendoor opnieuw getekend wordt.
document.addEventListener('input', e => { if (e.target.id === 'wkg') weegTekst = e.target.value; });

// Houd je je lichaamsgewicht bij, dan staat het bij je vooruitgang. Anders staat de knop helemaal onderaan.
function dashboardScherm() {
  return `${weekBlok()}${opslagFout ? '<p class="pad" role="alert">Opslaan lukt niet op dit apparaat.</p>' : ''}${grafiekBlok()}${houdtGewichtBij() ? gewichtBlok() : ''}${recordBlok()}${geschiedenisBlok()}${houdtGewichtBij() ? '' : gewichtBlok()}`;
}

// Tekent de grafiek van de gekozen oefening en, als je dat bijhoudt, die van je lichaamsgewicht.
function tekenGrafiek() {
  if ($('#grafiek')) { const { punten, soort } = grafiekData(); tekenLijn($('#grafiek'), $('#tip'), punten, p => puntTekst(p, soort)); }
  if ($('#weeggrafiek')) tekenLijn($('#weeggrafiek'), $('#weegtip'), G.gewicht.map(x => ({ ...x, w: x.kg })), p => `${getal(p.kg)} kg`);
}
// Een lijn door de punten P in het vak v. tekst(p) staat erbij als je een punt aanwijst.
function tekenLijn(v, tip, P, tekst) {
  if (!v.clientWidth) return;
  const w = v.clientWidth, h = v.clientHeight;
  const laag = Math.min(...P.map(p => p.w)), hoog = Math.max(...P.map(p => p.w)), stap = [1, 2, 5, 10, 20, 50, 100].find(s => (hoog - laag) / s <= 3) || 200;
  const onder = Math.floor(laag / stap) * stap, boven = Math.max(onder + stap, Math.ceil(hoog / stap) * stap);
  const t0 = +dagVan(P[0].datum), t1 = +dagVan(P.at(-1).datum);
  const X = p => 40 + (dagVan(p.datum) - t0) / (t1 - t0) * (w - 52), Y = q => h - 28 - (q - onder) / (boven - onder) * (h - 66);
  let s = '';
  for (let q = onder; q <= boven; q += stap) s += `<line class="as" x1="38" x2="${w}" y1="${Y(q)}" y2="${Y(q)}"/><text x="0" y="${Y(q) + 4}">${q}</text>`;
  const stip = p => `<circle cx="${X(p)}" cy="${Y(p.w)}" r="6"/>`;
  v.innerHTML = `${s}<polyline points="${P.map(p => X(p) + ',' + Y(p.w)).join(' ')}"/><g class="stip">${stip(P.at(-1))}</g><text x="40" y="${h - 6}">${kort(P[0].datum)}</text><text x="${w}" y="${h - 6}" text-anchor="end">${kort(P.at(-1).datum)}</text>`;
  v.onpointermove = v.onpointerdown = e => {
    const x = e.clientX - v.getBoundingClientRect().left, p = P.reduce((m, q) => Math.abs(X(q) - x) < Math.abs(X(m) - x) ? q : m);
    v.querySelector('.stip').innerHTML = stip(p);
    tip.hidden = false;
    tip.textContent = `${kort(p.datum)}: ${tekst(p)}`;
    tip.style.left = Math.max(0, Math.min(w - tip.offsetWidth, X(p) - tip.offsetWidth / 2)) + 'px';
  };
  v.onpointerleave = () => { tip.hidden = true; v.querySelector('.stip').innerHTML = stip(P.at(-1)); };
}

Object.assign(DOE, {
  dGewicht() { wijze = 'kg'; },
  dReps() { wijze = 'reps'; },
  dRm() { wijze = 'rm'; },
  dTabel() { toonTabel = !toonTabel; },
  dMeer() { toonAantal += 20; },
  dOpen(b) { openTraining = openTraining === b.dataset.w ? null : b.dataset.w; },
  dVerwijder(b) {
    if (zekerVerwijder !== b.dataset.w) { zekerVerwijder = b.dataset.w; return; }
    verwijderTrainingen([b.dataset.w]);
    zekerVerwijder = openTraining = null;
    toast('Training verwijderd');
  },
  // Het blok verhuist van onderaan naar zijn vaste plek. Het invulvak krijgt meteen de aandacht, zodat je het ziet en direct kunt typen.
  wOpen() {
    weegOpen = true;
    teken();
    $('#wkg')?.focus();
    return false;
  },
  wLijst() { toonWegingen = !toonWegingen; },
  wMeer() { weegAantal += 60; },
  wWeg(b) {
    if (zekerWeging !== b.dataset.w) { zekerWeging = b.dataset.w; return; }
    G.gewicht = G.gewicht.filter(w => w.datum !== b.dataset.w);
    zekerWeging = null;
    toast('Meting verwijderd');
  }
});
document.addEventListener('change', e => { if (e.target.id === 'oefening') { gekozen = e.target.value; teken(); } });
addEventListener('resize', tekenGrafiek);
