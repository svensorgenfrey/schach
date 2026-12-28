# Schach

![Screenshot der Schach-Webapp](docs/Schach.png)

Ein lokales Schachbrett für zwei Personen am selben Gerät. Weiße Figuren stehen zur unteren Sitzseite hin richtig herum, schwarze zur gegenüberliegenden Seite. Nach einem Zug wechselt die Zugberechtigung automatisch.

## Spielen

Die Datei `index.html` im Browser öffnen. Alternativ `index.html`, `styles.css` `app.js` und `favicon.svg` gemeinsam auf einen beliebigen statischen Webserver kopieren. Für das Spielen sind weder Installation noch Backend erforderlich.

1. Eine eigene Figur auswählen. Mögliche Zielfelder werden markiert.
2. Das Zielfeld auswählen. Gegnerische Figuren auf diesem Feld werden geschlagen.
3. Bei einer Bauernumwandlung die gewünschte Figur auswählen.

Über **Zurück** lässt sich ein Zug zurücknehmen. Der Ansichtsschalter wechselt zwischen der beidseitigen Tischansicht und der Ansicht von Weiß, in der alle Figuren gleich ausgerichtet sind. **Remis** ermöglicht eine Einigung beider Spieler oder einen verfügbaren Remisanspruch. Rechts neben dem Brett zeigt die Schachuhr die verstrichene Zeit je Spieler. Sie startet nach dem ersten Zug. Darunter stehen Weiß- und Schwarzzug gemeinsam in einer nummerierten Reihe. Die Anwendung ist für Querformat ausgelegt. Im Hochformat erscheint ein Drehhinweis. Über das Menü oben rechts lassen sich Eröffnungen auswählen und schrittweise ansehen. Eine neue Partie setzt den Spielstand zurück. Beim Neuladen der Seite beginnt eine neue Partie.

Die Engine prüft unter anderem Schachgebote, Schachmatt, Patt, Rochade, en passant und alle vier Umwandlungsfiguren. Züge, die den eigenen König im Schach lassen, sind unzulässig. Dreifache Stellungswiederholung und 50 Züge je Spieler ohne Bauernzug oder Schlagzug können beansprucht werden. Fünffache Wiederholung, 75 Züge je Spieler und eindeutig unzureichendes Material beenden die Partie automatisch.

## Partie gegen den Computer

Im Dreipunkte-Menü **Partie vs. Computer** öffnen, Farbe und Spielstärke wählen und starten. Die Uhr startet sofort. **Remis**, **Aufgeben** und **Zug vorschlagen** stehen während der Computerpartie zur Verfügung. Ein Vorschlag wird drei Sekunden als Pfeil angezeigt.

Die Engine ist Stockfish 18 Lite WASM (Einzelthread). Die Spielstärken setzen die UCI-Option `Skill Level` auf 0, 3, 7, 12, 16 oder 20. Die Lite-Version hat ein kleineres Netz als die vollständige Engine. Die Berechnung läuft in einem Web Worker.

Für den Webserver zusätzlich zum bisherigen `index.html`, `styles.css`, `app.js` und `favicon.svg` den gesamten Ordner `stockfish/` hochladen. Der Server muss `.wasm` als `application/wasm` und `.js` als JavaScript ausliefern. Computerpartien benötigen HTTP(S), da Browser Worker von lokalen `file://`-Seiten häufig sperren.

Stockfish.js steht unter GPLv3. Lizenz und Quellcode-Hinweise liegen unter `stockfish/`. Der zu Version 18.0.5 gehörende Quellstand ist im [Stockfish.js-Repository](https://github.com/nmrugg/stockfish.js/tree/082eeba46b0c5f8f8065e5386750aa0ecfa2062c) verfügbar.

## PGN

Im Dreipunkte-Menü lässt sich eine PGN-Datei öffnen oder PGN-Text einfügen. Enthält die Datei mehrere Partien, kann eine ausgewählt werden. Die importierte Partie öffnet sich als Übung in der Grundstellung. Mit **Nächster Zug** und **Voriger Zug** wird der vollständige Verlauf durchlaufen. **Beenden** kehrt zur unveränderten laufenden Partie zurück.

**PGN exportieren** zeigt die aktuelle Partie in englischer SAN-Notation und bietet einen Download als `schachpartie.pgn` an. Beim Import werden Hauptvarianten auf legale Züge geprüft. Kommentare, numerische Annotationen und Nebenvarianten werden übersprungen und beim Export nicht wieder ausgegeben. Partien mit einer abweichenden FEN-Anfangsstellung werden derzeit mit einer Fehlermeldung abgewiesen.

## Schachaufgaben

Im Dreipunkte-Menü **Schachaufgaben** wählen. Mattlänge und Bewertungsbereich lassen sich filtern. Die App spielt den vorbereitenden Lichess-Zug automatisch aus und zeigt anschließend die Stellung für den Übenden. Eigene Züge werden mit der gespeicherten Lösung verglichen, gegnerische Antworten automatisch ausgeführt. Nach dem Lösen folgt nach kurzer Anzeige eine neue Aufgabe. Wiederholen, Überspringen und Beenden sind über die Schaltflächen möglich.

Die 1.000 Aufgaben stammen aus der [Lichess Puzzle Database](https://database.lichess.org/#puzzles) unter CC0. Enthalten sind 334 Aufgaben mit Matt in 1, 333 mit Matt in 2 und 333 mit Matt in 3. Die Auswahl berücksichtigt Bewertungen von 600 bis 1800 sowie die Lichess-Beliebtheit innerhalb der Bewertungsbereiche. Die Ursprungspartie ist je Aufgabe verlinkt.

`puzzles.json` enthält die Quelldaten. Der Build übernimmt sie in `app.js`. Für den Betrieb müssen daher keine zusätzlichen Aufgabendateien hochgeladen werden. Die Aufgaben funktionieren offline.

Zur erneuten Auswahl die Lichess-CSV-Datenbank herunterladen und mit installiertem `zstd` sowie Python ausführen.

```sh
zstd -dc lichess_db_puzzle.csv.zst | python3 scripts/filter-puzzles.py
npm run build
npm test
```

## Entwicklung

Node.js ab Version 22.18 wird für den Build und die Tests benötigt.

```sh
npm install
npm run typecheck
npm run build
npm test
```

Der Build erzeugt `app.js` aus den TypeScript-Dateien. Die fertige Datei liegt bereits bei und ist ohne Build nutzbar. Die Bündelung als klassisches Skript erlaubt auch das direkte Öffnen per `file://`.

- `src/chess.ts` enthält Stellung, Zugerzeugung, Regelprüfung und Notation.
- `src/game.ts` verwaltet Partie, Zugliste und Rücknahme.
- `src/clock.ts` verwaltet die Spielzeiten.
- `src/board-view.ts` und `src/pieces.ts` zeichnen Brett und Figuren.
- `src/study.ts`, `src/openings.ts` und `src/openings-data.ts` enthalten Übungssteuerung, Zugprüfung und Eröffnungsdaten.
- `src/puzzles.ts` prüft FEN und Lösungszüge. `src/puzzle-library.ts` filtert die Aufgaben.
- `src/dialogs.ts` erstellt Dialoge. `src/app.ts` verbindet die Oberfläche mit den Modulen.
- `scripts/build.mjs` kompiliert TypeScript und bündelt die Module als klassisches Skript.
- `tests/` prüft Regeln, Uhr, Partie und Eröffnungen. Die Modultests verwenden den zuletzt erstellten Build.

Bei Änderungen an TypeScript-Dateien den Build erneut ausführen und die erzeugte `app.js` mit ausliefern.
