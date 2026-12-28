// Scherm "Standaard schema's": kant-en-klare schema's per soort. Met één tik zet je er een kopie van bij je eigen schema's.
// Ze volgen bekende schema's van de genoemde bron. Een oefening die de app niet kent, is weggelaten of vervangen door een die erop lijkt. Staat daar een bereik, zoals 8 tot 12 herhalingen, dan staat hier het hoogste getal:
// haal je dat in alle sets, dan stelt de app voor om zwaarder te gaan.
// Een id hoort voor altijd bij hetzelfde schema. Per training: naam en dan "oefening sets herhalingen". Herhalingen 0 betekent: zoveel als je kunt.
const STANDAARD = [
  { id: 'fb-begin', soort: 'full', naam: 'Full body voor beginners', dagen: 3, voor: 'beginner', uitleg: 'Elke training je hele lichaam, met vier oefeningen. Een goed begin als je net start.', bron: 'Hevy', trainingen: [
    ['Full body A', 'b20 3 10, b0 3 12, b13 3 12, b7 3 15'],
    ['Full body B', 'b16 3 10, b69 3 12, b237 3 15, b200 3 15'],
    ['Full body C', 'b22 3 12, b76 3 12, b1 3 15, b130 3 20']] },
  { id: 'fb-2', soort: 'full', naam: 'Full body, lange dagen', dagen: 2, voor: 'alle niveaus', uitleg: 'Alles in twee langere trainingen. Handig als je weinig dagen hebt.', bron: 'Hevy', trainingen: [
    ['Full body 1', 'b13 3 12, b20 3 12, b69 3 12, b1 3 12, b226 3 15, b7 3 15, b169 3 15, b17 3 15'],
    ['Full body 2', 'b128 3 10, b14 3 10, b237 3 12, b22 3 12, b30 3 15, b200 3 15, b6 3 15, b295 3 20']] },
  { id: 'fb-kracht', soort: 'full', naam: 'Full body voor kracht', dagen: 3, voor: 'gevorderd, kracht', uitleg: 'De grote oefeningen met de stang: een zware, een gemiddelde en een lichte dag. Voor wie de techniek al kent.', bron: 'Hevy', trainingen: [
    ['Kracht zwaar', 'b20 4 6, b0 4 6, b15 3 5, b128 3 8'],
    ['Kracht gemiddeld', 'b20 4 8, b0 4 8, b14 3 8, b128 3 10, b75 3 10'],
    ['Kracht licht', 'b20 3 12, b0 3 12, b14 3 12, b128 3 12']] },
  { id: 'fb-5x5', soort: 'full', naam: 'StrongLifts 5x5', dagen: 3, voor: 'beginner, kracht', uitleg: 'Twee korte trainingen die je om en om doet, drie keer per week. Vijf sets van vijf met de stang.', bron: 'StrongLifts', trainingen: [
    ['5x5 A', 'b20 5 5, b0 5 5, b14 5 5'],
    ['5x5 B', 'b20 5 5, b128 5 5, b15 1 5']] },
  { id: 'fb-machine', soort: 'full', naam: 'Full body op machines', dagen: 2, voor: 'beginner, alleen machines', uitleg: 'De machine leidt de beweging, dus je hoeft weinig techniek te kennen.', bron: 'StrengthLog', trainingen: [
    ['Machines A', 'b22 3 10, b23 2 10, b29 3 10, b72 3 10, b311 3 10'],
    ['Machines B', 'b22 3 10, b227 2 10, b129 3 10, b13 3 10, b74 3 10']] },
  { id: 'fb-trap', soort: 'full', naam: 'Full body met afwisseling', dagen: 3, voor: 'beginner', uitleg: 'Elke dag één zware oefening vooraan, daarna lichter werk en je buik.', bron: 'Muscle & Strength', trainingen: [
    ['Full body deadlift', 'b109 3 5, b14 3 8, b16 3 10, b13 3 10, b6 2 12, b169 2 12, b308 2 45'],
    ['Full body squat', 'b247 3 5, b75 3 10, b10 3 15, b1 3 12, b25 3 20, b333 2 12'],
    ['Full body bankdrukken', 'b0 3 5, b22 3 10, b24 3 12, b17 3 15, b69 3 12, b170 2 12, b197 2 12, b337 2 12']] },
  { id: 'fb-mix', soort: 'full', naam: 'Full body, gemengd', dagen: 3, voor: 'gevorderd', uitleg: 'Stang en dumbbells, samen met pull-ups, dips en push-ups.', bron: 'Set For Set', trainingen: [
    ['Full body mix 1', 'b20 3 10, b0 3 12, b9 3 0, b17 3 20, b6 3 12, b213 3 12, b308 3 45'],
    ['Full body mix 2', 'b128 3 12, b14 3 10, b22 3 15, b3 3 0, b7 3 15, b200 3 15, b312 3 12'],
    ['Full body mix 3', 'b15 3 8, b1 3 12, b134 3 15, b75 3 12, b215 3 10, b99 3 10']] },
  { id: 'fb-db', soort: 'full', naam: 'Full body met dumbbells', dagen: 3, voor: 'beginner, alleen dumbbells', uitleg: 'Alles met dumbbells. Kan ook thuis, met een bankje.', bron: 'Muscle & Strength', trainingen: [
    ['Dumbbells 1', 'b250 3 10, b237 3 10, b90 3 10, b26 3 10, b17 2 8, b6 2 8, b198 2 8'],
    ['Dumbbells 2', 'b21 3 10, b114 3 10, b137 3 10, b31 2 8, b7 2 8, b200 2 8'],
    ['Dumbbells 3', 'b277 3 10, b237 3 10, b10 3 10, b50 3 10, b19 2 8, b187 2 8, b51 2 8']] },
  { id: 'ppl-3', soort: 'push', naam: 'Push, pull, benen', dagen: 3, voor: 'alle niveaus', uitleg: 'Eén dag duwen, één dag trekken en één dag benen. Het bekendste schema van deze soort.', bron: 'Hevy', trainingen: [
    ['Push', 'b0 3 10, b1 3 12, b16 3 12, b30 3 15, b17 3 15, b169 3 15'],
    ['Pull', 'b14 3 10, b13 3 12, b69 3 12, b121 3 12, b8 3 15, b7 3 15, b130 3 20'],
    ['Benen', 'b20 3 10, b237 3 12, b23 3 15, b227 3 15, b295 3 15, b310 3 15']] },
  { id: 'pp-2', soort: 'push', naam: 'Push en pull met benen', dagen: 2, voor: 'gevorderd', uitleg: 'Zonder aparte beendag: de benen zitten verdeeld over push en pull.', bron: 'Set For Set', trainingen: [
    ['Push met benen', 'b20 4 6, b0 4 6, b273 3 20, b16 3 10, b23 2 15, b30 2 12, b17 2 15, b200 2 15, b295 3 15'],
    ['Pull met benen', 'b15 4 5, b70 4 8, b75 3 8, b69 3 10, b24 3 15, b130 3 15, b6 3 15, b319 3 10']] },
  { id: 'ppl-6', soort: 'push', naam: 'Push, pull, benen dubbel', dagen: 6, voor: 'gevorderd', uitleg: 'Elke soort twee keer per week, met andere oefeningen. Voor wie bijna elke dag traint.', bron: 'Hevy', trainingen: [
    ['Push 1', 'b0 3 10, b129 3 12, b40 2 15, b28 2 20'],
    ['Pull 1', 'b9 3 10, b13 3 12, b6 2 15, b130 2 25'],
    ['Benen 1', 'b20 3 10, b75 3 10, b293 3 12, b226 3 15, b297 3 12'],
    ['Push 2', 'b1 3 10, b16 3 12, b207 3 15, b200 2 15'],
    ['Pull 2', 'b14 3 10, b12 3 15, b170 3 15'],
    ['Benen 2', 'b22 3 12, b21 3 15, b23 3 15, b295 3 20, b310 3 15']] },
  { id: 'ppl-zwaar', soort: 'push', naam: 'Push, pull, zware benen', dagen: 3, voor: 'gevorderd', uitleg: 'Pull begint met pull-ups. De beendag heeft squat en deadlift samen.', bron: 'Set For Set', trainingen: [
    ['Push zwaar', 'b0 3 10, b16 3 10, b1 3 10, b17 3 15, b200 3 20, b5 3 20'],
    ['Pull zwaar', 'b9 4 15, b14 4 10, b10 3 12, b121 3 20, b19 3 20, b6 3 20'],
    ['Benen zwaar', 'b20 4 8, b15 4 8, b262 3 12, b75 3 12, b25 3 15, b295 3 20']] },
  { id: 'pp-4', soort: 'push', naam: 'Push en pull met 5x5', dagen: 4, voor: 'gevorderd, kracht', uitleg: 'Elke dag begint met vijf sets van vijf. De benen zitten in alle vier de dagen.', bron: 'Set For Set', trainingen: [
    ['Push squat', 'b20 5 5, b245 3 6, b16 3 10, b30 2 12, b17 2 12, b200 2 15, b25 3 15, b319 3 5'],
    ['Pull chin-ups', 'b70 5 5, b14 3 6, b122 3 5, b116 3 10, b293 3 12, b24 3 15'],
    ['Push bankdrukken', 'b0 5 5, b128 3 6, b3 3 6, b273 3 30, b234 3 10, b295 3 15, b23 2 15'],
    ['Pull deadlift', 'b15 5 5, b229 3 6, b75 3 6, b69 3 10, b19 3 12, b130 3 12, b6 3 15']] },
  { id: 'pp-kv', soort: 'push', naam: 'Push en pull, kracht en volume', dagen: 4, voor: 'gevorderd', uitleg: 'Push en pull allebei één keer zwaar en één keer lichter met meer herhalingen.', bron: 'StrengthLog', trainingen: [
    ['Push kracht', 'b20 3 6, b0 3 6, b234 2 6, b128 3 6, b3 3 6'],
    ['Pull volume', 'b69 3 12, b75 4 10, b13 3 12, b19 3 12, b8 3 10'],
    ['Push volume', 'b23 3 12, b22 3 12, b1 3 10, b30 3 12, b17 4 12, b199 3 10'],
    ['Pull kracht', 'b15 3 5, b24 4 8, b14 3 8, b76 3 8, b130 3 10']] },
  { id: 'ppl-machine', soort: 'push', naam: 'Push, pull, benen op machines', dagen: 4, voor: 'alleen machines', uitleg: 'Twee beendagen, één push en één pull. Handig als je zonder hulp zwaar wilt trainen.', bron: 'Muscle & Strength', trainingen: [
    ['Benen machines 1', 'b245 4 8, b226 3 15, b22 4 8, b283 3 15, b25 3 20'],
    ['Push machines', 'b29 4 8, b2 3 15, b129 4 8, b132 3 15, b214 3 8, b203 3 15'],
    ['Pull machines', 'b13 4 8, b82 3 15, b72 4 8, b76 3 12, b176 3 15'],
    ['Benen machines 2', 'b249 4 8, b227 3 15, b22 3 15, b228 3 15, b297 3 20']] },
  { id: 'ppl-db', soort: 'push', naam: 'Push, pull, benen met dumbbells', dagen: 3, voor: 'alleen dumbbells', uitleg: 'Andere oefeningen dan met de stang, en rustiger voor je onderrug.', bron: 'Muscle Evo', trainingen: [
    ['Push dumbbells', 'b1 4 12, b26 4 15, b16 3 12, b17 3 20, b207 2 20, b200 2 15'],
    ['Pull dumbbells', 'b84 4 12, b59 4 15, b19 3 15, b173 2 15, b7 2 12, b306 3 25'],
    ['Benen dumbbells', 'b234 4 12, b237 4 15, b248 4 15, b232 4 15, b300 3 15']] },
  { id: 'ppl-lichaam', soort: 'push', naam: 'Push, pull, benen zonder gewichten', dagen: 3, voor: 'eigen lichaamsgewicht', uitleg: 'Je hebt alleen een optrekstang en iets om op te dippen nodig.', bron: 'Set For Set', trainingen: [
    ['Push eigen gewicht', 'b28 3 25, b167 3 15, b63 3 20, b216 3 15, b3 3 20, b213 3 20'],
    ['Pull eigen gewicht', 'b9 3 12, b70 3 12, b99 3 12, b101 2 0, b119 3 10'],
    ['Benen eigen gewicht', 'b251 3 25, b266 3 20, b276 3 15, b275 3 10, b291 3 5, b279 3 10']] },
  { id: 'split-3', soort: 'split', naam: 'Klassieke split', dagen: 3, voor: 'alle niveaus', uitleg: 'Borst met triceps, rug met biceps en benen met schouders.', bron: 'Set For Set', trainingen: [
    ['Borst en triceps', 'b0 3 10, b31 3 12, b27 3 12, b3 3 15, b200 3 15, b197 3 15'],
    ['Rug en biceps', 'b9 3 10, b14 3 10, b69 3 12, b130 3 15, b121 3 20, b6 3 10, b7 3 10'],
    ['Benen en schouders', 'b15 3 8, b20 3 10, b21 3 10, b237 3 10, b136 3 15, b17 3 15, b18 3 10, b19 3 10']] },
  { id: 'ul-4', soort: 'split', naam: 'Boven en onder', dagen: 4, voor: 'gevorderd, kracht', uitleg: 'Bovenlichaam en onderlichaam om en om, allebei twee keer per week. Begint elke dag met een zware oefening.', bron: 'StrengthLog', trainingen: [
    ['Bovenlichaam 1', 'b0 5 5, b14 4 10, b1 3 10, b13 3 10, b5 3 10, b8 3 10'],
    ['Onderlichaam 1', 'b20 5 5, b75 4 10, b23 3 10, b312 3 10'],
    ['Bovenlichaam 2', 'b128 5 5, b13 4 10, b45 3 10, b10 3 10, b5 3 10, b8 3 10'],
    ['Onderlichaam 2', 'b15 5 5, b22 3 10, b226 3 10, b318 3 10']] },
  { id: 'split-4', soort: 'split', naam: 'Split per spiergroep', dagen: 4, voor: 'alle niveaus', uitleg: 'Elke dag een andere spiergroep, met veel oefeningen per groep.', bron: 'Hevy', trainingen: [
    ['Borst en schouders', 'b26 3 12, b16 3 12, b34 3 15, b121 3 12, b17 3 15, b30 3 15'],
    ['Rug', 'b87 3 10, b76 3 12, b10 3 12, b69 3 15'],
    ['Benen', 'b20 3 10, b75 3 12, b22 3 12, b226 3 15, b23 3 15, b25 3 20'],
    ['Armen en buik', 'b170 3 10, b45 3 10, b7 3 12, b5 3 12, b172 2 15, b200 2 15, b310 3 15, b337 3 15']] },
  { id: 'ul-2', soort: 'split', naam: 'Boven en onder, kort', dagen: 2, voor: 'alle niveaus', uitleg: 'Eén dag bovenlichaam en één dag onderlichaam.', bron: 'Hevy', trainingen: [
    ['Bovenlichaam', 'b0 3 10, b14 3 10, b13 3 12, b16 3 12, b17 3 15, b8 3 15, b7 3 15, b169 3 15'],
    ['Onderlichaam', 'b20 3 10, b75 3 10, b22 3 12, b226 3 15, b25 3 20']] },
  { id: 'ulu-3', soort: 'split', naam: 'Nadruk op bovenlichaam', dagen: 3, voor: 'alle niveaus', uitleg: 'Twee keer bovenlichaam met andere oefeningen, en één beendag ertussen.', bron: 'Hevy', trainingen: [
    ['Boven zwaar', 'b0 3 10, b14 3 10, b16 3 12, b69 3 15, b121 3 15, b17 3 15, b130 3 15'],
    ['Beendag', 'b20 3 10, b75 3 10, b22 3 12, b226 3 15, b25 3 20'],
    ['Boven met armen', 'b9 3 10, b1 3 12, b13 3 12, b8 3 15, b7 3 15, b169 3 15, b200 3 20']] },
  { id: 'phul', soort: 'split', naam: 'PHUL', dagen: 4, voor: 'gevorderd, kracht', uitleg: 'Twee zware dagen voor kracht en twee dagen met meer herhalingen voor spiergroei.', bron: 'Hevy', trainingen: [
    ['Boven kracht', 'b0 4 5, b1 4 8, b14 4 8, b13 4 10, b128 3 8, b8 3 10, b199 3 10'],
    ['Onder kracht', 'b20 4 5, b15 4 5, b22 4 10, b226 3 15, b295 3 10'],
    ['Boven spiergroei', 'b27 4 12, b10 4 12, b31 4 15, b69 4 12, b17 4 15, b174 4 15, b169 4 15'],
    ['Onder spiergroei', 'b247 4 12, b270 4 12, b227 4 12, b23 4 15, b25 4 15']] },
  { id: 'ul-breed', soort: 'split', naam: 'Boven en onder met veel afwisseling', dagen: 4, voor: 'gevorderd', uitleg: 'Vier dagen met bijna geen dubbele oefeningen. Reken op langere trainingen.', bron: 'Set For Set', trainingen: [
    ['Boven A', 'b0 4 12, b136 4 12, b14 4 12, b121 3 20, b38 3 15, b175 3 15, b200 3 15, b308 3 45'],
    ['Onder A', 'b15 4 8, b22 3 15, b116 3 12, b234 3 12, b23 3 15, b24 3 15, b25 3 20, b309 3 45'],
    ['Boven B', 'b70 3 0, b128 4 10, b27 4 12, b10 3 12, b131 3 20, b3 3 0, b312 3 15'],
    ['Onder B', 'b20 4 8, b75 3 12, b262 3 12, b229 3 12, b267 3 15, b295 3 20, b338 3 15']] },
  { id: 'billen-4', soort: 'split', naam: 'Nadruk op billen', dagen: 4, voor: 'alle niveaus', uitleg: 'Twee dagen onderlichaam met veel werk voor de billen, en twee dagen bovenlichaam.', bron: 'Jefit', trainingen: [
    ['Billen en bovenbenen', 'b229 4 12, b20 3 10, b234 3 12, b243 3 20, b226 2 15'],
    ['Boven en billen 1', 'b26 3 12, b13 3 12, b16 3 12, b69 3 15, b282 2 15'],
    ['Billen en hamstrings', 'b75 3 10, b280 3 15, b273 3 12, b73 3 15'],
    ['Boven en billen 2', 'b1 3 12, b9 3 10, b17 3 15, b19 2 15, b286 2 15']] },
  { id: 'split-5', soort: 'split', naam: 'Elke dag één spiergroep', dagen: 5, voor: 'gevorderd', uitleg: 'De klassieke indeling van bodybuilders, met een eigen dag voor armen en schouders.', bron: 'Hevy', trainingen: [
    ['Borstdag', 'b26 3 10, b1 3 12, b3 3 15, b2 3 20'],
    ['Benendag', 'b20 3 10, b237 3 12, b21 3 12, b23 3 20, b226 3 15'],
    ['Rugdag', 'b14 3 10, b99 3 15, b13 3 15, b69 3 15, b10 3 15'],
    ['Armendag', 'b197 3 15, b176 3 15, b169 3 15, b6 3 15'],
    ['Schouders en buik', 'b136 3 10, b17 3 20, b154 3 20, b130 3 25, b310 3 15, b313 3 20']] }
];
const STSOORTEN = [['full', 'Full body'], ['push', 'Push/pull'], ['split', 'Split'], ['los', 'Spiergroep']];
// Losse trainingen per spiergroep, om zelf een split samen te stellen. Ze verwijzen naar een schema hierboven en de hoeveelste training, vanaf 0.
const STLOS = {
  Borst: 'split-5/0 split-3/0 split-4/0',
  Rug: 'split-5/2 split-3/1 split-4/1',
  Benen: 'split-5/1 split-4/2 split-3/2 ppl-3/2 ppl-zwaar/2 ppl-db/2 ppl-machine/0 ppl-machine/3 ppl-lichaam/2 billen-4/0 billen-4/2 ul-4/1 phul/1 phul/3',
  Schouders: 'split-5/4 split-4/0 split-3/2',
  Armen: 'split-5/3 split-4/3 split-3/0 split-3/1 ulu-3/2',
  Push: 'ppl-3/0 ppl-6/0 ppl-6/3 ppl-zwaar/0 ppl-db/0 ppl-machine/1 ppl-lichaam/0',
  Pull: 'ppl-3/1 ppl-6/1 ppl-6/4 ppl-zwaar/1 ppl-db/1 ppl-machine/2 ppl-lichaam/1',
  Boven: 'ul-2/0 ulu-3/0 ulu-3/2 ul-4/0 ul-4/2 phul/0 phul/2 ul-breed/0 ul-breed/2'
};
const stItems = tekst => tekst.split(', ').map(x => { const [id, sets, reps] = x.split(' '); return { id, sets: +sets, reps: +reps }; });
const stVan = (s, i) => `standaard/${s.id}/${i}`;
const stHeb = (s, i) => G.schemas.some(x => x.van === stVan(s, i));
const stMist = s => s.trainingen.filter((_, i) => !stHeb(s, i)).length;
const stZoek = w => { const [id, i] = w.split('/'); return [STANDAARD.find(s => s.id === id), +i]; };

const stLijst = tekst => `<ul>${stItems(tekst).map(i => `<li><span>${esc((G.oefeningen[i.id] || VAST.get(i.id)).naam)}</span> <b>${i.sets} × ${reps(i.reps)}</b></li>`).join('')}</ul>`;
// Eén regel in de lijst: links een getal in oranje, daarnaast de naam. Een tik klapt hem open.
function stRij(w, getal, eenheid, naam, onder, inhoud) {
  const open = scherm.stToon === w;
  return `<div class="st${open ? ' open' : ''}"><button class="stkop" data-doe="stToon" data-w="${w}" aria-expanded="${open}"><span class="stdag"><b>${getal}</b> ${eenheid}</span><span class="stnaam"><b>${naam}</b><small>${onder}</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>${open ? inhoud() : ''}</div>`;
}
const stBron = s => `<p class="mut bron">Naar een schema van ${s.bron}</p>`;
function stSchemaRij(s) {
  return stRij(s.id, s.dagen, 'dagen', s.naam, hoofdletter(s.voor), () => {
    const mist = stMist(s);
    return `<p class="mut">${s.uitleg}</p>${s.trainingen.map(([naam, tekst], i) => `<div class="rij stdeel"><h2>${naam}</h2><button class="link" data-doe="stNeemLos" data-w="${s.id}/${i}" aria-label="${naam} ${stHeb(s, i) ? 'is toegevoegd' : 'los toevoegen'}" ${stHeb(s, i) ? 'disabled' : ''}>${stHeb(s, i) ? 'Toegevoegd' : '+ Voeg toe'}</button></div>${stLijst(tekst)}`).join('')}
      <button class="go" data-doe="stNeem" data-w="${s.id}" ${mist ? '' : 'disabled'}>${!mist ? 'Toegevoegd' : mist < s.trainingen.length ? 'Zet de rest erbij' : `Zet alle ${mist} bij mijn schema's`}</button>${stBron(s)}`;
  });
}
function stLosRij(w) {
  const [s, i] = stZoek(w), [naam, tekst] = s.trainingen[i], heb = stHeb(s, i);
  return stRij(w, stItems(tekst).length, 'oef.', naam, heb ? '<span class="stheb">Staat bij je schema\'s</span>' : `Uit ${s.naam}`,
    () => `${stLijst(tekst)}<button class="go" data-doe="stNeemLos" data-w="${w}" ${heb ? 'disabled' : ''}>${heb ? 'Toegevoegd' : "Zet bij mijn schema's"}</button>${stBron(s)}`);
}

function standaardScherm() {
  const soort = scherm.stSoort || 'full', los = soort === 'los', groep = scherm.stGroep || 'Borst';
  return `<div class="top"><div class="rij"><span class="mut">Schema's</span><button class="link" data-doe="terug">Terug</button></div><h1>Standaard schema's</h1></div><div class="pad">
    <div class="keus vier stsoort" role="group" aria-label="Soort schema">${STSOORTEN.map(([w, t]) => `<button data-doe="stSoort" data-w="${w}" aria-pressed="${w === soort}">${t}</button>`).join('')}</div>
    ${los ? `<p class="mut">Stel zelf je split samen. Kies per dag een losse training.</p><div class="stgroep" role="group" aria-label="Spiergroep">${Object.keys(STLOS).map(g => `<button data-doe="stGroep" data-w="${g}" aria-pressed="${g === groep}">${g}</button>`).join('')}</div>` : ''}
    <div class="stlijst">${los ? STLOS[groep].split(' ').map(stLosRij).join('') : STANDAARD.filter(s => s.soort === soort).map(stSchemaRij).join('')}</div>
    <p class="mut klein13">Je kunt alles daarna zelf aanpassen. Begin met een gewicht waarmee je alle herhalingen netjes haalt.</p></div>`;
}

// Maakt van een training uit de lijst een eigen schema. Net als een kopie uit je groep deel je die niet vanzelf.
function stSchema(id, naam, tekst, van) {
  const items = stItems(tekst).map(i => ({ oefening: G.oefeningen[i.id] ? i.id : pakOefening(VAST.get(i.id).naam), sets: i.sets, reps: i.reps }));
  return { id, naam, items, prive: true, van };
}
// Zet één training erbij. Is de naam al bezet, dan komt er een nummer achter.
function neemLos(s, i) {
  if (stHeb(s, i)) return;
  const [basis, tekst] = s.trainingen[i];
  let naam = basis;
  for (let k = 2; G.schemas.some(x => zelfdeNaam(x.naam, naam)); k++) naam = `${basis} (${k})`;
  G.schemas.push(stSchema(nieuwId(), naam, tekst, stVan(s, i)));
  return naam;
}
// Zet alle trainingen van een schema erbij. Wat je al hebt, slaat hij over.
const neemStandaard = s => s.trainingen.filter((_, i) => neemLos(s, i)).length;

// Een nieuw account begint met één voorbeeld. Het vaste id zorgt dat twee toestellen die tegelijk beginnen er samen maar één krijgen.
const zetVoorbeeld = () => { G.schemas.push(stSchema('voorbeeld-pull', 'Voorbeeld Pull dag', STANDAARD.find(s => s.id === 'ppl-3').trainingen[1][1], 'standaard/voorbeeld')); };

Object.assign(DOE, {
  stOpen() { scherm.standaard = true; scherm.stToon = null; },
  stSoort(b) { scherm.stSoort = b.dataset.w; scherm.stToon = null; },
  stGroep(b) { scherm.stGroep = b.dataset.w; scherm.stToon = null; },
  stNeemLos(b) { const naam = neemLos(...stZoek(b.dataset.w)); if (naam) toast(`${naam} staat bij je schema's`); },
  stToon(b) { scherm.stToon = scherm.stToon === b.dataset.w ? null : b.dataset.w; },
  stNeem(b) { const n = neemStandaard(STANDAARD.find(s => s.id === b.dataset.w)); toast(n === 1 ? "1 training staat bij je schema's" : `${n} trainingen staan bij je schema's`); }
});
