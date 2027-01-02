# AGENTS.md – Am Zug

Persönliches Schachtraining (Android-PWA, GitHub Pages) für **einen** Nutzer. Oberfläche deutsch, Code und Kommentare englisch.

## Leitidee
**So schnell wie möglich besser werden, und zwar gern.** Üben ist eine Folge kurzer, passend schwerer Entscheidungen am Brett, jede mit sofortiger, wahrer Rückmeldung. Eigene Fehler kommen wieder, bis sie sitzen. Es muss sich gegenüber chess.com lohnen: weniger Drumherum, bessere Rückmeldung.

## Zusammenarbeit (in allen Apps gleich)
- **Vor jeder Änderung: lohnt sie sich?** Gilt auch, wenn der Nutzer sie selbst vorschlägt, und für eigene Vorschläge. „Never change a running system“: Was läuft, bleibt, wenn der Nutzen nicht klar größer ist.
  1. **Zweck:** Hilft sie dem, wofür die App da ist, oder schadet sie ihm?
  2. **Risiko:** Was könnte dabei kaputtgehen (Daten, Bedienung, Offline, Updates)?
  3. **Aufwand:** Lohnt sie sich, obwohl die App dadurch komplexer wird? Geht es einfacher oder ganz ohne?

  Spricht etwas dagegen: erst kurz und ehrlich sagen und eine Empfehlung geben, dann den Nutzer entscheiden lassen. Spricht nichts dagegen: einfach machen, ohne Rückfrage.
- **Eigenes Urteil:** Nicht sofort zustimmen. Bei einem Einwand neu prüfen und begründen, auch wenn das Ergebnis „bleibt so“ heißt. „Entscheide du“ heißt: entscheiden und kurz begründen.
- **Fertig ist eine App**, wenn man sie gern öffnet, alles gleich findet, ihr vertraut und nicht mehr über sie nachdenkt. Das dann auch sagen und nicht von selbst den nächsten Umbau vorschlagen.
- **Belege vor Gefühl:** Studien und Messungen entscheiden, mit Quelle und ehrlicher Grenze. Vorher in `docs/ENTSCHEIDUNGEN.md` nachsehen: Verworfenes nicht wieder vorschlagen.
- **Nichts ungefragt entfernen:** Funktionen und gewohnte Abläufe erst nach Rückfrage streichen. Geht es um Logik oder Bedienung, bleibt das Aussehen.
- **Verlass geht vor:** Daten gehen nie verloren, alte Sicherungen bleiben lesbar, alles läuft offline. Speicherformate nur erweitern.
- **Firefox für Android:** Dort laufen die Apps, als Symbol auf dem Startbildschirm. Nichts darf nur in Chrome gehen. Wurde nur mit Chromium geprüft, das dazusagen.
- **Diktierte Nachrichten:** Namen und Fachwörter kommen oft falsch an. Sinngemäß verstehen, die Deutung kurz nennen, nur bei echter Unklarheit fragen.
- **Antworten an den Nutzer:** deutsch, kurz, einfache Wörter. Immer sagen, was geprüft ist und was nicht (das echte Handy meist nicht).
- **Sichtbare Änderungen** erst als Bild zeigen (hell, dunkel, kleines Handy), wenn sie mehr als eine Kleinigkeit sind. Geht es um Geschmack oder Logik: ein paar Entwürfe mit Empfehlung und wenige Fragen zum Antippen.
- **Git:** Oft arbeiten mehrere Chats gleichzeitig. Vor dem Anfangen und vor jedem Push `git fetch` und `origin/main` zusammenführen, nie überschreiben, nie force-push. Ein Push auf `main` geht sofort aufs Handy: nur, wenn der Nutzer es in diesem Chat erlaubt hat. Danach den Lauf in GitHub Actions abwarten und Bescheid sagen, wenn es online ist. Commits deutsch: was sich ändert und warum.
- **Öffentliches Repo:** nie echte Daten, Namen, Adressen (auch nicht von Nextcloud oder Worker), Schlüssel oder Persönliches aus Chats in Code, Tests, Bildern oder Doku.
- **Doku mitziehen:** Ändert sich eine Regel, hier den alten Satz ersetzen, keinen zweiten anhängen. Gründe und Verworfenes gehören nach `docs/ENTSCHEIDUNGEN.md`. Diese Datei bleibt unter 200 Zeilen.

## Aussehen und Texte (in allen Apps gleich)
- **Kein KI-Look, der wichtigste Wunsch:** keine Floskeln, keine Erklärtexte zur Oberfläche, keine Verläufe, Schatten, Pillen, Kästen um alles oder farbigen Balken links, keine Allerweltsschrift, kein Creme mit Terrakotta, kein Lila. Das Aussehen kommt aus der Sache der App: eigen, aber schlicht und ruhig.
- **Gleiches gleich, Verschiedenes verschieden**, im Aussehen und in den Wörtern. Jede Funktion hat genau einen Platz und einen Namen.
- **SEEV** (Salience, Effort, Expectancy, Value): Häufiges und Wichtiges auffällig und nah am Daumen, Seltenes weiter weg oder zugeklappt, alles dort, wo man es erwartet. **CRAP** (Contrast, Repetition, Alignment, Proximity) für die Anordnung.
- **Nicht überladen:** eine gefüllte Hauptaktion je Seite, höchstens ein Hinweis, nichts zweimal sagen, kein Scrollen wegen ein paar Punkten. Aber nie etwas verstecken, das der Nutzer geplant oder eingetragen hat.
- **Nichts ändert sich still:** Ein Knopf tut nur, was darauf steht. Ändert sich noch etwas mit, steht es am Knopf oder in der Rückmeldung. „Rückgängig“ statt Rückfrage. Nichts taucht plötzlich auf oder verschwindet, ohne dass man sieht, warum.
- **Keine Verwaltung:** Die App schlägt vor, der Nutzer wählt. Wenige Begriffe, keine Frage, die die App selbst beantworten kann, kein Druck durch etwas, das gerade nicht geht.
- **Belohnen statt bestrafen:** keine Tages-Serien, keine Münzen, kein Schuldgefühl, nie Rot für Versäumtes. Nichts beschönigen und nichts behaupten, was nicht stimmt.
- **Texte:** kurz, alltägliches Deutsch, keine halben Übersetzungen, kein Zuspruch. Wörter statt Zeichen: keine „→“, „…“, „·“, „✓“ und keine Gedankenstriche in der Oberfläche.

## Verbote (Konflikt melden, nicht still umsetzen)
1. **Nichts Falsches sagen.** Jeder Satz über eine Stellung wird aus dem Brett berechnet und ist getestet (`why.ts`). Lässt sich nichts Sicheres sagen, zeigt die App nur den Zug.
2. **Nicht verraten, was in einer Aufgabe steckt.** Vor dem Zug steht nur, wer am Zug ist. Ob es etwas zu gewinnen gibt oder eine Falle zu meiden ist, gehört zur Aufgabe. Ausnahmen auf Wunsch des Nutzers: die Seite „Motive“ und die Lektionen der Grundlagen. Bei gewählten Motiven ist jede vierte Aufgabe etwas anderes.
3. Keine Serien, Punkte, Münzen, Tagesziele, Erinnerungen, Käufe. Kein Rückstand in Zahlen.
4. Hilfe zählt nie für die Spielstärke. Nur Wertungspartien zählen.
5. Der Gegner kennt nur das Brett. Ausnahme auf Wunsch des Nutzers: In der Übungspartie spielt er die zuletzt geübte Eröffnung (`lead`). Seine Stärke steht vor der Partie fest und ändert sich darin nicht.
6. Keine fremden Server, kein Tracking, CSP nicht lockern. Einzige Ausnahme: die Sicherung in die eigene Nextcloud über Klarheits eingebettete Seite, nur in eine Richtung.
7. Keine Uhr im Training. Nachdenken hilft auf jeder Stufe.

## Am Zug: was der Nutzer will
- **Die Rückmeldung ist das Wichtigste.** Sie muss stimmen, einen Grund nennen und zur Stufe passen: Empfohlen wird der gute Zug, den Leute knapp über der eigenen Stufe finden, nicht der erste des Motors.
- **Belohnen mit echtem Können:** gelernte Züge, geschlagene Gegner, weniger Fehler als sonst. Gestiegene Spielstärke steht am Ende einer Partie, gesunkene nicht. Die Zahl auf dem Start stimmt trotzdem immer.
- **Ein Vorschlag, aber alles frei wählbar**, auch die Eröffnungen. Die Karte auf dem Start wählt das Nützlichste, sagt in einem wahren Satz, warum (`reason` in `words.ts`), und zeigt schon die nächste Stellung. Die ganze Karte ist ein Knopf und startet sofort. Mehr Auswahl steht dort nicht (auf Wunsch, „sonst überfordert es“), sie liegt unter „Üben“ und „Partie“.
- **Übungspartien sollen Lust machen:** etwa zwei von drei Punkten, nach einer Niederlage etwas Kurzes. Die Leiste am Rand zeigt, wie man steht, aber nur ohne Wertung und nur nach eigenen Zügen. Halt kommt bei jedem groben Fehler, nach dem man schlechter steht, auch ohne sicheren Grund (`halt.ts`). „Nimm dir Zeit“ steht, wo viele einen groben Fehler machen (`care.ts`), und verrät nie, ob Chance oder Gefahr. Einen Knopf für Hilfe gibt es in Partien nicht.
- **Motive und Schwierigkeit selbst wählen** (Seite „Motive“), die Schwachstellen sind vorgewählt. Am Ende von Aufgaben und Lektionen stehen kleine Bretter, ein Tipp zeigt die Lösung (`solved.ts`).
- **Eigene Partien zuerst:** Die Kurzpartie beginnt an einer Stelle, an der man besser stand und nicht gewann (`leads.ts`). Kein Einlesen von anderen Seiten, der Nutzer spielt nur hier.
- **Der Rückblick gehört zu jeder Partie:** höchstens drei Stellen, jede selbst zu lösen, danach kommen sie als Aufgaben wieder.
- **„Partie ansehen“** zeigt jeden Zug, aber Zeichen nur an wichtigen Stellen (`story.ts`). Während der Partie kann man zurückblättern und sieht, was geschlagen ist.
- **Ein Vorsatz zur Zeit**, gegen den häufigsten Fehler.
- **Rückmeldung als Bild, Satz und Klang:** Linien und Ringe zeigen, wer auf wen wirkt, genau bei dem Zug, um den es geht. Das Motiv steht als kleine Zeichnung da (`signs.ts`), die gewonnene Figur als Figur, darunter die Züge zum Durchblättern (`steps.ts`), bis man sieht, was dabei herauskommt. Nichts läuft von selbst weiter. „Gut gesehen“ in Partien nur, wenn man einen groben Fehler des Gegners ausnutzt.
- **Immer neue Aufgaben:** Falsch Gelöstes kommt genau einmal wieder, danach derselbe Trick in neuen Stellungen (`trickOf`). Von acht sind höchstens zwei alte. Der Nachschub reicht, bevor etwas ausgeht (`stock.ts`).
- **Grundlagen in Kapiteln**, jede Lektion eine Idee, wenige kurze Regeln, dann selbst ziehen in Stellungen aus echten Partien (`basics.ts`). Eine Regel steht nur dort, wo der gemeinte Zug wirklich der beste ist. Zum Üben gibt es „Weiter üben“ (dieselbe Lektion) und „8 gemischte Aufgaben“ (ganzes Kapitel, ohne die Idee zu nennen).
- **Eröffnungen:** wenige, jeder Zug mit Grund, erst ansehen, dann aus dem Kopf, dann gleich damit spielen. Die eigenen Partien bestimmen, welche Linie als Nächstes kommt.
- **Ein Zug fühlt sich gut an** (der Nutzer mag das sehr): wie die Figur sich bewegt, ihr Geräusch, und dass man sofort sieht, was der Zug bewirkt. Daran nichts ändern.
- **Angefangenes wartet:** Partien, Einstufung und Aufgaben gehen genau dort weiter, wo man aufgehört hat (`paused`, 20 Stunden). Eine Partie ohne eigenen Zug lässt sich verwerfen.

## Wörter
Partie (Übungspartie mit Halt, Wertungspartie ohne Hilfe, Kurzpartie mit 8 Zügen), Aufgabe (nie „Runde“ oder „Rätsel“, im Code heißt eine Folge von acht `round`), Motiv, Schwachstellen (die Motive, die gerade am meisten kosten), Eröffnung, Grundlagen mit Kapiteln und Lektionen, Endspiel, Meisterpartie, Rückblick, Gegner (13, nie „Strecke“ oder „Station“, im Code `station`), Fortschritt (die vierte Seite, nicht „Stand“), Spielstärke, Halt, Tipp (nur in Aufgaben), Vorsatz (ein Satz gegen den häufigsten Fehler), Linie (Züge einer Eröffnung, nie „Zugfolge“), Durchspielen (gelernte Linien aus dem Kopf), Sicherung. Auf der Hauptaktion steht „Starten“, „Fortsetzen“, „Weiter“ oder „Fertig“. Alle Knöpfe stehen in `BUTTONS` in `tests/words.test.ts`. Schachbegriffe wie im Verein: Gabel, Fesselung, Spieß, Abzug. Züge stehen in Worten da („Der Springer schlägt den Läufer auf e6“, `tell.ts`), nie als Kürzel wie Sxe6 (Test). „Noch nicht“ statt „falsch“, kein Lob und kein Tadel.

## Gestaltung wie von Apple
Der Nutzer will, dass diese App **sehr stark nach Apple aussieht** und alles zusammenpasst. Das geht den allgemeinen Regeln oben vor: Karten, runde Knöpfe und ein Schatten unter der Leiste sind hier richtig. Nichts mehr von Eisenbahn oder Stellwerk, das war ihm zu sperrig. Vor neuen Elementen die Tabelle in `docs/GESTALTUNG.md` lesen: Jedes Aussehen hat eine Bedeutung.
- **Grau trägt Weiß:** grauer Grund, weiße Karten mit 22 px Rundung, dunkel Schwarz und Dunkelgrau. Brettseiten sind ganz weiß oder ganz schwarz, dort gibt es keine Karten.
- **Ein Blau** heißt „hier geht es weiter“. Gefüllt ist nur die eine Hauptaktion, 52 px hoch. Grün heißt gelungen, Rot nur Halt, Schach und Fehler, nie vor dem Zug. Kein Gelb. Andere Farben tragen nur die Kacheln auf der Seite „Üben“.
- **Die Bedienung erklärt sich selbst:** Bevor ein Satz dazukommt, erst Form, Platz und Wort verbessern. Erklärt wird nur Schach.
- Jede Seite mit Brett hat dieselben Plätze, das Brett springt nie. Die Meldung steht direkt darunter, die Hauptaktion unten beim Daumen.
- Bewegung nur mit Bedeutung, höchstens 400 ms, drei Ausnahmen mit 600 ms stehen im Test. Nichts macht die Seite dabei breiter als den Schirm (Test).
- Schrift: Inter, als eigene kleine Datei. Kommt ein neues Zeichen dazu, sie neu schneiden (`docs/GESTALTUNG.md`).
- Text ≥ 7:1, Blau als Wort und Wörter auf Blau ≥ 4,5:1, Umrisse ≥ 3:1, nichts unter 14 px außer den Buchstaben am Brettrand, Tippziele ≥ 44 px, 320 bis 412 px Breite (`sight.test.ts`).

## Programmieren mit Claude Code und Codex
- **Einstieg.** Zweig, lokale Änderungen, betroffene Aufrufer und Tests prüfen. Fremde Arbeit erhalten. Bei größeren Änderungen vorab knapp festlegen, woran Erfolg und ein möglicher Irrtum erkennbar sind.
- **Umsetzung.** Bestehende Muster nutzen. Die Ursache mit einer überschaubaren Änderung beheben, einschließlich Fehlerpfad. Umbauten und neue Abhängigkeiten nur mit konkretem Nutzen für die Aufgabe.
- **Gegenprobe.** Fehler möglichst vorab nachstellen. Sollwert unabhängig bestimmen, gezielt testen, dann die Projektprüfungen ausführen. Tests nie für ein grünes Ergebnis abschwächen. Abschließend den gesamten Diff auf Nebenwirkungen, fremde Dateien und vertrauliche Daten prüfen.
- **Früh hinweisen.** Bei erheblichen Risiken, widersprüchlichen Anforderungen oder fehlenden Belegen kurz Auswirkung und Empfehlung nennen. Bestehende Fehler von neuen trennen. Nur bei relevanten offenen Entscheidungen oder nötiger Freigabe nachfragen.
- **Kontext.** Nur relevante Ausschnitte laden. Nach zwei Fehlversuchen am selben Problem die Annahmen neu prüfen und bei Bedarf einen frischen Chat anbieten. Übergabe mit Ziel, Zweig und Commit, lokalen Änderungen, kleinstem Beispiel, Prüfstand und nächstem Schritt. Den Chat nie eigenmächtig leeren.
- **Beispiel.** Eine Übung mit Hilfe durchspielen. Die Spielstärke muss gleich bleiben. Eine falsche Erklärung mit der konkreten Brettstellung nachstellen.

## Technik
- Vite, TypeScript strict, ohne Framework (`h()` in `dom.ts`), chessops, ts-fsrs, Vitest. Motoren: Stockfish als WebAssembly, Maia über einen eigenen kleinen Rechenkern (`net.wasm`).
- `src/core` reine Logik ohne Browser (Tests Pflicht), `src/ui` Oberfläche. Alles, was der Zufall entscheidet, bekommt ihn übergeben (`Rng`).
- **Firefox auf dem Handy:** Vibrieren gibt es dort nicht, obwohl der Browser es meldet, darum fehlt der Schalter (`canBuzz`). Den Bildschirm wach halten geht (`awake.ts`).
- `KEY` und `FORMAT` in `save.ts` nie ändern. Neue Felder bekommen beim Lesen einen Ersatz (`read`).
- Chancen kommen aus der freien Sammlung von Lichess (`tools/lichess.ts`), Fallen aus denselben Partien einen Zug früher und aus Partien zwischen den Gegnern (`tools/tasks.ts`), `tools/pack.ts` bringt beide auf die Skala der Partien und mischt die Motive gleichmäßig. Ihre Kennung kommt aus der Stellung und bleibt gleich. Ein Satz, der nicht stimmt, gehört in `why.ts` behoben, nie in der Aufgabe. `tests/told.ts` liest jeden Satz und vergleicht ihn mit dem Brett: Neue Satzformen dort eintragen.
- Ändert sich etwas daran, wie Gegner ziehen (`player.ts`, `foes.ts`): Maßstab sind echte Leute. `tools/heat.ts` vergleicht dieselben Stellungen, `tools/people.ts` ganze Partien, beide brauchen den Anfang einer Monatsdatei von `database.lichess.org`. Darin stehen Namen, darum nie ins Repo, nur die Summen. Danach `tools/matches.ts` und `tools/habits.ts`.
- Die Rohdaten der Aufgaben liegen gepackt in `data/roh.tar.xz` (`tar xJf data/roh.tar.xz -C data`), nach Änderungen neu packen. Zweifelhafte kommen in `raw/aussortiert.txt`, `tools/pack.ts` lässt sie weg.
- **Nachschub und Grundlagen** machen `tools/more.ts` und `tools/basics.ts` aus den freien Dateien von `database.lichess.org`. Beide brauchen Stunden, laufen in Teilen und machen weiter, wo sie waren. `src/core/parts.ts` und `public/nachschub/` schreibt nur `more.ts write`. Eine neue Lektion braucht eine Prüfung mit chess.js in `tests/basics.test.ts` (`TRUE`).
- Ändern sich Aufgaben: `tools/audit.ts 12` prüft alle Fallen und jede zwölfte Chance mit einer tieferen Suche nach (in sechs Teilen je 2 bis 3 Minuten).
- Alle Apps unter derselben Adresse teilen sich den Speicher: nur Eigenes anfassen.
- Jede Studie, die in der App steht (`src/ui/studies.ts`), steht auch in `docs/GRUNDLAGEN.md` (Test).
- Lizenz GPL-3.0, weil die Motoren es verlangen.

## Prüfen
- Vor jedem Commit: `npm test` (etwa fünf Minuten), `npm run build`, Verbote geprüft.
- Was welcher Test misst und die letzten Zahlen stehen in `docs/PRUEFUNG.md`. Nach neuen Messungen dort eintragen.

## Wo steht was
- `README.md`: was die App kann, Befehle, Werkzeuge, Lizenz
- `docs/KONZEPT.md`: Aufbau, Arten von Partien und Aufgaben, wie schwer etwas ist
- `docs/GRUNDLAGEN.md`: Studien, wie sicher sie sind, Vergleich mit anderen Apps
- `docs/GESTALTUNG.md`: Bedeutung von Aussehen, Farben, Bewegung, Texten
- `docs/PRUEFUNG.md`: was wie geprüft ist, mit Messwerten
- `docs/ENTSCHEIDUNGEN.md`: Entscheidungen, Verworfenes, frühere Fehler. **Vor einer Änderung lesen.**
