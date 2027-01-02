# Prüfungen

Für den vollständigen Lauf braucht `npm test` Stockfish und einen Browser (siehe [README](../README.md)). Auf GitHub müssen beide Gruppen vor der Veröffentlichung bestehen. Fällt eine durch, bleibt die alte Fassung online.

Bei hoher Auslastung lassen sich die Gruppen einzeln ausführen. Die Prüfungen und die Suchtiefe bleiben gleich.

```bash
npm test -- --exclude 'tests/{sight,phone,offline}.test.ts'
npm test -- tests/sight.test.ts tests/phone.test.ts tests/offline.test.ts --no-file-parallelism
```

## Neues Aussehen und Bedienung, 2. Januar 2027

- **Vom Test gefunden und behoben:** Beim Seitenwechsel wurde die Seite bis zu 824 statt 412 Pixel breit. Nach der Zurück-Geste stand sie am Anfang. Gesperrte Meisterpartien hatten 5,2 zu 1, die Wörter in Rot und Grün 6,6 und 6,8, die Buchstaben am dunklen Brett 4,4. Bei 320 × 568 war die Brettseite zwei Pixel zu hoch.
- **Erst auf Bildern aus Firefox gefunden:** „Doppelschach“ ragte bei 360 Pixeln aus seinem Feld, und der Punkt am Ende der Kurve war ein Oval. Die Prüfung der Ränder sah nur auf die ganze Seite. Jetzt misst sie auch jedes Wort in seinem Knopf und fällt am alten Stand durch.
- **Firefox 162 am Rechner**, 412 × 860, 360 × 780 und 360 × 640, auch dunkel, und 320 × 568: alle Hauptseiten, zwei Aufgaben lösen, neu laden, an derselben Aufgabe weitermachen, ein Zug in einer Übungspartie mit Antwort nach 1,6 bis 2,2 Sekunden, Zurück an die alte Stelle. Kein Fehler, nichts breiter als der Schirm. Der Schalter „Vibrieren“ fehlt dort. Das ist nicht das Handy selbst: Wischen, Ton und das wach gehaltene Display lassen sich nur dort prüfen.
- **Angefangene Aufgaben** (`rest.test.ts`, `phone.test.ts`): gleiche Stellungen, gleiche Häkchen, jede Antwort zählt genau einmal. Nach 20 Stunden, mit einer unbekannten Aufgabe oder einem beschädigten Eintrag kommen neue, der übrige Spielstand bleibt.
- **468 gelöste Aufgaben** bei 412, 360 und 320 Pixeln: Die Erklärung passt immer über die Knöpfe.
- **Geänderte Erwartungen:** neue Wörter auf den Knöpfen, der Weg über die Seite „Partie“, zwei gleich breite Knöpfe nebeneinander statt eines breiteren. Dafür prüft der Test jetzt, dass nur die Hauptaktion blau gefüllt ist.

## Eigene Partien, Motive und kleine Bretter, 1. Januar 2027

- **Genug Aufgaben:** Jedes der zwölf Felder auf „Motive“ fünfmal hintereinander an einem Tag, bei Stärke 800, 1100, 1400 und 1800, locker, normal und fordernd. Immer hatten sechs von acht das gewählte Motiv. Nach der Schätzung der App gelingen dabei 81 bis 88, 72 bis 77 und 63 bis 68 von 100 (gerechnet, nicht mit Menschen gemessen).
- **Eigene Stellen** (`leads.test.ts`): Der letzte Zug mit Vorteil liegt immer in den acht Zügen und ist nie der erste. Der Test vergleicht die Stellung mit chess.js. Gewonnene Partien, Kurzpartien und Partien vom selben Tag kommen nicht vor, eine gehaltene Stelle kommt nicht wieder, ein beschädigter Spielstand hält nichts auf.
- **Im Browser** (`phone.test.ts`, `sight.test.ts`): vom Start bis zum Ergebnis, zwischendurch neu geladen. Motive umstellen ändert die Einstellung nicht. Von jedem kleinen Brett führen Knopf, Kreuz und Zurück-Geste zum selben Ergebnis, und das Ansehen zählt nirgends. Kontraste, Tippziele und Ränder bei 412, 360 und 320 Pixeln, hell und dunkel. Nur in Chromium, nicht auf dem echten Handy.

## Ergänzende Prüfungen vom 31. Dezember 2026

- In Chromium nachgestellt und mit Regressionstests abgesichert: Die erste Bewertung blieb nach Neuladen erhalten, die Einstufung begann aber von vorn. Eine verzögert geladene Kurzpartie konnte eine inzwischen gestartete Wertungspartie ersetzen. Außerdem geprüft: Aufgabe einer Partie und Neuladen vor dem Ende der Auswertung, unvollständige Sicherung und beschädigte Teile der Historie.
- Firefox am Rechner mit Touch-Eingaben und Smartphone-Maßen: Einstufung nach der ersten und nach der zehnten Bewertung fortgesetzt. Übungs- und Wertungspartien aus vorbereiteten Stellungen mit Matt und Aufgabe beendet. Update vom Produktionsbuild c2e171e auf die überarbeitete Fassung lokal nachgestellt. Während der Aufgabe wartete das Update, auf der Startseite wechselte der Build. Der gespeicherte Text blieb identisch und die Einstufung startete danach offline. Kein Test auf einem echten Android-Gerät.
- `node tools/rounds.ts` mit Node 24. Je 800 neue Angebote ohne Wiederholungen bei fester Aufgabenstärke 650, 1000, 1400 und 1800 enthielten 43, 250, 272 und 260 Fallen. Der Zufall bevorzugt Fallen an etwa einem Drittel der Plätze, die verfügbare Auswahl begrenzt den tatsächlichen Anteil.
- Zehn künstliche Profile mit je sechs Zufallsstarts und 28-mal acht Aufgaben. Unter 2226 nach der früheren Regel ausgewählten Balken waren zwölf trotz gleicher gerundeter Werte positiv und vier ohne neuen selbstständigen Treffer im Motiv. Die Fälle können sich überschneiden. Der neue Filter schließt beide aus. Bei zufälliger Tippnutzung in der Hälfte der Aufgaben unterschätzt das Modell die vorgegebene Fähigkeit deutlich. Das ist ein Stresstest, kein typisches Verhalten. Simulationen prüfen die Logik unter gesetzten Annahmen, keinen Lernerfolg.

**Weitere Gegenproben vom 31. Dezember 2026**

- Aufgabe `1x9wxax` in Firefox und Chromium. Sowohl Sc7 als auch Sd6 setzen matt. Vorher stand nach Sd6 die Erklärung für Sc7 da. Bei einem anderen guten Zug darf auch die gespeicherte Fortsetzung nicht auf dem veränderten Brett laufen.
- Bereits bewertete Versuche beim Schließen vor „Weiter“ erhalten. Nach einem Ausfall der Zugprüfung denselben Zug erneut prüfen, ohne einen Fehler oder eine zweite Aufgabe zu zählen. Ausfall der Aufgabendatei beim ersten Start mit anschließendem neuen Versuch prüfen.
- In acht Proben mit je acht neuen Aufgaben bei Stärke 1250 kamen Fallen immer an zweiter, fünfter und achter Stelle. Jetzt wird für jede neue Aufgabe einzeln ausgelost, ob die App bevorzugt eine Falle sucht (ein Drittel). Der Test prüft mit festem Zufallsstart, dass an jedem Platz beides vorkommt. Bei ausgewählten Motiven ist das gelöste Beispiel nie unter den acht Aufgaben.
- Die Suche grenzt die Schwierigkeit je Motiv und Aufgabenart vorab ein. Mit demselben Zufallsstart und denselben Vorgaben lieferten die frühere vollständige Suche und die neue Suche in 450 Vergleichen jeweils dieselbe Kennung. Dabei wechselten Spielstärke, gewünschte Schwierigkeit, Motivfilter und bereits gesehene Aufgaben.
- Die Bildschirmprüfung wartet nach einer Eröffnung auf das Ergebnis und löst auch mehrzügige Aufgaben vollständig. Für die Fehleransicht zieht sie in `1x9wxax` den Springer nach a3. Ein beliebiger Zug außerhalb der Musterlösung konnte ebenfalls richtig sein. Die bisherigen Anforderungen an Textmenge und Hauptaktion bleiben bestehen.
- Die tiefe Gegenprüfung im Partierückblick brach unter Last nach 60 Sekunden ab. Für bis zu 54 Suchen mit je 400.000 Knoten hat nur diese Prüfung nun mehr Zeit (inzwischen 300 Sekunden, ebenso die Prüfungen der Kurzpartien und Endspiele). Suchtiefe, Bewertungsgrenzen und die gemessenen Antwortzeiten der App bleiben unverändert.
- Der Offline-Test liest nach der Einstufung den echten Zähler `tasks`. Der vorige Test las das fehlende Feld `solved` und setzte ersatzweise die erwartete Zehn ein.

## Persönliches Transfertraining am 31. Dezember 2026

- `tests/transfer.test.ts` prüft die Reihenfolge von eigener Stellung, neuer Chance und späterer Falle. Dazu kommen andere Lösungen, Tipps, Fehler, gleichzeitig fällige Wiederholungen, gleiche Stellung mit anderer Kennung, bekannte und zu schwere Aufgaben, unvollständige Sicherungen und das Ende der Folge.
- `tests/phone.test.ts` löst acht Aufgaben auf 320 × 568. Vor dem Zug bleibt das Motiv verborgen. Nach dem Lösen ist der nächste Schritt schon vor „Weiter“ gespeichert. Erst am Ende steht die Verbindung zur früheren Partie. Die Prüfung lädt die Seite neu und liest den Schritt noch einmal.
- In Firefox am Rechner je einmal acht Aufgaben mit neuer Chance und neuer Falle. Bei 320 × 568 hell und 412 × 892 dunkel blieb die Hauptaktion sichtbar. Die Ausgangslage wurde für die Prüfung vorbereitet.

**Gegenprobe zur Auswahl bei seltenen Fallen**

Je Spielstärke acht simulierte Verläufe über 45 Tage mit je acht Aufgaben am Tag. Alle zwei Tage kam eine zufällig gewählte Chance mit Motiv als eigener Fehler hinzu. Die Spielstärke blieb fest. Simulation mit `rng` und Startwerten 529 bis 536 für die Auswahl, 100 bis 107 für die eigenen Fehler und 200 bis 207 für die Antworten. Die Wahrscheinlichkeit einer richtigen Antwort war bei Wiederholungen 90 Prozent, sonst `chance(newSkill(stärke, 110), aufgabe)`. Nach je acht Aufgaben wurde der Stand gespeichert und neu gelesen.

| Stärke | Neue Chancen | Fallen mit enger Auswahl | Fallen mit zusätzlicher Suche |
|---|---:|---:|---:|
| 650 | 199 | 17 | 54 |
| 1050 | 186 | 104 | 104 |
| 1700 | 183 | 115 | 113 |

Gezählt werden nur die gezielt eingefügten Aufgaben, die Chancen in der endgültigen Fassung. Der Ablauf kann sich nach der ersten abweichenden Aufgabe verändern. Bei Stärke 650 blieb einer der acht Verläufe auch mit der zweiten Suche ohne passende Falle. Alle 1.080 Zusammenstellungen der endgültigen Fassung enthielten acht verschiedene Aufgaben und höchstens eine gezielte Anwendung. Die Simulation prüft die Auswahl. Sie misst keinen Lernzuwachs bei Menschen.

## Stimmt, was die App sagt?
| Frage | Wie geprüft | Wo |
|---|---|---|
| Sind die Lösungen der Aufgaben gute Züge? | Stockfish rechnet tiefer nach als die App, bei allen Fallen und jeder zwölften Chance. Die Chancen hat Lichess schon einmal gründlich geprüft | `tools/audit.ts` |
| Ist der empfohlene Zug gut, und ist „Halt“ berechtigt? | Die App läuft im Browser mit ihren eigenen Motoren, Stockfish prüft danach viel tiefer | `tools/advice.ts` |
| Sind die eigenen Eröffnungszüge gut? | Keiner gibt mehr als 6 von 100 Punkten her | `openings.test.ts` |
| Stimmt der Grund zu jedem Eröffnungszug? | Jedes „deckt“, „greift an“, „fesselt“, „öffnet“ wird am Brett nachgesehen | `openings.test.ts` |
| Stimmen die Sätze zu Fehlern und guten Zügen? | Ein Leser versteht die deutschen Sätze und vergleicht jede genannte Figur, ihr Feld, ihre Farbe und jeden Zug mit einer zweiten Schachbibliothek, an gebauten Stellungen und an allen Aufgaben | `why.test.ts`, `told.ts` |
| Zeigt die Leiste mit den Zügen, was der Satz verspricht? | Jede Stellung folgt aus der vorigen, Zug und Antwort wechseln sich ab, und was als gewonnen dasteht, liegt bei genau diesem Zug schon neben dem Brett. Sonst steht „am Ende“ da, und der letzte Zug der Leiste holt es. In den Lektionen ebenso | `steps.test.ts`, `basics.test.ts` |
| Stimmen die geschlagenen Figuren und wer mehr hat? | Nachgezählt auf dem Brett, auch nach dem Umwandeln | `steps.test.ts` |
| Zeigen Linien und Ringe das, was im Satz steht? | Jede Zeichnung wird mit einer zweiten Schachbibliothek nachgesehen | `marks.test.ts` |
| Sind die Endspiele gewonnen oder zu halten? | Tiefe Suche | `content.test.ts` |
| Stimmen die Lektionen der Grundlagen? | Jede Stellung: Stockfish sagt, dass die gemeinten Züge die besten sind, und eine zweite Schachbibliothek sieht nach, ob der Satz danach stimmt | `basics.test.ts` |
| Ist der Nachschub in Ordnung? | Keine Aufgabe doppelt, alle Züge möglich, zu jeder ein Satz. Dazu spielen simulierte Leute ein halbes Jahr damit | `stock.test.ts` |
| Stimmt „du stehst besser“ am Anfang einer Kurzpartie? | Tiefe Suche | `scenes.test.ts` |
| Hält der Rat auch einem zweiten Blick stand? | Ein Motor, der sich irrt, darf keinen falschen Rat auslösen | `judge.test.ts` |
| Stimmt, was auf dem Start als Grund dasteht? | Zahl der Fehler, nächster Gegner und Eröffnung werden an vielen Spielständen nachgezählt | `guide.test.ts` |
| Steht „Nimm dir Zeit“ an den richtigen Stellen? | Rechnung gegen das, was echte Leute dort taten, siehe unten | `guide.test.ts`, `tools/think.ts` |
| Stimmt der Rückblick nach ganzen Partien? | 18 Partien von 700 bis 1700, danach tiefer nachgerechnet. Sechs davon laufen bei jedem Test mit | `truth.test.ts` |

**Gemessen ab dem 24. Dezember 2026** (Punkte: So viele von 100 holen Menschen im Schnitt aus einer Stellung.)
- Aufgaben: Es sind 19.714, davon 1363 Fallen. Alle Fallen und jede zwölfte ältere Chance sind nachgerechnet: im Schnitt 0,7 von 100 Punkten unter dem besten Zug, 2 schwache Fallen flogen heraus. Dazu kommen 92.166 im Nachschub, davon 2962 Fallen, in 273 Dateien. Beim Aussuchen hat Stockfish jede davon nachgerechnet (`tools/more.ts`). Von den 10.204 neuen Chancen wurden 1134 nachgerechnet: im Schnitt 0,25 Punkte darunter, höchstens 5,7, keine auffällig.
- Vorrat, gerechnet am 1. Januar 2027 über ein Jahr mit 24 Aufgaben am Tag, Stärke 950: Etwa sieben Monate lang kommt keine zweimal, danach höchstens 8 von 100, und die frühestens nach 45 Tagen. 16 bis 17 von 100 sind gewollte Wiederholungen nach einem Fehler. Der Anteil der Fallen sinkt dabei von 24 auf 13 von 100. Geladen werden in dem Jahr 18 kleine Dateien, zusammen 0,9 MB.
- Was als Gewinn dasteht, am 1. Januar 2027 nachgezählt: In allen 19.714 Aufgaben, den 92.166 im Nachschub und den Lektionen liegt genau das neben dem Brett, bei dem Zug, bei dem es steht. Vorher passte es bei 948 von 3127 geprüften Chancen mit Gewinn nicht, weil auch zählte, was der Gegner erst später hergab oder zurückbekam.
- Empfohlene Züge: zuletzt 320 Stellungen in der fertigen App. Der Rat liegt im Schnitt 1,1 Punkte unter dem besten Zug, fünfmal 10 bis 11, nie mehr. Das ist zum Teil gewollt, denn unter gleich guten Zügen nimmt die App den, der am leichtesten zu finden ist.
- Halt: in diesen Stellungen 25 Mal, davon kein Mal zu Unrecht, in 480 früheren 62 Mal, ebenso.
- **Gefunden und behoben am 27. Dezember 2026:** Hier stand, kein grober Fehler gehe ohne Halt durch. Das stimmte nicht: Geprüft war nur, ob die App den Fehler erkennt, nicht, ob sie dann auch etwas sagt. An 205 groben Fehlern aus echten Partien (Lichess, Stärke 800 bis 1200) sagte sie in 114 Fällen „Halt“. Bei 74 kannte sie keinen sicheren Grund, bei 17 liegen auch Stärkere meist daneben. Jetzt sind es 179 von 205, und von den 157, nach denen man schlechter stand, alle (vorher 97). Die übrigen 26 ließen die Partie ausgeglichen oder besser.
- In ganzen Partien (simulierter Spieler mit 1000 gegen Stärke 880, Motor der App) ging vorher 0,8-mal je Partie ein entscheidender Fehler durch, jetzt keiner. Halt kommt 2,9-mal statt 1,9-mal je Partie. Der Spieler holt 0,90 statt 0,74 Punkte (43 und 23 Partien, also grob). Der Gegner passt sich nach jeder Partie an: Auch wenn Halt in der Rechnung fast dreimal so viel hilft wie bisher angenommen, pendelt es sich über drei Monate wieder bei etwa zwei von drei ein. Nur die ersten Partien gewinnt man dann öfter.
- Würde tieferes Rechnen den Rat verbessern? Kaum: An den fünf Stellungen mit 10 bis 11 Punkten änderte ein tieferer Kontrollblick nichts. Eine durchgehend tiefere Suche (16 statt 13 Halbzüge) half bei zweien und dauerte drei- bis viermal so lange.
- **Gefunden und behoben:** In einer von 240 Stellungen riet die App zu einem Zug, der die Dame verliert. Der Motor hatte Reste früherer Suchen im Speicher. Jetzt beginnt jede Suche leer, und jeder Rat und jeder Halt wird aus der Sicht des Gegners gegengeprüft. In den nächsten 240 Stellungen lag der Rat nur in zwei fast leeren, verlorenen Endspielen daneben.

**„Nimm dir Zeit“, gemessen am 27. Dezember 2026** an 3082 zufälligen Stellungen aus echten Partien (Lichess, Schnellschach, Stärke 700 bis 1700). Risiko heißt: So viele von 100 Leuten dieser Stufe machen dort nach Rechnung der App einen groben Fehler.

| Risiko | Anteil der Stellungen | wirklich grobe Fehler | Bedenkzeit (Mitte) |
|---|---|---|---|
| unter 5 | 66 % | 4 % | 7 Sek. |
| 5 bis 15 | 13 % | 14 % | 8 Sek. |
| 15 bis 25 | 6 % | 28 % | 10 Sek. |
| 25 bis 35 | 3 % | 28 % | 11 Sek. |
| 35 bis 50 | 5 % | 42 % | 12 Sek. |
| über 50 | 6 % | 52 % | 11 Sek. |

Gemessen wurde mit Stockfish 16, in der App steckt Stockfish 19. An 648 derselben Stellungen urteilten beide in 96 von 100 Fällen gleich. Mit der Fassung der App machten 43 von 100 Leuten an heiklen Stellen einen groben Fehler (Zufall etwa 5), sonst 5. Liegt ein Zug genau an der Grenze zum groben Fehler, weichen die Fassungen voneinander ab.

- Die Grenze liegt bei 30: Das sind 12 % der Stellungen, 46 von 100 Leuten machten dort einen groben Fehler, sonst 8. Diese Stellungen enthalten 45 % aller groben Fehler, gut die Hälfte passiert also anderswo.
- Mehr Zeit an heiklen Stellen: unter 10 Sekunden 50 % grobe Fehler, 10 bis 40 Sekunden 41 %, darüber 48 %. Der Zufall macht je Wert 4 bis 8 aus, ein Beweis ist das nicht. In ruhigen Stellungen waren es unter 10 Sekunden 3,5 %, danach nicht weniger.

## Stimmt die Spielstärke?
| Frage | Wie geprüft | Wo |
|---|---|---|
| Machen die Gegner so viele Fehler wie Leute dieser Stärke? | Verglichen mit rund 23.000 echten Partien (Schnellschach auf Lichess), in denselben Stellungen und in ganzen Partien | `tools/heat.ts`, `tools/people.ts` |
| Wie weit liegen die Gegner auseinander? | Hunderte Partien gegeneinander | `tools/matches.ts` |
| Verändert die Eigenart eines Gegners seine Stärke? | Jeder spielt gegen dieselbe Stärke ohne Eigenart | `tools/habits.ts` |
| Findet die App die wahre Stärke eines Spielers? | Simulierte Leute von 500 bis 2000 spielen über Monate | `career.test.ts` |

**Gefunden und behoben am 24. Dezember 2026:** Die Gegner unter etwa 1400 machten viel zu viele Fehler. Karin (950) spielte wie Leute mit etwa 550. Jetzt sind alle an echten Leuten eingestellt. Verlust je Zug in Punkten von 100, die Zahlen der Leute mit 0,89 malgenommen, weil die App kürzer rechnet als Lichess und dabei so viel weniger zählt:

| Stärke | 500 | 650 | 800 | 950 | 1100 | 1250 | 1400 | 1550 | 1700 | 1850 | 2000 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Gegner der App | 9,3 | 7,1 | 5,4 | 6,3 | 5,8 | 4,7 | 3,5 | 3,7 | 3,5 | 3,2 | 4,0 |
| Echte Leute | 9,2 | 7,9 | 7,0 | 6,1 | 5,3 | 4,9 | 4,5 | 4,2 | 3,8 | 3,6 | 3,3 |

Der Zufall macht je Wert etwa 0,5 aus.

**Was noch nicht stimmt:** Spielen die Gegner gegeneinander, liegen sie oben enger beisammen, als ihre Zahlen sagen. Bei 400 Punkten Unterschied holt der Schwächere unter 1000 etwa jeden zehnten Punkt, wie erwartet. Zwischen 1000 und 1800 ist es jeder fünfte bis vierte. Wer über 1200 kommt, gewinnt dort also etwas leichter als gegen echte Leute.

Die Eigenarten ändern die Stärke kaum: In 782 Partien mit den neuen Einstellungen lag jeder Gegner höchstens 61 Punkte neben seiner Zahl, der Zufall allein macht bei so vielen Partien etwa 40 aus. Zwischen zwei Gegnern liegen 150.

Die Einstufung nimmt nur Aufgaben, deren Schwierigkeit an echten Leuten gemessen ist. Die Zahlen passen grob zu Lichess, auf etwa 150 Punkte genau. Bei Chess.com liegen dieselben Leute meist niedriger.

## Lernt man damit?
Echte Leute kann ein Test nicht ersetzen. Geprüft ist, dass die App sich so verhält, wie es die Studien nahelegen, mit simulierten Leuten über Wochen und Monate (`plan`, `career`, `weak`, `aim`, `repertoire`):
- Die Einstufung mit zehn Aufgaben liegt meist gut 100 Punkte neben der wahren Stärke. Wer sich vorher um 600 verschätzt, wird fast so gut gefunden (165 daneben, vorher 250).
- Etwa drei von vier neuen Aufgaben gelingen, auch wenn jemand besser wird.
- Die Spielstärke folgt: Wer in vier Monaten 210 Punkte besser wird, sieht davon im Schnitt 120, knapp acht von zehn sehen einen klaren Anstieg (240 Verläufe). Schneller ginge nur mit größeren Sprüngen nach jeder Partie. Die Prüfung rechnet 60 Verläufe. Mit 24 wie vorher hing das Ergebnis vom Zufall ab: Dieselbe Rechnung lag einmal knapp über und einmal knapp unter der Grenze.
- Fehler kommen nach einem Tag wieder, dann seltener. Nach drei Wochen Pause wartet kein Berg.
- Die genannten Schwachstellen sind die wirklichen, und wer sie übt, wird dort schneller besser als mit gemischten Aufgaben.
- In Übungs- und Kurzpartien holt man etwa zwei von drei Punkten, mehr als fünf Niederlagen in Folge gab es nie. Nach zwei Niederlagen wird der Gegner leichter. Die Spielstärke steigt dabei fast genauso schnell wie mit den stärkeren Gegnern vorher (131 gegen 139 Punkte in vier Monaten, 48 Verläufe, der Unterschied ist kleiner als der Zufall).
- Der Vorsatz trifft den häufigsten Fehler oder den zweiten und sagt selten „geschafft“, wenn sich nichts geändert hat.
- Gelernte Eröffnungszüge sitzen nach drei Monaten auch in Partien.
- Die empfohlene Eröffnung kam wirklich in so vielen Partien vor, wie dasteht (60 zufällige Verläufe).

## Sieht es gut aus? (CRAP)
`sight.test.ts` misst jede Seite in vier Fassungen: 412, 360 und 320 Pixel breit, hell und dunkel.
- **Kontrast:** Text mindestens 7 zu 1, blaue Wörter und Wörter auf Blau mindestens 4,5, nichts unter 14 Pixel, höchstens sechs Schriftgrößen je Seite.
- **Wiederholung:** Hauptaktionen in einer Farbe, allein überall gleich breit und neben einem zweiten Knopf auch, Brett und Meldung immer an derselben Stelle.
- **Ausrichtung:** höchstens drei linke Kanten, nichts ragt hinaus, auch kein langes Wort aus seinem Knopf.
- **Nähe:** Zwischen Abschnitten ist mehr Platz als darin.

## Findet der Blick, was er braucht? (SEEV)
- **Auffälligkeit:** höchstens eine Hauptaktion je Seite. Solange man überlegt, gibt es keine.
- **Weg:** Hauptaktion unten beim Daumen, Seltenes oben in der Ecke, Meldung direkt unter dem Brett, Tippziele ab 44 Pixel.
- **Erwartung:** Zeilen und „Zurück“ immer am selben Platz.
- **Wert:** Die Spielstärke ist das Größte auf dem Start. Jede Seite hat mindestens 20 und höchstens 190 Wörter, kein Satz steht doppelt.

## Sind die Texte klar?
`words.test.ts`: ein Wort je Sache, eine Liste aller Knöpfe, keine Werbewörter, kein Lob, kein Tadel, kein Druck, kurze Sätze, Lesbarkeitsindex LIX unter 40, jedes eigene Wort wird dort erklärt, wo es zuerst steht, jede Studie der App steht auch in `GRUNDLAGEN.md`.

## Hält es am Handy?
- `phone.test.ts`: zwei Tipps bis zum ersten Zug, Antwort sofort, Partien überstehen das Schließen, Zurück-Geste, Umwandeln, Halt, der ganze Weg einer Eröffnung. Angefangene Aufgaben gehen weiter, eine Partie ohne Zug lässt sich verwerfen, die Karte auf dem Start startet genau eine Sache, jede Seite merkt sich ihre Stelle. Eine Lektion der Grundlagen von Anfang bis Ende, weiter üben und gemischte Aufgaben. Neue Aufgaben werden geholt, bevor sie ausgehen, und bleiben ohne Netz da. Die Leiste bewegt sich nur nach eigenen Zügen und fehlt in Wertungspartien, die geübte Eröffnung kommt in der nächsten Übungspartie. Züge blättern nach einer Aufgabe, in der laufenden und in der fertigen Partie, geschlagene Figuren. In Partien gibt es keinen Knopf für Hilfe, und Partien aus der Zeit mit Tipps gehen weiter.
- `offline.test.ts`: die fertige App, danach ist der Server weg. Einstufung und Partie laufen trotzdem. Keine fremde Adresse wird gefragt, der erste Aufruf braucht im langsamen Mobilfunknetz unter drei Sekunden.
