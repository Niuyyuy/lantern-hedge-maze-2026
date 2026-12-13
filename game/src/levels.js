// The five gardens. Each is bigger, loopier and thornier than the last;
// par is the time a tidy route should beat.

export const GARDENS = [
  {
    name: 'First Furrow',
    cellsWide: 13, cellsTall: 9,
    loops: 5, thorns: 3, oilFlasks: 2, shears: 1, fireflies: 9,
    parSeconds: 80, oilSeconds: 170,
    seed: 'lantern-hedge/furrow',
    note: 'Learn the lantern, the map and the gate.',
  },
  {
    name: 'Bramble Court',
    cellsWide: 16, cellsTall: 11,
    loops: 9, thorns: 6, oilFlasks: 3, shears: 1, fireflies: 12,
    parSeconds: 115, oilSeconds: 185,
    seed: 'lantern-hedge/bramble',
    note: 'Loops reward a second look; thorns punish shortcuts.',
  },
  {
    name: 'The Sunken Walk',
    cellsWide: 19, cellsTall: 12,
    loops: 13, thorns: 9, oilFlasks: 3, shears: 2, fireflies: 14,
    parSeconds: 150, oilSeconds: 200,
    seed: 'lantern-hedge/sunken',
    note: 'Two pairs of shears — spend them where the map looks thin.',
  },
  {
    name: 'Nightingale Rows',
    cellsWide: 22, cellsTall: 14,
    loops: 18, thorns: 13, oilFlasks: 4, shears: 2, fireflies: 17,
    parSeconds: 190, oilSeconds: 215,
    seed: 'lantern-hedge/nightingale',
    note: 'Long rows, false exits, and fireflies worth the detour.',
  },
  {
    name: 'The Keeper’s Maze',
    cellsWide: 26, cellsTall: 16,
    loops: 24, thorns: 18, oilFlasks: 5, shears: 3, fireflies: 22,
    parSeconds: 250, oilSeconds: 240,
    seed: 'lantern-hedge/keeper',
    note: 'The whole hedge at dusk. Map it, snip it, beat par.',
  },
];

export const SEEDS_TO_OPEN = 3;
export const TOTAL_PAR_SECONDS = GARDENS.reduce((sum, garden) => sum + garden.parSeconds, 0);

export function formatTime(seconds) {
  const clamped = Math.max(0, seconds);
  const minutes = Math.floor(clamped / 60);
  const rest = clamped - minutes * 60;
  const whole = Math.floor(rest);
  const tenth = Math.floor((rest - whole) * 10);
  return `${minutes}:${String(whole).padStart(2, '0')}.${tenth}`;
}

export function formatPar(seconds) {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}
