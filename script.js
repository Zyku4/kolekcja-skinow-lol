/*
    === PORADNIK JAVASCRIPT - JAK TO DZIAŁA? ===
    JavaScript (JS) to mózg Twojej strony. HTML robi "szkielet", CSS go "ubiera", a JS sprawia, że szkielet się rusza.
    Używamy go tutaj do komunikacji z serwerami (Riot API), klikania przycisków, tworzenia elementów HTML w locie i zapisywania pamięci.
*/

// ZMIENNE GLOBALNE - dostępne w każdym miejscu w tym pliku.
let riotChampionData = null; // Będziemy tu trzymać bazę danych od Riotu po jej pobraniu
let currentDdragonVersion = "14.12.1"; // Zmienna trzymająca nr patcha (np. 14.12.1), żebyśmy zawsze brali najnowsze obrazki
let globalMaxSkins = 1640; // Domyslna liczba wszystkich skinów (na wypadek gdyby API padło i się nie przeliczyło na nowo)

/*
    1. KOMUNIKACJA Z SERWERAMI (API RIOT GAMES)
    Funkcja oznaczona jako "async" pozwala nam poczekać na odpowiedź serwera (używając słowa "await")
    zamiast zawieszać całą przeglądarkę na czas ładowania danych!
*/
async function initDDragon() {
    // "try...catch" chroni nasz kod. Jeśli coś w bloku "try" się zepsuje (np. brak internetu), 
    // to zamiast wywalić błąd na pół strony, kod przejdzie do bloku "catch" i łagodnie sobie z tym poradzi.
    try {
        // fetch() to standardowa funkcja wysyłająca zapytanie pod dany adres internetowy URL.
        const versionRes = await fetch('https://ddragon.leagueoflegends.com/api/versions.json');
        
        // Z serwera wraca surowy strumień danych, więc musimy go przekonwertować na obiekty JS (tzw. format JSON).
        const versions = await versionRes.json();
        currentDdragonVersion = versions[0]; // Bierzemy pierwszy element z listy, czyli najnowszy patch
        
        // Mając najnowszy patch, uderzamy po bazę WSZYSTKICH postaci
        const dataRes = await fetch(`https://ddragon.leagueoflegends.com/cdn/${currentDdragonVersion}/data/en_US/championFull.json`);
        const json = await dataRes.json();
        
        // Przechwytujemy właściwy "środek" pliku JSON (pole 'data') i wrzucamy do zmiennej globalnej
        riotChampionData = json.data;
        console.log("Pomyślnie połączono z Riot API. Wersja patcha: " + currentDdragonVersion);
        
        // "Przeliczanie" łącznej, oficjalnej liczby skinów z pobranej bazy
        let total = 0;
        // Pętla 'for...in' chodzi po każdym bohaterze (kluczu) w bazie riotChampionData
        for (let key in riotChampionData) {
            const champ = riotChampionData[key];
            // Dla każdego bohatera wchodzimy w jego tablicę (Array) o nazwie 'skins'
            champ.skins.forEach(skin => {
                // Instrukcje if weryfikują czy to jest "Prawdziwy" skin. Return oznacza "przerwij ten jeden obrót pętli, zignoruj".
                if (skin.name.toLowerCase() === 'default' || skin.name.toLowerCase() === 'podstawowy') return;
                if (skin.name.includes('(') && skin.name.includes(')')) return;
                if (skin.name.toLowerCase().includes('chroma')) return;
                total++; // Jeśli to prawidłowy skin, zwiększamy wynik ogólny
            });
        }
        globalMaxSkins = total; // Uaktualnienie całkowitej liczby!
        
        // Na koniec mówimy tabelom na stronie: "Hej, mam nowe, zaktualizowane statystyki od Riotu, przeliczcie się!"
        document.querySelectorAll('.col-champ').forEach(cell => updateMaxSkins(cell));
        updateTotalCounter();
    } catch (e) {
        console.error("Błąd podczas pobierania danych od Riot Games. Przełączono w tryb offline.", e);
    }
}

// Funkcja zwracająca ile DANA POSTAĆ ma max skinów (korzysta z danych Riotu, albo opcjonalnie z pliku awaryjnego)
function getMaxSkinsCount(champNameRaw) {
    const champName = champNameRaw.toLowerCase().trim(); // Usuwa spacje ze skrajów (trim) i zamienia litery na małe dla bezpieczeństwa
    const champKey = champName.replace(/[^a-z0-9]/g, ''); // RegEx: Usuń wszystko co nie jest literą lub cyfrą (np. spację, apostrof u "K'Sante")
    
    if (riotChampionData) {
        for (let key in riotChampionData) {
            const champ = riotChampionData[key];
            if (champ.name.toLowerCase() === champName || key.toLowerCase() === champKey) {
                let count = 0;
                champ.skins.forEach(skin => {
                    if (skin.name.toLowerCase() === 'default' || skin.name.toLowerCase() === 'podstawowy') return;
                    if (skin.name.includes('(') && skin.name.includes(')')) return;
                    if (skin.name.toLowerCase().includes('chroma')) return;
                    count++;
                });
                return count;
            }
        }
    }
    
    // Fallback = awaryjne lądowanie, gdy nie ma danych z internetu
    if (typeof fallbackMaxSkinsData !== 'undefined' && fallbackMaxSkinsData[champName]) {
        return fallbackMaxSkinsData[champName];
    }
    
    return 0;
}

// Generuje odpowiedni, poprawny adres URL do zdjęcia bohatera, znajdując do niego właściwy numer (skin.num) z bazy
function getSkinTileUrl(champName, skinName) {
    if (!riotChampionData) return '';
    const champKey = champName.toLowerCase().replace(/[^a-z0-9]/g, ''); 
    let foundChamp = null;
    
    for (let key in riotChampionData) {
        const champ = riotChampionData[key];
        if (champ.name.toLowerCase() === champName.toLowerCase() || key.toLowerCase() === champKey) {
            foundChamp = champ;
            break; // Przerwij pętlę "for", skoro już znaleźliśmy odpowiednią postać, nie szukaj dalej.
        }
    }
    
    if (foundChamp) {
        // "find" to potężna metoda u tablic. Odszukuje pierwszy element z listy, dla którego zwrócimy `true`.
        const skinData = foundChamp.skins.find(s => s.name.toLowerCase() === skinName.toLowerCase());
        if (skinData) {
            // "Interpolacja Stringów" (czyli użycie backticków `...` i znaku ${zmienna}). Pozwala nam "sklejać" adres URL ze zmiennymi!
            return `https://ddragon.leagueoflegends.com/cdn/img/champion/tiles/${foundChamp.id}_${skinData.num}.jpg`;
        }
    }
    return '';
}

/*
    2. MODYFIKOWANIE HTML ZA POMOCĄ JAVASCRIPT (tzw. manipulacja DOM)
    DOM (Document Object Model) to cyfrowa reprezentacja Twojego kodu HTML w pamięci przeglądarki. 
    JS potrafi swobodnie "dotykać" i modyfikować ten model.
*/

// Ta funkcja buduje cały kompletny WIERSZ HTML (oznaczony w HTML tagiem <tr> od Table Row) dla nowej postaci.
function createRowHTML(champName, skinsArray) {
    // 1. Stwórz pusty pojemnik <tr> "w pamięci", zanim trafi na stronę
    const tr = document.createElement('tr');
    tr.dataset.champion = champName; // Atrybuty "data-" to świetny sposób na przemycanie tajnych informacji prosto do kodu HTML
    
    // .map() to genialna sprawa. Bierze oryginalną tablicę (np. ["Skin1", "Skin2"]), modyfikuje każdy z tych elementów po kolei, i tworzy ZUPEŁNIE NOWĄ TABLICĘ wyników!
    const skinsHtml = skinsArray.map(skin => {
        const tileUrl = getSkinTileUrl(champName, skin);
        // "Operator warunkowy": Jeśli tileUrl jest prawdziwe (czyli znaleźliśmy URL), wygeneruj tag <img>, jak fałsz - zostaw pustkę ''
        const imgTag = tileUrl ? `<img src="${tileUrl}" alt="${skin}" class="skin-tile">` : '';
        
        return `
            <div class="skin-entry">
                <div class="skin-entry-left">
                    ${imgTag}
                    <span>${skin}</span>
                </div>
                <button class="btn-delete-skin" onclick="deleteSkin(this)" title="Usuń ten skin">&times;</button>
            </div>
        `;
    }).join(''); // join('') łączy wszystkie przetworzone kawałeczki map() w jeden, wielki ciąg tekstowy (jeden długi kod HTML bez przecinków).

    // Jak mamy gotowy środek, "wlewamy" go (używając innerHTML) do naszego stworzonego wcześniej pustego <tr>.
    tr.innerHTML = `
        <td class="col-champ">${champName}</td>
        <td class="col-ratio">0/0</td>
        <td class="col-skins">
            <button class="skins-collapse-btn" onclick="toggleSkins(this)">Pokaż posiadane skiny (${skinsArray.length})</button>
            <div class="skins-list hidden">
                ${skinsHtml}
            </div>
        </td>
        <td class="col-actions"><button class="btn btn-delete" onclick="deleteRow(this)">Usuń</button></td>
    `;
    
    // I na sam koniec, funkcja po prostu wypluwa cały ten gotowy, upieczony bloczek kodu (return).
    return tr;
}

// Funkcja, która reaguje na kliknięcie przycisku "Pokaż/Ukryj"
function toggleSkins(btn) {
    const list = btn.nextElementSibling; // Odnosi się "fizycznie" do kolejnego "sąsiada" przycisku w hierarchii DOM. Sąsiadem przycisku jest "div.skins-list"
    
    // Sprawdzamy czy lista na sobie klasę "hidden" (zdefiniowaną w CSS)
    if (list.classList.contains('hidden')) {
        list.classList.remove('hidden'); // Usuwamy klasę - więc wraca wyświetlanie elementu!
        btn.classList.add('active'); // Nadanie klasy, która powoduje obrócenie strzałeczki ▼ 
        btn.innerHTML = btn.innerHTML.replace('Pokaż', 'Ukryj'); // Mała kosmetyka tekstowa
    } else {
        list.classList.add('hidden');
        btn.classList.remove('active');
        btn.innerHTML = btn.innerHTML.replace('Ukryj', 'Pokaż');
    }
}

// Sprytne sortowanie ALFABETYCZNE całej, wielkiej tabeli jednym poleceniem!
function sortTable() {
    const tbody = document.getElementById('table-body');
    // Pobiera wszystkie "potomne" (dzieci) rzędy tabeli "tr" i wrzuca do tablicy (Array)
    const rows = Array.from(tbody.querySelectorAll('tr'));
    
    // Metoda sort na tablicach uczy, "jak ustawić element A w stosunku do B".
    rows.sort((a, b) => {
        const nameA = a.querySelector('.col-champ').textContent.trim().toLowerCase();
        const nameB = b.querySelector('.col-champ').textContent.trim().toLowerCase();
        // "localeCompare" to magiczna funkcja, która porównuje dwa słowa zgodnie z prawdziwym słownikiem z uwzględnieniem obcych znaków!
        return nameA.localeCompare(nameB);
    });
    
    // Pętla dołączająca nowo posortowane wiersze. Trik jest taki, że w DOM nie można zdublować elementu. 
    // Dodając do tabeli "appendChild" ten sam element, który już tam jest, on ZNIKA ze starego miejsca, "lecąc" do nowego. Tak powstaje nowe ułożenie.
    rows.forEach(row => tbody.appendChild(row));
}

// Serce naszej strony – moment, gdy użytkownik wpisze nazwę postaci, skina i kliknie wielki przycisk "Dodaj".
function submitNewSkin() {
    const champInput = document.getElementById('add-champ-input');
    const skinInput = document.getElementById('add-skin-input');
    
    const champName = champInput.value.trim();
    const skinName = skinInput.value.trim();
    
    if (!champName) {
        alert('Podaj nazwę postaci!');
        return; // Return puszczone w połowie funkcji, przerywa (anuluje) jej całkowite dalsze wykonanie. Zabezpieczenie przed błędami.
    }
    
    const tbody = document.getElementById('table-body');
    const rows = Array.from(tbody.querySelectorAll('tr'));
    
    // Szukanie czy bohater o nazwie champName już tam nie jest
    let existingRow = rows.find(row => {
        const rowChamp = row.querySelector('.col-champ').textContent.trim().toLowerCase();
        return rowChamp === champName.toLowerCase();
    });
    
    // Jeśli mamy rządek postaci (to znaczy postać ZNALEZIONA, dodajemy TYLKO sam wpis SKINA do tej postaci, a nie cały wielki nowy <tr>)!
    if (existingRow) {
        if (!skinName) {
            alert('Ta postać już jest na liście!');
            return;
        }
        const skinsCell = existingRow.querySelector('.col-skins');
        
        // Krytyczny moment! Zamiast wewnętrznego tekstu używamy "textContent" (prawdziwa tekstowa zawartość pod spodem kodu). 
        // Dlaczego? CSS chowa nam rozwijane paski (display: none), przez co zwykłe czytanie tego jako "innerText" dałoby absolutną, bezdźwięczną pustkę (""),
        // mimo że skrypty tam są, tylko niewidzialne. "textContent" omija wpływ styli CSS.
        const currentSkins = Array.from(skinsCell.querySelectorAll('.skin-entry span')).map(el => el.textContent.toLowerCase());
        
        // Zabezpieczenie przed dublowaniem dodanych elementów!
        if (!currentSkins.includes(skinName.toLowerCase())) {
            const newDiv = document.createElement('div');
            newDiv.className = 'skin-entry';
            const tileUrl = getSkinTileUrl(champName, skinName);
            const imgTag = tileUrl ? `<img src="${tileUrl}" alt="${skinName}" class="skin-tile">` : '';
            
            newDiv.innerHTML = `
                <div class="skin-entry-left">
                    ${imgTag}
                    <span>${skinName}</span>
                </div>
                <button class="btn-delete-skin" onclick="deleteSkin(this)" title="Usuń ten skin">&times;</button>
            `;
            
            const skinsList = skinsCell.querySelector('.skins-list');
            if (skinsList) {
                skinsList.appendChild(newDiv);
            } else {
                skinsCell.appendChild(newDiv);
            }
            
            updateRowRatio(skinsCell);
            updateTotalCounter();
            saveData(); // Zawsze aktualizujemy baze pamieci!
            
            const collapseBtn = skinsCell.querySelector('.skins-collapse-btn');
            if (collapseBtn) {
                const newCount = skinsCell.querySelectorAll('.skin-entry').length;
                collapseBtn.innerText = collapseBtn.innerText.replace(/\(\d+\)/, `(${newCount})`); // Aktualizuje cyferkę na rozwijanym panelu
            }
        } else {
            alert('Ten skin już znajduje się na liście!');
            return;
        }
    } else {
        // SYTUACJA ALTERNATYWNA (POSTAĆ NIE ZNALEZIONA): Ktoś dodał postać, której wgl. jeszcze nie było! Musimy zbudować wszystko od zera (cały <tr>)
        const skinsArray = skinName ? [skinName] : [];
        const tr = createRowHTML(champName, skinsArray); // Funkcja użyta u samej góry kodu buduje szkielet tabeli.
        tbody.appendChild(tr); // Dołącz nowiutki zbudowany bloczek do żywego obszaru <tbody> w HTMLu.
        
        // "Odśwież" matematykę
        updateMaxSkins(tr.querySelector('.col-champ'));
        updateRowRatio(tr.querySelector('.col-skins'));
        sortTable(); // Skoro doszła "Ahri", a ostatni na liscie byl "Zoe", trzeba przetasować!
        updateTotalCounter();
        saveData();
    }
    
    // CZYSZCZENIE "BAŁAGANU" UŻYTKOWNIKA - zgonie z tym, żeby się czyściło
    champInput.value = ''; // Wyzeruj wpis postaci
    skinInput.value = ''; // Wyzeruj wpis skina
    champInput.focus(); // focus() - automatycznie przesuwa "migającą pałkę / kursor myszy" na to konkretne pole dla maksymalnej wygody wpisywania z klawiatury!
    showChampDropdown(); // Odśwież widok opuszczanej listy pod formularzem postaci
    showSkinDropdown(); // Odśwież widok opuszczanej listy pod formularzem skina
}

// Funkcja usuwająca CAŁĄ tabelę/postać i wykonująca małą animację zanikania
function deleteRow(btn) {
    const row = btn.closest('tr'); // Szuka "najbliższego rodzica w górę drabiny drzewa DOM", który nazywa się "tr". Dzieki temu nie usuwamy tylko przycisku, ale całe okno ojca.
    row.style.opacity = '0'; // Zmniejszenie widoczności
    row.style.transition = 'opacity 0.3s ease'; // Definicja ze "zmiana ma zajac 0.3s"
    
    // setTimeout to funkcja-zegar. Sprawia ze komputer czeka np. 300 milisekund ZANIM wykona coś w środku! (Dając nam czas żeby podziwiać, jak zrobiona nad tymi komentarzami 0.3s animacja powoli wygasza wiersz).
    setTimeout(() => {
        row.remove(); // Całkowite starcie linijki z powierzchi strony WWW.
        updateTotalCounter();
        saveData();
    }, 300);
}

// Funkcja usunięcia tylko jednego skina u postaci, w rozwijanym pasku
function deleteSkin(btn) {
    const skinDiv = btn.closest('.skin-entry');
    const skinsCell = skinDiv.closest('.col-skins');
    const row = skinDiv.closest('tr');
    
    skinDiv.remove();
    
    // Sprawdzenie "Czy to był mój OSTATNI wpisany skin z tej puli u tej postaci?"
    const remainingSkins = skinsCell.querySelectorAll('.skin-entry');
    if (remainingSkins.length === 0) {
        // Funkcja usuwająca wiersz wywołana tu sprawia, że postać, z której usuniemy ostatni skrawek skina wyparuje samodzielnie z tabeli!
        deleteRow(row.querySelector('.btn-delete'));
    } else {
        updateRowRatio(skinsCell);
        updateTotalCounter();
        saveData();
        
        const collapseBtn = skinsCell.querySelector('.skins-collapse-btn');
        if (collapseBtn) {
            collapseBtn.innerText = collapseBtn.innerText.replace(/\(\d+\)/, `(${remainingSkins.length})`);
        }
    }
}

function updateMaxSkins(cell) {
    const champName = cell.textContent.trim();
    const maxSkins = getMaxSkinsCount(champName); // Uderzenie po baze danych. Ile w ogóle MaxSkinów istnieje?
    
    if (maxSkins > 0) {
        const row = cell.closest('tr');
        const ratioCell = row.querySelector('.col-ratio');
        
        const currentText = ratioCell.textContent.trim();
        const parts = currentText.split('/');
        let ownedSkins = '0';
        
        if (parts.length > 0 && !isNaN(parseInt(parts[0]))) {
            ownedSkins = parseInt(parts[0]);
        } else if (currentText.length > 0 && !isNaN(parseInt(currentText))) {
            ownedSkins = parseInt(currentText);
        }
        
        ratioCell.innerText = `${ownedSkins}/${maxSkins}`;
    }
}

function updateRowRatio(skinsCell) {
    const row = skinsCell.closest('tr');
    const ratioCell = row.querySelector('.col-ratio');
    
    const skinCount = skinsCell.querySelectorAll('.skin-entry').length;
    const currentRatio = ratioCell.textContent.trim();
    const parts = currentRatio.split('/');
    let maxSkins = parts.length > 1 ? parts[1].trim() : '0';
    
    const champName = row.querySelector('.col-champ').textContent.trim();
    const freshMaxSkins = getMaxSkinsCount(champName);
    if (freshMaxSkins > 0) {
        maxSkins = freshMaxSkins;
    }
    
    ratioCell.innerText = `${skinCount}/${maxSkins}`;
}

function updateTotalCounter() {
    const rows = document.querySelectorAll('#table-body tr');
    let totalOwned = 0;
    
    rows.forEach(row => {
        const ratioCell = row.querySelector('.col-ratio');
        const text = ratioCell.textContent.trim();
        const parts = text.split('/');
        // Konwersja String to Number (Tekst do Cyfry), by można było robić dodawanie (+) a nie łączenie liter np "1" + "1" = "11".
        if (parts.length > 0 && !isNaN(parseInt(parts[0]))) {
            totalOwned += parseInt(parts[0]);
        } else if (text.length > 0 && !isNaN(parseInt(text))) {
            totalOwned += parseInt(text);
        }
    });

    const totalCounter = document.querySelector('.total-counter');
    totalCounter.innerText = `${totalOwned} / ${globalMaxSkins}`; // Wynik idący do wspaniałego podglądu w H1!
}

/*
    3. OBSŁUGA ZAPISU - LOCALSTORAGE
    W Javascripcie 'localStorage' to magiczny, mały prywatny pendrive schowany w przeglądarce internauty.
    Jest powiązany na sztywno z linkiem WWW naszej strony, i nic samo w nim nie kasuje. Służy do zapisu postępów gry / list itp.
*/

function saveData() {
    // Map () -> Konwertowanie brudnych danych HTML do nowej, wyciągniętej, pięknej tablicy informacyjnej w JSie.
    const rows = Array.from(document.querySelectorAll('#table-body tr')).map(tr => {
        const champ = tr.querySelector('.col-champ').textContent.trim();
        const skins = Array.from(tr.querySelectorAll('.skin-entry span'))
            .map(el => el.textContent.trim())
            .filter(s => s !== ''); // .filter jest wspaniały: Wyrzuca cokolwiek czego NIE CHCEMY za nim puscimy dalej "jeśli coś jest po prostu pustym znakiem nie zostawiaj tego, by nie psulo wyniku".
        return { champ, skins };
    });
    
    // "JSON.stringify" przemiela wielką skomplikowaną strukturę języka i obiektów JavaScriptu, w jeden gigantyczny "Zwykły" Ciąg Tekstowy, idealny do zapisu na twardym dysku.
    localStorage.setItem('lolSkinsDataJSON', JSON.stringify(rows));
}

function loadData() {
    // Odczyt pliku tekstowego wygenerowanego jako nasz sejw.
    let dataStr = localStorage.getItem('lolSkinsDataJSON');
    let dataToLoad = [];
    
    if (dataStr) {
        try {
            // "JSON.parse" rozszyfrowuje w dół, przemielony i zbity w bloki tekst do stanu potężnych struktur w Pamięci RAM z tablicami po których można skakać!
            dataToLoad = JSON.parse(dataStr);
        } catch (e) {
            console.error("Błąd parsowania JSON, ładuję domyślne", e);
        }
    } 
    
    // Jeżeli nasza pamiec to dosłownie zero i ucięliśmy wszystko do pniaka to wraca zasilacz z awaryjnego zrzutu starych tabel i danych z innego wariantu strony.
    if (!dataToLoad.length) {
        const oldDataStr = localStorage.getItem('lolSkinsData');
        if (oldDataStr) {
            localStorage.removeItem('lolSkinsData'); 
        }
        dataToLoad = typeof defaultSkinsData !== 'undefined' ? defaultSkinsData : [];
    }
    
    const tbody = document.getElementById('table-body');
    tbody.innerHTML = ''; // brutalne czyszczenie pulpitu przez podmienienie na PUSTKĘ przed rysowaniem świeżych
    
    dataToLoad.forEach(rowData => {
        if (!rowData.champ || !rowData.skins || !rowData.skins.length) return;
        const tr = createRowHTML(rowData.champ, rowData.skins);
        tbody.appendChild(tr);
    });
    
    // Akceptacja masowych poprawek w tabeli, na koniec odpalając metody aktualizacyjne co zliczają cyfry u góry licznika.
    document.querySelectorAll('.col-champ').forEach(cell => updateMaxSkins(cell));
    document.querySelectorAll('.col-skins').forEach(cell => updateRowRatio(cell));
    updateTotalCounter();
    sortTable();
}

// Generowanie złotych pyłków - matematyka, losowość z wbudowanych bilbliotek (Math.random). Ustawianie stylów z punktu Javascriptu!
function createParticles() {
    const container = document.getElementById('particles-container');
    if (!container) return;
    container.innerHTML = ''; 
    
    const count = 15; 
    // Pętla odliczy od i=0 do i=14 i zrobi 15 takich cudowności na raz!
    for (let i = 0; i < count; i++) {
        // Losowy wariant opóźnienia i startowej wartości (by pyłki się nie układały symetrycznie)
        const delay = (Math.random() * 10).toFixed(1) + 's';
        const xPos = Math.floor(Math.random() * 100) + 'vw';
        const yPos = '100vh';
        
        // Element tworzony sztucznie przez "JSa". "JS" dopina do niego Style, których nienapisał "CSSowcem" tylko nadał mechanicznie u dołu w pętli dla kazdego nowonarodzonego pylku
        const p = document.createElement('div');
        p.className = 'particle';
        p.style.setProperty('--d', delay);
        p.style.setProperty('--x', xPos);
        p.style.setProperty('--y', yPos);
        container.appendChild(p);
    }
}

// Logika rozwijanej podpowiedzi skinów!
function showSkinDropdown() {
    const champInput = document.getElementById('add-champ-input');
    const skinInput = document.getElementById('add-skin-input');
    const dropdown = document.getElementById('skin-dropdown');
    
    const champNameRaw = champInput.value.trim();
    const skinVal = skinInput.value.toLowerCase().trim();
    
    dropdown.innerHTML = '';
    
    if (!riotChampionData || champNameRaw.length < 2) {
        dropdown.classList.add('hidden');
        return;
    }
    
    const champKey = champNameRaw.toLowerCase().replace(/[^a-z0-9]/g, '');
    let foundChamp = null;
    
    for (let key in riotChampionData) {
        const champ = riotChampionData[key];
        if (champ.name.toLowerCase() === champNameRaw.toLowerCase() || key.toLowerCase() === champKey) {
            foundChamp = champ;
            break;
        }
    }
    
    if (foundChamp) {
        const tbody = document.getElementById('table-body');
        const rows = Array.from(tbody.querySelectorAll('tr'));
        let existingSkins = [];
        
        let existingRow = rows.find(row => {
            const rowChamp = row.querySelector('.col-champ').textContent.trim().toLowerCase();
            return rowChamp === champNameRaw.toLowerCase() || rowChamp.replace(/[^a-z0-9]/g, '') === champKey;
        });
        
        if (existingRow) {
            // Jak wspomniano używamy textContent bo pozwala zignorować wyłączenie wizualne bloków (display none)
            existingSkins = Array.from(existingRow.querySelectorAll('.skin-entry span')).map(s => s.textContent.toLowerCase());
        }
        
        let matches = [];
        foundChamp.skins.forEach(skin => {
            if (skin.name.toLowerCase() === 'default' || skin.name.toLowerCase() === 'podstawowy') return;
            if (skin.name.includes('(') && skin.name.includes(')')) return;
            if (skin.name.toLowerCase().includes('chroma')) return;
            
            // Metoda `.includes(skinVal)`: szuka w środku całego wielkiego tytułu Skina, czy występuje chociaż strzęp słowa "skinVal" które wpisałeś na klawiaturze w okienku!
            if (!existingSkins.includes(skin.name.toLowerCase()) && skin.name.toLowerCase().includes(skinVal)) {
                matches.push(skin);
            }
        });
        
        if (matches.length > 0) {
            matches.forEach(skin => {
                const div = document.createElement('div');
                div.className = 'dropdown-item';
                
                const tileUrl = `https://ddragon.leagueoflegends.com/cdn/img/champion/tiles/${foundChamp.id}_${skin.num}.jpg`;
                const splashUrl = `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${foundChamp.id}_${skin.num}.jpg`;
                
                // Atrybut onerror: potężna funkcjonalność. Gdy obrazek (ikona) np nie zgra się z netu jako pomyłka, przeglądarka odpala JS awaryjnie wkładający inne tło obrazu zamiast błednego znaczka X!
                div.innerHTML = `<span>${skin.name}</span> <img src="${tileUrl}" alt="${skin.name}" onerror="this.src='${splashUrl}'">`;
                
                // "Nasłuchiwanie Eventu" -> Przeglądarko: Gdy tylko myszka dotknie tego kawałka okienka, natychmiast uzupełnij pole Tekstowe u GÓRY nazwą mojego skina, po czym natychmiastowo zakryj mnie!
                div.addEventListener('mousedown', (e) => {
                    skinInput.value = skin.name;
                    dropdown.classList.add('hidden');
                    document.getElementById('skin-preview-panel').classList.add('hidden');
                });
                
                // MOUSEENTER - Event powołany przy najeździe (kursor przesunął się nad element). Tu wrzucamy nasz Splash art by wskoczył potężny po prawej stronie!!
                div.addEventListener('mouseenter', () => {
                    const previewPanel = document.getElementById('skin-preview-panel');
                    document.getElementById('preview-img').src = splashUrl; 
                    previewPanel.classList.remove('hidden');
                });
                
                dropdown.appendChild(div);
            });
            dropdown.classList.remove('hidden');
        } else {
            dropdown.classList.add('hidden');
        }
    } else {
        dropdown.classList.add('hidden');
    }
}

function showChampDropdown() {
    const input = document.getElementById('add-champ-input');
    const dropdown = document.getElementById('champ-dropdown');
    const val = input.value.toLowerCase().trim();
    
    dropdown.innerHTML = '';
    
    if (!riotChampionData || val.length === 0) {
        dropdown.classList.add('hidden');
        return;
    }
    
    let matches = [];
    for (let key in riotChampionData) {
        const champ = riotChampionData[key];
        // .startsWith(val): to lepsze niż includes dla imion (jeśli wpiszesz "ah" masz szanse złapać tylko "Ahri", zamiast łapać tez Nilah i Malzahara i wściekać się przy wyszukiwaniu!)
        if (champ.name.toLowerCase().startsWith(val) || key.toLowerCase().startsWith(val)) {
            matches.push(champ);
        }
    }
    
    matches.sort((a, b) => a.name.localeCompare(b.name));
    
    if (matches.length > 0) {
        matches.forEach(champ => {
            const div = document.createElement('div');
            div.className = 'dropdown-item';
            
            const imgUrl = `https://ddragon.leagueoflegends.com/cdn/${currentDdragonVersion}/img/champion/${champ.id}.png`;
            div.innerHTML = `<span>${champ.name}</span> <img src="${imgUrl}" alt="${champ.name}">`;
            
            div.addEventListener('mousedown', (e) => {
                input.value = champ.name;
                dropdown.classList.add('hidden');
                showSkinDropdown(); // Po wpisaniu postaci nie zostawiaj pustego formularza pod nim! Od razu wymuś wywołanie (showSkinDropdown) by automatycznie pokazało się rozwijane menu samych dostępnych darmowych pięknych Skinów!
            });
            
            dropdown.appendChild(div);
        });
        dropdown.classList.remove('hidden');
    } else {
        dropdown.classList.add('hidden');
    }
}

/*
    4. EVENT LISTENER NA SAMYM DOLE 
    Poniższy blok sprawia że skrypt wstrzymuje się od jakiegokolwiek działania do póki "cały szkielet (struktury) kodowy html (DOM)" nie zostanie zbudowany! 
    DOMContentLoaded to po prostu moment, gdy "Wszystko jest już w pełni gotowe". Próba ruszania stroną przed DOMContentLoaded poskutkuje załamaniem całego JSa na startowych pozycjach!
*/
document.addEventListener('DOMContentLoaded', async () => {
    createParticles();
    
    // Await zatrzymuje kod, pozwalając połączyć się ze światem. Bez tego, pusta tabela z lokalnych zasobów wystartowałaby zanim Riot odebrałby połączenie z internetu.
    await initDDragon(); 
    
    // Pobranie twardego namacalnego połączenia fizycznego do inputów, przez odnalezienie ID przypisanych im na twardo w .html.
    const champInput = document.getElementById('add-champ-input');
    const skinInput = document.getElementById('add-skin-input');
    const champDropdown = document.getElementById('champ-dropdown');
    const skinDropdown = document.getElementById('skin-dropdown');
    
    // EVENTY INPUTU (ktoś wciska chociaż po 1 guziku liter na bieżąco, wpisując swoje marzenia na formularz postaci) - Wywołujemy na "live" uaktualnienie tabelek po wpisywaniu
    champInput.addEventListener('input', () => {
        showChampDropdown();
        showSkinDropdown();
    });
    champInput.addEventListener('focus', showChampDropdown); // Focus = "Użytkownik właśnie z własnej woli samowolnie kliknął pole i miga tam pałeczka"
    champInput.addEventListener('blur', () => { // Blur = Użytkownik przestał chcieć pisać pole, kliknął coś całkowicie Innego (straciło focus / skupienie)! 
        setTimeout(() => champDropdown.classList.add('hidden'), 150); // Mamy tutaj opóźnienie 150ms "setTimeout". Wymuszone specjalnie, by Mousedown z "kliknietego dropdownu menu" miało szansę wejść PRZED rozkazem blur. Inaczej menu wyparowałoby, zanim cokolwiek mogłoby wejść z myszki jako "Wybrane do wpisania!"
    });
    
    skinInput.addEventListener('input', showSkinDropdown);
    skinInput.addEventListener('focus', showSkinDropdown);
    skinInput.addEventListener('blur', () => {
        setTimeout(() => {
            skinDropdown.classList.add('hidden');
            document.getElementById('skin-preview-panel').classList.add('hidden'); // Gdy chowa menu, zawsze czyść ekran i chroń go ze "splash artem". Zabierz splash arta po zniknięciu Menu.
        }, 150);
    });
    
    skinDropdown.addEventListener('mouseleave', () => {
        document.getElementById('skin-preview-panel').classList.add('hidden');
    });

    loadData(); // Na pełnym końcu po naładowaniu wszechświata - zbuduj to co trzymaliśmy w Pendrivie - i ruszaj w całości potężny świat z League of Legends. Wesołych gier! 
});
