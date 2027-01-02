# Am Zug

Schachtraining fürs Handy: Aufgaben auf der eigenen Stufe, Grundlagen in kurzen Lektionen, Partien gegen Gegner, die menschliche Fehler machen, und ein Rückblick, aus dem die eigenen Fehler wieder zu Aufgaben werden. Sie liegt auf [skavos.github.io/AmZug](https://skavos.github.io/AmZug/) und läuft nach dem ersten Laden ganz ohne Netz.

## Was die App kann

- **Ein Vorschlag auf dem Start:** das Nützlichste, schon mit der Stellung, und warum gerade das. Alles lässt sich auch selbst wählen.
- **Aufgaben:** acht auf einmal, etwa 5 Minuten. Chancen, Fallen, eigene Fehler und Eröffnungszüge gemischt. Wer unterbricht, macht an derselben Stelle weiter. Bevor sie ausgehen, holt die App neue nach.
- **Aus eigenen Fehlern lernen:** Wer die eigene Stellung später ohne Tipp löst, übt das Motiv auch an anderen Stellungen. Bei einer Gabel etwa erst selbst zugreifen und später eine gegnerische Gabel verhindern.
- **Rückmeldung zum Ansehen:** das Motiv als kleines Bild, die gewonnene Figur daneben, und die Züge zum Durchblättern, jeder mit seinem Grund in einfachen Worten.
- **Partien:** Übungspartie mit der zuletzt geübten Eröffnung, „Halt“ bei groben Fehlern, einer Leiste am Rand, die zeigt, wie man steht, und „Nimm dir Zeit“ an heiklen Stellen. Wertungspartie ohne Hilfe, Kurzpartie mit acht Zügen, zuerst ab Stellen aus eigenen Partien, an denen man besser stand und nicht gewann.
- **Rückblick:** wo die Partie kippte, höchstens drei Stellen, jede selbst zu lösen. Dazu die ganze Partie zum Durchblättern.
- **Grundlagen:** sieben Kapitel von den Figuren bis zu den Endspielen, jede Lektion eine Idee mit Stellungen aus echten Partien, dazu gemischte Aufgaben je Kapitel.
- **Eröffnungen und Meisterpartien**, jeder Zug mit Grund. „Durchspielen“ übt gelernte Linien aus dem Kopf.
- **Fortschritt:** Spielstärke, 13 feste Gegner, was sitzt und was am meisten bringt.
- **Sicherung:** als Datei, oder von selbst in die eigene Nextcloud, wenn Klarheit im selben Browser verbunden ist.

## Entwickeln

Für die Logiktests muss Stockfish installiert sein. Der Standardpfad ist `/usr/games/stockfish`. Einen anderen Pfad setzt man mit `STOCKFISH=/pfad/zur/datei`. In der App auf dem Handy ist Stockfish schon enthalten.

Für die Browserprüfungen gibt es zwei Möglichkeiten. Mit einem vorhandenen Chromium genügt `CHROMIUM=/pfad/zum/browser`. Alternativ nach `npm ci` wie auf GitHub `npm install --no-save playwright@1.63.0` und `npx playwright install chromium` ausführen. Fehlt beides, meldet der lokale Lauf die übersprungenen Browserprüfungen.

```bash
npm ci
npm run dev
npm test         # auf langsamen Rechnern die Gruppen wie in docs/PRUEFUNG.md trennen
npm run build
```

Ein Push auf `main` testet und veröffentlicht über GitHub Actions.

| Werkzeug in `tools/` | Wofür |
|---|---|
| `lichess.ts`, `tasks.ts`, `pack.ts` | Aufgaben machen und auf eine Skala bringen |
| `more.ts` | Nachschub an Aufgaben: aussuchen, nachrechnen, in kleine Dateien schreiben |
| `basics.ts` | Stellungen für die Grundlagen in echten Partien suchen und nachrechnen |
| `scenes.ts` | Stellungen für Kurzpartien |
| `leads.ts` | Stellen aus eigenen Partien, an denen ein Vorteil verloren ging |
| `people.ts`, `heat.ts` | Gegner mit echten Leuten vergleichen |
| `think.ts` | nachmessen, wo Nachdenken lohnt |
| `matches.ts`, `habits.ts` | Gegner untereinander messen |
| `audit.ts`, `advice.ts` | Lösungen und Rat mit einer tieferen Suche nachprüfen |
| `walk.mjs` | im Browser durch die App gehen |
| `icons.mjs` | Symbole zeichnen |

## Dokumentation

| Datei | Inhalt |
|---|---|
| [AGENTS.md](AGENTS.md) | Regeln und Wünsche, verbindlich für jede Änderung. `CLAUDE.md` bindet sie nur ein. |
| [docs/KONZEPT.md](docs/KONZEPT.md) | Aufbau: Aufgaben, Grundlagen, Partien, Rückblick, Schwierigkeit |
| [docs/GRUNDLAGEN.md](docs/GRUNDLAGEN.md) | Studien, wie sicher sie sind und was die App daraus macht |
| [docs/GESTALTUNG.md](docs/GESTALTUNG.md) | Gestaltung, Bedeutung jedes Aussehens, Maße und Farben |
| [docs/PRUEFUNG.md](docs/PRUEFUNG.md) | was wie geprüft ist, mit Messwerten |
| [docs/ENTSCHEIDUNGEN.md](docs/ENTSCHEIDUNGEN.md) | was entschieden und verworfen wurde, frühere Fehler |

## Lizenz
GPL-3.0-or-later, siehe [LICENSE](LICENSE). Enthalten sind Stockfish und Maia Chess (GPL-3.0), chessops (GPL-3.0), ts-fsrs (MIT) und die Schrift Inter (OFL). Links stehen in der App unter „Quellen und Lizenzen“.
