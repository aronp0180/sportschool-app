// Alle houdingen, per spiergroep in een eigen bestand. De sleutel is het id uit oefeningen.js.
import borst from './borst.js';
import rug from './rug.js';
import schouders from './schouders.js';
import armen from './armen.js';
import benen from './benen.js';
import buik from './buik.js';
import heel from './heel.js';
export const BEWEGING = { ...borst, ...rug, ...schouders, ...armen, ...benen, ...buik, ...heel };
