# Konzept

## Der erste Einstieg und Unterbrechungen
Die Einstufung merkt sich die erste Bewertung je Aufgabe zusammen mit der Schätzung. Wer zwischendurch schließt, kann ab der nächsten offenen Aufgabe weitermachen. Die neue Stellung kann eine andere sein. Nach der zehnten Bewertung führt „Zum Ergebnis“ direkt zur Schätzung. Ein ausdrücklicher Neustart lässt gesehene Aufgaben und Wiederholungen bestehen. Frühere Sicherungen enthalten keine verlässliche Liste der Einstufungsversuche.

Bei den Aufgaben zählt jede Antwort sofort. Wer die acht liegen lässt, macht an derselben Stelle weiter, mit denselben Stellungen und Häkchen. Das gilt 20 Stunden, danach kommen neue (`paused` in `save.ts`). Auf Brettseiten geht der Bildschirm beim Nachdenken nicht aus (`awake.ts`). Bei einer beendeten Partie wird das Ergebnis vor der Analyse gespeichert. Eine unterbrochene Auswertung kann dadurch beim erneuten Öffnen abgeschlossen werden.

## Der Kreislauf
Jeder Schritt ist gezieltes Üben (deliberate practice): **ein klares Ziel, ein eigener Versuch, sofort eine Antwort mit Grund, noch einmal, dann gleich anwenden.**

Die Karte auf dem Start wählt das Nützlichste, sagt in einem Satz, warum, und zeigt schon die Stellung, die als Nächstes kommt. Antippen, und sie wird zum großen Brett. Wer immer nur die Karte nimmt, geht also den empfohlenen Weg:
1. **8 Aufgaben:** höchstens zwei, die schon da waren, der Rest neue Stellungen auf der eigenen Stufe, etwa 5 Minuten. Am Ende stehen alle acht als kleine Bretter da, ein Tipp zeigt die Lösung noch einmal.
   Jedes vierte Mal gelten sie den **Schwachstellen**: den beiden Motiven, die gerade am meisten kosten. Auf der Seite **„Motive“** wählt man selbst, welche drankommen und wie schwer es wird. Die Schwachstellen sind dort schon gewählt, ohne Auswahl ist alles gemischt, und die Schwierigkeit gilt nur für diese acht. Jede vierte Aufgabe ist trotzdem etwas anderes. Ein einzelnes Motiv startet man auch auf der Seite „Fortschritt“. Danach geht es gleich weiter: acht Züge ab einer gelösten Aufgabe, mit dem Vorteil, den man dort geholt hat.
2. **Partie** gegen jemanden, der passt, in drei Arten, die sich abwechseln:
   - **Übungspartie:** Bei jedem groben Fehler, nach dem man schlechter steht, kommt „Halt“. Bleibt es ausgeglichen, nur, wenn man ihn auf dieser Stufe sehen kann und der Grund feststeht. Der Gegner ist etwas schwächer als man selbst und spielt die Eröffnung, die man zuletzt geübt hat.
   - **Wertungspartie:** ohne Hilfe gegen eine feste Stärke. Nur sie ändert die Spielstärke und bringt den nächsten Gegner.
   - **Kurzpartie:** acht eigene Züge aus der Mitte einer Partie. Zuerst kommen Stellen aus **eigenen Partien**, in denen man besser stand und trotzdem nicht gewann: ab dem nächsten Tag, gegen denselben Gegner, höchstens drei eigene Züge, bevor der Vorteil zuletzt da war. Hält man ihn, ist die Stelle erledigt, sonst kommt sie einmal wieder (`leads.ts`). Gibt es keine, kommt eine fremde Stellung, mal ausgeglichen, mal mit Vorteil, mal im Nachteil. Wer klare Vorteile oft nicht gewinnt, bekommt mehr davon. Danach kann man zu Ende spielen.

   Nach einer verlorenen Partie ist zuerst eine Kurzpartie dran, dann das, was sonst gekommen wäre.
3. **Rückblick:** wo die Partie kippte, höchstens drei Stellen, jede selbst zu lösen. Danach kommen sie als Aufgaben wieder. Davor steht eine Bilanz: grobe Fehler und übersehene Angriffe in dieser Partie, daneben, wie viele es sonst bei gleich vielen Zügen sind. So sieht man, was besser war, auch wenn die Partie verloren ging. Auf Wunsch geht es ab dieser Stelle noch einmal weiter. Mit **„Partie ansehen“** blättert man durch die ganze Partie. Ein Zeichen haben dort nur grobe Fehler, starke Antworten darauf und höchstens wenige ungenaue Züge.
4. Dazwischen, wenn es passt: eine neue **Eröffnung**, eine Lektion oder ein Endspiel aus den **Grundlagen**, eine **Meisterpartie**. Was lange nicht dran war, wird dringender, so kommt alles einmal.

Alles davon lässt sich auch selbst wählen, unter „Üben“ und „Partie“. Dort wählt man Gegner und Art, liest Farbe und Stärke und startet. Wer noch nicht gezogen hat, kann eine Partie verwerfen, sie zählt dann nicht.

## Vorsatz
Wiederholt sich eine Art von Fehler, schlägt die App **einen** Satz vor, zum Beispiel: „Wenn der Gegner gezogen hat, schaue ich, was er jetzt angreift.“ Nach jeder Partie steht, wie oft der Fehler diesmal kam. Ist er selten geworden, ist der Vorsatz fertig.

## Eröffnungen
Man wählt je Farbe eine Richtung (Weiß e4 oder d4, Schwarz e5 oder c6 gegen e4). Jede Eröffnung besteht aus Linien, benannt nach dem, was der Gegner spielt. Eine Linie antippen heißt: Züge mit Grund ansehen, sie aus dem Kopf spielen, sehen was dazukam, dann gleich acht Züge damit gegen einen Gegner. Alle Züge kommen zwischen den Aufgaben wieder. In echten Partien zählt mit, ob man sie wusste.

**Was als Nächstes kommt, sagen die eigenen Partien.** Kam in den letzten zwölf Partien eine Stellung vor, auf die man die Antwort noch nicht gelernt hat, ist diese Linie als Nächstes dran, und zwar die, die der Gegner dort gespielt hat. Neue Partien zählen mehr als alte, mehrmals mehr als einmal. Der Grund steht dabei: „So begann deine letzte Partie.“ Ohne Partien gilt die Reihenfolge, die den meisten hilft. Fehlte ein gelernter Zug, kommt dieselbe Linie zuerst noch einmal, vor allem Neuen. Wer fast immer anders beginnt, als er eingestellt hat, sieht das neben der Wahl und kann mit einem Tipp umstellen, Gelerntes bleibt erhalten.

**Durchspielen** ist das Üben durch Wiederholen: gelernte Linien vom ersten Zug an, aus dem Kopf, bis jede einmal ohne Fehler ging. Der Gegner wählt den Weg, also muss man die Stellung erkennen und nicht nur eine Folge aufsagen. Das geht so oft man will, für die Abstände zählt aber nur das erste Mal am Tag. Was fehlte, kommt morgen wieder. Gründe dafür: `GRUNDLAGEN.md`, „Eröffnungen: warum so“.

## Grundlagen
Sieben Kapitel: Figuren, Motive, Bauern, Figuren gut stellen, König und Angriff, Planen, Endspiele. In den ersten sechs ist jede Lektion **eine** Idee: zwei oder drei Regeln, beim ersten Mal ein Beispiel, dann vier Stellungen aus echten Partien, in denen man den Zug selbst sucht. Drei von vier auf Anhieb heißt geschafft. Danach steht aus dem Brett berechnet da, was der Zug bewirkt hat. Ist ein anderer Zug genauso gut, gilt er auch, und es steht dabei, welcher gemeint war.

Welche Lektion als Nächstes kommt: zuerst eine, die nicht geklappt hat, dann eine gegen den eigenen häufigsten Fehler, sonst der Reihe nach. Geschaffte kommen nach wachsenden Abständen mit anderen Stellungen wieder, immer abwechselnd mit einer neuen. Jede lässt sich jederzeit frei wählen. Endspiele spielt man gegen den Motor aus.

Üben kann man auf drei Wegen, je Lektion liegen bis zu 60 Stellungen bereit:
- **In der Lektion** vier Stellungen, bei denen man weiß, worum es geht.
- **„Weiter üben“** danach: sofort vier andere. Klappt es jetzt, gilt die Lektion als geschafft. Der Abstand bis zum nächsten Mal wird dadurch nicht länger.
- **„8 gemischte Aufgaben“** im Kapitel: Stellungen aus allen seinen Lektionen, ohne zu sagen, welche Idee gemeint ist. Danach steht da, welche Lektionen man noch einmal ansehen kann, und diese kommen am nächsten Tag wieder dran.

## Aufgaben
Immer dieselbe Frage: „Weiß am Zug.“ Drei Arten, vorher nicht zu unterscheiden:
- **Chance:** Der Gegner hat gerade einen Fehler gemacht. Die App kennt einen guten Zug und akzeptiert auch gleichwertige Alternativen. Aus der freien Sammlung von Lichess.
- **Falle:** Der Zug, den hier viele spielen, verliert. Jeder sichere Zug gilt. Die meisten stammen aus echten Partien, in denen jemand genau diesen Fehler gemacht hat.
- **Eröffnung oder eigener Fehler:** jeder gute Zug gilt.

Nach einem Fehler zeigt das Brett die Antwort des Gegners, dann noch ein Versuch. Was falsch war, kommt gleich noch einmal und am nächsten Tag genau einmal. Danach kommt nicht mehr dieselbe Stellung, sondern **derselbe Trick** in neuen: dasselbe Motiv mit derselben Figur, in wachsenden Abständen, bis er sitzt. Eigene Fehler aus Partien kommen, bis sie an zwei Tagen gefunden wurden.

**Nachschub:** Mit der App kommen rund 20.000 Aufgaben. Dazu liegen rund 92.000 weitere in kleinen Dateien auf derselben Adresse, sortiert nach Motiv und Schwere. Bevor zu einem Motiv die ungesehenen Aufgaben auf der eigenen Stufe ausgehen, holt die App im Hintergrund genau diese nach und behält sie auch ohne Netz. Sie sind genauso geprüft wie die anderen.

## Ein Motiv in einer neuen Stellung erkennen

Nach einer Partie kommen eigene Fehler wie bisher wieder. Wer die gespeicherte Lösung einer solchen Stellung bei einer Wiederholung auf Anhieb ohne Tipp findet, bekommt frühestens zwei Lerntage später eine andere Stellung mit demselben Motiv. Gelingt auch das, sucht die App frühestens drei Lerntage später eine Falle. Bei einer Gabel greift man also zuerst selbst zwei Figuren an. Später gilt es, eine Gabel des Gegners zu verhindern. Diese Abstände sind Startwerte. Wie schnell jemand damit lernt, ist offen.

- Von acht Aufgaben kann höchstens eine so ausgewählt sein. Die erste und die letzte Aufgabe und alle fälligen Wiederholungen bleiben erhalten. Eine anstehende Wiederholung desselben Motivs hat Vorrang.
- Die Stellung muss zum Können passen. Die Suche schließt alle noch als gesehen gespeicherten Aufgaben, laufende Wiederholungen und die gespeicherten eigenen Fehler aus. Die Liste der gesehenen Aufgaben reicht 200 Tage zurück.
- Für seltene Fallen darf die schwierigste geeignete neue Aufgabe in der Mitte ersetzt werden. Bei dieser zweiten Suche muss sie nach der Schätzung mindestens jedem Zweiten auf der eigenen Stufe gelingen. Fehlt ein passender Fall, bleibt die normale Auswahl.
- Fehler und Tipps führen zur üblichen Wiederholung. Eine andere gute Lösung bleibt richtig. Sie belegt für sich noch nicht, dass die gespeicherte Idee angewandt wurde. Die App sucht dann mit Abstand eine weitere Stellung für diesen Schritt.
- Erst nach den acht Aufgaben steht bei einer gelungenen Anwendung, aus welcher Partie das Motiv stammt. Ist ohnehin eine Kurzpartie danach vorgesehen, prüft die App zuerst die gelöste neue Chance. Der Gegner und die Wertung bleiben unverändert.

Der nächste Schritt gehört zur Karte des eigenen Fehlers. Er entfällt, wenn die Karte nach ausreichend vielen gelungenen Wiederholungen ausscheidet. Alte Sicherungen beginnen beim nächsten selbstständig gelösten eigenen Fehler. Vorherige Erfolge werden nicht nachträglich angenommen.

## Rückmeldung
Das Wichtigste an der App. Regeln, nach denen sie kommt:
- **Zur rechten Zeit:** Der Grund steht genau bei dem Zug, um den es geht, solange die Figuren noch so stehen. Bei Aufgaben mit mehreren Zügen nach jedem Zug, der einen eigenen Grund hat.
- **Als Bild:** Linien zeigen, welche Figur auf welche wirkt, Ringe, wer betroffen ist. Neben der Überschrift steht das Motiv als kleine Zeichnung, rechts die Figur, um die es geht. Vor dem Zug ist nie etwas davon zu sehen.
- **In Worten:** „Der Springer schlägt den Läufer auf e6“, nie Sxe6. Wer die Kürzel nicht kennt, soll nichts davon merken.
- **Zug für Zug:** Unter dem Brett stehen die Züge der Lösung, bis man sieht, was dabei herauskommt. Man tippt sie an oder blättert mit den Pfeilen, jeder hat seinen eigenen Satz. Nach einem Fehler steht dort, was der Gegner antwortet.
- **Nur wenn etwas war:** „Gut gesehen“ gibt es in Partien nur, wenn man einen groben Fehler des Gegners ausnutzt. „Halt“ nur bei eigenen groben Fehlern. Sonst läuft die Partie ohne Unterbrechung.
- **Geprüft:** Jeder Satz und jede Linie ist aus dem Brett berechnet und mit einer zweiten Schachbibliothek nachgesehen.
- **Als Klang:** Jede auf Anhieb gelöste Aufgabe ist ein Ton. Am Ende erklingt, was zusammenkam. Zwei tiefe, leise Glocken heißen „Nimm dir Zeit“.
- **Als Fortschritt:** Am Ende können bis zu zwei Balken zeigen, bei welchen Motiven man jetzt öfter richtig liegt. Die Zahl sagt, wie viele von 100 solchen Aufgaben jetzt gelingen. Dafür braucht es einen neuen selbstständigen Treffer im Motiv und eine sichtbare Zunahme. Die Zahl ist geschätzt. Ob die Idee in einer Partie gelingt, bleibt offen.

## Während der Partie
In allen Partien:
- **Zurückblättern:** Mit zwei Pfeilen neben „Beenden“ sieht man die früheren Züge noch einmal. Gezogen wird dabei nie, ein Tipp auf das Brett führt zurück.
- **Geschlagene Figuren** stehen am Brettrand, daneben, wer mehr hat. Das sieht man auch auf dem Brett, es ist also keine Hilfe.

## Wie es steht und wie lange nachdenken
Nur in Übungs- und Kurzpartien, nie in Wertungspartien:
- **Leiste am Rand:** Die eigene Farbe wächst von unten. Sie bewegt sich nur nach eigenen Zügen, so verrät sie nie einen Fehler des Gegners. Bei Halt sinkt sie, nach dem Zurücknehmen steht sie wieder wie vorher.
- **„Nimm dir Zeit“** steht mit einer blauen Scheibe davor statt „Du bist am Zug“ und klingt leise, wo nach Rechnung mindestens 30 von 100 Leuten der eigenen Stufe einen groben Fehler machen, etwa an jeder achten Stelle. Das Übersehen eines Gewinns zählt genauso wie ein Verlust, also ist nichts verraten. Sonst reichen meist ein paar Sekunden. Eine Uhr gibt es nicht.
- **Kein Tipp-Knopf in Partien.** Hilfe kommt nur von selbst: „Nimm dir Zeit“ vorher, „Halt“ danach. In Aufgaben gibt es den Tipp weiter, dort zählt die Aufgabe dann als nicht gewusst und kommt wieder.
- **Danach** steht da, wie lange man an solchen Stellen nachgedacht hat und wie lange sonst. Das zählt auch in Wertungspartien, dort aber ohne Hinweis während der Partie.

## Passend schwer
- Das Modell schätzt das Können insgesamt und für jedes Motiv, mit Unsicherheit. Neue Aufgaben werden so gewählt, dass etwa 75 von 100 gelingen, bevorzugt bei schwachen und wichtigen Motiven. Fallen schätzt es für sich, denn man kann das eine besser als das andere.
- Wie schwer eine Chance ist, haben Leute auf Lichess gezeigt, die sie gelöst haben. Die Zahl ist auf die Skala der Partien umgerechnet, damit Aufgaben, Gegner und Spielstärke zusammenpassen.
- In Übungs- und Kurzpartien folgt die Stärke des Gegners den Ergebnissen, so dass man etwa zwei von drei Punkten holt. Ab der zweiten Niederlage in Folge wird er etwas leichter. In Wertungspartien ist sie fest, sonst wäre Fortschritt nicht zu sehen.
- **Der empfohlene Zug passt zur Stufe:** Unter allen guten Zügen nennt die App den, den Leute knapp über der eigenen Stufe am ehesten finden. Nicht den ersten des Motors, wenn der nur einem Großmeister einfällt.

## Fortschritt
- **Spielstärke** aus Wertungspartien: Ergebnis und Zugwahl. Solange sie unsicher ist, steht „etwa“ davor.
- **Gegner:** 13, jeder mit fester Stärke. Wer einen in einer Wertungspartie schlägt, hat ihn und alle davor geschafft. Ihre Stärke ändert sich nie, daran merkt man den Fortschritt.
- **Motive:** was sitzt und was als Nächstes am meisten bringt.
- **Meisterpartien** öffnen sich mit jedem geschlagenen Gegner.
