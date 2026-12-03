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
import * as auto from './auto.js';
import * as monsterTruck from './monster-truck.js';
import * as krab from './krab.js';
import * as robak from './robak.js';
import * as czolg from './czolg.js';
import * as trojkolowiec from './trojkolowiec.js';
import * as klann from './klann.js';
import * as dwunozny from './dwunozny.js';
import * as wywrotka from './wywrotka.js';
import * as ladowarka from './ladowarka.js';

export const MASZYNY_PLIKI = Object.entries({ pelzak, szprychy, szescionog, strandbeest, dzwig, wiatrak, podnosnik, katapulta, ciagnik, kombajn, auto, 'monster-truck': monsterTruck, czolg, trojkolowiec, krab, robak, klann, dwunozny, wywrotka, ladowarka }).filter(([, x]) => x && x.buduj).map(([id, x]) => ({ id, ...x }));
