/** Endgames everybody needs. `win`: turn it into a win against perfect defence. `draw`: hold it against perfect play. The player always moves first. */
export interface Ending { id: string; name: string; goal: 'win' | 'draw'; /** From which strength it is worth learning. */ from: number; starts: string[]; rules: string[] }

export const ENDINGS: Ending[] = [
  { id: 'tuerme', name: 'Matt mit zwei Türmen', goal: 'win', from: 400, starts: ['8/8/3k4/8/8/8/8/R3K2R w - - 0 1', '8/8/8/4k3/8/8/1R6/R5K1 w - - 0 1', '8/8/2k5/8/8/8/8/1K4RR w - - 0 1'],
    rules: ['Ein Turm sperrt eine Reihe, der andere gibt auf der nächsten Schach.', 'Kommt der König zu nah, geh mit dem Turm weit zur Seite.'] },
  { id: 'dame', name: 'Matt mit der Dame', goal: 'win', from: 400, starts: ['8/8/3k4/8/8/8/8/Q3K3 w - - 0 1', '8/8/8/4k3/8/8/8/Q5K1 w - - 0 1', '5k2/8/8/8/8/1K6/8/7Q w - - 0 1'],
    rules: ['Dränge den König mit der Dame an den Rand, ohne Schach zu geben.', 'Dann hol deinen König dazu. Allein kann die Dame nicht matt setzen.', 'Vor jedem Zug: Hat der König noch ein Feld? Sonst ist es patt.'] },
  { id: 'turm', name: 'Matt mit dem Turm', goal: 'win', from: 700, starts: ['8/8/3k4/8/8/8/8/R3K3 w - - 0 1', '8/8/8/3k4/8/8/8/4K2R w - - 0 1', '8/3k4/8/8/3K4/8/8/7R w - - 0 1'],
    rules: ['Der Turm schneidet dem König Reihen ab, der eigene König hilft.', 'Stehen die Könige sich gegenüber, gib mit dem Turm Schach.', 'Stehen sie versetzt, mach einen Wartezug mit dem Turm.'] },
  { id: 'fang', name: 'Den Bauern einholen', goal: 'draw', from: 700, starts: ['8/8/8/5k2/P7/8/8/7K b - - 0 1', '8/8/8/2k5/6P1/8/8/K7 b - - 0 1', '8/8/8/8/1P3k2/8/8/7K b - - 0 1'],
    rules: ['Denk dir ein Quadrat vom Bauern bis zu seinem Zielfeld.', 'Kommt dein König hinein, holt er den Bauern ein.'] },
  { id: 'opposition', name: 'König und Bauer gewinnen', goal: 'win', from: 800, starts: ['8/4k3/8/4K3/8/8/4P3/8 w - - 0 1', '4k3/8/3K4/8/4P3/8/8/8 w - - 0 1', '8/3k4/8/3K4/8/3P4/8/8 w - - 0 1'],
    rules: ['Der König geht vor dem Bauern, nicht dahinter.', 'Stehen sich die Könige gegenüber und der andere muss ziehen, kommst du vorbei.', 'Ein Bauernzug als Wartezug hilft, solange der Bauer noch weit hinten steht.'] },
  { id: 'halten', name: 'Gegen einen Bauern halten', goal: 'draw', from: 900, starts: ['4k3/8/8/4K3/4P3/8/8/8 b - - 0 1', '8/4k3/8/8/4K3/4P3/8/8 b - - 0 1', '3k4/8/3P4/3K4/8/8/8/8 b - - 0 1'],
    rules: ['Stell deinen König direkt vor den Bauern.', 'Geht der andere König zur Seite vor, stell dich ihm gegenüber.', 'Musst du zurück, geh gerade zurück, nicht schräg.'] },
  { id: 'frei', name: 'Der entfernte Freibauer', goal: 'win', from: 1000, starts: ['8/5pk1/6p1/8/P7/6P1/5PK1/8 w - - 0 1', '8/1p3k2/p7/8/8/P6P/1P3K2/8 w - - 0 1'],
    rules: ['Der Freibauer lockt den König weg.', 'Dann geht dein König zu den anderen Bauern.'] },
  { id: 'bruecke', name: 'Die Brücke im Turmendspiel', goal: 'win', from: 1300, starts: ['1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1', '4K3/4P1k1/8/8/8/8/3r4/5R2 w - - 0 1'],
    rules: ['Vertreibe den König mit einem Turmschach.', 'Dann den Turm auf die vierte Reihe.', 'Dein König kommt heraus, der Turm stellt sich zwischen ihn und die Schachs.'] },
  { id: 'philidor', name: 'Turmendspiel halten', goal: 'draw', from: 1300, starts: ['4k3/R7/1r6/3KP3/8/8/8/8 b - - 0 1', '3k4/7R/6r1/3KP3/8/8/8/8 b - - 0 1'],
    rules: ['Halte den Turm auf der sechsten Reihe, damit der König nicht vorkommt.', 'Erst wenn der Bauer dorthin zieht, geh mit dem Turm ganz nach hinten.', 'Dann gib von hinten Schach.'] },
  { id: 'damebauer', name: 'Dame gegen Bauer', goal: 'win', from: 1400, starts: ['1K6/8/8/8/8/8/3kp3/7Q w - - 0 1', '8/8/8/8/1K6/8/3kp1Q1/8 w - - 0 1', '7K/8/8/8/8/8/1pk5/6Q1 w - - 0 1'],
    rules: ['Zwinge den König mit Schachs vor den eigenen Bauern.', 'Immer dann kommt dein König ein Feld näher.', 'Beim Randbauern und beim Läuferbauern geht das oft nicht.'] },
];
