// Claude: nowe części i całe modele z opisu słowami. Claude oddaje wyłącznie dane (przepis części albo plan budowy),
// program sprawdza je tymi samymi sprawdzianami co wbudowane części, a błędy odsyła do poprawki (kilka prób).
// Ten plik nie zna sieci ani klucza: pytanie zadaje funkcja „zapytaj” (w programie — proces główny).
import { sprawdzPrzepis, domyslne, bryla, zaczepy, goraDruku } from './katalog.js';
import { probaCzesci } from './proba-czesci.js';
import { wykonaj } from './budowa.js';
import { Mechanika } from './mechanika.js';
import { sprawna, silnikBezRoboty } from './losuj.js';

export const PROBY = 3;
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
- Zębatka: dodatkowo "zebatka": liczba zębów (promień podziałowy = zęby × 1.25 jednostki, moduł 1 jak LEGO), "zazebienie": "czolowa". Pierwszy ząb w kierunku +Z. Liczba zębów podzielna przez 8 (8, 16, 24, 32, 40, 48…), żeby rozstaw osi z zębatkami LEGO wypadał w otworach belki. Zęby rób tak jak w przykładzie „Zębatka” (kształt, wysokość, grubość M - LUZ): program sprawdza, czy zazębiają się z zębatką LEGO przez cały obrót.
- Dźwignia/belka: okrągłe otwory przelotowe wzdłuż Y co moduł, "kolkiWszedzie": true, "mozeSam": true — przypięta jednym otworem obraca się.

ZASADY DOBREJ CZĘŚCI
- Otwór na kołek ma głębokość jednego modułu: pod każdym zaczepem „spod” musi być co najmniej M materiału (podstawa wysokości M - LUZ, od z = LUZ/2), wokół otworu co najmniej pół modułu ścianki.
- Zaczepy „spod” leżą na z = 0 z kierunkiem [0, 0, -1]; dla dwóch kołków w punktach (-10, 0, 0) i (10, 0, 0).
- Część drukuje się bez podpór: szeroka, płaska podstawa na dole, nawisy najwyżej 45°, nic nie wisi w powietrzu.
- Cienkie elementy mają co najmniej 3 mm (8 jednostek) grubości. Całość najwyżej 250 mm.
- Wszystkie bryły muszą tworzyć jeden kawałek.
- Parametry mają zmieniać wygląd w sposób zrozumiały dla dziecka (wysokość, długość, liczba zębów, kształt).`;

function przyklady(kat) {
  return ['antena', 'pletwa', 'wiezyczka', 'chwytak', 'zebatka'].filter(id => kat.czesci[id]).map(id => { const { pochodzenie, ...c } = kat.czesci[id]; return 'Przykład („' + c.nazwa + '”):\n' + blok('', c); }).join('\n\n');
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
- Silnik („silnik”) kręci tylko z pojemnikiem na baterie („bateria-aaa”, 8 × 4 moduły, około 38 mm wysokości) w tym samym modelu. Pojemnik przypnij nisko, między osiami, do sztywnej ramy albo belki — nie do tego, co się kręci. Bez silnika maszynę się popycha albo kręci korbą.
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
export function nowaCzesc(kat, opis, { zapytaj, policzBryle, przetnij, zajete = [], postep, etap }) {
  return rozmowa(systemCzesci(kat), 'Zaprojektuj część: ' + opis, zapytaj, async dane => {
    const w = sprawdzPrzepis(kat, dane); if (w.bledy.length) return { bledy: w.bledy };
    const c = w.czesc; let n = 2; const id0 = c.id; while (zajete.includes(c.id) || Object.hasOwn(kat.czesci, c.id)) { const k = '-' + n++; c.id = id0.slice(0, 31 - k.length) + k; }   // id najwyżej 31 znaków (sprawdzPrzepis)
    // pełna próba: każda wartość parametrów, montaż na belce, ramie i osi, a zębatka — zazębienie z zębatką LEGO
    const bl = await probaCzesci(kat, c, { policz: policzBryle && ((prymitywy, zaczepy, gora) => policzBryle({ prymitywy, zaczepy, gora })), przetnij, etap: e => etap && etap(e, c) });
    if (bl.length) return { bledy: bl };
    return { bledy: [], wynik: c };
  }, postep);
}

// Model z opisu, ułożony z części na półce
// Model od Claude'a musi działać jak nasze maszyny (zgłoszenie 3.12.2026: wózek z zablokowanymi kołami): nic w nic
// nie wchodzi, mechanizm się nie zacina, koła się kręcą, a silnik coś napędza. Błędy wracają do Claude'a.
export function probaModelu(m) {
  const bledy = [], nazwa = e => m.czesc(e).nazwa + ' #' + e.id;
  const sc = m.scisle; m.scisle = true; m.zmiana();
  for (const [id, t] of m.uwagi()) if (bledy.length < 6) bledy.push('Część „' + nazwa(m.el(id)) + '”: ' + t[0]);
  for (const [id, u] of m.uklad()) for (const t of u.ostrzezenia) if (bledy.length < 8) bledy.push('Część „' + nazwa(m.el(id)) + '”: ' + t);
  m.scisle = sc; m.zmiana();
  const mech = new Mechanika(m); mech.przelicz();
  if (mech.konflikty.length) bledy.push('Mechanizm się nie składa: ' + [...new Set(mech.konflikty.map(k => k.rodzaj))].join(', ') + ' (zębatki za blisko albo za daleko, pętla z belek się nie domyka).');
  const kola = [...mech.wirniki.values()].filter(w => w.czlonkowie.some(id => m.parami(m.el(id).typ)));
  for (const w of kola) if (mech.zablokowana(w)) { bledy.push('Koła na osi #' + w.id + ' nie mogą się kręcić — coś je blokuje (oś na sztywno w dwóch częściach, zębatki w zamkniętym kole). Koła mają kręcić się swobodnie albo z napędu.'); break; }
  const ruchome = m.elementy.some(e => m.parami(e.typ)) && !kola.length;
  if (ruchome) bledy.push('Koła stoją na sztywno — oś kół musi siedzieć w okrągłym otworze, żeby się kręciła.');
  if (m.bezBaterii().length) bledy.push('Silnik nie ma baterii: przypnij do ramy albo belki pojemnik na baterie (bateria-aaa), najlepiej nisko między osiami.');
  if (silnikBezRoboty(m, mech)) bledy.push('Silnik niczego nie napędza: przypnij go czołem do belki albo ramy, a jego oś połącz zębatkami z kołami albo mechanizmem.');
  // napęd (silnik, korba, pokrętło) ma kręcić mechanizmem przez cały obrót bez zacięcia
  const naped = m.elementy.some(e => m.czesc(e).silnik || e.typ === 'korba' || e.typ === 'pokretlo');
  if (!bledy.length && naped && !sprawna(m)) bledy.push('Mechanizm zacina się albo w ruchu części wchodzą w siebie — sprawdź zębatki i długości dźwigni.');
  return bledy;
}
// Ratunek po ostatniej próbie (zgłoszenie 3.12.2026: dziwne opisy Stefana kończyły się odmową): z tego, co dało się
// złożyć, program zdejmuje części, które w coś wchodzą, silnik bez roboty i zębatki, które blokują mechanizm — od
// najpóźniej dodanych. Model wraca, jeśli zostało z niego co najmniej pół (i nie mniej niż 4 części) i przechodzi próbę.
export function ratujModel(m) {
  const czesci = () => m.elementy.filter(e => !m.czesc(e).lacznik).length, n0 = czesci(), usuniete = [];
  const zdejmij = id => { const e = m.el(id); if (!e) return false; usuniete.push(m.czesc(e).nazwa); m.usun(id); return true; };
  for (let krok = 0; krok < 40; krok++) {
    const sc = m.scisle; m.scisle = true; m.zmiana();
    const zle = [...m.uwagi().keys(), ...[...m.uklad()].filter(([, u]) => u.ostrzezenia.length).map(([id]) => id)].filter(id => m.el(id));
    m.scisle = sc; m.zmiana();
    if (zle.length) { zdejmij(Math.max(...zle)); continue; }
    const mech = new Mechanika(m); mech.przelicz();
    if (mech.konflikty.length) { zdejmij(Math.max(...mech.konflikty.flatMap(k => k.ids))); continue; }
    if (silnikBezRoboty(m, mech)) { const s = m.elementy.filter(e => m.czesc(e).silnik); if (s.length && zdejmij(s[s.length - 1].id)) continue; }
    // silnik bez baterii: zdejmujemy go — pojazd zostaje na popchnięcie albo na korbę
    if (m.bezBaterii().length) { zdejmij(m.bezBaterii().pop()); continue; }
    break;
  }
  const n = czesci();
  if (n < 4 || n < n0 / 2 || probaModelu(m).length) return null;
  return usuniete;
}
// Pojazd z brakującymi częściami (Michał, 3.12.2026: „sam dorabia”): Claude najpierw mówi, czego charakterystycznego
// nie ma na półce (najwyżej NOWE_NA_POJAZD części), program zamawia je jak „Zamów część” (z pełną próbą), a potem
// Claude układa pojazd z półki razem z nimi. Część, która nie przejdzie próby, przepada — pojazd powstaje bez niej.
export const NOWE_NA_POJAZD = 2;
export function systemBrakow(kat) {
  const lista = Object.values(kat.czesci).map(c => '- ' + c.id + ' — ' + c.nazwa).join('\n');
  return `Jesteś konstruktorem w programie „Klocki”: dzieci składają dziwne pojazdy z drukowanych części i klocków LEGO Technic.
Dziecko opisuje pojazd. Zanim go złożysz z części na półce, powiedz, czego charakterystycznego z opisu NIE da się sensownie złożyć z tych części
(np. „żyrafa” do kabiny, „skrzela”, „smoczy łeb”). Zwykłe rzeczy — koła, ramy, belki, osie, zębatki, kabina, wieża, ogon z belek — są na półce.
Najwyżej ${NOWE_NA_POJAZD} części; jeśli wszystko da się złożyć, oddaj pustą listę. Każda brakująca część ma być jedną drukowaną bryłą,
którą da się przypiąć do belki albo ramy (bez ruchomych elementów w środku).
Odpowiadasz wyłącznie jednym blokiem \`\`\`json:
{"brakujace": [{"nazwa": "Żyrafa", "opis": "figurka żyrafy z długą szyją na podstawie z dwoma otworami na kołki"}]}

PÓŁKA
${lista}`;
}
export async function brakujaceCzesci(kat, opis, zapytaj) {
  let r; try { r = await zapytaj(systemBrakow(kat), [{ role: 'user', content: 'Pojazd: ' + opis }]); } catch (e) { return []; }
  const d = r && !r.error ? wyjmijJson(r.text) : null, l = d && Array.isArray(d.brakujace) ? d.brakujace : [];
  return l.filter(x => x && typeof x.nazwa === 'string' && typeof x.opis === 'string' && x.nazwa.trim() && x.opis.trim())
    .slice(0, NOWE_NA_POJAZD).map(x => ({ nazwa: x.nazwa.trim().slice(0, 40), opis: x.opis.trim().slice(0, 300) }));
}
// etap(nazwa, dane): 'braki' → ('czesc', { nr, nazwa }) dla każdej części → 'model'
export async function zbudujPojazd(kat, opis, { zapytaj, postep, etap = () => {}, policzBryle, przetnij }) {
  etap('braki');
  const braki = await brakujaceCzesci(kat, opis, zapytaj), kat2 = { ...kat, czesci: { ...kat.czesci } }, nowe = [], nieudane = [];
  etap('lista', braki);
  for (let i = 0; i < braki.length; i++) {
    etap('czesc', { nr: i, nazwa: braki[i].nazwa });
    const r = await nowaCzesc(kat2, braki[i].nazwa + ': ' + braki[i].opis, { zapytaj, postep, policzBryle, przetnij, zajete: Object.keys(kat2.czesci) });
    if (r && r.blad) return { ...r, nowe: [], nieudane: [] };   // klucz, limit, sieć: dalej nie ma sensu
    if (r && !r.bledy.length && r.wynik) { kat2.czesci[r.wynik.id] = r.wynik; nowe.push(r.wynik); } else nieudane.push(braki[i].nazwa);
  }
  etap('model');
  const dop = nowe.length ? '\n\nNa półce są nowe części zrobione specjalnie do tego pojazdu — użyj ich: ' + nowe.map(c => c.id + ' (' + c.nazwa + ')').join(', ') + '.' : '';
  const r = await zbudujModel(kat2, opis + dop, { zapytaj, postep });
  const uzyte = new Set(r && r.wynik ? r.wynik.model.elementy.map(e => e.typ) : []);
  return { ...r, nowe: nowe.filter(c => uzyte.has(c.id)), nieuzyte: nowe.filter(c => !uzyte.has(c.id)).map(c => c.nazwa), nieudane };
}
export async function zbudujModel(kat, opis, { zapytaj, postep }) {
  let ostatni = null;
  const r = await rozmowa(systemModelu(kat), 'Zbuduj: ' + opis, zapytaj, async dane => {
    const w = wykonaj(kat, dane); ostatni = w;
    const bledy = w.bledy.length ? w.bledy : probaModelu(w.model);
    return { bledy, wynik: bledy.length ? null : { model: w.model.doPliku(), nazwa: w.nazwa, uwagi: w.uwagi } };
  }, postep);
  if (r && !r.blad && r.bledy && r.bledy.length && ostatni && ostatni.model.elementy.length) {
    const usuniete = ratujModel(ostatni.model);
    if (usuniete) return { ...r, bledy: [], wynik: { model: ostatni.model.doPliku(), nazwa: ostatni.nazwa, uwagi: ostatni.uwagi }, pominiete: usuniete.length };
  }
  return r;
}
