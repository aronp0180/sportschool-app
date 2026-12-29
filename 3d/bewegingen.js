// Alle houdingen, per spiergroep in een eigen bestand. De sleutel is het id uit oefeningen.js.
import borst from './borst.js';
import rug from './rug.js';
import schouders from './schouders.js';
import armen from './armen.js';
import benen from './benen.js';
import buik from './buik.js';
import heel from './heel.js';
export const BEWEGING = { ...borst, ...rug, ...schouders, ...armen, ...benen, ...buik, ...heel };
// Zit het werk aan de achterkant van het lijf, dan opent de animatie schuin van achteren. Zo zie je de oranje spieren meteen.
// Gekozen door te meten hoeveel oranje je ziet (spierhoek.mjs in de projectbestanden). Haal een code hier weg en de oefening opent weer zoals hij gemaakt is.
const ACHTER = [
  [150, 'b12 b14 b15 b25 b71 b73 b74 b75 b81 b84 b85 b90 b91 b98 b110 b112 b113 b114 b115 b116 b117 b119 b120 b121 b122 b123 b124 b125 b126 b127 b130 b152 b157 b163 b166 b228 b237 b239 b240 b241 b242 b284 b286 b291 b293 b297 b298 b299 b300 b301 b334 b346'],
  [-150, 'b151'],
];
for (const [draai, lijst] of ACHTER) for (const id of lijst.split(' ')) BEWEGING[id] = { ...BEWEGING[id], draai };
for (const id of ['b125', 'b163']) BEWEGING[id].kolom = 1;   // de paal van de kabel staat daar nu rechts, dus het logo gaat naar links
