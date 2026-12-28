// Trainingen overzetten uit Strong en Hevy. Je kiest het exportbestand (CSV) in de AI-chat.
// De app leest het bestand zelf, zodat datums, gewichten en herhalingen precies kloppen. Het bestand gaat nergens heen.
// Alleen namen van oefeningen die de app niet kent, gaan naar de AI, en alleen als je daarop tikt.
// Er wordt pas iets bewaard als je het hebt gecontroleerd en op Overzetten tikt.
class BestandFout extends Error {}

// Hoe een oefening in Strong en Hevy heet. Alleen namen die maar één ding kunnen betekenen, de rest controleer je zelf.
// De volgorde van de woorden, hoofdletters, haakjes en een s achteraan maken niet uit: "Bench Press (Barbell)" is ook "Barbell bench press".
const ANDERE_NAMEN = {
  b0: 'bench press barbell, bench press, flat bench press barbell', b1: 'incline bench press dumbbell, incline press dumbbell', b2: 'pec deck machine, pec deck, butterfly pec deck, chest fly machine', b3: 'chest dip, triceps dip, dip, chest dip weighted, triceps dip weighted',
  b26: 'bench press dumbbell', b27: 'incline bench press barbell, incline bench press', b28: 'push up, push up weighted', b29: 'chest press machine', b30: 'cable crossover, cable fly crossover', b31: 'chest fly dumbbell', b32: 'bench press smith machine', b33: 'incline bench press smith machine', b34: 'incline chest press machine', b35: 'decline bench press barbell', b36: 'decline bench press dumbbell', b37: 'decline chest press machine', b38: 'incline chest fly dumbbell', b39: 'decline chest fly dumbbell', b40: 'low cable fly crossover',
  b45: 'bench press close grip barbell', b46: 'bench press wide grip barbell', b51: 'squeeze press dumbbell', b52: 'floor press barbell', b53: 'floor press dumbbell', b59: 'pullover dumbbell', b62: 'kneeling push up, push up knees',
  b9: 'pull up, pull up weighted, wide pull up', b13: 'lat pulldown cable, lat pulldown, lat pulldown wide grip cable', b79: 'lat pulldown machine', b11: 'lat pulldown close grip cable', b76: 'reverse grip lat pulldown cable, lat pulldown underhand cable', b12: 'straight arm lat pulldown cable', b78: 'single arm lat pulldown, single arm lat pulldown cable',
  b15: 'deadlift barbell', b14: 'bent over row barbell, barbell row', b89: 'bent over row underhand barbell', b10: 'bent over one arm row dumbbell, dumbbell row, single arm dumbbell row, one arm dumbbell row', b90: 'bent over row dumbbell', b69: 'seated row cable, seated cable row, seated cable row v grip cable', b94: 'seated wide grip row cable, seated cable row bar wide grip', b72: 'seated row machine', b70: 'chin up, chin up weighted', b71: 't bar row', b73: 'back extension, back extension hyperextension, hyperextension', b74: 'back extension machine',
  b75: 'romanian deadlift barbell', b87: 'pendlay row barbell, pendlay row', b99: 'inverted row, inverted row bodyweight', b107: 'muscle up', b108: 'sumo deadlift barbell, sumo deadlift', b109: 'trap bar deadlift, deadlift trap bar', b110: 'rack pull barbell, rack pull', b113: 'deadlift smith machine', b114: 'deadlift dumbbell', b115: 'deadlift kettlebell', b116: 'good morning barbell', b119: 'superman', b121: 'shrug dumbbell', b122: 'shrug barbell', b123: 'shrug machine', b124: 'shrug smith machine', b125: 'shrug cable',
  b16: 'shoulder press dumbbell, seated overhead press dumbbell, seated shoulder press dumbbell', b128: 'overhead press barbell, overhead press, standing military press barbell, strict military press barbell, military press barbell', b129: 'shoulder press machine, shoulder press machine plate', b134: 'arnold press dumbbell, arnold press', b135: 'overhead press smith machine, shoulder press smith machine', b136: 'seated overhead press barbell, seated military press barbell', b141: 'push press, push press barbell',
  b17: 'lateral raise dumbbell, lateral raise', b131: 'lateral raise cable', b132: 'lateral raise machine', b148: 'seated lateral raise dumbbell', b18: 'front raise dumbbell, front raise', b154: 'front raise cable', b155: 'front raise barbell', b156: 'front raise plate', b19: 'reverse fly dumbbell, rear delt reverse fly dumbbell, rear delt fly dumbbell', b133: 'reverse fly machine, rear delt reverse fly machine', b151: 'reverse fly cable, rear delt reverse fly cable', b130: 'face pull, face pull cable', b159: 'upright row barbell', b160: 'upright row dumbbell', b161: 'upright row cable', b166: 'band pullapart, band pull apart', b167: 'pike pushup, pike push up', b168: 'handstand push up',
  b6: 'bicep curl dumbbell, bicep curl', b7: 'hammer curl dumbbell, hammer curl', b8: 'bicep curl barbell, barbell curl', b170: 'ez bar bicep curl, bicep curl ez bar', b172: 'preacher curl machine', b173: 'preacher curl dumbbell', b174: 'seated incline curl dumbbell, incline curl dumbbell', b175: 'bicep curl cable', b176: 'bicep curl machine', b179: 'hammer curl cable, rope hammer curl', b182: 'cross body hammer curl', b183: 'concentration curl, concentration curl dumbbell', b184: 'spider curl, spider curl dumbbell', b187: 'zottman curl, zottman curl dumbbell', b191: 'reverse curl barbell', b193: 'reverse curl dumbbell', b194: 'reverse curl cable',
  b5: 'triceps pushdown, triceps pushdown cable, triceps pushdown cable straight bar', b169: 'triceps rope pushdown', b4: 'overhead triceps extension cable, cable overhead triceps extension', b198: 'skullcrusher dumbbell', b199: 'skullcrusher barbell', b200: 'triceps extension dumbbell, overhead triceps extension dumbbell', b203: 'triceps extension machine', b207: 'triceps kickback dumbbell', b208: 'triceps kickback cable', b213: 'bench dip', b214: 'seated dip machine, dip machine', b215: 'diamond push up',
  b217: 'wrist curl barbell', b218: 'wrist curl dumbbell', b224: 'dead hang',
  b20: 'squat barbell, back squat barbell', b22: 'leg press, leg press machine, leg press horizontal machine', b23: 'leg extension machine, leg extension', b24: 'leg curl machine', b226: 'lying leg curl machine, lying leg curl', b227: 'seated leg curl machine, seated leg curl', b228: 'standing leg curl, standing leg curl machine', b21: 'lunge dumbbell', b270: 'lunge barbell', b272: 'lunge bodyweight', b273: 'walking lunge, walking lunge dumbbell', b274: 'reverse lunge dumbbell', b277: 'step up, dumbbell step up',
  b229: 'hip thrust barbell, hip thrust', b230: 'hip thrust machine', b231: 'hip thrust smith machine', b234: 'bulgarian split squat, bulgarian split squat dumbbell', b235: 'bulgarian split squat barbell', b237: 'romanian deadlift dumbbell', b238: 'single leg romanian deadlift dumbbell', b242: 'stiff leg deadlift barbell, straight leg deadlift', b243: 'hip abduction machine, hip abductor machine', b244: 'hip adduction machine, hip adductor machine', b245: 'hack squat machine, hack squat', b246: 'hack squat barbell',
  b247: 'front squat barbell, front squat', b248: 'goblet squat, goblet squat kettlebell, goblet squat dumbbell', b249: 'squat smith machine', b250: 'squat dumbbell', b251: 'squat bodyweight', b252: 'box squat barbell, box squat', b254: 'pendulum squat machine, pendulum squat', b255: 'belt squat machine, belt squat', b257: 'zercher squat, zercher squat barbell', b260: 'sumo squat dumbbell', b261: 'overhead squat barbell, overhead squat', b262: 'split squat dumbbell', b264: 'sissy squat', b265: 'pistol squat', b266: 'jump squat',
  b267: 'single leg press machine', b268: 'single leg extension', b278: 'box jump', b279: 'glute bridge', b280: 'glute bridge barbell', b281: 'single leg glute bridge', b282: 'standing cable glute kickback, cable kickback', b283: 'glute kickback machine', b286: 'cable pull through', b289: 'lateral band walk', b290: 'clamshell', b291: 'nordic hamstring curl', b293: 'glute ham raise', b295: 'seated calf raise, seated calf raise plate loaded, seated calf raise machine', b25: 'standing calf raise machine', b296: 'calf press on leg press, calf press machine', b297: 'standing calf raise smith machine, standing calf raise smith', b298: 'standing calf raise dumbbell', b299: 'standing calf raise barbell', b302: 'donkey calf raise', b305: 'wall sit',
  b306: 'crunch', b307: 'sit up', b308: 'plank', b309: 'side plank', b310: 'cable crunch', b311: 'crunch machine', b312: 'hanging leg raise', b313: 'hanging knee raise', b314: 'lying leg raise', b315: 'knee raise captain chair, knee raise parallel bar', b316: 'leg raise parallel bar', b317: 'russian twist, russian twist weighted, russian twist bodyweight', b318: 'ab wheel', b320: 'bicycle crunch', b321: 'reverse crunch', b322: 'decline sit up', b323: 'decline crunch, decline crunch weighted', b326: 'mountain climber', b327: 'v up', b328: 'toe touch', b329: 'heel tap', b330: 'flutter kick', b331: 'toe to bar', b332: 'dragon flag', b333: 'dead bug', b335: 'hollow hold', b337: 'pallof press', b339: 'side bend dumbbell', b340: 'side bend cable', b341: 'torso rotation machine, torso rotation',
  b346: 'kettlebell swing', b347: 'farmer walk', b349: 'power clean', b350: 'hang clean', b351: 'clean and jerk', b352: 'clean and press', b353: 'snatch, snatch barbell', b354: 'power snatch', b355: 'high pull', b356: 'thruster barbell', b357: 'thruster dumbbell', b360: 'turkish get up', b361: 'renegade row dumbbell, renegade row', b363: 'burpee', b364: 'wall ball', b365: 'ball slam', b366: 'sled push', b367: 'sled pull'
};
const naamSleutel = t => kaal(String(t).replace(/['’]s?\b/g, '')).split(' ').map(w => w.length > 2 ? w.replace(/s$/, '') : w).sort().join(' ');
let naamLijst;
function bekendeNaam(naam) {
  if (!naamLijst) {
    naamLijst = new Map();
    // Passen er twee oefeningen bij dezelfde woorden, zoals van laag naar hoog en van hoog naar laag, dan kiest de app niet zelf.
    const zet = (n, id) => { const s = naamSleutel(n); naamLijst.set(s, naamLijst.has(s) && naamLijst.get(s) !== id ? undefined : id); };
    for (const o of OEFENINGEN) zet(o.naam, o.id);
    for (const [id, namen] of Object.entries(ANDERE_NAMEN)) namen.split(', ').forEach(n => zet(n, id));
  }
  return zoekOefening(naam) || naamLijst.get(naamSleutel(naam));
}
const CARDIO = /treadmill|running|\bruns?\b|cycling|\bbike|spinning|elliptical|rowing machine|stair ?(master|machine|climb)|climbing|hiking|swimming|jump rope|\bwalking$|aerobics|skating|skiing|yoga|stretching|pilates/i;
const MET_HULP = /assisted|\bhulp\b/i;   // Bij oefeningen met hulp maakt meer gewicht het lichter. Die horen dus niet bij de gewone oefening.

// Leest een CSV-bestand: velden tussen aanhalingstekens mogen komma's en nieuwe regels bevatten.
function leesCsv(t) {
  t = t.replace(/^\uFEFF/, '');
  const kop = t.slice(0, (t + '\n').search(/[\r\n]/)).replace(/"[^"]*"/g, ''), tel = s => kop.split(s).length;
  const scheid = [';', '\t'].reduce((b, s) => tel(s) > tel(b) ? s : b, ',');
  const rijen = [];
  let rij = [], veld = '', open = false;
  const af = () => { rij.push(veld); veld = ''; }, klaarRij = () => { af(); if (rij.some(v => v.trim())) rijen.push(rij); rij = []; };
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (open) { if (c !== '"') veld += c; else if (t[i + 1] === '"') { veld += c; i++; } else open = false; }
    else if (c === '"' && !veld) open = true;
    else if (c === scheid) af();
    else if (c === '\n' || c === '\r') klaarRij();
    else veld += c;
  }
  klaarRij();
  return rijen;
}
// Een getal met een punt of een komma. Staan ze er allebei in, dan is de laatste het decimaalteken.
function csvGetal(t) {
  t = String(t ?? '').replace(/[\s\u00a0]/g, '');
  if (!/^-?[\d.,]+$/.test(t)) return undefined;
  const n = Number(t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replaceAll('.', '').replace(',', '.') : t.replaceAll(',', ''));
  return Number.isFinite(n) ? n : undefined;
}

// Strong en Hevy schrijven de maand in de taal van de telefoon: "15 Jan 2024, 08:30", "15 mrt. 2024" of "Feb 3, 2024, 6:15 PM".
const MAANDEN = [/^(jan|ene|gen)/, /^(feb|fev)/, /^(mar|mrt|maa|marz)/, /^(apr|avr|abr)/, /^(may|mei|mai|mag)/, /^(jun|juin|giu)/, /^(jul|juil|lug)/, /^(aug|aou|ago)/, /^(sep|set)/, /^(oct|okt|out|ott)/, /^nov/, /^(dec|dez|dic)/];
function csvTijd(tekst, dagEerst) {
  const t = String(tekst ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u00a0\u202f]/g, ' ').toLowerCase().trim();
  let j, m, d, r, rest;
  if (/^\d{4}-\d\d-\d\dt.*(z|[+-]\d\d:?\d\d)$/.test(t)) {
    const x = new Date(t.toUpperCase());
    return isNaN(x) ? null : x;
  }
  if (r = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(t)) [, j, m, d] = r;
  else if (r = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/.exec(t)) [, d, m, j] = dagEerst ? r : [r[0], r[2], r[1], r[3]];
  else if (r = /^(\d{1,2})\.? (?:de )?([a-z]+)\.?,? (?:de )?(\d{4})/.exec(t)) { [, d, m, j] = r; m = MAANDEN.findIndex(x => x.test(m)) + 1; }
  else if (r = /^([a-z]+)\.? (\d{1,2}),? (\d{4})/.exec(t)) { [, m, d, j] = r; m = MAANDEN.findIndex(x => x.test(m)) + 1; }
  else return null;
  rest = /(\d{1,2})[:.](\d\d)(?:[:.](\d\d))?\s*([ap])?/.exec(t.slice(r[0].length));
  const uur = rest ? rest[4] ? rest[1] % 12 + (rest[4] === 'p' ? 12 : 0) : +rest[1] : 0, x = new Date(+j, m - 1, +d, uur, rest ? +rest[2] : 0);
  return x.getFullYear() === +j && x.getMonth() === m - 1 && x.getDate() === +d ? x : null;
}
// "1h 5m", "45m" of een aantal seconden, in minuten.
function csvDuur(t, seconden) {
  t = String(t ?? '').trim();
  if (seconden || /^\d+$/.test(t)) return csvGetal(t) / 60;
  const u = /(\d+)\s*(h|u)/i.exec(t), m = /(\d+)\s*m/i.exec(t);
  return u || m ? (u ? +u[1] * 60 : 0) + (m ? +m[1] : 0) : undefined;
}

// Maakt van het bestand een lijst trainingen. Gewichten blijven nog zoals ze in het bestand staan, want soms moet je zelf kiezen tussen kilo en pond.
function leesExport(tekst) {
  const [kop = [], ...rijen] = leesCsv(tekst), koppen = kop.map(k => kaal(k.replace('#', ' nr')));
  const plek = (...n) => { for (const x of n) { const i = koppen.indexOf(x); if (i >= 0) return i; } return -1; };
  const hevy = plek('exercise title') >= 0 && plek('start time') >= 0;
  const K = hevy
    ? { tijd: plek('start time'), eind: plek('end time'), titel: plek('title'), oef: plek('exercise title'), soort: plek('set type'), kg: plek('weight kg'), lb: plek('weight lbs', 'weight lb'), reps: plek('reps'), sec: plek('duration seconds'), km: plek('distance km'), mijl: plek('distance miles') }
    : { nr: plek('workout nr'), tijd: plek('date'), titel: plek('workout name'), oef: plek('exercise name'), soort: plek('set order'), kg: plek('weight kg'), lb: plek('weight lbs', 'weight lb'), los: plek('weight'), eenheid: plek('weight unit'), reps: plek('reps'), sec: plek('seconds'), meter: plek('distance meters'), duur: plek('duration', 'workout duration'), duurSec: plek('duration sec') };
  if (K.tijd < 0 || K.oef < 0 || K.soort < 0 && !hevy || K.reps < 0) {
    if (koppen.includes('measurement type') || koppen.some(k => /^(fat percent|waist)/.test(k))) throw new BestandFout('Dit bestand bevat lichaamsmaten. Kies het bestand met je trainingen.');
    throw new BestandFout('Dit is geen exportbestand van Strong of Hevy dat de app kent. Zet de taal van die app op Engels, exporteer opnieuw en kies het CSV-bestand.');
  }
  const van = (r, k) => K[k] >= 0 ? (r[K[k]] ?? '').trim() : '';
  // Bij datums als 03/04/2024 beslist het hele bestand of de dag of de maand vooraan staat.
  const dagEerst = !rijen.some(r => /^\d{1,2}[-/.](1[3-9]|2\d|3[01])[-/.]\d{4}/.test(van(r, 'tijd')));
  const uit = new Map(), morgen = Date.now() + 864e5;
  let opwarm = 0, onleesbaar = 0, onzeker = false;
  for (const r of rijen) {
    const soort = van(r, 'soort').toLowerCase(), oef = van(r, 'oef');
    if (/rest|note/.test(soort) || !oef) continue;
    if (/^w/.test(soort)) { opwarm++; continue; }
    const tijd = csvTijd(van(r, 'tijd'), dagEerst);
    if (!tijd || tijd > morgen || tijd.getFullYear() < 1980) { onleesbaar++; continue; }
    const sleutel = [van(r, 'nr'), +tijd, van(r, 'titel')].join('|');
    let t = uit.get(sleutel);
    if (!t) {
      const einde = hevy && csvTijd(van(r, 'eind'), dagEerst), min = Math.round(hevy ? einde && (einde - tijd) / 6e4 : van(r, 'duurSec') ? csvDuur(van(r, 'duurSec'), true) : csvDuur(van(r, 'duur')));
      uit.set(sleutel, t = { tijd, naam: hoofdletter(van(r, 'titel')).slice(0, 60) || 'Training', ...(min > 0 && min <= 600 ? { minuten: min } : {}), oef: new Map() });
    }
    const pond = csvGetal(van(r, 'lb')), kilo = csvGetal(van(r, 'kg')), los = csvGetal(van(r, 'los')), e = van(r, 'eenheid').toLowerCase();
    const s = { w: Math.max(0, kilo ?? pond ?? los ?? 0), e: kilo !== undefined ? 'kg' : pond !== undefined ? 'lb' : /^(lb|pound|pond)/.test(e) ? 'lb' : /^k/.test(e) ? 'kg' : '',
      reps: csvGetal(van(r, 'reps')) || 0, sec: csvGetal(van(r, 'sec')) || 0, m: csvGetal(van(r, 'meter')) || (csvGetal(van(r, 'km')) || 0) * 1000 || (csvGetal(van(r, 'mijl')) || 0) * 1609.344 };
    if (!s.reps && !s.sec && !s.m) continue;
    if (s.w && !s.e) onzeker = true;
    if (!t.oef.has(oef)) t.oef.set(oef, []);
    t.oef.get(oef).push(s);
  }
  // De code van een training hangt alleen af van het moment. Kies je een bestand nog een keer, dan herkent de app wat er al in staat.
  const codes = new Set(), trainingen = [...uit.values()].filter(t => t.oef.size).sort((a, b) => a.tijd - b.tijd).map(({ tijd, oef, ...t }) => {
    const twee = n => String(n).padStart(2, '0'), datum = dagSleutel(tijd), basis = `imp-${datum.replaceAll('-', '')}${twee(tijd.getHours())}${twee(tijd.getMinutes())}`;
    let id = basis;
    for (let n = 2; codes.has(id); n++) id = `${basis}-${n}`;
    codes.add(id);
    return { id, datum, ...t, oef: [...oef].map(([naam, sets]) => ({ naam, sets })) };
  });
  if (!trainingen.length) throw new BestandFout('In dit bestand staan geen trainingen die de app kan lezen.');
  return { bron: hevy ? 'Hevy' : 'Strong', trainingen, opwarm, onleesbaar, onzeker };
}
async function leesTekst(bestand) {
  if (bestand.size > 30e6) throw new BestandFout('Dit bestand is te groot.');
  const b = new Uint8Array(await bestand.arrayBuffer());
  if (b[0] === 0x50 && b[1] === 0x4B) throw new BestandFout('Dit is een zip- of Excel-bestand. Pak het eerst uit of kies het CSV-bestand.');
  if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
}

// Per oefening uit het bestand: waar gaat hij heen? id = een oefening in de app, nieuw = zelf toevoegen, over = niet overzetten.
// hoe: 'herkend', 'onbekend', 'ai' (voorstel van de AI) of 'zelf'.
function maakKoppeling(trainingen) {
  const uit = new Map();
  for (const t of trainingen) for (const o of t.oef) {
    const k = uit.get(o.naam) || { n: 0, reps: false, sec: false };
    k.n++;
    for (const s of o.sets) if (s.reps) k.reps = true; else if (s.sec && !s.m) k.sec = true;
    uit.set(o.naam, k);
  }
  for (const [naam, k] of uit) {
    const id = MET_HULP.test(naam) ? zoekOefening(naam) : bekendeNaam(naam);
    // Rennen en fietsen kent de app niet. Oefeningen op tijd, zoals een plank, wel.
    if (id) Object.assign(k, { doel: id, hoe: 'herkend' });
    else if (CARDIO.test(naam) || (!k.reps && !k.sec)) Object.assign(k, { doel: 'over', hoe: 'herkend' });
    else Object.assign(k, { doel: 'nieuw', hoe: 'onbekend' });
  }
  return uit;
}
const eigenNaam = (naam, k) => (hoofdletter(naam).slice(0, k.reps ? 40 : 29) + (k.reps ? '' : ' (seconden)'));
const doelNaam = (naam, k) => k.doel === 'over' ? 'Niet overzetten' : k.doel === 'nieuw' ? eigenNaam(naam, k) : (G.oefeningen[k.doel] || VAST.get(k.doel)).naam;
const inKilo = (s, eenheid) => (s.e || eenheid) === 'lb' ? Math.round(s.w * 4.5359237) / 10 : Math.round(s.w * 100) / 100;

// Rekent uit wat er in je geschiedenis komt. Een nieuwe oefening heet hier nog "nieuw:" met de naam uit het bestand erachter.
function rekenUit(I) {
  const hier = new Set(G.trainingen.map(t => t.id)), dagen = new Set(G.trainingen.filter(t => !t.id.startsWith('imp-')).map(t => t.datum));
  const uit = { lijst: [], al: [], dag: 0, leeg: 0, sets: 0, zwaarst: null };
  for (const t of I.trainingen) {
    if (hier.has(t.id)) { uit.al.push(t.id); continue; }
    if (dagen.has(t.datum)) { uit.dag++; if (!I.ookDagen) continue; }
    const perDoel = new Map();
    for (const o of t.oef) {
      const k = I.namen.get(o.naam);
      if (k.doel === 'over') continue;
      const naam = doelNaam(o.naam, k), id = k.doel === 'nieuw' ? 'nieuw:' + o.naam : k.doel;
      for (const s of o.sets) {
        const aantal = Math.round((/\(meters\)$/.test(naam) ? s.m : /\(seconden\)$/.test(naam) ? s.sec : 0) || s.reps || (k.reps ? 0 : s.sec)), kg = inKilo(s, I.eenheid);
        if (!(aantal > 0 && aantal < 1000 && kg < 1000)) continue;
        if (!perDoel.has(id)) perDoel.set(id, []);
        perDoel.get(id).push({ kg, reps: aantal });
        uit.sets++;
        if (kg && !(uit.zwaarst?.kg >= kg)) uit.zwaarst = { kg, naam };
      }
    }
    const { oef, ...rest } = t, training = { ...rest, oefeningen: [...perDoel].map(([oefening, sets]) => ({ oefening, sets })) };
    // Online past een training tot 30.000 tekens. Dat is ruim 1.000 sets, dus een langere is geen echte training.
    if (perDoel.size && JSON.stringify(training).length < 29000) uit.lijst.push(training); else uit.leeg++;
  }
  return uit;
}

function zetOver(I) {
  const { lijst } = rekenUit(I), nieuw = new Map(), gemaakt = [];
  const codeVan = sleutel => {
    if (!sleutel.startsWith('nieuw:')) return neemOefening(sleutel);
    if (!nieuw.has(sleutel)) {
      const bron = sleutel.slice(6), naam = eigenNaam(bron, I.namen.get(bron));
      let vrij = naam;
      for (let n = 2; zoekOefening(vrij); n++) vrij = `${naam.slice(0, 37)} ${n}`;
      const id = maakOefening(vrij);
      if (MET_HULP.test(bron)) G.oefeningen[id].eigen = false;
      gemaakt.push(id);
      nieuw.set(sleutel, id);
    }
    return nieuw.get(sleutel);
  };
  for (const t of lijst) for (const o of t.oefeningen) o.oefening = codeVan(o.oefening);
  G.trainingen.push(...lijst);
  lijst.forEach(t => nietMeerGewist(t.id));
  maakHeel();
  I.klaar = { ids: lijst.map(t => t.id), gemaakt };
}
// Haalt overgezette trainingen weer weg, met de oefeningen die daarvoor zijn gemaakt en nergens anders voor gebruikt worden.
function haalOverzetWeg(ids, gemaakt = []) {
  verwijderTrainingen(ids);
  const gebruikt = new Set([...G.trainingen.flatMap(t => t.oefeningen), ...G.schemas.flatMap(s => s.items), ...(G.bezig?.items || [])].map(x => x.oefening));
  for (const id of gemaakt) if (!gebruikt.has(id)) delete G.oefeningen[id];
}

// De AI krijgt alleen de namen die de app niet kent, en geeft per naam de oefening uit de app die hetzelfde is.
const vraagNamen = I => [...I.namen].filter(([naam, k]) => k.hoe === 'onbekend' && k.doel === 'nieuw' && !MET_HULP.test(naam)).map(([naam]) => naam);
const koppelVraag = namen => `Koppel namen van oefeningen uit een andere app aan de lijst met oefeningen. Dit is geen vraag om een trainingsschema.
Geef één training met de naam "Koppeling". Zet daarin voor elke naam hieronder één oefening: naam = de naam precies zoals hij hieronder staat, id = de code van dezelfde oefening uit de lijst, sets = 1, reps = 1.
Beweging, materiaal en houding moeten kloppen. Staat dezelfde oefening niet in de lijst, laat de naam dan weg. Kies nooit iets dat er alleen op lijkt. Je antwoord is "Klaar".

${namen.join('\n')}`;
async function vraagKoppeling(I) {
  const namen = vraagNamen(I);
  if (!namen.length || I.bezig) return;
  I.bezig = true; I.fout = '';
  tekenChat();
  try {
    for (let i = 0; i < namen.length;) {
      // Een bericht mag 3000 tekens zijn, en een antwoord met 50 namen past ruim.
      const deel = [];
      while (i < namen.length && deel.length < 50 && koppelVraag([...deel, namen[i].slice(0, 100)]).length < 3000) deel.push(namen[i++].slice(0, 100));
      const d = await vraagAiServer({ berichten: [{ van: 'ik', tekst: koppelVraag(deel) }] });
      for (const x of (Array.isArray(d.schema) ? d.schema : []).flatMap(t => Array.isArray(t?.oefeningen) ? t.oefeningen : [])) {
        const naam = namen.find(n => typeof x?.naam === 'string' && zelfdeNaam(n.slice(0, 100), x.naam)), k = I.namen.get(naam);
        if (k?.hoe === 'onbekend' && VAST.has(x.id)) Object.assign(k, { doel: x.id, hoe: 'ai' });
      }
    }
    I.gevraagd = true;
  } catch (e) { I.fout = e instanceof AccountFout ? e.message : 'Geen verbinding met de AI. Je kunt de oefeningen ook zelf koppelen.'; }
  I.bezig = false;
  if (chat.inlaad === I) tekenChat();
}

const aantal = (n, een, meer) => `${n.toLocaleString('nl-NL')} ${n === 1 ? een : meer}`;
const koppelRij = ([naam, k]) => `<button class="koppel" data-doe="oKies" data-w="${esc(naam)}"><span><small>${esc(naam)}, ${k.n}x</small><b class="${k.doel === 'over' ? 'mut' : ''}">${esc(doelNaam(naam, k))}</b>${k.doel === 'nieuw' ? '<small>Nieuwe oefening</small>' : k.hoe === 'ai' ? '<small>Voorstel van de AI</small>' : ''}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`;
function overzetBlok() {
  const I = chat.inlaad;
  if (!I) return '';
  const bel = `<div class="bel ik"><span class="lees">Jij: </span>${esc(I.bestand)}</div>`;
  if (I.mis) return `${bel}<p role="alert">${esc(I.mis)}</p><button class="alt" data-doe="oBestand">Ander bestand kiezen</button>`;
  if (I.klaar) return `${bel}<div class="voorstel overzet" id="overzet"><h2>${aantal(I.klaar.ids.length, 'training', 'trainingen')} overgezet</h2>
    <p class="mut">Je ziet ze op je dashboard. Bij het trainen staat je vorige keer nu al ingevuld.</p>
    <button class="go" data-doe="oSchema">Maak er een schema van</button>
    ${trainingenMee() ? '' : '<p class="mut klein13">Dit zet Mijn trainingen gebruiken aan. De AI van Google ziet dan je oefeningen, sets en gewichten van 12 weken.</p>'}
    <button class="link links" data-doe="oTerug">${I.zeker ? 'Zeker weten? Tik nog een keer' : 'Overzetten ongedaan maken'}</button></div>`;
  const u = rekenUit(I), alle = [...I.namen].sort((a, b) => b[1].n - a[1].n), kijk = alle.filter(([, k]) => k.hoe !== 'herkend'), herkend = alle.filter(([, k]) => k.hoe === 'herkend'), vraag = vraagNamen(I);
  const over = [u.al.length && `${aantal(u.al.length, 'training staat', 'trainingen staan')} al in TrainClub.`, I.opwarm && `${aantal(I.opwarm, 'opwarmset gaat', 'opwarmsets gaan')} niet mee.`, u.leeg && `${aantal(u.leeg, 'training heeft', 'trainingen hebben')} geen sets om over te zetten, bijvoorbeeld alleen cardio.`, I.onleesbaar && `${aantal(I.onleesbaar, 'regel heeft', 'regels hebben')} geen leesbare datum.`].filter(Boolean).join(' ');
  return `${bel}<div class="voorstel overzet" id="overzet"><h2>${u.lijst.length ? `${aantal(u.lijst.length, 'training', 'trainingen')} uit ${I.bron}` : 'Niets nieuws om over te zetten'}</h2>
    ${u.lijst.length ? `<p class="mut">${kort(u.lijst[0].datum)}${u.lijst.length > 1 ? ` tot en met ${kort(u.lijst.at(-1).datum)}` : ''}, ${aantal(u.sets, 'set', 'sets')}.</p>` : ''}${over ? `<p class="mut">${over}</p>` : ''}
    ${u.dag ? `<button class="rij deelknop" role="switch" aria-checked="${!!I.ookDagen}" data-doe="oDagen"><span>Ook dagen die er al zijn<small class="mut">Op ${aantal(u.dag, 'dag', 'dagen')} staat al een training in TrainClub.</small></span><i></i></button>` : ''}
    ${I.onzeker && u.lijst.length ? `<p>In welke eenheid logde je? Het bestand zegt dat niet.</p><div class="keus" role="group" aria-label="Eenheid">${[['kg', 'Kilo'], ['lb', 'Pond']].map(([e, t]) => `<button data-doe="oEenheid" data-w="${e}" aria-pressed="${I.eenheid === e}">${t}</button>`).join('')}</div>` : ''}
    ${u.zwaarst ? `<p class="mut">Zwaarste set: ${esc(u.zwaarst.naam)}, <b>${getal(u.zwaarst.kg)} kg</b>.</p>` : ''}
    ${u.lijst.length ? `${kijk.length ? `<h3>Controleer ${aantal(kijk.length, 'oefening', 'oefeningen')}</h3><p class="mut">Tik op een oefening om hem te veranderen.</p>
      ${I.bezig ? '<p class="mut" role="status">De AI zoekt de juiste oefeningen...</p>' : vraag.length && !I.gevraagd ? `<button class="alt" data-doe="oAi">Laat de AI ${aantal(vraag.length, 'naam', 'namen')} koppelen</button><p class="mut klein13">Alleen deze namen gaan naar Google, niet je trainingen.</p>` : ''}${I.fout ? `<p role="alert">${esc(I.fout)}</p>` : ''}${kijk.map(koppelRij).join('')}` : ''}
      ${herkend.length ? `<button class="link links" data-doe="oHerkend" aria-expanded="${!!I.open}">${I.open ? 'Verberg' : 'Toon'} ${aantal(herkend.length, 'herkende oefening', 'herkende oefeningen')}</button>${I.open ? herkend.map(koppelRij).join('') : ''}` : ''}
      <button class="go" data-doe="oZet" ${I.bezig ? 'disabled' : ''}>${aantal(u.lijst.length, 'training', 'trainingen')} overzetten</button>` : ''}
    ${u.al.length ? `<button class="link links" data-doe="oAlWeg">${I.zeker ? 'Zeker weten? Tik nog een keer' : `Haal ${aantal(u.al.length, 'eerder overgezette training', 'eerder overgezette trainingen')} weg`}</button>` : ''}
    <button class="link links" data-doe="oSluit">Annuleren</button></div>`;
}
const kiesOverzetLijst = () => kiesLijst({ items: [] }, 'oKoppel', 'oNieuw');
function kiesOverzet() {
  const naam = chat.inlaad.kies;
  return `<div class="top"><div class="rij"><span class="mut">${esc(naam)}</span><button class="link" data-doe="oKiesDicht">Terug</button></div><h1>Welke oefening is dit?</h1></div>
    <div class="pad"><button class="alt" data-doe="oNieuw">Als nieuwe oefening toevoegen</button><button class="alt" data-doe="oOver">Niet overzetten</button>
    <input class="veld" id="zoek" aria-label="Zoek een oefening" placeholder="Zoek een oefening" value="${esc(scherm.zoek)}" autocomplete="off"><div id="lijst">${kiesOverzetLijst()}</div></div>`;
}
const BESTANDSVAK = '<input type="file" id="cbestand" hidden accept=".csv,.txt,text/csv,text/plain,text/comma-separated-values,application/csv,application/vnd.ms-excel">';

function koppel1(doel) {
  const I = chat.inlaad, naam = I.kies;
  Object.assign(I.namen.get(naam), { doel, hoe: 'zelf' });
  DOE.oKiesDicht();
  return false;
}
function toonOverzet() { tekenChat(); $('#overzet, #gesprek [role=alert]')?.scrollIntoView({ block: 'center' }); }
async function kiesBestand(bestand) {
  const hier = chat, I = { bestand: bestand.name, na: chat.regels.length, eenheid: 'kg' };
  chat.vragen = null;
  try {
    Object.assign(I, leesExport(await leesTekst(bestand)));
    I.namen = maakKoppeling(I.trainingen);
  } catch (e) { I.mis = e instanceof BestandFout ? e.message : 'De app kan dit bestand niet lezen.'; }
  if (hier !== chat) return;
  chat.inlaad = I;
  toonOverzet();
  if ($('#overzet')) $('#overzet').scrollIntoView({ block: 'start' });
}
document.addEventListener('change', e => {
  if (e.target.id !== 'cbestand' || !e.target.files[0]) return;
  kiesBestand(e.target.files[0]);
  e.target.value = '';   // Zo kun je hetzelfde bestand nog een keer kiezen.
});

Object.assign(DOE, {
  oBestand() { $('#cbestand').click(); return false; },
  oSluit() { chat.inlaad = null; tekenChat(); return false; },
  oDagen() { chat.inlaad.ookDagen = !chat.inlaad.ookDagen; tekenChat(); return false; },
  oEenheid(b) { chat.inlaad.eenheid = b.dataset.w; tekenChat(); return false; },
  oHerkend() { chat.inlaad.open = !chat.inlaad.open; tekenChat(); return false; },
  oAi() { vraagKoppeling(chat.inlaad); return false; },
  oKies(b) { chat.inlaad.kies = b.dataset.w; scherm.zoek = ''; teken(); return false; },
  oKiesDicht() {
    const naam = chat.inlaad.kies;
    chat.inlaad.kies = null;
    teken();
    [...document.querySelectorAll('.koppel')].find(b => b.dataset.w === naam)?.scrollIntoView({ block: 'center' });
    return false;
  },
  oKoppel(b) { return koppel1(b.dataset.w); },
  oNieuw() { return koppel1('nieuw'); },
  oOver() { return koppel1('over'); },
  oZet() {
    const I = chat.inlaad;
    if (I.klaar || I.bezig) return false;
    zetOver(I);
    bewaarGegevens().then(gelukt => { if (gelukt) toast('Je trainingen staan in TrainClub'); });
    toonOverzet();
    return false;
  },
  oTerug() {
    const I = chat.inlaad;
    if (!I.zeker) { I.zeker = true; tekenChat(); return false; }
    haalOverzetWeg(I.klaar.ids, I.klaar.gemaakt);
    I.zeker = false; I.klaar = null;
    I.namen = maakKoppeling(I.trainingen);
    toast('Overzetten ongedaan gemaakt');
    bewaarGegevens();
    toonOverzet();
    return false;
  },
  oAlWeg() {
    const I = chat.inlaad;
    if (!I.zeker) { I.zeker = true; tekenChat(); return false; }
    I.zeker = false;
    haalOverzetWeg(rekenUit(I).al);
    toast('Overgezette trainingen weggehaald');
    bewaarGegevens();
    toonOverzet();
    return false;
  },
  oSchema() {
    if (chat.bezig) return false;
    if (!trainingenMee()) { A.aiTrainingen = true; bewaarAccount().catch(() => {}); }
    chat.regels.push({ van: 'ik', tekst: 'Maak een nieuw schema op basis van mijn trainingen.' });
    stuurChat(true);
    return false;
  }
});
