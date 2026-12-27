// Kort welkomstscherm bij het openen van de app. Een tik haalt het meteen weg.
// Het blijft weg tijdens een training en na vernieuwen, zodat het loggen nooit hoeft te wachten.
const WELKOM_MS = 2000;

function welkom() {
  try {
    if (G.bezig || sessionStorage.getItem('welkom')) return;
    sessionStorage.setItem('welkom', '1');
  } catch { return; }
  const el = document.createElement('div');
  el.id = 'welkom';
  el.setAttribute('aria-hidden', 'true');
  // De schijven schuiven op de stang, de stang gaat omhoog en wordt zo de T.
  el.innerHTML = `<svg viewBox="60 90 392 326">
      <rect class="steel" x="226" y="164" width="60" height="244" rx="14"/>
      <g class="stang"><rect x="70" y="164" width="372" height="48" rx="14"/>
        <g class="links"><rect x="140" y="98" width="44" height="180" rx="14"/><rect x="94" y="124" width="36" height="128" rx="14"/></g>
        <g class="rechts"><rect x="328" y="98" width="44" height="180" rx="14"/><rect x="382" y="124" width="36" height="128" rx="14"/></g></g>
    </svg><p><span>Welcome to the</span></p><strong><span>TrainClub</span></strong>`;
  const weg = () => el.remove();
  el.addEventListener('click', weg);
  document.body.append(el);
  setTimeout(weg, WELKOM_MS);
}
