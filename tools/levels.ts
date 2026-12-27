/**
 * The level of a task is the strength in games of those who solve it half of the time.
 * Puzzle ratings run higher than game ratings, on average by about 260 points and more at the bottom
 * (2,763 players, https://chessanalysis.co/research/puzzle-rating-vs-game-rating-rapid-correlation).
 */
export const inGames = (rating: number): number => Math.round((rating - 250 - Math.max(0, Math.min(150, (1700 - rating) / 5))) / 10) * 10;
/** For traps there is nothing to compare with. They get a rough shift, and the app learns the rest per player (`Skill.traps`). */
export const levelOfTrap = (level: number): number => Math.max(300, level - 400);
