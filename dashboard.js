// Scherm "Dashboard": trainingen per week, grafiek, records, geschiedenis en instellingen.
let gekozen = null, opHerhalingen = false, toonTabel = false, toonAantal = 10, openTraining = null, zekerVerwijder = null;

const kort = datum => dagVan(datum).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', ...(datum.slice(0, 4) === String(new Date().getFullYear()) ? {} : { year: 'numeric' }) });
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
// Zonder extra gewicht valt er geen gewicht te tonen. Dan zie je altijd je herhalingen.
function grafiekData() {
  const zwaarste = verloop(gekozen), zonderGewicht = zwaarste.every(p => p.kg === 0), opReps = opHerhalingen || zonderGewicht;
  return { opReps, zonderGewicht, punten: opReps ? herhalingen(gekozen) : zwaarste.map(p => ({ ...p, w: p.kg })) };
}
const metEenheid = (w, opReps) => opReps ? `${w}` : `${G.oefeningen[gekozen].eigen ? '+' : ''}${getal(w)} kg`;
// Bijvoorbeeld "80 kg: 8, 8, 8, 7". Bij verschillende gewichten staat elke set apart.
function perSet(sets) {
  const { kg } = sets[0];
  if (!sets.every(s => s.kg === kg)) return sets.map(s => setTekst(s, gekozen)).join(', ');
  return (G.oefeningen[gekozen].eigen && !kg ? '' : `${G.oefeningen[gekozen].eigen ? '+' : ''}${getal(kg)} kg: `) + sets.map(s => s.reps).join(', ');
}
const puntTekst = (p, opReps) => opReps ? perSet(p.sets) : vorigeTekst(p, gekozen);

function weekBlok() {
  const nu = new Date(), dag = (nu.getDay() + 6) % 7;
  const weken = Array.from({ length: 8 }, (_, i) => {
    const grens = x => dagSleutel(new Date(nu.getFullYear(), nu.getMonth(), nu.getDate() - dag - (7 - i) * 7 + x)), van = grens(0), tot = grens(7);
    return { label: +van.slice(8) + '/' + +van.slice(5, 7), n: G.trainingen.filter(t => t.datum >= van && t.datum < tot).length };
  });
  const hoogste = Math.max(3, ...weken.map(w => w.n)), n = weken[7].n;
  return `<div class="top"><h1>${n} ${n === 1 ? 'training' : 'trainingen'} deze week</h1>
    <div class="weken" role="img" aria-label="Trainingen per week: ${weken.map(w => `week van ${w.label}: ${w.n}`).join(', ')}">${weken.map((w, i) => { const h = Math.round(w.n / hoogste * 66); return `<div class="${i === 7 ? 'nu' : ''}"><b>${w.n}</b><svg width="10" height="${h}"><rect width="10" height="${h + 4}" rx="4"/></svg><span>${w.label}</span></div>`; }).join('')}</div>
    <p class="mut klein13">Per week, met de maandag eronder</p></div>`;
}

function grafiekBlok() {
  const ids = gedaneOefeningen();
  if (!ids.length) return '<p class="pad mut">Na je eerste training zie je hier je vooruitgang.</p>';
  if (!ids.includes(gekozen)) gekozen = ids[0];
  const { punten, opReps, zonderGewicht } = grafiekData(), eerste = punten[0], laatste = punten.at(-1), verschil = Math.round((laatste.w - eerste.w) * 100) / 100;
  const namen = [...ids].sort((a, b) => G.oefeningen[a].naam.localeCompare(G.oefeningen[b].naam, 'nl'));
  return `<div class="pad"><h2>Vooruitgang</h2>
    <select class="veld" id="oefening" aria-label="Kies een oefening">${namen.map(id => `<option value="${esc(id)}" ${id === gekozen ? 'selected' : ''}>${esc(G.oefeningen[id].naam)}</option>`).join('')}</select>
    ${zonderGewicht ? '' : `<div class="keus" role="group" aria-label="Wat wil je zien"><button data-doe="dGewicht" aria-pressed="${!opReps}">Gewicht</button><button data-doe="dReps" aria-pressed="${opReps}">Herhalingen</button></div>`}
    <div><p class="groot">${metEenheid(laatste.w, opReps)}</p><p class="mut">${opReps ? 'Herhalingen samen' : 'Zwaarste set'} op ${kort(laatste.datum)}${punten.length > 1 ? `, ${verschil ? `${verschil > 0 ? '+' : '−'}${getal(Math.abs(verschil))}${opReps ? '' : ' kg'}` : 'gelijk'} sinds ${kort(eerste.datum)}` : ''}</p>${opReps ? `<p class="mut"><b>${perSet(laatste.sets)}</b> per set</p>` : ''}</div>
    ${punten.length > 1 ? `<div class="grafiek"><svg id="grafiek" role="img" aria-label="Verloop van ${esc(G.oefeningen[gekozen].naam)}, van ${metEenheid(eerste.w, opReps)} naar ${metEenheid(laatste.w, opReps)}"></svg><div id="tip" hidden></div></div>
      <button class="link links" data-doe="dTabel" aria-expanded="${toonTabel}">${toonTabel ? 'Verberg tabel' : 'Toon als tabel'}</button>
      ${toonTabel ? `<table><tr><th>Datum</th><th>${opReps ? 'Per set' : 'Beste set'}</th></tr>${[...punten].reverse().map(p => `<tr><td>${kort(p.datum)}</td><td>${puntTekst(p, opReps)}</td></tr>`).join('')}</table>` : ''}`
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

function dashboardScherm() {
  if (accScherm) return accountScherm();
  if (instellen) return instelScherm();
  // Zonder Firebase, of zolang de oude opslag op GitHub nog in gebruik is, blijft dat blok staan.
  const metGithub = !A.uid && (!accountsAan || online.sleutel);
  const dringend = metGithub && (botsing || onlineStand === 'fout'), accDringend = accProbleem();
  return `${weekBlok()}${opslagFout ? '<p class="pad" role="alert">Opslaan lukt niet op dit apparaat.</p>' : ''}${dringend ? `<div class="pad">${onlineBlok()}</div>` : ''}${accDringend ? `<div class="pad">${accountBlok()}</div>` : ''}
    ${grafiekBlok()}${recordBlok()}${geschiedenisBlok()}
    <div class="pad">${accountsAan && !accDringend ? accountBlok() : ''}${metGithub && !dringend ? onlineBlok() : ''}
      <label class="mut">Je naam, voor de begroeting<input class="veld" id="ikben" value="${esc(G.naam || '')}" maxlength="20" autocomplete="given-name"></label>
      ${kopieBlok()}${wisBlok()}
      <h2>App</h2><button class="alt" id="ververs">App vernieuwen</button></div>`;
}

function tekenGrafiek() {
  const v = $('#grafiek');
  if (!v || !v.clientWidth) return;
  const { punten: P, opReps } = grafiekData(), w = v.clientWidth, h = v.clientHeight;
  const laag = Math.min(...P.map(p => p.w)), hoog = Math.max(...P.map(p => p.w)), stap = [1, 2, 5, 10, 20, 50, 100].find(s => (hoog - laag) / s <= 3) || 200;
  const onder = Math.floor(laag / stap) * stap, boven = Math.max(onder + stap, Math.ceil(hoog / stap) * stap);
  const t0 = +dagVan(P[0].datum), t1 = +dagVan(P.at(-1).datum);
  const X = p => 40 + (dagVan(p.datum) - t0) / (t1 - t0) * (w - 52), Y = q => h - 28 - (q - onder) / (boven - onder) * (h - 66);
  let s = '';
  for (let q = onder; q <= boven; q += stap) s += `<line class="as" x1="38" x2="${w}" y1="${Y(q)}" y2="${Y(q)}"/><text x="0" y="${Y(q) + 4}">${q}</text>`;
  const stip = p => `<circle cx="${X(p)}" cy="${Y(p.w)}" r="6"/>`;
  v.innerHTML = `${s}<polyline points="${P.map(p => X(p) + ',' + Y(p.w)).join(' ')}"/><g id="stip">${stip(P.at(-1))}</g><text x="40" y="${h - 6}">${kort(P[0].datum)}</text><text x="${w}" y="${h - 6}" text-anchor="end">${kort(P.at(-1).datum)}</text>`;
  v.onpointermove = v.onpointerdown = e => {
    const x = e.clientX - v.getBoundingClientRect().left, p = P.reduce((m, q) => Math.abs(X(q) - x) < Math.abs(X(m) - x) ? q : m), tip = $('#tip');
    $('#stip').innerHTML = stip(p);
    tip.hidden = false;
    tip.textContent = `${kort(p.datum)}: ${puntTekst(p, opReps)}`;
    tip.style.left = Math.max(0, Math.min(w - tip.offsetWidth, X(p) - tip.offsetWidth / 2)) + 'px';
  };
  v.onpointerleave = () => { $('#tip').hidden = true; $('#stip').innerHTML = stip(P.at(-1)); };
}

Object.assign(DOE, {
  dGewicht() { opHerhalingen = false; },
  dReps() { opHerhalingen = true; },
  dTabel() { toonTabel = !toonTabel; },
  dMeer() { toonAantal += 20; },
  dOpen(b) { openTraining = openTraining === b.dataset.w ? null : b.dataset.w; },
  dVerwijder(b) {
    if (zekerVerwijder !== b.dataset.w) { zekerVerwijder = b.dataset.w; return; }
    G.trainingen = G.trainingen.filter(t => t.id !== b.dataset.w);
    zekerVerwijder = openTraining = null;
    toast('Training verwijderd');
  }
});
document.addEventListener('change', e => { if (e.target.id === 'oefening') { gekozen = e.target.value; teken(); } });
addEventListener('resize', tekenGrafiek);
