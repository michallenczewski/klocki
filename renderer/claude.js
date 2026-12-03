// Claude: nowe części i całe modele z opisu słowami. Claude oddaje wyłącznie dane (przepis części albo plan budowy),
// program sprawdza je tymi samymi sprawdzianami co wbudowane części, a błędy odsyła do poprawki (kilka prób).
// Ten plik nie zna sieci ani klucza: pytanie zadaje funkcja „zapytaj” (w programie — proces główny).
import { sprawdzPrzepis, domyslne, bryla, zaczepy, goraDruku } from './katalog.js';
import { wykonaj } from './budowa.js';

const PROBY = 3;
const blok = (t, o) => '```json\n' + JSON.stringify(o, null, 1) + '\n```';

const ZASADY = `Jesteś konstruktorem części do programu „Klocki”: dzieci składają w nim dziwne pojazdy i mechanizmy z drukowanych części i klocków LEGO Technic.
Odpowiadasz zawsze jednym blokiem \`\`\`json i niczym więcej — program czyta tylko ten blok. Nigdy nie piszesz kodu: tylko dane w opisanym formacie.

JEDNOSTKI I UKŁAD
- Jednostka: 1 = 0,4 mm. Moduł Technic M = 20 (8 mm). LUZ = 2 (0,8 mm). MM = 2,5 (tyle jednostek ma milimetr).
- Osie części: X do przodu, Y w bok, Z w górę. Podstawa części leży na z = 0, środek podstawy w (0, 0).
- Wymiar zewnętrzny części to wielokrotność M minus LUZ (np. "dl*M - LUZ"), żeby pasowała obok klocków.
- Zaczepy leżą w rastrze: ich położenia są wielokrotnością 10 (pół modułu). Otwory stoją co M.

WYRAŻENIA
Liczba albo napis z wyrażeniem: + - * / %, nawiasy, porównania, && ||, warunek ?:, napisy w apostrofach ('klin'),
funkcje min max floor ceil round abs sqrt sin cos (kąty w stopniach), stała pi. Nazwy: parametry, zmienne, M, LUZ, MM, a w zaczepach także i, j.`;

const FORMAT_CZESCI = `FORMAT PRZEPISU CZĘŚCI
{
 "format": "klocki-czesc", "id": "male-litery-i-myslniki", "nazwa": "Polska nazwa", "rola": "nadbudowa" | "dodatek" | "korpus",
 "ikona": [["path", {"d": "..."}], ["circle", {"cx": 14, "cy": 14, "r": 5}]],   // prosta ikona w polu 28 × 28: 2–3 kształty (rect, circle, path, line), same kontury
 "parametry": [   // od 1 do 6, proste i niezależne
   {"id": "wys", "nazwa": "Wysokość", "typ": "moduly", "min": 1, "max": 6, "domyslnie": 3},          // moduly: liczba modułów (pokazywana w mm)
   {"id": "srednica", "nazwa": "Średnica", "typ": "mm", "min": 20, "max": 60, "krok": 4, "domyslnie": 32},
   {"id": "zeby", "nazwa": "Zęby", "typ": "liczba", "min": 3, "max": 9, "domyslnie": 5},
   {"id": "ksztalt", "nazwa": "Kształt", "typ": "lista", "opcje": [{"id": "ostry", "nazwa": "Ostry"}, {"id": "tepy", "nazwa": "Tępy"}], "domyslnie": "ostry"}],
 "zmienne": {"L": "dl*M - LUZ"},   // pomocnicze wyrażenia, liczone po kolei
 "bryla": [   // proste bryły; razem tworzą jedną spójną część (muszą się stykać albo nachodzić)
   {"ksztalt": "prostopadloscian", "srodek": [x, y, z], "rozmiar": [dx, dy, dz]},
   {"ksztalt": "walec", "os": "x" | "y" | "z", "srodek": [x, y, z], "r": promien, "h": dlugosc, "r2": promien na końcu osi (stożek, opcjonalnie)},
   {"ksztalt": "kula", "srodek": [x, y, z], "r": promien},
   {"ksztalt": "profil", "os": "y", "srodek": [x, y, z], "grubosc": g, "punkty": [[a, b], ...]},   // wielokąt wyciągnięty wzdłuż osi; os y: punkty to (x, z); os x: (y, z); os z: (x, y)
   {"ksztalt": "powtorz", "os": "z", "ile": n, "elementy": [ ...bryły... ]},   // kopie obrócone wokół osi przez środek układu
   {"ksztalt": "szereg", "ile": n, "krok": [dx, dy, dz], "elementy": [ ...bryły... ]},   // kopie przesuwane o krok (zmienna k = numer kopii)
   każda bryła może mieć "gdy": "warunek" oraz "rola": "otwor" (wtedy jest wycinana z części, np. okno albo wgłębienie)],
 "zaczepy": [   // otworów Technic nie modelujesz: wskazujesz zaczepy, a program sam wycina dokładne otwory
   {"grupa": "spod", "typ": "okragly", "rola": "podstawa", "i": [0, 1], "p": ["(i - 0.5)*M", 0, 0], "n": [0, 0, -1]},   // dwa otwory od spodu: tym część stoi na kołkach
   {"grupa": "gora", "typ": "okragly", "rola": "gniazdo", "i": [0, "dl - 1"], "j": [0, 1], "p": ["...", "...", "wys*M"], "n": [0, 0, 1]}],   // otwory dla innych części; p leży na płaszczyźnie rastra
 "mocowanie": [["spod", 0], ["spod", 1]],   // dwa kołki: część stoi sztywno; jeden (["spod"] bez zakresu i) + "kolek": "kolek-bez-tarcia": część się obraca
 "druk": {"gora": [0, 0, 1]}   // który kierunek części jest „do góry” na stole drukarki
}

CZĘŚCI RUCHOME (opcjonalnie)
- Część nasadzana na oś: zaczep {"grupa": "piasta", "typ": "krzyzowy", "rola": "podstawa", "przelotowy": true, "dlugosc": "M - LUZ", "p": [0, 0, 0], "n": [0, 1, 0]}, "mocowanie": [["piasta"]], "naOsi": 1 (ile modułów osi zajmuje), "druk": {"gora": [0, 1, 0]}. Oś części to lokalne Y.
- Zębatka: dodatkowo "zebatka": liczba zębów (promień podziałowy = zęby × 1.25 jednostki), "zazebienie": "czolowa". Pierwszy ząb w kierunku +Z.
- Dźwignia/belka: okrągłe otwory przelotowe wzdłuż Y co moduł, "kolkiWszedzie": true, "mozeSam": true — przypięta jednym otworem obraca się.

ZASADY DOBREJ CZĘŚCI
- Otwór na kołek ma głębokość jednego modułu: pod każdym zaczepem „spod” musi być co najmniej M materiału (podstawa wysokości M - LUZ, od z = LUZ/2), wokół otworu co najmniej pół modułu ścianki.
- Zaczepy „spod” leżą na z = 0 z kierunkiem [0, 0, -1]; dla dwóch kołków w punktach (-10, 0, 0) i (10, 0, 0).
- Część drukuje się bez podpór: szeroka, płaska podstawa na dole, nawisy najwyżej 45°, nic nie wisi w powietrzu.
- Cienkie elementy mają co najmniej 3 mm (8 jednostek) grubości. Całość najwyżej 250 mm.
- Wszystkie bryły muszą tworzyć jeden kawałek.
- Parametry mają zmieniać wygląd w sposób zrozumiały dla dziecka (wysokość, długość, liczba zębów, kształt).`;

function przyklady(kat) {
  return ['antena', 'pletwa', 'wiezyczka', 'chwytak'].filter(id => kat.czesci[id]).map(id => { const { pochodzenie, ...c } = kat.czesci[id]; return 'Przykład („' + c.nazwa + '”):\n' + blok('', c); }).join('\n\n');
}
export const systemCzesci = kat => [ZASADY, FORMAT_CZESCI, 'PRZYKŁADY Z KATALOGU\n' + przyklady(kat)].join('\n\n');

// opis półki dla układania modeli: części, ich parametry i nazwy zaczepów
export function systemModelu(kat) {
  const czesci = Object.values(kat.czesci).map(c => {
    const par = c.parametry.map(p => p.id + ' (' + p.nazwa + '): ' + (p.typ === 'lista' ? p.opcje.map(o => o.id).join(' | ') : (Array.isArray(p.wartosci) ? 'jedna z ' + p.wartosci.join(', ') : p.min + '–' + p.max + (p.krok ? ' co ' + p.krok : '')) + (p.typ === 'moduly' ? ' modułów' : p.typ === 'mm' ? ' mm' : '')) + ', domyślnie ' + p.domyslnie).join('; ');
    const gn = c.zaczepy.filter(z => (z.rola || 'gniazdo') === 'gniazdo').map(z => z.grupa + (z.i ? ':i' : '') + (z.j ? ':j' : '') + (z.i ? ' (i od ' + z.i[0] + ' do ' + z.i[1] + (z.j ? ', j od ' + z.j[0] + ' do ' + z.j[1] : '') + ')' : '') + (z.przelotowy ? ' — otwór przelotowy w boku: na oś albo, ze „strona” 1 / −1, na kołek' : ' — otwór ' + (z.n[2] === 1 ? 'na górze' : 'w ścianie') + (z.pomin ? ', bez miejsc, gdzie ' + z.pomin : ''))).join('; ');
    return '- ' + c.id + ' — ' + c.nazwa + (c.pochodzenie === 'lego' ? ' (klocek LEGO z pudła)' : '') + '. Parametry: ' + par + '. ' + (c.naOsi !== undefined ? 'Nasadza się na oś (miejsca „poz:k”). ' : '') + (gn ? 'Miejsca dla innych części: ' + gn + '.' : 'Nic się do niej nie przypina.');
  }).join('\n');
  return `${ZASADY}

ZADANIE: UKŁADASZ MODEL Z CZĘŚCI NA PÓŁCE
Oddajesz plan budowy:
{"nazwa": "Krótka nazwa modelu", "kroki": [
  {"id": "k", "typ": "kadlub", "parametry": {"dl": 12, "sz": 5, "wys": 2}},                      // pierwszy krok: bez „na”
  {"id": "kola1", "typ": "kolo", "na": "k", "zaczep": "bok:1", "parametry": {"srednica": 56}},     // koło w otworze boku: od razu para kół na osi
  {"id": "kab", "typ": "kabina", "na": "k", "zaczep": "gora:3:2"},
  {"typ": "antena", "na": "k", "zaczep": "gora:9:0", "obrot": 1, "lustro": true},                  // obrot: ile razy o 90°; lustro: druga taka sama po drugiej stronie
  {"id": "o", "typ": "os", "na": "k", "zaczep": "bok:6", "parametry": {"dlugosc": 12}},
  {"typ": "zebatka", "na": "o", "zaczep": "poz:6", "parametry": {"zeby": 8}},                      // miejsca na osi: poz:k, k = odległość od środka osi w połówkach modułu
  {"id": "kr", "typ": "korba", "na": "o", "zaczep": "poz:-6"},
  {"id": "b1", "typ": "belka", "na": "kr", "zaczep": "czop", "strona": 1, "parametry": {"dl": 7}, "luz": true},   // luz: część na jednym kołku — obraca się
  {"spnij": {"a": "b1", "zaczepA": "otw:6", "stronaA": -1, "b": "w", "zaczepB": "otw:4", "stronaB": 1}}]}        // spięcie dwóch otworów kołkiem: tak powstaje pętla z dźwigni

JAK TO DZIAŁA
- Kadłub: otwory na górze nazywają się gora:i:j (i wzdłuż długości od 0, j w poprzek od 0), otwory w boku bok:i. Dwa środkowe otwory boku nie istnieją.
- Część na dwóch kołkach zajmuje otwór wskazany i następny wzdłuż długości (po obrocie o 90° — następny w poprzek). Jej środek leży między nimi.
- Szerokość kadłuba nieparzysta (3, 5, 7) daje środkowy rząd otworów (j = (sz - 1)/2) — na nim części stoją symetrycznie.
- Koła: średnica w mm; koło o średnicy D sięga D/2 od osi w każdą stronę, więc sąsiednie pary kół potrzebują odstępu większego niż D/8 otworów. Koła większe niż dwie wysokości kadłuba wystają ponad jego wierzch.
- Miejsca na osi: część szeroka na 1 moduł tuż przy boku kadłuba o szerokości sz stoi w poz:(sz + 1) albo poz:−(sz + 1), następna w poz:±(sz + 3). Oś musi być dość długa: dlugosc ≥ sz + 2 na jedną część z każdej strony. Oś pod parą kół (dodaną krokiem „kolo” w otworze boku) jest dokładnie na wymiar — nic więcej się na niej nie zmieści; do zębatek i korby włóż osobną oś. „x.os” wskazuje oś, na której siedzi część x.
- Zębatki zazębiają się, gdy osie stoją w odległości (zęby1 + zęby2)/16 otworów: 8 + 24 → 2 otwory, 16 + 16 → 2, 8 + 40 → 3, 24 + 24 → 3, 24 + 40 → 4.
- Zębatki stożkowe i podwójnie stożkowe łączą osie pod kątem prostym: środek każdej zębatki leży (zęby drugiej + 4)/16 otworów od osi drugiej (12 zębów → 1, 20 → 1,5). Ślimak z zębatką: osie skośne w odległości (zęby/2 + 4) mm, czyli 24 zęby → 2 otwory; ślimak kręci zębatką, nigdy odwrotnie.
- Listwa zębata jeździ w prowadnicy (miejsce „tor”); zębatka nad nią na osi w odległości (zęby/2) mm + 1 moduł od środka prowadnicy.
- Dźwignie: belka przypięta jednym otworem („luz”: true) obraca się. Krok „spnij” łączy wolny otwór jednej części z wolnym otworem drugiej (obie strony otworu przelotowego mają numer 1 albo −1; spinane strony muszą patrzeć na siebie). Korba + belka + druga belka spięte w pętlę dają wahacz; program sam ustawi kąty i odrzuci spięcie, które nie sięga.
- Części nie mogą w siebie wchodzić. Program sprawdzi plan i odeśle listę błędów z wolnymi miejscami — wtedy popraw tylko to, co trzeba.
- Ma być dziwnie i zabawnie, ale tak, żeby dało się to złożyć: 6–20 kroków.

PÓŁKA
${czesci}`;
}

// pierwszy blok ```json z odpowiedzi (albo pierwszy obiekt w klamrach)
export function wyjmijJson(tekst) {
  const t = String(tekst || ''), m = /```(?:json)?\s*([\s\S]*?)```/.exec(t), s = m ? m[1] : t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1);
  try { return JSON.parse(s); } catch (e) { return null; }
}

// Rozmowa z poprawkami: pytanie → odpowiedź → sprawdzian → (błędy wracają) → … najwyżej PROBY razy.
// zapytaj(system, messages) → { text } albo { error }; sprawdz(dane) → { bledy, wynik }; postep(nr)
async function rozmowa(system, opis, zapytaj, sprawdz, postep) {
  const messages = [{ role: 'user', content: opis }];
  let ostatni = null;
  for (let nr = 1; nr <= PROBY; nr++) {
    if (postep) postep(nr);
    const r = await zapytaj(system, messages);
    if (!r || r.error) return { blad: (r && r.error) || 'api', proby: nr };
    const dane = wyjmijJson(r.text), s = dane ? await sprawdz(dane) : { bledy: ['Odpowiedź nie zawiera poprawnego bloku ```json.'] };
    ostatni = { ...s, proby: nr };
    if (!s.bledy.length) return ostatni;
    messages.push({ role: 'assistant', content: r.text }, { role: 'user', content: 'Program sprawdził odpowiedź i znalazł błędy:\n- ' + s.bledy.slice(0, 12).join('\n- ') + '\n\nPopraw je i oddaj całość jeszcze raz, jednym blokiem ```json.' });
  }
  return ostatni;
}

// Nowa część z opisu. policzBryle(czesc, parametry) → { kawalki, blad } (wątek brył); zajete: id części już na półce
export function nowaCzesc(kat, opis, { zapytaj, policzBryle, zajete = [], postep }) {
  return rozmowa(systemCzesci(kat), 'Zaprojektuj część: ' + opis, zapytaj, async dane => {
    const w = sprawdzPrzepis(kat, dane); if (w.bledy.length) return { bledy: w.bledy };
    const c = w.czesc; let n = 2; const id0 = c.id; while (zajete.includes(c.id) || Object.hasOwn(kat.czesci, c.id)) c.id = id0 + '-' + n++;
    if (policzBryle) {   // prawdziwa bryła: szczelna i w jednym kawałku, przy wartościach domyślnych i skrajnych
      const warianty = [domyslne(c)]; for (const skr of ['min', 'max']) { const p = domyslne(c); for (const q of c.parametry) if (q.typ !== 'lista') p[q.id] = q[skr]; warianty.push(p); }
      for (const p of warianty) {
        const b = await policzBryle({ prymitywy: bryla(kat, c, p), zaczepy: zaczepy(kat, c, p), gora: goraDruku(c) });
        if (!b || b.blad) return { bledy: ['Nie da się zbudować bryły przy ' + JSON.stringify(p) + (b && b.blad ? ': ' + b.blad : '') + '.'] };
        if (b.kawalki !== 1) return { bledy: ['Przy ' + JSON.stringify(p) + ' część rozpada się na ' + b.kawalki + ' osobne kawałki (po wycięciu otworów). Bryły muszą się stykać albo nachodzić, a wokół otworów musi zostać materiał.'] };
      }
    }
    return { bledy: [], wynik: c };
  }, postep);
}

// Model z opisu, ułożony z części na półce
export function zbudujModel(kat, opis, { zapytaj, postep }) {
  return rozmowa(systemModelu(kat), 'Zbuduj: ' + opis, zapytaj, async dane => {
    const w = wykonaj(kat, dane);
    return { bledy: w.bledy, wynik: w.bledy.length ? null : { model: w.model.doPliku(), nazwa: w.nazwa, uwagi: w.uwagi } };
  }, postep);
}
