# Prüfungen

`npm test` prüft alles auf einmal, etwa vier Minuten. Auf GitHub laufen dieselben Tests vor jeder Veröffentlichung. Fällt einer durch, bleibt die alte Fassung online.

## Stimmt, was die App sagt?
| Frage | Wie geprüft | Wo |
|---|---|---|
| Sind die Lösungen der Aufgaben gute Züge? | Stockfish rechnet tiefer nach als die App, bei allen Fallen und jeder zwölften Chance. Die Chancen hat Lichess schon einmal gründlich geprüft | `tools/audit.ts` |
| Ist der empfohlene Zug gut, und ist „Halt“ berechtigt? | Die App läuft im Browser mit ihren eigenen Motoren, Stockfish prüft danach viel tiefer | `tools/advice.ts` |
| Sind die eigenen Eröffnungszüge gut? | Keiner gibt mehr als 6 von 100 Punkten her | `openings.test.ts` |
| Stimmt der Grund zu jedem Eröffnungszug? | Jedes „deckt“, „greift an“, „fesselt“, „öffnet“ wird am Brett nachgesehen | `openings.test.ts` |
| Stimmen die Sätze zu Fehlern und guten Zügen? | Jeder Satz wird aus dem Brett berechnet und an Hand gebauter Stellungen und aller Aufgaben geprüft | `why.test.ts` |
| Sind die Endspiele gewonnen oder zu halten? | Tiefe Suche | `content.test.ts` |
| Stimmt „du stehst besser“ am Anfang einer Kurzpartie? | Tiefe Suche | `scenes.test.ts` |
| Hält der Rat auch einem zweiten Blick stand? | Ein Motor, der sich irrt, darf keinen falschen Rat auslösen | `judge.test.ts` |
| Stimmt der Rückblick nach ganzen Partien? | 18 Partien von 700 bis 1700, danach tiefer nachgerechnet. Sechs davon laufen bei jedem Test mit | `truth.test.ts` |

**Gemessen am 24. Dezember 2026** (Punkte: So viele von 100 holen Menschen im Schnitt aus einer Stellung.)
- Aufgaben: Es sind 9622, davon 1379 Fallen. In 2058 nachgerechneten liegen die Lösungen im Schnitt 0,7 von 100 Punkten unter dem besten Zug. 34 sahen zuerst zweifelhaft aus und wurden zwanzigmal so lange gerechnet, danach blieben 2 schwache Fallen übrig. Sie sind draußen.
- Empfohlene Züge: 480 Stellungen aus Partien von 700 bis 1700. Der Rat liegt im Schnitt etwa 1,1 Punkte unter dem besten Zug. Das ist gewollt, denn unter gleich guten Zügen nimmt die App den, der am leichtesten zu finden ist.
- Halt: 62 Mal, davon kein Mal zu Unrecht. Kein grober Fehler ging ohne Halt durch.
- **Gefunden und behoben:** In einer von 240 Stellungen riet die App zu einem Zug, der die Dame verliert. Der Motor hatte Reste früherer Suchen im Speicher. Jetzt beginnt jede Suche leer, und jeder Rat und jeder Halt wird aus der Sicht des Gegners gegengeprüft. In den nächsten 240 Stellungen lag der Rat nur in zwei fast leeren, verlorenen Endspielen daneben.

## Stimmt die Spielstärke?
| Frage | Wie geprüft | Wo |
|---|---|---|
| Sind die Gegner so stark, wie dasteht? | Hunderte Partien gegeneinander, daraus die Stärken berechnet | `tools/matches.ts` |
| Verändert die Eigenart eines Gegners seine Stärke? | Jeder spielt gegen dieselbe Stärke ohne Eigenart | `tools/habits.ts` |
| Findet die App die wahre Stärke eines Spielers? | Simulierte Leute von 500 bis 2000 spielen über Monate | `career.test.ts` |

Die Eigenarten ändern die Stärke kaum: In 1854 Partien lagen neun von zehn Gegnern im Schnitt höchstens 32 Punkte neben ihrer Zahl, das ist im Rahmen des Zufalls. Emil spielt etwa 50 Punkte stärker, als dasteht. Zwischen zwei Stationen liegen 150.

Die Einstufung nimmt nur Aufgaben, deren Schwierigkeit an echten Leuten gemessen ist. Die Zahlen passen grob zu Lichess, auf etwa 150 Punkte genau. Bei Chess.com liegen dieselben Leute meist niedriger.

## Lernt man damit?
Echte Leute kann ein Test nicht ersetzen. Geprüft ist, dass die App sich so verhält, wie es die Studien nahelegen, mit simulierten Leuten über Wochen und Monate (`plan`, `career`, `weak`, `aim`, `repertoire`):
- Die Einstufung mit zehn Aufgaben liegt meist gut 100 Punkte neben der wahren Stärke. Wer sich vorher um 600 verschätzt, wird fast so gut gefunden (165 daneben, vorher 250).
- Etwa drei von vier neuen Aufgaben gelingen, auch wenn jemand besser wird.
- Die Spielstärke folgt: Wer in vier Monaten 210 Punkte besser wird, sieht davon im Schnitt 130, neun von zehn sehen einen klaren Anstieg. Schneller ginge nur mit größeren Sprüngen nach jeder Partie.
- Fehler kommen nach einem Tag wieder, dann seltener. Nach drei Wochen Pause wartet kein Berg.
- Die genannten Schwachstellen sind die wirklichen, und wer sie übt, wird dort schneller besser als mit gemischten Runden.
- In Übungspartien holt man zwischen einem und zwei Dritteln der Punkte. Nach zwei Niederlagen wird der Gegner leichter.
- Der Vorsatz trifft den häufigsten Fehler oder den zweiten und sagt selten „geschafft“, wenn sich nichts geändert hat.
- Gelernte Eröffnungszüge sitzen nach drei Monaten auch in Partien.

## Sieht es gut aus? (CRAP)
`sight.test.ts` misst jede Seite in vier Fassungen: 412, 360 und 320 Pixel breit, hell und dunkel.
- **Kontrast:** Text mindestens 7 zu 1, nichts unter 14 Pixel, höchstens sechs Schriftgrößen je Seite.
- **Wiederholung:** Hauptaktionen gleich breit und in einer Farbe, Brett und Meldung immer an derselben Stelle.
- **Ausrichtung:** höchstens drei linke Kanten, nichts ragt hinaus.
- **Nähe:** Zwischen Abschnitten ist mehr Platz als darin.

## Findet der Blick, was er braucht? (SEEV)
- **Auffälligkeit:** höchstens eine Hauptaktion je Seite. Solange man überlegt, gibt es keine.
- **Weg:** Hauptaktion unten beim Daumen, Seltenes oben in der Ecke, Meldung direkt unter dem Brett, Tippziele ab 44 Pixel.
- **Erwartung:** Zeilen und „Zurück“ immer am selben Platz.
- **Wert:** Die Spielstärke ist das Größte auf dem Start. Jede Seite hat mindestens 20 und höchstens 190 Wörter, kein Satz steht doppelt.

## Sind die Texte klar?
`words.test.ts`: ein Wort je Sache, eine Liste aller Knöpfe, keine Werbewörter, kein Lob, kein Tadel, kein Druck, kurze Sätze, Lesbarkeitsindex LIX unter 40, jedes eigene Wort wird dort erklärt, wo es zuerst steht, jede Studie der App steht auch in `GRUNDLAGEN.md`.

## Hält es am Handy?
- `phone.test.ts`: zwei Tipps bis zum ersten Zug, Antwort sofort, Partien überstehen das Schließen, Zurück-Geste, Umwandeln, Halt, der ganze Weg einer Eröffnung.
- `offline.test.ts`: die fertige App, danach ist der Server weg. Einstufung und Partie laufen trotzdem. Keine fremde Adresse wird gefragt, der erste Aufruf braucht im langsamen Mobilfunknetz unter drei Sekunden.
