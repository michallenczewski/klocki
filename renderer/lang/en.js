// Angielskie napisy. Klucz to napis polski z kodu (_t), z HTML (data-t, data-tip) albo z katalogu części.
// Sprawdzenie: node scripts/tlumaczenia.mjs
window.KLOCKI_EN = {
  // okienka systemowe i menu programu
  'Ten plik zmienił się poza Klockami. Zastąpić go?': 'This file was changed outside Klocki. Replace it?',
  'Zastąp': 'Replace', 'Anuluj': 'Cancel', 'Zapisać zmiany?': 'Save changes?', 'Zapisz': 'Save', 'Nie zapisuj': "Don't save",
  'Zastąpić istniejące pliki?': 'Replace existing files?',
  'O programie Klocki': 'About Klocki', 'Ukryj Klocki': 'Hide Klocki', 'Ukryj pozostałe': 'Hide Others', 'Pokaż wszystkie': 'Show All', 'Zakończ Klocki': 'Quit Klocki',
  'Plik': 'File', 'Nowy model': 'New model', 'Otwórz…': 'Open…', 'Zapisz jako…': 'Save As…',
  'Edycja': 'Edit', 'Cofnij': 'Undo', 'Ponów': 'Redo', 'Wytnij': 'Cut', 'Kopiuj': 'Copy', 'Wklej': 'Paste', 'Zaznacz wszystko': 'Select All',
  'Widok': 'View', 'Pełny ekran': 'Full Screen', 'Okno': 'Window', 'Minimalizuj': 'Minimize', 'Powiększ': 'Zoom', 'Zamknij': 'Close',
  'Wszystkie okna na wierzch': 'Bring All to Front', 'Rozwój': 'Develop', 'Odśwież': 'Reload', 'Narzędzia programisty': 'Developer Tools',
  // okno
  'Nie udało się uruchomić widoku 3D': 'Could not start the 3D view',
  'Koła przypina się do kadłuba — zacznij od kadłuba': 'Wheels attach to a hull — start with a hull',
  'Nie ma już wolnego otworu na oś': 'There is no free axle hole left',
  'Nie ma wolnego miejsca dla tej części': 'There is no free spot for this part',
  'kliknij pomarańczową kropkę': 'click an orange dot',
  'Nie ma czego cofnąć': 'Nothing to undo', 'Nie ma czego ponowić': 'Nothing to redo',
  'zapisany': 'saved', 'niezapisany': 'not saved',
  'To nie jest model Klocków': 'This is not a Klocki model', 'Ten model jest z nowszej wersji programu': 'This model comes from a newer version of the program',
  'Pominięto nieznane części': 'Unknown parts skipped',
  'Nie udało się otworzyć pliku': 'Could not open the file', 'Nie ma już tego pliku': 'This file no longer exists',
  'Nie udało się zapisać pliku': 'Could not save the file', 'Zapisano': 'Saved', 'Ostatnie': 'Recent',
  'Klocki otwierają tylko pliki .klocki': 'Klocki opens only .klocki files',
  'Zacznij od kadłuba z półki po lewej': 'Start with a hull from the shelf on the left',
  'Widok 3D': '3D view', 'Ustawienia': 'Settings', 'Półka': 'Shelf', 'Usuń': 'Delete',
  // aktualizacje i ustawienia
  'Nowa wersja': 'New version', 'Sprawdzam aktualizacje…': 'Checking for updates…', 'Dostępna wersja': 'Version available',
  'zainstalujesz ją w ustawieniach': 'install it from Settings', 'Nie ma nowszej wersji': 'You have the latest version',
  'Nie udało się sprawdzić aktualizacji': 'Could not check for updates', 'Nie udało się pobrać aktualizacji': 'Could not download the update',
  'brak połączenia': 'no connection', 'pobrany plik jest niepełny': 'the downloaded file is incomplete', 'pobrany plik jest uszkodzony': 'the downloaded file is damaged',
  'nie udało się zapisać pliku': 'could not save the file',
  'Jasny motyw': 'Light theme', 'Ciemny motyw': 'Dark theme', 'Motyw jak w systemie': 'Theme as in system',
  'Skróty klawiszowe': 'Keyboard shortcuts', 'Zainstaluj wersję': 'Install version', 'Pobieram wersję': 'Downloading version',
  'Instaluję…': 'Installing…', 'Przeciągnij Klocki do Programów': 'Drag Klocki to Applications', 'Sprawdź aktualizacje': 'Check for updates',
  // skróty
  'Model': 'Model', 'Usuń zaznaczony element': 'Delete the selected part', 'Odłóż część, odznacz': 'Put the part back, deselect',
  'Pokaż wszystko': 'Show all', 'Mysz': 'Mouse', 'Wybór, przypięcie części': 'Select, attach a part', 'kliknięcie': 'click',
  'Obrót': 'Orbit', 'przeciąganie lewym lub środkowym przyciskiem': 'drag with the left or middle button', 'Przesuwanie': 'Pan',
  'prawy przycisk': 'right button', 'przeciąganie': 'drag', 'Przybliżanie': 'Zoom', 'kółko': 'wheel', 'Gładzik': 'Trackpad',
  'dwa palce': 'two fingers', 'szczypanie': 'pinch',
  // liczebniki
  'element': 'part', 'elementy': 'parts', 'elementów': 'parts', 'łącznik': 'connector', 'łączniki': 'connectors', 'łączników': 'connectors',
  // ostrzeżenia modelu
  'Ten element stracił miejsce, do którego był przypięty.': 'This part lost the spot it was attached to.',
  'Miejsca, do którego przypięto ten element, już nie ma — zmieniły się wymiary rodzica.': 'The spot this part was attached to is gone — the part below changed size.',
  'Te dwa otwory do siebie nie pasują.': 'These two holes do not fit together.',
  'Drugi kołek nie trafia w otwór.': 'The second pin misses its hole.',
  // katalog
  'Oś': 'Axle', 'Długość': 'Length', 'Kołek z tarciem': 'Friction pin',
  'Kadłub': 'Hull', 'Kształt': 'Shape', 'Skrzynia': 'Box', 'Klin': 'Wedge', 'Szerokość': 'Width', 'Wysokość': 'Height',
  'Koło': 'Wheel', 'Średnica': 'Diameter', 'Opona': 'Tyre', 'Gładka': 'Smooth', 'Terenowa': 'Off-road', 'Felga': 'Rim', 'Pełna': 'Solid', 'Dziurki': 'Holes',
  // do druku
  'Zapisz tutaj': 'Save here', 'Zapisz 3MF…': 'Save 3MF…', 'Buduj': 'Build', 'Do druku': 'Print', 'Zapisz 3MF': 'Save 3MF',
  'płyta': 'plate', 'płyty': 'plates', 'płyt': 'plates', 'Płyta': 'Plate', 'liczę…': 'working…', 'Nie ma nic do druku': 'Nothing to print',
  'nie mieści się na stole': 'does not fit on the bed', 'nie udało się policzyć bryły': 'could not build the solid', 'Łączniki': 'Connectors',
  'Kupię': 'Buy', 'Drukuj': 'Print', 'Jeszcze liczę bryły': 'Still building the solids', 'Skopiowano listę': 'List copied',
  'plik': 'file', 'pliki': 'files', 'plików': 'files', 'Stół': 'Bed', 'Materiał': 'Material', 'Zapisz STL osobno': 'Save STL files',
  'Lista do kupienia': 'Shopping list', 'kopiuj': 'copy',
  // dopasowanie otworów i próbka
  'Dopasowanie otworów…': 'Hole fit…', 'Dopasowanie otworów': 'Hole fit', 'Otwór na kołek i oś': 'Pin and axle hole', 'Otwór krzyżowy': 'Cross hole', 'nr': 'no.',
  'Wydrukuj próbkę i sprawdź prawdziwym kołkiem i osią, który otwór pasuje: kołek ma kliknąć, ale dać się wyjąć. Otwory liczy się od ściętego rogu — siedem okrągłych, potem cztery krzyżowe.': 'Print the sample and try a real pin and axle to see which hole fits: the pin should click in but still come out. Count the holes from the cut corner — seven round ones, then four cross holes.',
  'Zapisz próbkę Technic': 'Save the Technic sample', 'Próbka Technic': 'Technic sample', 'Nie udało się przygotować próbki': 'Could not prepare the sample',
};
