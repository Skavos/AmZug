# Am Zug

Schachtraining: kurze Runden mit Aufgaben auf der eigenen Stufe, Partien gegen Gegner, die menschliche Fehler machen, und ein Rückblick, aus dem die eigenen Fehler wieder zu Aufgaben werden. Läuft im Browser und als App auf dem Handy, nach dem ersten Laden ganz ohne Netz.

- Aufbau: [docs/KONZEPT.md](docs/KONZEPT.md)
- Studien und Quellen: [docs/GRUNDLAGEN.md](docs/GRUNDLAGEN.md)
- Aussehen: [docs/GESTALTUNG.md](docs/GESTALTUNG.md)
- Prüfungen: [docs/PRUEFUNG.md](docs/PRUEFUNG.md)

## Entwickeln
```
npm ci
npm run dev
npm test
npm run build
```
Werkzeuge in `tools/`: `lichess.ts`, `tasks.ts` und `pack.ts` machen Aufgaben, `scenes.ts` Stellungen für Kurzpartien, `matches.ts` und `habits.ts` messen die Gegner, `people.ts` und `heat.ts` vergleichen sie mit echten Leuten, `advice.ts` prüft Halt und Tipp im Browser, `audit.ts` prüft alle Lösungen nach, `walk.mjs` geht im Browser durch die App, `icons.mjs` zeichnet die Symbole. Für alle, die rechnen, muss Stockfish unter `/usr/games/stockfish` liegen.

## Lizenz
GPL-3.0-or-later, siehe [LICENSE](LICENSE). Enthalten sind Stockfish und Maia Chess (GPL-3.0), chessops (GPL-3.0), ts-fsrs (MIT) und die Schrift Gidole (OFL). Links stehen in der App unter „Quellen und Lizenzen“.
