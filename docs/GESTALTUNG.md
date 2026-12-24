# Gestaltung: „Stellwerk“

Emailleschilder und Stelltisch einer alten Bahn: weiße Platten, schwarze Gleise, **ein** Blau. Kreativ ist die Form, nicht die Farbe. Das passt, weil auch dort jemand Züge plant und jeder Fehler sofort als „Halt“ erscheint. Das Bild steckt nur im Aussehen. „Zug“ heißt im Text immer Schachzug.

## Vorbilder
- Stelltische (Domino-Bauform): ein Kästchen je Feld, Fahrstraßen leuchten auf. Hier leuchtet der gespielte Zug.
- Formsignale: Der Arm hebt sich bei freier Fahrt. Form und Farbe sagen dasselbe, darum versteht man es auch ohne Farbe.
- Fallblattanzeigen: Zahlen klappen um, aber nur, wenn sich etwas geändert hat.
- Schilder nach DIN: Figuren und Köpfe als flache Zeichen mit einer Strichstärke. Schrift: Gidole.
- Das Zeichen der App: ein weißer Springer auf einem blauen Bahnhofsschild.

## Gleiches gleich, Verschiedenes verschieden
| Aussehen | Heißt | Sonst nirgends |
|---|---|---|
| Blau gefülltes Schild mit weißer Linie | die eine Hauptaktion der Seite | |
| Kleines Blau | hier geht es weiter: empfohlene Zeile, nächste Station, laufende Aufgabe | nie als Schmuck |
| Helles Feld auf dem Brett | letzter Zug und gewählte Figur | |
| Umrandeter Knopf | gleichwertige Wahl daneben | |
| Unterstrichener Text | Ausweg oder Hilfe | |
| Rotes Gleis, roter Arm waagerecht | so geht dein Zug schief | nie für Zahlen oder Ergebnisse |
| Grünes Gleis, Arm gehoben | ein guter Zug | |
| Schwarze Tafel | Abfahrtstafel und Fallblätter: was es gibt und wie es steht | |
| Gefüllter Punkt, gefüllter Wagen | geschafft oder gelernt | |
| Offener Punkt, leerer Wagen | kommt noch | |
| Gleis mit Punkten | die Züge einer Eröffnungslinie, in ihrer Reihenfolge | |
| Zwei oder drei umrandete Felder nebeneinander | eine Einstellung, von der genau eine gilt | |
| Gestreckte Zeile mit Linie | führt zu einer Seite oder startet etwas | |

## Ordnung (CRAP)
- **Kontrast:** drei klar verschiedene Größen je Seite, Text mindestens 7 zu 1, Zeichen und Umrisse mindestens 3 zu 1, hell und dunkel.
- **Wiederholung:** Jede Seite mit Brett hat dieselben Plätze: oben wer, Brett, darunter Signal mit einer kurzen Meldung, unten die Knöpfe. Das Brett springt nie.
- **Ausrichtung:** eine linke Kante, Zahlen rechts. Mittig nur Knöpfe.
- **Nähe:** in Gruppen höchstens 12 px, dazwischen mindestens 22 px.

## Blick (SEEV)
- **Auffälligkeit:** Auf jeder Seite ist höchstens eine Fläche blau gefüllt. Rot gibt es nur bei Halt.
- **Weg:** Die Meldung steht direkt unter dem Brett, dort ist der Blick schon. Die Hauptaktion liegt unten beim Daumen, Seltenes oben in der Ecke.
- **Erwartung:** Die Zeilen auf dem Start stehen immer in derselben Reihenfolge, egal was empfohlen wird.
- **Wert:** Wichtiges ist groß: Spielstärke, Ergebnis, Brett. Erklärendes ist klein.

## Farben
| | Hell | Dunkel |
|---|---|---|
| Grund | `#f0f1ee` | `#181b1d` |
| Schrift | `#14181a` | `#eef0ee` |
| Blau als Fläche | `#1b479f` | `#1b479f` |
| Blau als Zeichen | `#1b479f` | `#8db2ff` |
| Felder | `#e9ecec`, `#94a8bb` | `#c6ced4`, `#899eb1` |

Rot und Grün gehören nur dem Signal. Kein Gelb als Knopf, keine Verläufe, keine Schatten außer der Kante des Knopfs. Köpfe nur in Schwarz, Weiß, Blau, Graublau und Hautfarbe.

## Bewegung
Nur mit Bedeutung: Figur zieht, Arm hebt sich, Zahl klappt um. Höchstens 400 ms, nur ein ganzes Wort auf den Fallblättern braucht bis zu einer Sekunde. Nach einer gelernten Linie gehen ihre Punkte nacheinander an, jeder mit einem Ton: Das ist die Belohnung, und sie zeigt nur, was wirklich gelernt ist. Warten muss man auf nichts davon. Wer im Handy weniger Bewegung eingestellt hat, sieht keine.

## Texte
Kurz, alltäglich, kein Lob und kein Tadel. Höchstens zwei Sätze zu einem Zug. Keine Werbewörter, keine Versprechen, keine Reihen wie „kein X, kein Y, nur Z“. Jeder Knopf steht in einer Liste (`tests/words.test.ts`): Dasselbe Wort tut immer dasselbe, ein neues ist eine Entscheidung. Jedes eigene Wort wird dort erklärt, wo es zuerst steht. Lesbarkeitsindex LIX unter 40. Keine Zeichen wie „→“, „…“, „·“ oder Gedankenstriche.
