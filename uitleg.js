// Bij elke vaste oefening een klein plaatje. Een tik opent een 3D-animatie, met een knopje voor de uitleg in tekst.
// De animatie en de teksten worden pas opgehaald na een tik. Daardoor start de app niet trager.
const MAP3D = './3d/';
const TEKSTEN = { Borst: 'borst', Rug: 'rug', Schouders: 'schouders', Armen: 'armen', Benen: 'benen', Buik: 'buik', 'Hele lichaam': 'heel' };
const plaatVan = id => `${MAP3D}plaatjes/${id}.webp`;
const KOPJES = ['Wat train je', 'Zo begin je', 'De beweging', 'Let op', 'Tip'];
const uNaam = id => (G.oefeningen[id] || VAST.get(id)).naam;
// Een eigen oefening heeft geen animatie en krijgt een halter die je niet kunt aantikken.
const uPlaat = id => VAST.has(id)
  ? `<button class="plaat" data-uitleg="${esc(id)}" aria-label="Uitleg bij ${esc(uNaam(id))}"><img src="${plaatVan(id)}" width="88" height="88" alt="" loading="lazy" decoding="async"></button>`
  : '<span class="plaat" aria-hidden="true"><svg viewBox="0 0 512 512"><path d="M70 164h372v48H286v196h-60V212H70zM94 124h36v128H94zM140 98h44v180h-44zM328 98h44v180h-44zM382 124h36v128h-36z"/></svg></span>';
// Tijdens een training is er geen plek voor een plaatje. Daar staat een vraagteken op de regel onder de naam.
const uVraag = id => VAST.has(id) ? `<button class="vraag" data-uitleg="${esc(id)}" aria-label="Uitleg bij ${esc(uNaam(id))}"><i>?</i></button>` : '';

let uitlegNu = null, uitlegBeurt = 0, uitlegVan = null;
function uitlegSluit() {
  uitlegBeurt++; uitlegNu?.stop(); uitlegNu = null; $('#uitleg')?.remove();
  document.querySelector(`[data-uitleg="${uitlegVan}"]`)?.focus({ preventScroll: true });
}
async function uitlegOpen(b) {
  const id = b.dataset.uitleg, ik = ++uitlegBeurt; uitlegVan = id;
  document.body.insertAdjacentHTML('beforeend', `<div id="uitleg"><button class="naast donker" id="uitlegnaast" aria-label="Uitleg sluiten"></button><section class="blad uitlegblad" role="dialog" aria-modal="true" aria-label="Uitleg bij ${esc(uNaam(id))}">
    <div class="rij"><b>${esc(uNaam(id))}</b><button class="link" id="uitlegdicht">Sluiten</button></div>
    <div class="beeld3d"><p class="mut" role="status">Laden</p><canvas role="img" aria-label="Animatie van ${esc(uNaam(id))}"></canvas><button id="uitlegtekst" aria-expanded="false" aria-controls="uitlegwoorden">Uitleg</button></div>
    <div id="uitlegwoorden" hidden></div></section></div>`);
  $('#uitlegdicht').focus({ preventScroll: true });
  try {
    const { toon3D } = await import(MAP3D + 'oefening3d.js'); if (ik !== uitlegBeurt) return;
    const film = await toon3D($('#uitleg canvas'), id, { stil: matchMedia('(prefers-reduced-motion: reduce)').matches });
    if (ik !== uitlegBeurt) return film.stop();
    uitlegNu = film; $('#uitleg canvas').classList.add('er'); $('.beeld3d p').remove();
  } catch (e) { console.error(e); if (ik === uitlegBeurt) $('.beeld3d p').textContent = navigator.onLine ? 'De animatie werkt niet op dit toestel.' : 'Je bent offline. De animatie laadt als je weer bereik hebt.'; }
}
async function uitlegTekst() {
  const knop = $('#uitlegtekst'), vak = $('#uitlegwoorden'), open = vak.hidden, id = uitlegVan, ik = uitlegBeurt;
  vak.hidden = !open; knop.setAttribute('aria-expanded', open); $('.uitlegblad').classList.toggle('metekst', open);
  if (!open || vak.dataset.klaar) return;
  vak.innerHTML = '<p class="mut" role="status">Laden</p>';
  try {
    const r = await fetch(`${MAP3D}uitleg/${TEKSTEN[VAST.get(id).groep]}.json`); if (!r.ok) throw Error(r.status);
    const delen = (await r.json())[id]; if (ik !== uitlegBeurt) return;
    vak.innerHTML = delen.map((d, i) => `<h3>${KOPJES[i]}</h3>${Array.isArray(d) ? `<ul>${d.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p>${esc(d)}</p>`}`).join(''); vak.dataset.klaar = '1';
  } catch (e) { console.error(e); if (ik === uitlegBeurt) vak.innerHTML = '<p class="mut">De uitleg laden lukt nu niet. Probeer het later nog eens.</p>'; }
}
addEventListener('keydown', e => { if (e.key === 'Escape' && $('#uitleg')) uitlegSluit(); });
