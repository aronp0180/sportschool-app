// Chatten met AI om een schema te maken. De AI zit achter een eigen adres (zie server/ai.js), zodat er geen sleutel in de app staat.
// Het gesprek staat alleen in het geheugen: sluit je de app, dan is het weg. Pas als je op de knop tikt, wordt een voorstel opgeslagen.
const chatAan = accountsAan && !!AI_ADRES;
const nieuwChat = () => ({ regels: [], tekst: '', bezig: false, fout: '', sessie, vragen: null, inlaad: null });   // inlaad: een bestand uit Strong of Hevy, zie overzetten.js
let chat = nieuwChat();

// Typen kan altijd. Wie niet weet wat hij wil, kiest de vragen: die staan in de app zelf, dus dat gaat snel en kost geen vragen aan de AI.
const CHATVRAGEN = [
  { id: 'Doel', vraag: 'Wat is je doel?', keuzes: ['Spieren opbouwen', 'Sterker worden', 'Afvallen', 'Fitter worden'] },
  { id: 'Ervaring', vraag: 'Hoe lang train je al?', keuzes: ['Net begonnen', 'Tot 1 jaar', '1 tot 3 jaar', 'Langer dan 3 jaar'] },
  { id: 'Dagen per week', vraag: 'Hoeveel dagen per week?', keuzes: ['1', '2', '3', '4', '5', '6', 'Wisselt per week'], kort: true, hulp: 'Bijv. 2 tot 4', toon: a => /^\d$/.test(a) ? `${a}x per week` : a },
  { id: 'Verdeling', vraag: 'Welke indeling?', als: a => a['Dagen per week'] !== '1', keuzes: a => ['Full body', 'Boven en onder', ...(a['Dagen per week'] === '2' ? [] : ['Push, pull, benen', 'Borst/triceps, rug/biceps, benen/schouders'])], eigen: 'Eigen indeling typen', hulp: 'Bijv. borst, rug, benen' },
  { id: 'Wensen', vraag: 'Nog wensen?', keuzes: [], over: 'Maak schema', hulp: 'Bijv. 8 oefeningen, geen squat' }
];
const chatVragen = () => CHATVRAGEN.filter(v => !v.als || v.als(chat.vragen.antw));
function beantwoord(tekst) {
  const lijst = chatVragen(), v = chat.vragen;
  v.antw[lijst[v.stap].id] = tekst.slice(0, 300);
  v.stap++;
  // Het aantal dagen bepaalt of er nog een vraag bij komt.
  const nu = chatVragen();
  if (v.stap < nu.length) return tekenChat(true);
  const gegeven = nu.filter(x => v.antw[x.id]);
  chat.regels.push({
    van: 'ik',
    tekst: ['Maak een schema voor mij.', ...gegeven.map(x => `${x.id}: ${v.antw[x.id]}`)].join('\n').slice(0, 1000),
    kort: gegeven.map(x => x.toon ? x.toon(v.antw[x.id]) : v.antw[x.id]).map((t, i) => i ? t[0].toLowerCase() + t.slice(1) : t).join(', ') || 'Maak een schema'
  });
  chat.vragen = null;
  stuurChat(true);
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

// Een korte samenvatting van je laatste 12 weken, zodat de AI een schema kan maken dat bij je past.
// Zonder je naam, de datums of je lichaamsgewicht. Gaat mee, tenzij je het in de chat uitzet.
const trainingenMee = () => A.aiTrainingen !== false;
function mijnTrainingen() {
  const dagen = (van, tot) => Math.round((dagVan(tot) - dagVan(van)) / 864e5), alles = opDatum(), eind = alles.at(-1)?.datum;
  if (!eind) return '';
  const lijst = alles.filter(t => dagen(t.datum, eind) < 84), maand = lijst.filter(t => dagen(t.datum, eind) < 28), nu = dagSleutel(new Date());
  const weken = l => Math.max(1, Math.ceil((dagen(l[0].datum, eind) + 1) / 7)), geleden = d => { const n = Math.max(0, dagen(d, nu)); return n > 13 ? `${Math.round(n / 7)} weken geleden` : n > 1 ? `${n} dagen geleden` : n ? 'gisteren' : 'vandaag'; };
  // Hoe vaak je per week traint, zonder de weken dat je er niet was en zonder uitschieters.
  const perWeek = l => {
    const n = Array(weken(l)).fill(0);
    for (const t of l) n[Math.floor(dagen(t.datum, eind) / 7)]++;
    if (n.length > 2) n.pop();   // De eerste week is vaak niet compleet.
    const s = n.filter(Boolean).sort((a, b) => a - b), k = s.length > 5 ? 1 : 0, laag = s[k], hoog = s[s.length - 1 - k];
    return laag === hoog ? `meestal ${laag} per week` : `wisselt van ${laag} tot ${hoog} per week`;
  };
  const tel = l => { const m = new Map(); for (const [k, n] of l) m.set(k, (m.get(k) || 0) + n); return [...m].sort((a, b) => b[1] - a[1]); };
  const minuten = lijst.map(t => t.minuten).filter(n => n > 0).sort((a, b) => a - b);
  const namen = tel(lijst.map(t => [t.naam, 1])).slice(0, 8), groepen = tel(maand.flatMap(t => t.oefeningen.map(o => [G.oefeningen[o.oefening].groep, o.sets.length])));
  const vaakst = tel(lijst.flatMap(t => [...new Set(t.oefeningen.map(o => o.oefening))].map(id => [id, 1]))).slice(0, 30);
  return [
    `${lijst.length} in ${weken(lijst)} weken, ${perWeek(lijst)}, laatste ${geleden(eind)}${minuten.length ? `, meestal ${minuten[minuten.length >> 1]} minuten` : ''}`,
    `Gedaan: ${namen.map(([n, x]) => `${n} ${x}x`).join(', ')}`,
    `Sets per week per spiergroep: ${groepen.map(([g, n]) => `${g} ${Math.round(n / weken(maand))}`).join(', ')}`,
    ...vaakst.map(([id, x]) => {
      const v = verloop(id).filter(p => dagen(p.datum, eind) < 84), best = v.reduce((b, p) => beterDan(p, b) ? p : b, null), laatst = v.at(-1), stil = v.length - 1 - v.indexOf(best), set = p => vorigeTekst(p, id);
      return `${VAST.has(id) ? id + ' ' : ''}${G.oefeningen[id].naam}: ${x}x, ${x > 1 ? `eerst ${set(v[0])}, ` : ''}laatst ${set(laatst)}, ${geleden(laatst.datum)}${stil ? `, beste ${set(best)}` : ''}${stil > 3 ? `, al ${stil} keer niet beter` : x > 2 && beterDan(laatst, v[0]) ? ', gaat vooruit' : ''}`;
    })
  ].join('\n').slice(0, 3000);
}
// Wat de AI over je mag weten: je schema's en, als je dat niet uitzet, je trainingen. Samen hooguit 6000 tekens.
function mijnGegevens() {
  const t = trainingenMee() ? mijnTrainingen() : '';
  return t ? `${mijnSchemas().slice(0, 2900) || 'geen'}\n\nTrainingen van de gebruiker, met per oefening de zwaarste set:\n${t}` : mijnSchemas();
}
const mijnSchemas = () => G.schemas.filter(s => s.items.length).map(s => `${s.naam}: ${s.items.map(i => `${VAST.has(i.oefening) ? i.oefening + ' ' : ''}${G.oefeningen[i.oefening].naam} ${i.sets}x${i.reps}`).join(', ')}`).join('\n').slice(0, 6000);
// De AI heeft geen geheugen. Daarom gaan de laatste berichten en voorstellen steeds mee.
function chatBerichten() {
  const uit = chat.regels.map(r => ({ van: r.van, tekst: r.van === 'ik' ? r.tekst : JSON.stringify({ antwoord: r.tekst, schema: (r.voorstel || []).map(t => ({ naam: t.naam, oefeningen: t.items.map(({ id, naam, sets, reps, kg }) => ({ ...(VAST.has(id) ? { id } : { naam }), sets, reps, kg })) })) }).slice(0, 6000) }));
  return uit.slice(-11);
}

async function vraagAiServer(vraag) {
  const token = await geldigToken();
  const r = await fetch(AI_ADRES, { method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(60000), headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(vraag) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new AccountFout(CHATFOUT[d.fout] || 'De AI is nu niet bereikbaar. Probeer het straks nog eens.');
  return d;
}

async function stuurChat(klaargezet) {
  const tekst = chat.tekst.trim();
  if (chat.bezig || (!tekst && !chat.fout && !klaargezet)) return;
  if (tekst) {
    // Ging het de vorige keer mis, dan hoort je nieuwe tekst bij die vraag.
    const laatste = chat.regels.at(-1);
    if (laatste?.van === 'ik') laatste.kort = '', laatste.tekst = `${laatste.tekst}\n${tekst}`.slice(0, 3000);
    else chat.regels.push({ van: 'ik', tekst: tekst.slice(0, 3000) });
    chat.tekst = '';
  }
  const dit = chat;
  chat.bezig = true; chat.fout = '';
  tekenChat(true);
  try {
    const d = await vraagAiServer({ berichten: chatBerichten(), schemas: mijnGegevens() || undefined });
    const voorstel = leesVoorstel(d.schema), antwoord = String(d.antwoord || '').trim().slice(0, 3000);
    if (!antwoord && !voorstel.length) throw new AccountFout(CHATFOUT.antwoord);
    dit.regels.push({ van: 'ai', tekst: antwoord || 'Je schema.', voorstel: voorstel.length ? voorstel : null });
  } catch (e) {
    dit.fout = e instanceof AccountFout ? e.message : 'Geen verbinding met de AI. Je vraag staat er nog. Zelf een schema maken kan ook zonder internet.';
  }
  dit.bezig = false;
  if (dit === chat) tekenChat(true);
}

function voorstelBlok(r, i) {
  const vervangt = t => G.schemas.some(s => s.naam.toLowerCase() === t.naam.toLowerCase());
  return `<div class="voorstel">${r.voorstel.map(t => `<details class="item" ${r.voorstel.length === 1 ? 'open' : ''}><summary><h2>${esc(t.naam)}</h2><span class="mut">${t.items.length} oefening${t.items.length === 1 ? '' : 'en'}</span></summary>${!r.bewaard && vervangt(t) ? '<p class="mut">Vervangt je training met deze naam</p>' : ''}${t.items.map(x => `<div class="rij regel"><span>${esc(x.naam)}${x.nieuw ? ' <small class="mut">nieuw</small>' : ''}</span><b>${x.sets} × ${reps(x.reps)}${x.kg ? ', ' + getal(x.kg) + ' kg' : ''}</b></div>`).join('')}</details>`).join('')}
    ${r.bewaard ? '<p class="mut">Opgeslagen</p>' : `<button class="go" data-doe="cBewaar" data-w="${i}">Opslaan</button>`}</div>`;
}
// Steeds één vraag in beeld, zodat het rustig blijft.
function vragenBlok() {
  const { stap, antw } = chat.vragen, lijst = chatVragen(), v = lijst[stap], keuzes = typeof v.keuzes === 'function' ? v.keuzes(antw) : v.keuzes;
  return `<div class="rij vraagkop"><span class="mut klein13">${stap + 1} van ${lijst.length}</span><button class="link" data-doe="cVorige">Vorige</button></div>
    <h2>${v.vraag}</h2>
    ${keuzes.length ? `<div class="ideeen ${v.kort ? 'kort' : ''}">${keuzes.map(k => `<button data-doe="cAntwoord" data-w="${k}">${k}</button>`).join('')}${v.eigen ? `<button data-doe="cEigen">${v.eigen}</button>` : ''}</div>` : ''}
    <button class="${v.over ? 'go' : 'alt'}" data-doe="cAntwoord" data-w="">${v.over || 'Maakt niet uit'}</button>`;
}
const chatBegin = () => `<p class="mut">Typ je wens, plak je eigen schema of stel een vraag over trainen. Bijvoorbeeld: bench 4x8, incline 3x10, dan triceps.</p>
    <button class="alt" data-doe="cVragen">Help me kiezen</button>
    <button class="alt" data-doe="oBestand">Trainingen overzetten uit Strong of Hevy</button>
    ${G.trainingen.length ? `<button class="rij deelknop" role="switch" aria-checked="${trainingenMee()}" data-doe="cTrainingen"><span>Mijn trainingen gebruiken<small class="mut">De AI past je schema dan aan jou aan.</small></span><i></i></button>` : ''}
    <p class="mut klein13">Je chat${trainingenMee() && G.trainingen.length ? ", schema's en trainingen" : " en schema's"} gaan naar Google om je te helpen. De AI kan fouten maken. Deel geen medische gegevens. Vanaf 18 jaar.</p>`;
const gesprek = () => (chat.vragen ? vragenBlok() : chat.regels.length || chat.inlaad ? '' : chatBegin())
  + chat.regels.map((r, i) => `${i === chat.inlaad?.na ? overzetBlok() : ''}<div class="bel ${r.van}"><span class="lees">${r.van === 'ik' ? 'Jij' : 'AI'}: </span>${esc(r.kort || r.tekst)}</div>${r.voorstel ? voorstelBlok(r, i) : ''}`).join('')
  + (chat.inlaad?.na >= chat.regels.length ? overzetBlok() : '')
  + (chat.bezig ? '<div class="bel ai mut">Even denken...</div>' : '')
  + (chat.fout ? `<p role="alert">${esc(chat.fout)}</p><button class="alt" data-doe="cOpnieuw">Probeer opnieuw</button>` : '');

const chatBegonnen = () => chat.regels.length > 0 || !!chat.vragen || !!chat.inlaad;
const chatHulp = () => chat.vragen ? chatVragen()[chat.vragen.stap].hulp || 'Of typ zelf' : chat.regels.at(-1)?.voorstel ? 'Wat wil je anders?' : chat.regels.length ? 'Typ je bericht' : 'Typ je training of vraag';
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
  if (chat.inlaad?.kies) return kiesOverzet();
  const kop = `<div class="top"><div class="rij"><span></span><span><button class="link" id="cleeg" data-doe="cLeeg" ${chatBegonnen() ? '' : 'hidden'}>Opnieuw</button><button class="link" data-doe="terug">Terug</button></span></div><h1>Nieuw schema maken</h1></div>`;
  if (!A.uid || A.verlopen) return `${kop}<div class="pad"><p class="mut">Hier heb je een account voor nodig. Zelf een schema maken kan zonder account.</p>
    ${A.uid ? '' : '<button class="go" data-doe="aMaak">Account maken</button>'}<button class="${A.uid ? 'go' : 'alt'}" data-doe="aInlog">Inloggen</button></div>`;
  return `<div class="chat">${kop}<div class="pad" id="gesprek" role="log">${gesprek()}</div>
    <div class="invoer">${BESTANDSVAK}<button id="clip" data-doe="oBestand" aria-label="Bestand uit Strong of Hevy kiezen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5l-8.2 8.2a5 5 0 0 1-7.1-7.1l8.5-8.5a3.4 3.4 0 0 1 4.8 4.8l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8"/></svg></button><textarea class="veld" id="ctekst" rows="1" maxlength="3000" aria-label="Je bericht" placeholder="${chatHulp()}">${esc(chat.tekst)}</textarea>
    <button id="stuur" data-doe="cStuur" aria-label="Versturen" ${chat.bezig ? 'disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button></div></div>`;
}

Object.assign(DOE, {
  cOpen() { scherm.chat = true; },
  cLeeg() { chat = nieuwChat(); },
  cStuur() {
    const t = chat.tekst.trim();
    if (!t) return false;
    if (chat.vragen) { chat.tekst = ''; beantwoord(t); } else stuurChat();
    return false;
  },
  cVragen() { chat.vragen = { stap: 0, antw: {} }; tekenChat(true); return false; },
  cAntwoord(b) { beantwoord(b.dataset.w); return false; },
  cEigen() { $('#ctekst').focus(); return false; },
  // Staat aan tot je het zelf uitzet. De keuze hoort bij je account op dit toestel.
  cTrainingen(b) { A.aiTrainingen = !trainingenMee(); bewaarAccount().catch(() => {}); tekenChat(); $('[data-doe=cTrainingen]')?.focus(); return false; },
  cVorige() { if (chat.vragen.stap) chat.vragen.stap--; else chat.vragen = null; tekenChat(true); return false; },
  cOpnieuw() { stuurChat(); return false; },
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
