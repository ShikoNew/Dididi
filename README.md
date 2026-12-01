# ❄️ BackVoid plugin (Discord Android — bez roota)

Wtyczka dla mobilnego Discorda (Android 7–16, bez potrzeby roota) kompatybilna z loaderami wtyczek **Revenge / Kettu / Bunny / Vendetta**.

## Funkcje

Po zainstalowaniu w ustawieniach Discorda pojawia się zakładka **BackVoid plugin** (oraz ekran ustawień w liście wtyczek) z dwiema głównymi opcjami **ON / OFF**:

1. **Zmień motyw (ON / OFF)** — 4 wbudowane zimowe motywy:
   - ❄️ **Arktyczny Mróz** — lodowy granat i krystaliczny błękit
   - 🌨️ **Zimowa Noc** — głęboki indygo ze srebrnym szronem
   - 🌌 **Zorza Polarna** — polarna czerń ze szmaragdową zorzą
   - ☃️ **Śnieżna Zamieć** — chłodny stalowy błękit i jasny śnieg
   - Nakłada paletę kolorów w locie oraz pozwala skopiować JSON motywu (gotowe pliki są też w `dist/themes/`).

2. **Tłumacz (ON / OFF)** — automatyczny tłumacz wiadomości na język polski:
   - Wykrywa język każdej nowej (i opcjonalnie historycznej) wiadomości.
   - Jeśli wiadomość jest w języku innym niż polski, tłumaczy ją na polski i **fizycznie podmienia treść wiadomości w czacie**.
   - Chroni wzmianki (`@user`, `#kanał`), własne emoji, linki oraz bloki kodu przed uszkodzeniem.
   - Po przełączeniu na **OFF** natychmiast przywraca oryginalną treść wiadomości.

## Budowanie

```bash
npm install
npm run typecheck
npm run build
npm test
```

Po zbudowaniu gotowe pliki znajdują się w:
- `dist/backvoid-plugin/index.js` — skompilowana paczka wtyczki (Hermes ES2019)
- `dist/backvoid-plugin/manifest.json` — manifest z sumą kontrolną SHA-256
- `dist/themes/*.json` — 4 samodzielne motywy zimowe w formacie Bunny/Revenge/Vendetta

## Instalacja na Androidzie 7–16 (bez roota)

1. Zainstaluj zmodyfikowanego klienta Discorda z obsługą wtyczek bez roota (np. **Revenge Manager** lub **Kettu** — automatycznie patchuje oficjalną aplikację Discord bez roota).
2. Udostępnij zawartość katalogu `dist/backvoid-plugin/` przez HTTPS (np. GitHub Pages, Cloudflare Pages lub lokalny serwer HTTP w sieci Wi-Fi podczas testów: `npx serve dist/backvoid-plugin`).
3. W aplikacji Discord wejdź w **Ustawienia → Revenge / Kettu / Bunny → Plugins → + (Dodaj wtyczkę)** i wklej adres URL katalogu z `manifest.json` (zakończony `/`).
4. Po włączeniu wtyczki otwórz zakładkę **BackVoid plugin** w ustawieniach Discorda (lub ikonę koła zębatego obok wtyczki) i włącz wybrane opcje.
