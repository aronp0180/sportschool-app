// Chatten met AI om een schema te maken. De AI zit achter een eigen adres (zie server/ai.js), zodat er geen sleutel in de app staat.
// Het gesprek staat alleen in het geheugen: sluit je de app, dan is het weg. Pas als je op de knop tikt, wordt een voorstel opgeslagen.
const chatAan = accountsAan && !!AI_ADRES;
const nieuwChat = () => ({ regels: [], tekst: '', bezig: false, fout: '', sessie, vragen: { stap: 0, antw: {}, gekozen: [] } });
let chat = nieuwChat();

// De vragenlijst staat in de app zelf: dat gaat snel en kost geen vragen aan de AI. Pas aan het eind gaan alle antwoorden in één keer mee.
const CHATVRAGEN = [
  { id: 'Doel', vraag: 'Wat is je belangrijkste doel?', keuzes: ['Spieren opbouwen', 'Sterker worden', 'Afvallen en strakker worden', 'Fitter worden'] },
  { id: 'Ervaring', vraag: 'Hoe lang doe je al aan krachttraining?', keuzes: ['Ik begin net', 'Korter dan een jaar', '1 tot 3 jaar', 'Langer dan 3 jaar'] },
  { id: 'Dagen per week', vraag: 'Hoeveel dagen per week wil je trainen? Kies wat je echt volhoudt.', keuzes: ['1', '2', '3', '4', '5', '6'], kort: true },
  { id: 'Verdeling', vraag: 'Wil je een full body of een split schema?', als: a => a['Dagen per week'] !== '1',
    keuzes: a => ['Full body: alles in elke training', 'Split: boven en onder', ...(a['Dagen per week'] === '2' ? [] : ['Split: push, pull en benen', 'Split: per spiergroep, zoals borst en triceps']), 'Kies jij maar wat past'] },
  { id: 'Oefeningen per training', vraag: 'Hoeveel oefeningen wil je per training?', keuzes: ['4, ongeveer 40 minuten', '5 of 6, ongeveer een uur', '7 of 8, ongeveer 75 minuten'] },
  { id: 'Plek', vraag: 'Waar train je?', keuzes: ['Sportschool met alles', 'Thuis met dumbbells', 'Thuis zonder spullen'] },
  { id: 'Extra aandacht', vraag: 'Wil je een spiergroep extra aandacht geven? Kies er hooguit twee.', keuzes: ['Borst', 'Rug', 'Schouders', 'Armen', 'Benen', 'Billen', 'Buik'], kort: true, meer: 2, over: 'Nee, alles gelijk' },
  { id: 'Wensen', vraag: 'Zijn er oefeningen die je graag wilt doen, of juist niet? Typ ze hieronder.', keuzes: [], over: 'Nee, maak mijn schema', leeg: 'Geen' }
];
const chatVragen = () => CHATVRAGEN.filter(v => !v.als || v.als(chat.vragen.antw));
function beantwoord(tekst) {
  const lijst = chatVragen(), v = chat.vragen;
  v.antw[lijst[v.stap].id] = tekst.slice(0, 300);
  v.gekozen = []; v.stap++;
  // Het aantal dagen bepaalt of er nog een vraag bij komt.
  const nu = chatVragen();
  if (v.stap < nu.length) return tekenChat(true);
  chat.tekst = ['Maak een schema voor mij.', ...nu.map(x => `${x.id}: ${v.antw[x.id]}`)].join('\n').slice(0, 1000);
  chat.vragen = null;
  stuurChat();
}

const CHATFOUT = {
  persoon: 'Je hebt vandaag het maximum aantal vragen gesteld. Morgen kun je weer verder. Zelf een schema maken kan altijd.',
  iedereen: 'De AI heeft vandaag genoeg vragen gehad. Morgen werkt het weer. Zelf een schema maken kan altijd.',
  maand: 'Het budget voor de AI is voor deze maand op. Zelf een schema maken kan altijd.',
  druk: 'Het is nu druk bij de AI. Probeer het over een minuut nog eens.',
  inloggen: 'Log opnieuw in om met de AI te praten.',
  antwoord: 'De AI gaf geen bruikbaar antwoord. Probeer het nog eens.'
};

// Welke oefening bedoelt de AI? Heb je er zelf een met die naam, dan gaat die voor.
function chatOefening(x) {
  const id = String(x?.id ?? '');
  if (G.oefeningen[id]) return { id, naam: G.oefeningen[id].naam };
  const naam = VAST.get(id)?.naam ?? (typeof x?.naam === 'string' ? hoofdletter(x.naam.trim()).slice(0, 40) : '');
  if (!naam) return null;
  const bekend = zoekOefening(naam);
  return bekend ? { id: bekend, naam: (G.oefeningen[bekend] || VAST.get(bekend)).naam } : { naam, nieuw: true };
}
// Controleert wat de AI voorstelt, voordat je het te zien krijgt.
function leesVoorstel(lijst) {
  const uit = [];
  for (const t of Array.isArray(lijst) ? lijst.slice(0, 7) : []) {
    const items = [], nu = G.schemas.find(s => s.naam.toLowerCase() === String(t?.naam || '').trim().toLowerCase());
    for (const x of Array.isArray(t?.oefeningen) ? t.oefeningen.slice(0, 20) : []) {
      const o = chatOefening(x), sets = Math.round(x?.sets), herhalingen = Math.round(x?.reps), kg = typeof x?.kg === 'number' ? leesGetal(x.kg) : nu?.items.find(i => i.oefening === o?.id)?.kg;   // Je eigen startgewicht blijft staan.
      if (!o || !(sets > 0) || !(herhalingen >= 0) || items.some(i => i.id ? i.id === o.id : i.naam === o.naam)) continue;
      items.push({ ...o, sets: grens(sets, 1, 10), reps: grens(herhalingen, 0, 50), ...(kg ? { kg } : {}) });
    }
    const basis = hoofdletter(String(t?.naam || '').trim()).slice(0, 30) || 'Nieuwe training';
    let naam = basis;
    for (let n = 2; uit.some(u => zelfdeNaam(u.naam, naam)); n++) naam = `${basis.slice(0, 27)} ${n}`;
    if (items.length) uit.push({ naam, items });
  }
  return uit;
}

// Wat de AI over je mag weten: alleen je schema's, niet je trainingen of je naam.
const mijnSchemas = () => G.schemas.filter(s => s.items.length).map(s => `${s.naam}: ${s.items.map(i => `${VAST.has(i.oefening) ? i.oefening + ' ' : ''}${G.oefeningen[i.oefening].naam} ${i.sets}x${i.reps}`).join(', ')}`).join('\n').slice(0, 6000);
// De AI heeft geen geheugen. Daarom gaan de laatste berichten en voorstellen steeds mee.
function chatBerichten() {
  const uit = chat.regels.map(r => ({ van: r.van, tekst: r.van === 'ik' ? r.tekst : JSON.stringify({ antwoord: r.tekst, schema: (r.voorstel || []).map(t => ({ naam: t.naam, oefeningen: t.items.map(({ id, naam, sets, reps, kg }) => ({ ...(VAST.has(id) ? { id } : { naam }), sets, reps, kg })) })) }).slice(0, 6000) }));
  return uit.slice(-11);
}

async function stuurChat() {
  const tekst = chat.tekst.trim();
  if (chat.bezig || (!tekst && !chat.fout)) return;
  if (tekst) {
    // Ging het de vorige keer mis, dan hoort je nieuwe tekst bij die vraag.
    const laatste = chat.regels.at(-1);
    if (laatste?.van === 'ik') laatste.tekst = `${laatste.tekst}\n${tekst}`.slice(0, 1000);
    else chat.regels.push({ van: 'ik', tekst: tekst.slice(0, 1000) });
    chat.tekst = '';
  }
  const dit = chat;
  chat.bezig = true; chat.fout = '';
  tekenChat(true);
  try {
    const token = await geldigToken();
    const r = await fetch(AI_ADRES, { method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(60000), headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ berichten: chatBerichten(), schemas: mijnSchemas() || undefined }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new AccountFout(CHATFOUT[d.fout] || 'De AI is nu niet bereikbaar. Probeer het straks nog eens.');
    const voorstel = leesVoorstel(d.schema), antwoord = String(d.antwoord || '').trim().slice(0, 3000);
    if (!antwoord && !voorstel.length) throw new AccountFout(CHATFOUT.antwoord);
    dit.regels.push({ van: 'ai', tekst: antwoord || 'Dit is mijn voorstel.', voorstel: voorstel.length ? voorstel : null });
  } catch (e) {
    dit.fout = e instanceof AccountFout ? e.message : 'Geen verbinding met de AI. Je vraag staat er nog. Zelf een schema maken kan ook zonder internet.';
  }
  dit.bezig = false;
  if (dit === chat) tekenChat(true);
}

function voorstelBlok(r, i) {
  const vervangt = t => G.schemas.some(s => s.naam.toLowerCase() === t.naam.toLowerCase());
  return `<div class="voorstel">${r.voorstel.map(t => `<div class="item"><h2>${esc(t.naam)}</h2>${!r.bewaard && vervangt(t) ? '<p class="mut">Vervangt je training met deze naam</p>' : ''}${t.items.map(x => `<div class="rij regel"><span>${esc(x.naam)}${x.nieuw ? ' <small class="mut">nieuw</small>' : ''}</span><b>${x.sets} × ${reps(x.reps)}${x.kg ? ', ' + getal(x.kg) + ' kg' : ''}</b></div>`).join('')}</div>`).join('')}
    ${r.bewaard ? '<p class="mut">Opgeslagen</p>' : `<button class="go" data-doe="cBewaar" data-w="${i}">Dit schema opslaan</button>`}</div>`;
}
function vragenBlok() {
  const { stap, antw, gekozen } = chat.vragen, lijst = chatVragen(), v = lijst[stap], keuzes = typeof v.keuzes === 'function' ? v.keuzes(antw) : v.keuzes;
  const begin = stap ? '' : '<p>Met een paar korte vragen maak ik een schema dat bij je past. Liever zelf vertellen wat je wilt? Typ het dan hieronder.</p>';
  return begin + lijst.slice(0, stap).map(x => `<div class="bel ai"><span class="lees">AI: </span>${x.vraag}</div><div class="bel ik"><span class="lees">Jij: </span>${esc(antw[x.id])}</div>`).join('')
    + `<div class="bel ai"><span class="lees">AI: </span>${v.vraag}</div>
    ${keuzes.length ? `<div class="ideeen ${v.kort ? 'kort' : ''}">${keuzes.map(k => `<button data-doe="${v.meer ? 'cKies' : 'cAntwoord'}" data-w="${k}" ${v.meer ? `aria-pressed="${gekozen.includes(k)}"` : ''}>${k}</button>`).join('')}</div>` : ''}
    ${v.over ? (gekozen.length ? '<button class="go" data-doe="cVerder">Verder</button>' : `<button class="${keuzes.length ? 'alt' : 'go'}" data-doe="cAntwoord" data-w="${v.leeg || v.over}">${v.over}</button>`) : ''}
    <div class="rij"><span class="mut klein13">Vraag ${stap + 1} van ${lijst.length}</span>${stap ? '<button class="link" data-doe="cVorige">Vorige vraag</button>' : ''}</div>`
    + (stap ? '' : `${mijnSchemas() ? `<div class="ideeen"><button data-doe="cIdee">Verbeter mijn huidige schema's</button></div>` : ''}
    <p class="mut klein13">Je berichten en schema's gaan naar Gemini van Google. Deel geen medische of andere gevoelige gegevens. De AI kan fouten maken, dus kijk een voorstel na. Vanaf 18 jaar.</p>`);
}
const gesprek = () => (chat.vragen ? vragenBlok() : '')
  + chat.regels.map((r, i) => `<div class="bel ${r.van}"><span class="lees">${r.van === 'ik' ? 'Jij' : 'AI'}: </span>${esc(r.tekst)}</div>${r.voorstel ? voorstelBlok(r, i) : ''}`).join('')
  + (chat.bezig ? '<div class="bel ai mut">Even denken...</div>' : '')
  + (chat.fout ? `<p role="alert">${esc(chat.fout)}</p><button class="alt" data-doe="cOpnieuw">Probeer opnieuw</button>` : '');

const chatBegonnen = () => chat.regels.length > 0 || chat.vragen?.stap > 0;
const chatHulp = () => chat.vragen?.stap ? 'Of typ je eigen antwoord' : 'Typ of spreek je bericht in';
// Tekent alleen het gesprek, zodat het tekstvak en het toetsenbord blijven staan.
function tekenChat(omlaag) {
  if (tab !== 'schemas' || !$('#gesprek')) return;
  $('#gesprek').innerHTML = gesprek();
  $('#stuur').disabled = chat.bezig;
  $('#cleeg').hidden = !chatBegonnen();
  $('#ctekst').placeholder = chatHulp();
  if ($('#ctekst').value !== chat.tekst) $('#ctekst').value = chat.tekst;
  if (omlaag) $('#main').scrollTop = $('#main').scrollHeight;
}
function chatScherm() {
  if (chat.sessie !== sessie) chat = nieuwChat();
  const kop = `<div class="top"><div class="rij"><span class="mut">Nieuw schema</span><span><button class="link" id="cleeg" data-doe="cLeeg" ${chatBegonnen() ? '' : 'hidden'}>Opnieuw</button><button class="link" data-doe="terug">Terug</button></span></div><h1>Maak met AI</h1></div>`;
  if (!A.uid || A.verlopen) return `${kop}<div class="pad"><p class="mut">Hier heb je een account voor nodig. Zelf een schema maken kan zonder account.</p>
    ${A.uid ? '' : '<button class="go" data-doe="aMaak">Account maken</button>'}<button class="${A.uid ? 'go' : 'alt'}" data-doe="aInlog">Inloggen</button></div>`;
  return `<div class="chat">${kop}<div class="pad" id="gesprek" role="log">${gesprek()}</div>
    <div class="invoer"><textarea class="veld" id="ctekst" rows="2" maxlength="1000" aria-label="Je bericht" placeholder="${chatHulp()}">${esc(chat.tekst)}</textarea>
    <button id="stuur" data-doe="cStuur" aria-label="Versturen" ${chat.bezig ? 'disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button></div></div>`;
}

Object.assign(DOE, {
  cOpen() { scherm.chat = true; },
  cLeeg() { chat = nieuwChat(); },
  cStuur() {
    const t = chat.tekst.trim();
    if (!t) return false;
    // Typ je meteen zelf wat je wilt, dan is de vragenlijst niet nodig.
    if (chat.vragen?.stap) { chat.tekst = ''; beantwoord(t); } else { chat.vragen = null; stuurChat(); }
    return false;
  },
  cAntwoord(b) { beantwoord(b.dataset.w); return false; },
  cKies(b) {
    const g = chat.vragen.gekozen, k = b.dataset.w;
    chat.vragen.gekozen = g.includes(k) ? g.filter(x => x !== k) : [...g, k].slice(-2);
    tekenChat(true);
    return false;
  },
  cVerder() { beantwoord(chat.vragen.gekozen.join(' en ')); return false; },
  cVorige() { chat.vragen.stap--; chat.vragen.gekozen = []; tekenChat(true); return false; },
  cOpnieuw() { stuurChat(); return false; },
  cIdee(b) { chat.vragen = null; chat.tekst = b.textContent; stuurChat(); return false; },
  cBewaar(b) {
    const r = chat.regels[b.dataset.w];
    if (r.bewaard) return false;
    neemSchemas(r.voorstel);
    r.bewaard = true;
    scherm.chat = false;
    toast('Je schema staat klaar');
  }
});
document.addEventListener('input', e => { if (e.target.id === 'ctekst') chat.tekst = e.target.value; });
