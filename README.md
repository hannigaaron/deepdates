# Deep Dates

<img src="assets/icon-only.png" width="120" alt="Logo: zwei Karten mit einer Gedankenblase und einem pinken Herz">

Kartenspiel mit 150 Deep Talk Fragen für Dates, Paare und Partys. 50 Fragen sind gratis, 100 weitere kosten einmalig 4,99 €.

## Entwickeln

```
npm install
npm run dev        # Browser, Kauf wird simuliert
npm test           # Fragen und Spiellogik prüfen
npm run sync       # Store-Build in die Projekte ios/ und android/ kopieren
```

`npm run sync` braucht Node 24. iOS öffnest du mit `npx cap open ios` (Mac mit Xcode), Android mit `npx cap open android`.

`npm run build:preview` baut eine einzelne HTML-Datei zum Zeigen. Dort wird der Kauf simuliert. Der Store-Build enthält diese Simulation nicht.

## Wo liegt was

| Datei | Inhalt |
| --- | --- |
| `src/questions.js` | Alle Decks und Fragen. Neue Fragen immer ans Ende eines Decks. |
| `src/engine.js` | Anlässe (Date, Deep Talk, Gruppe, Party), Mischen, Reihenfolge der Spieler, Frage des Tages |
| `assets/icon.svg` | Logo und App-Icon |
| `src/purchases.js` | Kauf und Wiederherstellen über RevenueCat |
| `src/reminders.js` | Tägliche Erinnerung um 19 Uhr |
| `src/style.css` | Farben und Schrift stehen ganz oben |

## Vor dem Verkauf

1. Apple Developer Program und Google Play Console einrichten.
2. App-ID prüfen. Aktuell `de.deepdates.app` in `capacitor.config.json`, `android/app/build.gradle` und im Xcode-Projekt. Nach der ersten Veröffentlichung lässt sie sich nicht mehr ändern.
3. In beiden Stores ein einmaliges Produkt für 4,99 € anlegen (iOS: nicht verbrauchbar).
4. In RevenueCat beide Apps anlegen, das Entitlement `alle_decks` erstellen und das Produkt als Paket `Lifetime` in das aktuelle Offering legen.
5. `.env.example` nach `.env` kopieren und die zwei öffentlichen Schlüssel sowie die Links zu Datenschutz und Impressum eintragen.
6. Altersfreigabe in beiden Stores ehrlich ausfüllen. Zwei Decks enthalten Fragen zu Sex.
7. Kauf und Wiederherstellen mit Testkonten auf echten Geräten prüfen.
