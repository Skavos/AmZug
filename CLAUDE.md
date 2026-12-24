# CLAUDE.md – Am Zug

Persönliches Schachtraining (Android-PWA, GitHub Pages) für **einen** Nutzer. Oberfläche deutsch, Code und Kommentare englisch, Commits deutsch.

## Leitidee
**So schnell wie möglich besser werden, und zwar gern.** Üben ist eine Folge kurzer, passend schwerer Entscheidungen am Brett, jede mit sofortiger, wahrer Rückmeldung. Eigene Fehler kommen wieder, bis sie sitzen. Gründe und Quellen: `docs/GRUNDLAGEN.md`, Aufbau: `docs/KONZEPT.md`, Aussehen: `docs/GESTALTUNG.md`, Prüfungen: `docs/PRUEFUNG.md`.

## Vor jeder Änderung: lohnt sie sich?
Gilt für jede Änderung an der App, auch wenn der Nutzer sie selbst vorschlägt, und für eigene Vorschläge. „Never change a running system“: Was läuft, bleibt, wenn der Nutzen nicht klar größer ist. Vor dem Bauen prüfen:
1. **Zweck:** Hilft sie dem, wofür die App da ist, oder schadet sie ihm?
2. **Risiko:** Was könnte dabei kaputtgehen (Daten, Bedienung, Offline, Updates)?
3. **Aufwand:** Lohnt sie sich, obwohl die App dadurch komplexer wird? Geht es einfacher oder ganz ohne?

Spricht etwas dagegen: erst kurz und ehrlich sagen und eine Empfehlung geben, dann den Nutzer entscheiden lassen. Spricht nichts dagegen: einfach machen, ohne Rückfrage.

## Verbote (Konflikt melden, nicht still umsetzen)
1. **Nichts Falsches sagen.** Jeder Satz über eine Stellung wird aus dem Brett berechnet und ist getestet (`why.ts`). Lässt sich nichts Sicheres sagen, zeigt die App nur den Zug.
2. **Nicht verraten, was in einer Aufgabe steckt.** Vor dem Zug steht nur, wer am Zug ist. Ob es etwas zu gewinnen gibt oder eine Falle zu meiden ist, gehört zur Aufgabe. Ausnahme auf Wunsch des Nutzers: die Runde „Schwachstellen“. Dort ist jede vierte Aufgabe etwas anderes.
3. Keine Serien, Punkte, Münzen, Tagesziele, Erinnerungen, Käufe. Kein Rückstand in Zahlen.
4. Hilfe zählt nie für die Spielstärke. Nur Wertungspartien zählen.
5. Der Gegner kennt nur das Brett. Seine Stärke steht vor der Partie fest und ändert sich darin nicht.
6. Keine fremden Server, kein Tracking, CSP nicht lockern. Einzige Ausnahme: die Sicherung in die eigene Nextcloud über Klarheits eingebettete Seite, nur in eine Richtung.
7. Keine Uhr im Training. Nachdenken hilft auf jeder Stufe.

## Wörter
Partie (Übungspartie mit Halt, Wertungspartie ohne Hilfe, Kurzpartie mit 8 Zügen), Aufgabe, Runde (8 Aufgaben), Schwachstellen, Motiv, Eröffnung, Endspiel, Meisterpartie, Rückblick, Strecke mit Stationen, Spielstärke, Halt, Tipp, Vorsatz (ein Satz gegen den häufigsten Fehler), Linie (eine Zugfolge einer Eröffnung), Durchspielen (gelernte Linien aus dem Kopf), Sicherung. Alle Knöpfe stehen in `BUTTONS` in `tests/words.test.ts`. Schachbegriffe wie im Verein: Gabel, Fesselung, Spieß, Abzug. Züge mit deutschen Buchstaben (S, L, T, D, K). „Zug“ heißt immer Schachzug, nie Eisenbahn. Keine Zeichen wie „→“, „…“, „·“ oder Gedankenstriche.

## Aussehen
Eine Farbfamilie: Bahnhofsblau von fast weiß bis fast schwarz. Kräftig blau gefüllt ist nur die eine Hauptaktion, kein Gelb. Rot und Grün gehören dem Signal und dem, was auf dem Brett dazu eingezeichnet ist (`marks.ts`), nie vor dem Zug. Figuren in Texten sind graublau, weil sie für beide Farben stehen. Vor neuen Elementen die Tabelle in `docs/GESTALTUNG.md` lesen.

## Technik
- Vite, TypeScript strict, ohne Framework (`h()` in `dom.ts`), chessops, ts-fsrs, Vitest. Motoren: Stockfish als WebAssembly, Maia über einen eigenen kleinen Rechenkern (`net.wasm`).
- `src/core` reine Logik ohne Browser (Tests Pflicht), `src/ui` Oberfläche. Alles, was der Zufall entscheidet, bekommt ihn übergeben (`Rng`).
- `KEY` und `FORMAT` in `save.ts` nie ändern. Neue Felder bekommen beim Lesen einen Ersatz (`read`).
- Chancen kommen aus der freien Sammlung von Lichess (`tools/lichess.ts`), Fallen aus denselben Partien einen Zug früher und aus Partien zwischen den Gegnern (`tools/tasks.ts`), `tools/pack.ts` bringt beide auf die Skala der Partien und mischt die Motive gleichmäßig. Ihre Kennung kommt aus der Stellung und bleibt gleich. Ein Satz, der nicht stimmt, gehört in `why.ts` behoben, nie in der Aufgabe.
- Ändert sich etwas daran, wie Gegner ziehen (`player.ts`, `foes.ts`): Maßstab sind echte Leute. `tools/heat.ts` vergleicht dieselben Stellungen, `tools/people.ts` ganze Partien, beide brauchen den Anfang einer Monatsdatei von `database.lichess.org`. Darin stehen Namen, darum nie ins Repo, nur die Summen. Danach `tools/matches.ts` und `tools/habits.ts`.
- Die Rohdaten der Aufgaben liegen gepackt in `data/roh.tar.xz` (`tar xJf data/roh.tar.xz -C data`), nach Änderungen neu packen. Zweifelhafte kommen in `raw/aussortiert.txt`, `tools/pack.ts` lässt sie weg.
- Ändern sich Aufgaben: `tools/audit.ts 12` prüft alle Fallen und jede zwölfte Chance mit einer tieferen Suche nach (in sechs Teilen je 2 bis 3 Minuten).
- Alle Apps unter derselben Adresse teilen sich den Speicher: nur Eigenes anfassen.
- Lizenz GPL-3.0, weil die Motoren es verlangen.
- Vor jedem Commit: `npm test`, `npm run build`.
