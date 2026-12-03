// Maszyny w osobnych plikach. Każdy plik oddaje: nazwa, buduj(pomocnicy) i opcjonalnie rodzaj ('jezdzi' | 'chodzi' |
// 'pracuje') oraz ikona (lista kształtów SVG w polu 28 × 28). Kolejność tutaj to kolejność w galerii.
import * as pelzak from './pelzak.js';
import * as szprychy from './szprychy.js';
import * as szescionog from './szescionog.js';
import * as strandbeest from './strandbeest.js';
import * as dzwig from './dzwig.js';
import * as wiatrak from './wiatrak.js';
import * as podnosnik from './podnosnik.js';
import * as katapulta from './katapulta.js';
import * as ciagnik from './ciagnik.js';
import * as kombajn from './kombajn.js';

export const MASZYNY_PLIKI = Object.entries({ pelzak, szprychy, szescionog, strandbeest, dzwig, wiatrak, podnosnik, katapulta, ciagnik, kombajn }).filter(([, x]) => x && x.buduj).map(([id, x]) => ({ id, ...x }));
