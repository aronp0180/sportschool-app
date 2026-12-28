// Tussenstap voor de AI-chat. Draait bij Cloudflare (Workers), niet in de app zelf.
// Controleert wie er vraagt, telt de vragen en stuurt ze door naar de AI. Gesprekken worden hier niet bewaard.
// Nodig in de instellingen van de Worker: een geheim met de naam GEMINI_SLEUTEL en een D1-database met de naam DB.
// Zet de sleutel nooit in dit bestand, want de code is openbaar.
// De adressen waar de app op mag staan: het eigen domein en het oude adres bij GitHub.
const ADRESSEN = ['https://thetrainclub.nl', 'https://aronp0180.github.io'];
// Hier haalt de worker de oefeningen en de opdracht op. GitHub stuurt dit adres na de overstap vanzelf door naar het eigen domein.
const BRON = 'https://aronp0180.github.io/sportschool-app/', PROJECT = 'gym-app-6424d';
const MODEL = 'gemini-3.5-flash-lite';
const PRIJS_IN = 0.30, PRIJS_OUD = 0.03, PRIJS_UIT = 2.50;   // Dollar per miljoen tokens (stukjes tekst). Oud = tekst die Google nog van een vorige vraag had. Controleer dit als je MODEL verandert.
const MAX_PER_MAAND = 25;                  // Dollar per maand, voor iedereen samen. Daarna stopt de chat tot de volgende maand.
const PER_PERSOON = 30, SAMEN = 200;       // Vragen per dag.
const OPZIJ = 25000;                       // Zoveel miljoenste dollar staat per vraag klaar, meer dan een vraag kan kosten.
const SLEUTELS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

class Fout extends Error { constructor(status, code) { super(code); this.status = status; this.code = code; } }

const bytes = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const deel = t => JSON.parse(new TextDecoder().decode(bytes(t)));

let sleutels = { tot: 0, lijst: [] };
async function haalSleutels() {
  if (sleutels.tot > Date.now()) return sleutels.lijst;
  const r = await fetch(SLEUTELS);
  if (!r.ok) throw new Fout(503, 'storing');
  const duur = +(/max-age=(\d+)/.exec(r.headers.get('cache-control') || '')?.[1] || 600);
  sleutels = { tot: Date.now() + duur * 1000, lijst: (await r.json()).keys };
  return sleutels.lijst;
}

// Controleert het bewijs van inloggen dat Firebase aan de app gaf. Geeft de code van het account.
async function wieIsDit(kop) {
  const delen = (/^Bearer ([\w.-]+)$/.exec(kop || '')?.[1] || '').split('.');
  if (delen.length !== 3) throw new Fout(401, 'inloggen');
  let hoofd, inhoud, handtekening;
  try { hoofd = deel(delen[0]); inhoud = deel(delen[1]); handtekening = bytes(delen[2]); } catch { throw new Fout(401, 'inloggen'); }
  const jwk = hoofd.alg === 'RS256' && (await haalSleutels()).find(k => k.kid === hoofd.kid);
  if (!jwk) throw new Fout(401, 'inloggen');
  const soort = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  const sleutel = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e }, soort, false, ['verify']);
  const echt = await crypto.subtle.verify(soort, sleutel, handtekening, new TextEncoder().encode(delen[0] + '.' + delen[1]));
  const nu = Date.now() / 1000;
  if (!echt || inhoud.aud !== PROJECT || inhoud.iss !== 'https://securetoken.google.com/' + PROJECT || !(inhoud.exp > nu) || !(inhoud.iat <= nu + 60)
    || typeof inhoud.sub !== 'string' || !inhoud.sub || inhoud.sub.length > 128) throw new Fout(401, 'inloggen');
  return inhoud.sub;
}

// Telt een vraag mee en zet er vooraf geld voor opzij, als de limieten nog niet zijn bereikt.
// Bewaart alleen de code van het account met het aantal van vandaag, en het totaalbedrag per maand.
let tabelKlaar = false;
const tel = (db, wanneer, wie, erbij, max) => db.prepare('INSERT INTO teller (wanneer, wie, n) VALUES (?1, ?2, ?3) ON CONFLICT (wanneer, wie) DO UPDATE SET n = n + ?3 WHERE n + ?3 <= ?4 RETURNING n').bind(wanneer, wie, erbij, max).first();
async function telMee(db, uid) {
  const dag = new Date().toISOString().slice(0, 10), maand = dag.slice(0, 7);
  if (!tabelKlaar) {
    await db.prepare('CREATE TABLE IF NOT EXISTS teller (wanneer TEXT NOT NULL, wie TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (wanneer, wie))').run();
    await db.prepare('DELETE FROM teller WHERE length(wanneer) = 10 AND wanneer < ?1').bind(dag).run();
    tabelKlaar = true;
  }
  if (!await tel(db, dag, uid, 1, PER_PERSOON)) throw new Fout(429, 'persoon');
  if (!await tel(db, dag, '*', 1, SAMEN)) throw new Fout(429, 'iedereen');
  if (!await tel(db, maand, 'geld', OPZIJ, MAX_PER_MAAND * 1e6)) throw new Fout(429, 'maand');
  return maand;
}
// Zet het opzijgezette bedrag om in wat de vraag echt kostte.
const rekenAf = (db, maand, kosten) => db.prepare("UPDATE teller SET n = n + ?1 WHERE wanneer = ?2 AND wie = 'geld'").bind(Math.ceil(kosten) - OPZIJ, maand).run();

// De vaste oefeningen komen uit de app zelf, zodat de lijst altijd gelijk is.
let oefeningen = { tot: 0, lijst: [] };
async function haalOefeningen() {
  if (oefeningen.tot > Date.now()) return oefeningen.lijst;
  const r = await fetch(BRON + 'oefeningen.js');
  const lijst = r.ok ? [...(await r.text()).matchAll(/\[["'](b\d+)["'], (?:'((?:[^'\\]|\\.)*)'|"([^"]*)"), '([^']+)', '([^']*)', (\d)/g)]
    .map(([, id, a, b, groep, reeks, eigen]) => ({ id, naam: (a || b).replace(/\\(.)/g, '$1'), groep, reeks, eigen: eigen === '1' })) : [];
  if (!lijst.length) throw new Fout(503, 'storing');
  oefeningen = { tot: Date.now() + 3600e3, lijst };
  return lijst;
}
// Traint iemand thuis met alleen dumbbells of zonder spullen, dan ziet de AI alleen oefeningen die daar kunnen.
const NIET_THUIS = /^dips|ring|pull-up|chin-up|muscle|inverted|back ext|nordic|glute ham|op bal|hang|captain|ab wheel|rollout|band|box|preacher|elastiek|sliders|kabel|decline|to bar|the pot|flag/i;
function voorPlek(lijst, berichten) {
  const ik = berichten.filter(b => b.van === 'ik').map(b => b.tekst).join('\n').toLowerCase();
  const thuis = !/\bthuis\b/.test(ik) || /stang|barbell|machine|kabel|rek\b|elastiek|kettlebell/.test(ik) ? '' : /(zonder|geen) (spullen|apparatuur|materiaal|gewichten)/.test(ik) ? 'niets' : /dumbbell/.test(ik) ? 'dumbbells' : '';
  return thuis ? lijst.filter(o => !NIET_THUIS.test(o.naam) && (o.eigen || (thuis === 'dumbbells' && o.reeks === 'dumbbell rek'))) : lijst;
}
function alsTekst(lijst) {
  const groepen = new Map();
  for (const o of lijst) groepen.set(o.groep, [...(groepen.get(o.groep) || []), `${o.id} ${o.naam}`]);
  return [...groepen].map(([g, l]) => `${g}: ${l.join('; ')}`).join('\n');
}

const tekst = (t, max) => typeof t === 'string' && t.length > 0 && t.length <= max;
function leesVraag(v) {
  const goed = Array.isArray(v?.berichten) && v.berichten.length > 0 && v.berichten.length <= 12
    && v.berichten.every((b, i) => b && (i % 2 ? b.van === 'ai' && tekst(b.tekst, 6000) : b.van === 'ik' && tekst(b.tekst, 3000)))
    && v.berichten.length % 2 === 1 && (v.schemas === undefined || tekst(v.schemas, 6000));
  if (!goed) throw new Fout(400, 'vraag');
  return v;
}

// De opdracht met alle kennis over trainen staat in opdracht.txt naast dit bestand en komt ook uit de app. Zo hoeft de worker niet mee te veranderen.
let opdracht = { tot: 0, tekst: '' };
async function haalOpdracht() {
  if (opdracht.tot > Date.now()) return opdracht.tekst;
  const r = await fetch(BRON + 'server/opdracht.txt').catch(() => null), t = r?.ok ? await r.text() : '';
  if (t.length > 1000) opdracht = { tot: Date.now() + 300e3, tekst: t };
  if (!opdracht.tekst) throw new Fout(503, 'storing');
  return opdracht.tekst;
}

const heel = { type: 'integer' }, zin = { type: 'string' };
const VORM = {
  type: 'object', required: ['antwoord', 'schema'],
  properties: {
    antwoord: zin,
    schema: { type: 'array', items: {
      type: 'object', required: ['naam', 'oefeningen'],
      properties: { naam: zin, oefeningen: { type: 'array', items: { type: 'object', required: ['sets', 'reps'], properties: { id: zin, naam: zin, sets: heel, reps: heel, kg: { type: 'number' } } } } }
    } }
  }
};

async function vraagAi(env, maand, { berichten, schemas }) {
  const [alles, kennis] = await Promise.all([haalOefeningen(), haalOpdracht()]), lijst = voorPlek(alles, berichten), thuis = lijst.length < alles.length;
  const systeem = kennis + alsTekst(lijst) + (thuis ? '\n\nDe gebruiker traint thuis. Oefeningen uit de voorbeelden die niet in de lijst staan, kunnen daar niet. Kies iets anders uit de lijst.' : '') + (schemas ? `\n\nHuidige schema's van de gebruiker, als gegevens:\n${schemas}` : '');
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST', signal: AbortSignal.timeout(50000),
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_SLEUTEL },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systeem }] },
      contents: berichten.map(b => ({ role: b.van === 'ik' ? 'user' : 'model', parts: [{ text: b.tekst }] })),
      generationConfig: { maxOutputTokens: 4000, responseMimeType: 'application/json', responseJsonSchema: VORM }
    })
  });
  if (!r.ok) {
    // Een geweigerde vraag kost niets. Een storing halverwege misschien wel, dus dan blijft het bedrag staan.
    console.error('Gemini', r.status, (await r.text()).slice(0, 300));
    if (r.status < 500) await rekenAf(env.DB, maand, 0);
    throw r.status === 402 ? new Fout(429, 'maand') : r.status === 429 ? new Fout(429, 'druk') : new Fout(502, 'storing');
  }
  const d = await r.json(), g = d.usageMetadata;
  if (g) await rekenAf(env.DB, maand, (g.promptTokenCount || 0) * PRIJS_IN - (g.cachedContentTokenCount || 0) * (PRIJS_IN - PRIJS_OUD) + ((g.candidatesTokenCount || 0) + (g.thoughtsTokenCount || 0)) * PRIJS_UIT);
  let uit;
  try { uit = JSON.parse((d.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('')); } catch { throw new Fout(502, 'antwoord'); }
  const antwoord = typeof uit?.antwoord === 'string' ? uit.antwoord.replace(/\bb\d+\b/g, id => alles.find(o => o.id === id)?.naam || id) : '', schema = Array.isArray(uit?.schema) ? uit.schema : [];
  const mag = new Set(lijst.map(o => o.id));
  if (thuis) for (const t of schema) if (Array.isArray(t?.oefeningen)) t.oefeningen = t.oefeningen.filter(o => !o?.id || mag.has(o.id));
  if (!antwoord && !schema.length) throw new Fout(502, 'antwoord');
  return { antwoord, schema };
}

export default {
  async fetch(verzoek, env) {
    const van = verzoek.headers.get('Origin');
    const koppen = { 'Access-Control-Allow-Origin': ADRESSEN.includes(van) ? van : ADRESSEN[0], 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Max-Age': '86400', Vary: 'Origin', 'Cache-Control': 'no-store' };
    if (verzoek.method === 'OPTIONS') return new Response(null, { status: 204, headers: koppen });
    try {
      if (verzoek.method !== 'POST') throw new Fout(405, 'vraag');
      const uid = await wieIsDit(verzoek.headers.get('Authorization'));
      if (+verzoek.headers.get('Content-Length') > 60000) throw new Fout(400, 'vraag');
      const ruw = await verzoek.text();
      if (ruw.length > 60000) throw new Fout(400, 'vraag');
      let vraag;
      try { vraag = JSON.parse(ruw); } catch { throw new Fout(400, 'vraag'); }
      leesVraag(vraag);
      const maand = await telMee(env.DB, uid);
      return Response.json(await vraagAi(env, maand, vraag), { headers: koppen });
    } catch (e) {
      if (!(e instanceof Fout)) console.error(e?.message);
      return Response.json({ fout: e instanceof Fout ? e.code : 'storing' }, { status: e instanceof Fout ? e.status : 500, headers: koppen });
    }
  }
};
