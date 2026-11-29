import { createNewGame, type NewGameOptions } from '../src/engine/newGame';

export function game(over: Partial<NewGameOptions> = {}) {
  return createNewGame({
    seed: 'tes', playerName: 'Bu Sri', playerGender: 'ibu', kostName: 'Kost Tes',
    kostType: 'campur', difficulty: 'normal', mode: 'bebas', ...over,
  });
}
