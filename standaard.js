// Scherm "Standaard schema's": kant-en-klare schema's per soort. Met één tik zet je er een kopie van bij je eigen schema's.
// Ze volgen bekende schema's van de genoemde bron. Staat daar een bereik, zoals 8 tot 12 herhalingen, dan staat hier het hoogste getal:
// haal je dat in alle sets, dan stelt de app voor om zwaarder te gaan.
// Een id hoort voor altijd bij hetzelfde schema. Per training: naam en dan "oefening sets herhalingen". Herhalingen 0 betekent: zoveel als je kunt.
const STANDAARD = [
  { id: 'fb-begin', soort: 'full', naam: 'Full body voor beginners', dagen: 3, uitleg: 'Elke training je hele lichaam, met vier oefeningen. Een goed begin als je net start.', bron: 'Hevy', trainingen: [
    ['Full body A', 'b20 3 10, b0 3 12, b13 3 12, b7 3 15'],
    ['Full body B', 'b16 3 10, b69 3 12, b237 3 15, b200 3 15'],
    ['Full body C', 'b22 3 12, b76 3 12, b1 3 15, b130 3 20']] },
  { id: 'fb-2', soort: 'full', naam: 'Full body, 2 dagen', dagen: 2, uitleg: 'Alles in twee langere trainingen. Handig als je weinig dagen hebt.', bron: 'Hevy', trainingen: [
    ['Full body 1', 'b13 3 12, b20 3 12, b69 3 12, b1 3 12, b226 3 15, b7 3 15, b169 3 15, b17 3 15'],
    ['Full body 2', 'b128 3 10, b14 3 10, b237 3 12, b22 3 12, b30 3 15, b200 3 15, b6 3 15, b295 3 20']] },
  { id: 'fb-kracht', soort: 'full', naam: 'Full body voor kracht', dagen: 3, uitleg: 'De grote oefeningen met de stang: een zware, een gemiddelde en een lichte dag. Voor wie de techniek al kent.', bron: 'Hevy', trainingen: [
    ['Kracht zwaar', 'b20 4 6, b0 4 6, b15 3 5, b128 3 8'],
    ['Kracht gemiddeld', 'b20 4 8, b0 4 8, b14 3 8, b128 3 10, b75 3 10'],
    ['Kracht licht', 'b20 3 12, b0 3 12, b14 3 12, b128 3 12']] },
  { id: 'ppl-3', soort: 'push', naam: 'Push, pull, benen', dagen: 3, uitleg: 'Eén dag duwen, één dag trekken en één dag benen. Het bekendste schema van deze soort.', bron: 'Hevy', trainingen: [
    ['Push', 'b0 3 10, b1 3 12, b16 3 12, b30 3 15, b17 3 15, b169 3 15'],
    ['Pull', 'b14 3 10, b13 3 12, b69 3 12, b121 3 12, b8 3 15, b7 3 15, b130 3 20'],
    ['Benen', 'b20 3 10, b237 3 12, b23 3 15, b227 3 15, b295 3 15, b310 3 15']] },
  { id: 'pp-2', soort: 'push', naam: 'Push en pull met benen', dagen: 2, uitleg: 'Zonder aparte beendag: de benen zitten verdeeld over push en pull.', bron: 'Set For Set', trainingen: [
    ['Push met benen', 'b20 4 6, b0 4 6, b273 3 20, b16 3 10, b23 2 15, b30 2 12, b17 2 15, b200 2 15, b295 3 15'],
    ['Pull met benen', 'b15 4 5, b70 4 8, b75 3 8, b69 3 10, b24 3 15, b130 3 15, b6 3 15, b319 3 10']] },
  { id: 'ppl-6', soort: 'push', naam: 'Push, pull, benen, 6 dagen', dagen: 6, uitleg: 'Elke soort twee keer per week, met andere oefeningen. Voor wie bijna elke dag traint.', bron: 'Hevy', trainingen: [
    ['Push 1', 'b0 3 10, b129 3 12, b40 2 15, b28 2 20'],
    ['Pull 1', 'b9 3 10, b13 3 12, b6 2 15, b130 2 25'],
    ['Benen 1', 'b20 3 10, b75 3 10, b293 3 12, b226 3 15, b297 3 12'],
    ['Push 2', 'b1 3 10, b16 3 12, b207 3 15, b200 2 15'],
    ['Pull 2', 'b14 3 10, b12 3 15, b170 3 15'],
    ['Benen 2', 'b22 3 12, b21 3 15, b23 3 15, b295 3 20, b310 3 15']] },
  { id: 'split-3', soort: 'split', naam: 'Klassieke split', dagen: 3, uitleg: 'Borst met triceps, rug met biceps en benen met schouders.', bron: 'Set For Set', trainingen: [
    ['Borst en triceps', 'b0 3 10, b31 3 12, b27 3 12, b3 3 15, b200 3 15, b197 3 15'],
    ['Rug en biceps', 'b9 3 10, b14 3 10, b69 3 12, b130 3 15, b121 3 20, b6 3 10, b7 3 10'],
    ['Benen en schouders', 'b15 3 8, b20 3 10, b21 3 10, b237 3 10, b136 3 15, b17 3 15, b18 3 10, b19 3 10']] },
  { id: 'ul-4', soort: 'split', naam: 'Boven en onder', dagen: 4, uitleg: 'Bovenlichaam en onderlichaam om en om, allebei twee keer per week. Begint elke dag met een zware oefening.', bron: 'StrengthLog', trainingen: [
    ['Bovenlichaam 1', 'b0 5 5, b14 4 10, b1 3 10, b13 3 10, b5 3 10, b8 3 10'],
    ['Onderlichaam 1', 'b20 5 5, b75 4 10, b23 3 10, b312 3 10'],
    ['Bovenlichaam 2', 'b128 5 5, b13 4 10, b45 3 10, b10 3 10, b5 3 10, b8 3 10'],
    ['Onderlichaam 2', 'b15 5 5, b22 3 10, b226 3 10, b318 3 10']] },
  { id: 'split-4', soort: 'split', naam: 'Split per spiergroep', dagen: 4, uitleg: 'Elke dag een andere spiergroep, met veel oefeningen per groep.', bron: 'Hevy', trainingen: [
    ['Borst en schouders', 'b26 3 12, b16 3 12, b34 3 15, b121 3 12, b17 3 15, b30 3 15'],
    ['Rug', 'b87 3 10, b76 3 12, b10 3 12, b69 3 15'],
    ['Benen', 'b20 3 10, b75 3 12, b22 3 12, b226 3 15, b23 3 15, b25 3 20'],
    ['Armen en buik', 'b170 3 10, b45 3 10, b7 3 12, b5 3 12, b172 2 15, b200 2 15, b310 3 15, b337 3 15']] }
];
const STSOORTEN = [['full', 'Full body'], ['push', 'Push/pull'], ['split', 'Split']];
const stItems = tekst => tekst.split(', ').map(x => { const [id, sets, reps] = x.split(' '); return { id, sets: +sets, reps: +reps }; });
const stVan = (s, i) => `standaard/${s.id}/${i}`;
const stMist = s => s.trainingen.filter((_, i) => !G.schemas.some(x => x.van === stVan(s, i))).length;

function standaardScherm() {
  const soort = scherm.stSoort || 'full';
  return `<div class="top"><div class="rij"><span class="mut">Schema's</span><button class="link" data-doe="terug">Terug</button></div><h1>Standaard schema's</h1></div><div class="pad">
    <div class="keus trio" role="group" aria-label="Soort schema">${STSOORTEN.map(([w, t]) => `<button data-doe="stSoort" data-w="${w}" aria-pressed="${w === soort}">${t}</button>`).join('')}</div>
    <div>${STANDAARD.filter(s => s.soort === soort).map(s => {
      const open = scherm.stToon === s.id, mist = stMist(s);
      return `<div class="lijn"><button class="keuze rij" data-doe="stToon" data-w="${s.id}" aria-expanded="${open}"><span><b class="lid">${s.naam}</b><small class="mut stdag">${s.dagen} dagen per week</small></span><span class="mut" aria-hidden="true">${open ? '−' : '+'}</span></button>
        ${open ? `<p class="mut">${s.uitleg}</p>${s.trainingen.map(([naam, tekst]) => `<div class="regel"><b>${naam}</b><p class="mut">${stItems(tekst).map(i => `${esc((G.oefeningen[i.id] || VAST.get(i.id)).naam)} <span class="heel">${i.sets} × ${reps(i.reps)}</span>`).join(', ')}</p></div>`).join('')}
          <p class="mut klein13">Naar een schema van ${s.bron}.</p><button class="go stneem" data-doe="stNeem" data-w="${s.id}" ${mist ? '' : 'disabled'}>${mist ? "Zet bij mijn schema's" : 'Toegevoegd'}</button>` : ''}</div>`;
    }).join('')}</div>
    <p class="mut klein13">Je kunt alles daarna zelf aanpassen. Begin met een gewicht waarmee je alle herhalingen netjes haalt.</p></div>`;
}

// Maakt van een training uit de lijst een eigen schema. Net als een kopie uit je groep deel je die niet vanzelf.
function stSchema(id, naam, tekst, van) {
  const items = stItems(tekst).map(i => ({ oefening: G.oefeningen[i.id] ? i.id : pakOefening(VAST.get(i.id).naam), sets: i.sets, reps: i.reps }));
  return { id, naam, items, prive: true, van };
}
// Zet alle trainingen van een schema erbij. Wat je al hebt, slaat hij over. Is een naam al bezet, dan komt er een nummer achter.
function neemStandaard(s) {
  let n = 0;
  s.trainingen.forEach(([basis, tekst], i) => {
    if (G.schemas.some(x => x.van === stVan(s, i))) return;
    let naam = basis;
    for (let k = 2; G.schemas.some(x => zelfdeNaam(x.naam, naam)); k++) naam = `${basis} (${k})`;
    G.schemas.push(stSchema(nieuwId(), naam, tekst, stVan(s, i)));
    n++;
  });
  return n;
}

// Een nieuw account begint met één voorbeeld. Het vaste id zorgt dat twee toestellen die tegelijk beginnen er samen maar één krijgen.
const zetVoorbeeld = () => { G.schemas.push(stSchema('voorbeeld-pull', 'Voorbeeld Pull dag', STANDAARD.find(s => s.id === 'ppl-3').trainingen[1][1], 'standaard/voorbeeld')); };

Object.assign(DOE, {
  stOpen() { scherm.standaard = true; scherm.stToon = null; },
  stSoort(b) { scherm.stSoort = b.dataset.w; scherm.stToon = null; },
  stToon(b) { scherm.stToon = scherm.stToon === b.dataset.w ? null : b.dataset.w; },
  stNeem(b) { const n = neemStandaard(STANDAARD.find(s => s.id === b.dataset.w)); toast(n === 1 ? "1 training staat bij je schema's" : `${n} trainingen staan bij je schema's`); }
});
