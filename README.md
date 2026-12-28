# Schach

![Screenshot der Schach-Webapp](docs/Schach.png)

Eine Schach-Webapp als Einstieg für Anfänger und Fortgeschrittene. Zwei Personen können sich mit einem Tablet oder Smartphone zwischen sich gegenüber sitzen und spielen. Auch Übungen und Partien gegen den Computer sind möglich.

## Funktionen

- Schachregeln mit legalen Zügen, Rochade, en passant und Bauernumwandlung
- Tischansicht für beide Spielseiten oder einheitliche Ansicht von Weiß
- Schachuhr und nummerierte Zughistorie
- Eröffnungen und Varianten zum schrittweisen Nachspielen
- Computerpartien mit wählbarer Spielstärke und Zugvorschläge
- 1.000 Mattaufgaben in den Stufen leicht, mittel und schwer
- PGN-Import und -Export für den Austausch von Schachpartien

## Lokal und auf dem Webserver

Die Webapp kann komplett lokal oder auf einem statischen Webserver ohne Backend betrieben werden. Für den Einstieg `index.html` im Browser öffnen und das Gerät ins Querformat drehen.

Auf einen Webserver gehören `index.html`, `styles.css`, `app.js`, `favicon.svg` und der gesamte Ordner `stockfish/`. Der Server sollte JavaScript und WASM mit passenden MIME-Typen ausliefern. Für die Computerfunktion empfiehlt sich HTTP(S), da Browser Web Worker bei `file://` häufig sperren.

## Spielen und üben

Zuerst eine eigene Figur und dann ein markiertes Zielfeld auswählen. Im Menü oben rechts stehen Eröffnungen, Schachaufgaben und Computerpartien zur Verfügung. Mit den Schaltflächen der Übungssteuerung lassen sich Eröffnungen und importierte Partien Zug für Zug ansehen.

Über **PGN importieren** kann man eine Datei öffnen oder Text einfügen. Bei mehreren Partien lässt sich eine auswählen. **PGN exportieren** bietet die aktuelle Partie als Text und Download an. Kommentare und Nebenvarianten werden beim Import übersprungen.

Die Aufgaben stammen aus der [Lichess Puzzle Database](https://database.lichess.org/#puzzles) und stehen unter CC0. Die Auswahl umfasst Matt in 1, 2 und 3 bei Bewertungen von 600 bis 1800. Vielen Dank an [Lichess](https://lichess.org/) für die frei verfügbaren Schachaufgaben.

## Schachengine

Die Computerpartien und Zugvorschläge nutzen [Stockfish](https://stockfishchess.org/). Vielen Dank an das Stockfish-Team und die Mitwirkenden für diese freie Schachengine. Enthalten ist Stockfish 18 Lite WASM als Einzelthread-Version. Lizenz und Hinweise zum zugehörigen Quellcode liegen in `stockfish/`, einschließlich des [Stockfish.js-Quellstands](https://github.com/nmrugg/stockfish.js/tree/082eeba46b0c5f8f8065e5386750aa0ecfa2062c).

## Entwicklung

Für Build und Tests wird Node.js ab Version 22.18 benötigt.

```sh
npm install
npm run typecheck
npm run build
npm test
```

Der Build erzeugt `app.js` aus den TypeScript-Modulen in `src/`. Die fertige Datei liegt bei. Die Aufgabendaten aus `puzzles.json` werden in das Skript eingebunden und sind offline verfügbar. Mit der heruntergeladenen Lichess-CSV, Python und `zstd` lässt sich die Auswahl neu erstellen.

```sh
zstd -dc lichess_db_puzzle.csv.zst | python3 scripts/filter-puzzles.py
npm run build
npm test
```

## Lizenz

Dieses Projekt steht unter der GNU General Public License Version 3. Siehe [LICENSE](LICENSE). Für die eingebundene Stockfish-Engine gelten die Lizenzhinweise in `stockfish/`. Die Lichess-Aufgabendaten stehen unter CC0.


## Änderungen und Weiterverwendung

Änderungen an diesem Repository nimmt ausschließlich der Inhaber vor. Pull Requests und Issues sind deaktiviert. Herunterladen und Forken ist für alle erlaubt. Eigene Fassungen dürfen unter den Bedingungen der GPLv3 veröffentlicht werden.
