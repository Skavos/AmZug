/** What the app does, what was found, and how far that reaches. The same list with more detail is in docs/GRUNDLAGEN.md. */
export interface Study { so: string; found: string; but?: string; by: string; url: string }
export const STUDIES: { topic: string; list: Study[] }[] = [
  { topic: 'Was im Schach besser macht', list: [
    { so: 'Aufgaben, Partien und Rückblick wechseln sich ab', found: 'Ernsthaftes Üben sagt die Spielstärke besser voraus als die Zahl der Turnierpartien.', but: 'Selbstauskunft. Gezieltes Üben erklärt etwa ein Drittel der Unterschiede, nicht alles.', by: 'Charness u. a. 2005', url: 'https://onlinelibrary.wiley.com/doi/abs/10.1002/acp.1106' },
    { so: 'Nach jeder Partie kommt ein Rückblick', found: 'Bei 130.000 Konten sagte die Zahl der Partien den Zuwachs über ein Jahr nicht voraus. Spielen allein reicht nicht.', but: 'Nur ein Zusammenhang, eine Schülerarbeit.', by: 'Ashman u. a.', url: 'https://www.jsr.org/hs/index.php/path/article/view/7508' },
    { so: 'Es gibt keine Uhr', found: 'Nachdenken verbessert die Züge auf jeder Stufe, bei leichten und bei schweren Stellungen.', by: 'Moxley u. a. 2012', url: 'https://vivo.weill.cornell.edu/display/pubid22541584' },
    { so: 'Halt fragt erst, ob du es selbst siehst', found: 'Meister suchen die Widerlegung ihres eigenen Plans, Schwächere eher die Bestätigung.', but: 'Nur 20 Personen.', by: 'Cowley und Byrne 2004', url: 'https://philarchive.org/archive/COWCMH' },
    { so: 'Jede Aufgabe hat eine gemessene Schwierigkeit', found: 'Wie oft Menschen patzen, hängt stärker von der Stellung ab als von Stärke oder Bedenkzeit.', by: 'Anderson u. a. 2016', url: 'https://arxiv.org/abs/1606.04956' },
    { so: 'Wenige Eröffnungen, die immer wieder vorkommen', found: 'In den eigenen Eröffnungen spielen Leute etwa eine Stufe stärker als in fremden.', but: 'Versuch mit starken Spielern. Für Einsteiger bringen Aufgaben mehr, darum gehen die Zugfolgen am Anfang nicht tief.', by: 'Bilalić u. a. 2009', url: 'https://eprints.lse.ac.uk/102868' },
    { so: 'Im Endspiel erst probieren, dann die Regeln', found: 'Wer Züge vorhersagt und sich erklärt, lernt ein Endspiel besser als beim Zusehen.', but: 'Kleiner Versuch mit Anfängern.', by: 'de Bruin u. a. 2007', url: 'https://pure.eur.nl/en/publications/the-effect-of-self-explanation-and-prediction-on-the-development-/' },
    { so: 'Ist ein Zug gut, gilt er auch', found: 'Der erste gute Gedanke verstellt oft den Blick auf den besseren. Darum steht der bessere danach dabei.', by: 'Bilalić u. a. 2008', url: 'https://cognition.aau.at/download/Publikationen/Bilalic/Bilalic_etal_2008b.pdf' },
  ] },
  { topic: 'Üben', list: [
    { so: 'Du ziehst immer selbst', found: 'Etwas selbst aus dem Kopf zu holen wirkt stärker als es noch einmal anzusehen, etwa eine halbe Standardabweichung.', by: 'Rowland 2014', url: 'https://pubmed.ncbi.nlm.nih.gov/25150680/' },
    { so: 'Fehler kommen in wachsenden Abständen wieder', found: 'Verteiltes Üben schlägt geballtes Üben.', by: 'Cepeda u. a. 2006', url: 'https://pubmed.ncbi.nlm.nih.gov/16719566/' },
    { so: 'Motive sind gemischt, auch bei Schwachstellen', found: 'Gemischtes Üben hilft, Ähnliches zu unterscheiden (g = 0,42). In einer Partie sagt auch niemand, welches Motiv da ist.', but: 'Hängt vom Stoff ab, Schach wurde nicht geprüft.', by: 'Brunmair und Richter 2019', url: 'https://pubmed.ncbi.nlm.nih.gov/31556629/' },
    { so: 'Schwachstellen bekommen neue Stellungen', found: 'Muster lernt man besser, wenn neue Beispiele nach Können und Tempo gewählt werden.', but: 'Versuche mit anderen Bildern, nicht mit Schach.', by: 'Mettler und Kellman 2014', url: 'https://kellmanlab.psych.ucla.edu/files/mettler_kellman_2014.pdf' },
    { so: 'Kurzpartien sind ein Teil einer ganzen Partie', found: 'Übungen an Teilen schaden nicht, wenn die Teile nacheinander kommen. Was gleichzeitig passiert, sollte man nicht trennen.', but: 'Übersicht aus Technik und Sport, nicht Schach. Darum ersetzen sie ganze Partien nicht.', by: 'Wickens u. a. 2013', url: 'https://journals.sagepub.com/doi/10.1177/0018720812451994' },
    { so: 'Bei Schwachstellen kommt zuerst ein Beispiel', found: 'Gelöste Beispiele helfen beim Lernen (g = 0,48).', but: 'Aus der Mathematik. Fortgeschrittene bremst es eher, darum entfällt es ab 1300.', by: 'Barbieri u. a. 2023', url: 'https://link.springer.com/content/pdf/10.1007/s10648-023-09745-1.pdf' },
    { so: 'Sonst kommt die Erklärung nach deinem Versuch', found: 'Erst versuchen, dann erklärt bekommen wirkt besser als umgekehrt (g = 0,36).', by: 'Sinha und Kapur 2021', url: 'https://ouci.dntb.gov.ua/works/4KnMgZq7' },
  ] },
  { topic: 'Rückmeldung', list: [
    { so: 'Nach einer Aufgabe kommt sie sofort und mit Grund', found: 'Wer sofort erfährt, was falsch war, lernt am schnellsten.', by: 'Corbett und Anderson', url: 'https://www.public.asu.edu/~kvanlehn/ITScourse2009/Readings/Anderson%20Corbett%20Koedinger%20Pelletier%201995.pdf' },
    { so: 'Nach einer Wertungspartie kommt sie erst am Ende', found: 'Ob sofort oder später besser ist, geht in 39 Studien auseinander. Darum gibt es beides.', by: 'Smith und Kimball 2010', url: 'https://www.ou.edu/memorylab/pdfs/SmithKimball_2010_LearningFromFeedback_ms.pdf' },
    { so: 'Halt stellt eine Frage, bevor er etwas zeigt', found: 'Sich selbst etwas zu erklären hilft beim Lernen (g = 0,55).', but: 'Meist mit Studierenden geprüft.', by: 'Bisra u. a. 2018', url: 'https://doi.org/10.1007/s10648-018-9434-x' },
  ] },
  { topic: 'Passend schwer', list: [
    { so: 'Etwa drei von vier Aufgaben gelingen', found: 'Mit so vielen Erfolgen rechneten Kinder mehr und wurden besser.', but: 'Mathe mit Schulkindern. Eine beste Zahl für alle gibt es nicht.', by: 'Jansen u. a. 2013', url: 'https://www.sciencedirect.com/science/article/abs/pii/S1041608012001951' },
    { so: 'Du kannst Locker oder Fordernd wählen', found: 'Selbst wählen gefällt den Leuten. Mehr gelernt haben sie dadurch nicht.', by: 'Jansen u. a. 2016', url: 'https://dare.uva.nl/id/04551dd7-7f4e-481f-a544-dac96a5a4bd3' },
    { so: 'Gegner machen menschliche Fehler', found: 'Maia hat aus Millionen Partien gelernt, welche Züge Leute einer Stärke spielen, und trifft etwa die Hälfte genau.', but: 'Ob man gegen solche Gegner schneller lernt, hat niemand geprüft.', by: 'McIlroy-Young u. a. 2020', url: 'https://arxiv.org/abs/2006.01855' },
    { so: 'Nach zwei Niederlagen wird der Übungsgegner etwas leichter', found: 'Leichtere Aufgaben für Leute kurz vor dem Aufhören hielten sie länger dabei, geprüft mit 300.000 Spielern.', but: 'Ein anderes Handyspiel, kein Schach.', by: 'Ascarza u. a.', url: 'https://business.columbia.edu/sites/default/files-efs/citation_file_upload/Personalized_games.pdf' },
  ] },
  { topic: 'Dranbleiben', list: [
    { so: 'Es gibt keine Serien und keine Tagesziele', found: 'Eine gerissene Serie nimmt Lust, am meisten, wenn man sich selbst die Schuld gibt.', but: 'Kurze Serien im Versuch.', by: 'Silverman und Barasch 2023', url: 'https://www.colorado.edu/business/faculty-research/2023/04/19/or-track-how-broken-streaks-affect-consumer-decisions' },
    { so: 'Nach einer Niederlage steht etwas Kurzes bereit', found: 'Viele hören gerade nach einer Niederlage auf, andere spielen dann, bis sie gewinnen.', but: 'Daten von Chess.com, kein Versuch.', by: 'Avoyan u. a. 2020', url: 'https://www.cesifo.org/DocDL/cesifo1_wp8603.pdf' },
    { so: 'Der Abstand zur nächsten Station ist immer zu sehen', found: 'Kurz vor einem Bestwert spielen Leute länger, danach hören sie eher auf. Das zeigen 133 Millionen Schachpartien.', by: 'Anderson und Green 2018', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5828569' },
    { so: 'Es gibt keine Kisten, Münzen und Erinnerungen', found: 'Können, freie Wahl und passende Aufgaben tragen gesunde Begeisterung. Druck führt eher zu zwanghafter.', but: 'Befragungen.', by: 'Przybylski u. a. 2009', url: 'https://cyberpsychology.eu/article/download/13600/32650/32119' },
  ] },
];
export const CREDITS: { name: string; what: string; license: string; url: string }[] = [
  { name: 'Stockfish', what: 'Prüft Züge und findet die besten.', license: 'GPL-3.0', url: 'https://github.com/official-stockfish/Stockfish' },
  { name: 'Stockfish.js', what: 'Bringt Stockfish in den Browser.', license: 'GPL-3.0', url: 'https://github.com/nmrugg/stockfish.js' },
  { name: 'Maia Chess', what: 'Weiß, welche Züge Leute einer Stärke spielen.', license: 'GPL-3.0', url: 'https://github.com/CSSLab/maia-chess' },
  { name: 'chessops', what: 'Kennt die Regeln.', license: 'GPL-3.0', url: 'https://github.com/niklasf/chessops' },
  { name: 'ts-fsrs', what: 'Rechnet aus, wann etwas wiederkommt.', license: 'MIT', url: 'https://github.com/open-spaced-repetition/ts-fsrs' },
  { name: 'Lichess Openings', what: 'Die Namen der Eröffnungen.', license: 'CC0', url: 'https://github.com/lichess-org/chess-openings' },
  { name: 'Gidole', what: 'Die Schrift.', license: 'SIL Open Font License', url: 'https://github.com/larsenwork/Gidole' },
];
