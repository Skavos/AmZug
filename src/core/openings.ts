/**
 * A small repertoire that belongs together: sound, few surprises, positions with something to do. Checked with
 * `tests/openings.test.ts`: every own move is legal and close to the engine's best.
 * Moves are in English notation. `Zug: Grund` marks an own move with its reason, everything else is the opponent.
 */
export interface Opening {
  id: string;
  name: string;
  side: 'white' | 'black';
  /** What it is about, to know what to do when the known moves end. */
  plan: [string, string, string];
  lines: { name: string; moves: string }[];
}

export const OPENINGS: Opening[] = [
  {
    id: 'italienisch', name: 'Italienisch', side: 'white',
    plan: ['Der Läufer auf c4 zielt auf f7.', 'c3 bereitet d4 vor, damit deine Bauern die Mitte halten.', 'Erst rochieren, dann angreifen.'],
    lines: [
      { name: 'Hauptweg', moves: 'e4: Nimmt Platz in der Mitte und öffnet Dame und Läufer. | e5 | Nf3: Entwickelt und greift den Bauern e5 an. | Nc6 | Bc4: Der Läufer zielt auf f7, den schwächsten Punkt. | Bc5 | c3: Bereitet d4 vor. | Nf6 | d3: Deckt e4 und hält die Stellung zusammen. | d6 | O-O: Der König kommt in Sicherheit, der Turm ins Spiel. | O-O | Re1: Stützt e4 und macht f1 für den Springer frei. | a6 | h3: Lässt keinen Läufer nach g4.' },
      { name: 'Zwei Springer', moves: 'e4: Nimmt Platz in der Mitte und öffnet Dame und Läufer. | e5 | Nf3: Entwickelt und greift den Bauern e5 an. | Nc6 | Bc4: Der Läufer zielt auf f7, den schwächsten Punkt. | Nf6 | d3: Deckt e4 gegen den Springer. | Be7 | O-O: Der König kommt in Sicherheit, der Turm ins Spiel. | O-O | Re1: Stützt e4 und macht f1 für den Springer frei. | d6 | c3: Gibt dem Läufer den Rückzug nach c2 und bereitet d4 vor.' },
      { name: 'Springer nach d4', moves: 'e4: Nimmt Platz in der Mitte und öffnet Dame und Läufer. | e5 | Nf3: Entwickelt und greift den Bauern e5 an. | Nc6 | Bc4: Der Läufer zielt auf f7, den schwächsten Punkt. | Nd4 | Nxd4: Nicht auf e5 nehmen, das ist eine Falle mit Dg5. | exd4 | O-O: Du bist weiter entwickelt. Der König geht in Sicherheit. | d6 | c3: Greift den vorgerückten Bauern an und öffnet die Mitte.' },
      { name: 'Schwarz spielt d6', moves: 'e4: Nimmt Platz in der Mitte und öffnet Dame und Läufer. | e5 | Nf3: Entwickelt und greift den Bauern e5 an. | Nc6 | Bc4: Der Läufer zielt auf f7, den schwächsten Punkt. | d6 | d4: Schwarz steht eng, jetzt die Mitte öffnen. | exd4 | Nxd4: Der Springer steht stark in der Mitte. | Nf6 | Nc3: Entwickelt und deckt e4.' },
      { name: 'Schwarz spielt h6', moves: 'e4: Nimmt Platz in der Mitte und öffnet Dame und Läufer. | e5 | Nf3: Entwickelt und greift den Bauern e5 an. | Nc6 | Bc4: Der Läufer zielt auf f7, den schwächsten Punkt. | h6 | d4: Schwarz hat Zeit verloren, jetzt die Mitte öffnen. | exd4 | Nxd4: Der Springer steht stark in der Mitte.' },
    ],
  },
  {
    id: 'russisch', name: 'Russisch und Philidor', side: 'white',
    plan: ['Nimm die Mitte mit d4.', 'Entwickle Springer und Läufer, bevor du angreifst.', 'Du hast mehr Platz, also keine Eile mit Abtausch.'],
    lines: [
      { name: 'Russisch', moves: 'e4: Nimmt Platz in der Mitte und öffnet Dame und Läufer. | e5 | Nf3: Entwickelt und greift den Bauern e5 an. | Nf6 | Nxe5: Nimmt den Bauern. | d6 | Nf3: Der Springer geht zurück, bevor er verloren ist. | Nxe4 | d4: Nimmt die Mitte und öffnet den Läufer. | d5 | Bd3: Entwickelt und greift den Springer e4 an. | Nc6 | O-O: Der König kommt in Sicherheit, der Turm auf die offene Linie.' },
      { name: 'Russisch, Schwarz nimmt sofort', moves: 'e4: Nimmt Platz in der Mitte und öffnet Dame und Läufer. | e5 | Nf3: Entwickelt und greift den Bauern e5 an. | Nf6 | Nxe5: Nimmt den Bauern. | Nxe4 | Qe2: Greift den Springer an. Zieht er weg, gibt der Springer Abzugsschach. | Qe7 | Qxe4: Nimmt den Springer. | d6 | d4: Hält den Springer auf e5 gedeckt.' },
      { name: 'Philidor', moves: 'e4: Nimmt Platz in der Mitte und öffnet Dame und Läufer. | e5 | Nf3: Entwickelt und greift den Bauern e5 an. | d6 | d4: Greift die Mitte noch einmal an. | exd4 | Nxd4: Der Springer steht stark in der Mitte. | Nf6 | Nc3: Entwickelt und deckt e4.' },
    ],
  },
  {
    id: 'sizilianisch', name: 'Gegen Sizilianisch', side: 'white',
    plan: ['c3 und d4 geben dir zwei Bauern in der Mitte.', 'Der Springer kommt nach f3, der Läufer nach d3, e2 oder c4.', 'Mit einem Bauern auf d4 hast du mehr Platz für den Angriff.'],
    lines: [
      { name: 'Schwarz spielt d5', moves: 'e4: Nimmt Platz in der Mitte und öffnet Dame und Läufer. | c5 | c3: Bereitet d4 vor, damit ein Bauer zurücknehmen kann. | d5 | exd5: Tauscht, und die Dame muss früh heraus. | Qxd5 | d4: Nimmt die Mitte. | Nf6 | Nf3: Entwickelt und deckt d4. | e6 | Be2: Macht die Rochade frei.' },
      { name: 'Schwarz spielt Sf6', moves: 'e4: Nimmt Platz in der Mitte und öffnet Dame und Läufer. | c5 | c3: Bereitet d4 vor, damit ein Bauer zurücknehmen kann. | Nf6 | e5: Greift den Springer an und gewinnt Platz. | Nd5 | d4: Nimmt die Mitte. | cxd4 | Nf3: Erst entwickeln, der Bauer d4 läuft nicht weg. | Nc6 | cxd4: Jetzt steht deine Mitte.' },
      { name: 'Schwarz spielt Sc6', moves: 'e4: Nimmt Platz in der Mitte und öffnet Dame und Läufer. | c5 | c3: Bereitet d4 vor, damit ein Bauer zurücknehmen kann. | Nc6 | d4: Nimmt die Mitte. | cxd4 | cxd4: Zwei Bauern stehen nebeneinander in der Mitte. | d5 | exd5: Die Dame muss früh heraus. | Qxd5 | Nf3: Deckt d4 und entwickelt.' },
      { name: 'Schwarz spielt d6', moves: 'e4: Nimmt Platz in der Mitte und öffnet Dame und Läufer. | c5 | c3: Bereitet d4 vor, damit ein Bauer zurücknehmen kann. | d6 | d4: Nimmt die Mitte. | Nf6 | Bd3: Deckt e4 und entwickelt.' },
      { name: 'Schwarz spielt e6', moves: 'e4: Nimmt Platz in der Mitte und öffnet Dame und Läufer. | c5 | c3: Bereitet d4 vor, damit ein Bauer zurücknehmen kann. | e6 | d4: Nimmt die Mitte. | d5 | e5: Gewinnt Platz. Jetzt ist es wie gegen Französisch. | Nc6 | Nf3: Entwickelt und deckt d4.' },
    ],
  },
  {
    id: 'franzoesisch', name: 'Gegen Französisch', side: 'white',
    plan: ['Der Bauer auf e5 nimmt Schwarz den Platz am Königsflügel.', 'Schwarz greift d4 an, also decke d4 gut.', 'Der schwarze Läufer auf c8 ist eingesperrt. Öffne ihm nicht den Weg.'],
    lines: [
      { name: 'Hauptweg', moves: 'e4: Nimmt Platz in der Mitte und öffnet Dame und Läufer. | e6 | d4: Zwei Bauern in der Mitte. | d5 | e5: Gewinnt Platz und sperrt den Läufer c8 ein. | c5 | c3: Stützt d4. | Nc6 | Nf3: Deckt d4 noch einmal. | Qb6 | a3: Bereitet b4 vor und nimmt Schwarz das Feld b4.' },
      { name: 'Mit Läufer d7', moves: 'e4: Nimmt Platz in der Mitte und öffnet Dame und Läufer. | e6 | d4: Zwei Bauern in der Mitte. | d5 | e5: Gewinnt Platz und sperrt den Läufer c8 ein. | c5 | c3: Stützt d4. | Nc6 | Nf3: Deckt d4 noch einmal. | Bd7 | Be2: Macht die Rochade frei. | Nge7 | O-O: Der König kommt in Sicherheit.' },
    ],
  },
  {
    id: 'carokann', name: 'Gegen Caro-Kann', side: 'white',
    plan: ['Der Bauer auf e5 gibt dir mehr Platz.', 'Schwarz spielt meist c5, halte d4 gedeckt.', 'Rochiere früh, dann spiel am Königsflügel.'],
    lines: [
      { name: 'Hauptweg', moves: 'e4: Nimmt Platz in der Mitte und öffnet Dame und Läufer. | c6 | d4: Zwei Bauern in der Mitte. | d5 | e5: Gewinnt Platz. | Bf5 | Nf3: Entwickelt und deckt d4. | e6 | Be2: Macht die Rochade frei. | c5 | Be3: Deckt d4 noch einmal.' },
      { name: 'Schwarz spielt gleich c5', moves: 'e4: Nimmt Platz in der Mitte und öffnet Dame und Läufer. | c6 | d4: Zwei Bauern in der Mitte. | d5 | e5: Gewinnt Platz. | c5 | dxc5: Nimmt den Bauern. Schwarz muss Zeit aufwenden, ihn zurückzuholen. | e6 | Be3: Deckt den Bauern c5.' },
    ],
  },
  {
    id: 'skandinavisch', name: 'Gegen Skandinavisch und den Rest', side: 'white',
    plan: ['Greife die Dame an und entwickle dabei.', 'Mit d4 gehört dir die Mitte.', 'Spielt Schwarz etwas Seltsames, dann Mitte, Springer, Läufer, Rochade.'],
    lines: [
      { name: 'Dame nach a5', moves: 'e4: Nimmt Platz in der Mitte und öffnet Dame und Läufer. | d5 | exd5: Nimmt, die Dame muss früh heraus. | Qxd5 | Nc3: Greift die Dame an und entwickelt dabei. | Qa5 | d4: Nimmt die Mitte. | Nf6 | Nf3: Entwickelt und deckt d4. | c6 | Bc4: Der Läufer zielt auf f7.' },
      { name: 'Dame zurück', moves: 'e4: Nimmt Platz in der Mitte und öffnet Dame und Läufer. | d5 | exd5: Nimmt, die Dame muss früh heraus. | Qxd5 | Nc3: Greift die Dame an und entwickelt dabei. | Qd8 | d4: Nimmt die Mitte. | Nf6 | Nf3: Entwickelt und deckt d4.' },
      { name: 'Springer nach f6', moves: 'e4: Nimmt Platz in der Mitte und öffnet Dame und Läufer. | d5 | exd5: Nimmt den Bauern. | Nf6 | d4: Lieber die Mitte nehmen als den Bauern festhalten. | Nxd5 | Nf3: Entwickelt und deckt d4. | g6 | Be2: Macht die Rochade frei.' },
      { name: 'Pirc', moves: 'e4: Nimmt Platz in der Mitte und öffnet Dame und Läufer. | d6 | d4: Zwei Bauern in der Mitte. | Nf6 | Nc3: Deckt e4 und entwickelt. | g6 | Nf3: Entwickelt und deckt d4. | Bg7 | Be2: Macht die Rochade frei. | O-O | O-O: Der König kommt in Sicherheit.' },
      { name: 'Aljechin', moves: 'e4: Nimmt Platz in der Mitte und öffnet Dame und Läufer. | Nf6 | e5: Greift den Springer an. | Nd5 | d4: Stützt e5 und nimmt die Mitte. | d6 | Nf3: Deckt e5 und entwickelt.' },
      { name: 'Moderne Verteidigung', moves: 'e4: Nimmt Platz in der Mitte und öffnet Dame und Läufer. | g6 | d4: Zwei Bauern in der Mitte. | Bg7 | Nc3: Deckt e4 und entwickelt. | d6 | Nf3: Entwickelt und deckt d4.' },
    ],
  },
  {
    id: 'offen', name: 'Gegen e4', side: 'black',
    plan: ['Mit e5 hältst du die Mitte mit.', 'Springer nach c6 und f6, Läufer nach c5 oder e7, dann Rochade.', 'Achte auf f7, solange dein König in der Mitte steht.'],
    lines: [
      { name: 'Italienisch', moves: 'e4 | e5: Nimmt Weiß den Platz in der Mitte. | Nf3 | Nc6: Deckt e5 und entwickelt. | Bc4 | Bc5: Entwickelt und lässt den weißen Springer nicht nach g5, dort steht deine Dame bereit. | c3 | Nf6: Entwickelt und greift e4 an. | d3 | d6: Deckt e5 und öffnet den Läufer c8. | O-O | O-O: Der König kommt in Sicherheit. | Re1 | a6: Gibt dem Läufer c5 das Feld a7.' },
      { name: 'Italienisch mit d4', moves: 'e4 | e5: Nimmt Weiß den Platz in der Mitte. | Nf3 | Nc6: Deckt e5 und entwickelt. | Bc4 | Bc5: Entwickelt und zielt auf f2. | c3 | Nf6: Entwickelt und greift e4 an. | d4 | exd4: Nimmt, sonst wird e5 schwach. | cxd4 | Bb4+: Mit Schach weg, dein Läufer war angegriffen. | Bd2 | Bxd2+: Tauscht den angegriffenen Läufer. | Nbxd2 | d5: Schlägt sofort in die Mitte und öffnet deine Figuren.' },
      { name: 'Evans-Gambit', moves: 'e4 | e5: Nimmt Weiß den Platz in der Mitte. | Nf3 | Nc6: Deckt e5 und entwickelt. | Bc4 | Bc5: Entwickelt und zielt auf f2. | b4 | Bxb4: Nimm den Bauern, der Läufer kann zurück. | c3 | Ba5: Weicht aus und behindert den Springer b1. | d4 | d6: Deckt e5 sicher.' },
      { name: 'Spanisch', moves: 'e4 | e5: Nimmt Weiß den Platz in der Mitte. | Nf3 | Nc6: Deckt e5 und entwickelt. | Bb5 | a6: Fragt den Läufer, was er will. | Ba4 | Nf6: Entwickelt und greift e4 an. | O-O | Be7: Macht die Rochade frei. | Re1 | b5: Jetzt droht Weiß e5 zu gewinnen, also vertreibe den Läufer. | Bb3 | d6: Deckt e5. | c3 | O-O: Der König kommt in Sicherheit.' },
      { name: 'Spanisch mit Tausch', moves: 'e4 | e5: Nimmt Weiß den Platz in der Mitte. | Nf3 | Nc6: Deckt e5 und entwickelt. | Bb5 | a6: Fragt den Läufer, was er will. | Bxc6 | dxc6: Öffnet Dame und Läufer. | O-O | Bd6: Deckt e5 und entwickelt.' },
      { name: 'Schottisch', moves: 'e4 | e5: Nimmt Weiß den Platz in der Mitte. | Nf3 | Nc6: Deckt e5 und entwickelt. | d4 | exd4: Nimmt, sonst wird e5 schwach. | Nxd4 | Nf6: Entwickelt und greift e4 an. | Nc3 | Bb4: Fesselt den Springer und greift damit e4 noch einmal an. | Nxc6 | bxc6: Nimmt zur Mitte hin zurück. | Bd3 | d5: Greift die Mitte an.' },
      { name: 'Vier Springer', moves: 'e4 | e5: Nimmt Weiß den Platz in der Mitte. | Nf3 | Nc6: Deckt e5 und entwickelt. | Nc3 | Nf6: Entwickelt und greift e4 an. | Bb5 | Bb4: Macht dasselbe mit dem Springer c3. | O-O | O-O: Der König kommt in Sicherheit. | d3 | d6: Deckt e5 und öffnet den Läufer c8.' },
      { name: 'Frühe Dame', moves: 'e4 | e5: Nimmt Weiß den Platz in der Mitte. | Qh5 | Nc6: Deckt e5. Nicht g6, dann geht Dxe5 mit Schach. | Bc4 | g6: Weiß droht matt auf f7. Der Bauer verjagt die Dame. | Qf3 | Nf6: Deckt f7 gegen die Dame und entwickelt.' },
      { name: 'Läuferspiel', moves: 'e4 | e5: Nimmt Weiß den Platz in der Mitte. | Bc4 | Nf6: Greift e4 an und deckt gegen Dh5. | d3 | c6: Bereitet d5 mit Angriff auf den Läufer vor. | Nf3 | d5: Greift Läufer und Mitte an.' },
      { name: 'Königsgambit', moves: 'e4 | e5: Nimmt Weiß den Platz in der Mitte. | f4 | exf4: Nimm den Bauern. | Nf3 | d5: Gibt ihn für schnelle Entwicklung zurück. | exd5 | Nf6: Entwickelt und greift d5 an.' },
      { name: 'Wiener Partie', moves: 'e4 | e5: Nimmt Weiß den Platz in der Mitte. | Nc3 | Nf6: Entwickelt und greift e4 an. | f4 | d5: Die beste Antwort auf f4 ist ein Schlag in der Mitte. | fxe5 | Nxe4: Der Springer steht stark in der Mitte.' },
    ],
  },
  {
    id: 'damengambit', name: 'Gegen d4', side: 'black',
    plan: ['Mit d5 und e6 steht deine Mitte fest.', 'Entwickle ruhig: Springer f6, Läufer e7, Rochade.', 'Später c5, um Weiß in der Mitte anzugreifen.'],
    lines: [
      { name: 'Damengambit', moves: 'd4 | d5: Nimmt Weiß den Platz in der Mitte. | c4 | e6: Deckt d5 mit einem Bauern. | Nc3 | Nf6: Entwickelt und deckt d5 noch einmal. | Bg5 | Be7: Hebt die Fesselung auf und macht die Rochade frei. | e3 | O-O: Der König kommt in Sicherheit. | Nf3 | h6: Fragt den Läufer, was er will. | Bh4 | b6: Der Läufer c8 bekommt das Feld b7.' },
      { name: 'Damengambit mit Tausch', moves: 'd4 | d5: Nimmt Weiß den Platz in der Mitte. | c4 | e6: Deckt d5 mit einem Bauern. | Nc3 | Nf6: Entwickelt und deckt d5 noch einmal. | cxd5 | exd5: Öffnet den Weg für den Läufer c8. | Bg5 | c6: Stützt d5. | e3 | Be7: Hebt die Fesselung auf und macht die Rochade frei.' },
      { name: 'Londoner System', moves: 'd4 | d5: Nimmt Weiß den Platz in der Mitte. | Bf4 | Nf6: Entwickelt und deckt die Mitte. | e3 | c5: Greift d4 an. | c3 | Nc6: Greift d4 noch einmal an. | Nd2 | e6: Deckt c5 und d5. | Ngf3 | Bd6: Bietet den Tausch des starken Läufers an. | Bg3 | O-O: Der König kommt in Sicherheit.' },
      { name: 'Ruhig mit e3', moves: 'd4 | d5: Nimmt Weiß den Platz in der Mitte. | Nf3 | Nf6: Entwickelt und hält die Mitte. | e3 | e6: Öffnet den Läufer f8. | Bd3 | c5: Greift d4 an. | c3 | Nc6: Greift d4 noch einmal an. | O-O | Bd6: Entwickelt und macht die Rochade frei.' },
      { name: 'Mit e4', moves: 'd4 | d5: Nimmt Weiß den Platz in der Mitte. | e4 | dxe4: Nimm den Bauern. | Nc3 | Nf6: Deckt e4 und entwickelt. | f3 | exf3: Nimm auch den zweiten. | Nxf3 | e6: Baut sich sicher auf. Du hast einen Bauern mehr.' },
    ],
  },
  {
    id: 'flanke', name: 'Gegen c4 und Sf3', side: 'black',
    plan: ['Weiß lässt dir die Mitte, also nimm sie.', 'Springer nach f6 und c6, dann d5.', 'Rochiere früh.'],
    lines: [
      { name: 'Englisch', moves: 'c4 | e5: Nimmt die Mitte, die Weiß offen lässt. | Nc3 | Nf6: Entwickelt und bereitet d5 vor. | Nf3 | Nc6: Deckt e5 und entwickelt. | g3 | d5: Öffnet die Mitte, du bist gut entwickelt. | cxd5 | Nxd5: Der Springer steht stark in der Mitte. | Bg2 | Nb6: Geht dem Läufer aus dem Weg.' },
      { name: 'Springer f3', moves: 'Nf3 | d5: Nimmt die Mitte. | g3 | Nf6: Entwickelt. | Bg2 | e6: Öffnet den Läufer f8. | O-O | Be7: Macht die Rochade frei. | d3 | O-O: Der König kommt in Sicherheit. | Nbd2 | c5: Nimmt mehr Platz in der Mitte.' },
      { name: 'Mit b3', moves: 'b3 | e5: Nimmt die Mitte und versperrt dem Läufer die Diagonale. | Bb2 | Nc6: Deckt e5. | e3 | Nf6: Entwickelt. | Bb5 | Bd6: Deckt e5 noch einmal.' },
    ],
  },
];
