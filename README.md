# Deep Dates

<img src="assets/icon-only.png" width="120" alt="Logo: zwei Karten mit einer Gedankenblase und einem kleinen pinken Herz">

Kartenspiel mit 275 Deep Talk Fragen für Dates, Paare und Partys. 75 Fragen sind gratis, 200 weitere kosten einmalig 4,99 €.

## Auf dein iPhone

Du brauchst einen Mac mit Xcode (getestet mit 26.6, Capacitor empfiehlt 27), [Node 24](https://nodejs.org) und ein iPhone ab iOS 16.

```
git clone https://github.com/hannigaaron/deepdates.git
cd deepdates
npm install
npm run iphone
```

Der letzte Befehl baut die Testversion und öffnet Xcode. Dort einmalig:

1. Links oben auf `App` klicken, dann `Signing & Capabilities`.
2. Bei `Team` deine Apple-ID auswählen (`Add an Account`, falls sie fehlt).
3. Meldet Xcode, dass die App-ID vergeben ist, trage bei `Bundle Identifier` eine eigene ein.
4. iPhone per Kabel verbinden, oben als Ziel auswählen und auf den Play-Knopf drücken.
5. Auf dem iPhone den Entwicklermodus einschalten (Einstellungen, Datenschutz & Sicherheit) und dir selbst vertrauen (Einstellungen, Allgemein, VPN & Geräteverwaltung).

Nach Änderungen am Code reicht `npm run iphone` und der Play-Knopf.

## An Freunde schicken

**iPhone:** Das geht über TestFlight und braucht das bezahlte Apple Developer Program.

1. In [App Store Connect](https://appstoreconnect.apple.com) eine neue App mit deiner Bundle-ID anlegen.
2. In Xcode als Ziel `Any iOS Device` wählen, dann `Product`, `Archive`, `Distribute App`, `TestFlight`.
3. In App Store Connect unter `TestFlight` eine externe Gruppe anlegen, den Build hinzufügen und den öffentlichen Link einschalten. Apple prüft den ersten Build, danach kannst du den Link verschicken.
4. Vor jedem weiteren Upload in Xcode unter `General` die Zahl bei `Build` erhöhen.

**Android:** Die Datei `app-debug.apk` direkt verschicken. So baust du sie neu: `npm run android`, dann in Android Studio `Build`, `Build APK`.

In der Testversion wird der Kauf simuliert, es fließt kein Geld.

## Entwickeln

```
npm run dev            # Browser, Kauf wird simuliert
npm test               # Fragen, Spiellogik und Kaufabläufe prüfen
npm run build:preview  # einzelne HTML-Datei zum Zeigen
npm run store          # Store-Version mit echtem Kauf in ios/ und android/ kopieren
```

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
7. `npm run store` ausführen. Nur diese Version hochladen, in der Testversion ist alles kostenlos freischaltbar.
8. Kauf und Wiederherstellen mit Testkonten auf echten Geräten prüfen.
