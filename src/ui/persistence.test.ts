import {
  afterEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import type { SavedGame } from './persistence.ts';

import { Policy } from '../engine/policy.ts';
import {
  clearSavedGame,
  loadSavedGame,
  saveGame,
  STORAGE_KEY,
  STORAGE_VERSION
} from './persistence.ts';

const GAME: SavedGame = {
  draft: {
    chancellorId: 'player-2',
    peek: [Policy.Fascist, Policy.Fascist, Policy.Liberal],
    presidentId: 'player-1',
    refusals: ['chancellorClaim'],
    votes: { 'player-1': true, 'player-2': false }
  },
  isAnalysisVisible: true,
  phase: 'playing',
  players: [{ id: 'player-1', name: 'Ann' }, { id: 'player-2', name: 'Player 2' }],
  rounds: [{ enacted: Policy.Fascist, wasElected: true }]
};

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

function store(value: object | string): void {
  localStorage.setItem(STORAGE_KEY, typeof value === 'string' ? value : String(JSON.stringify(value)));
}

function withGame(change: Record<string, unknown>): object {
  return { game: { ...GAME, ...change }, version: STORAGE_VERSION };
}

function withDraft(change: Record<string, unknown>): object {
  return withGame({ draft: { ...GAME.draft, ...change } });
}

describe('saveGame and loadSavedGame', () => {
  it('round-trips a game', () => {
    saveGame(GAME);

    expect(loadSavedGame()).toEqual(GAME);
  });

  it('finds nothing when nothing was saved', () => {
    expect(loadSavedGame()).toBeUndefined();
  });

  it('finds nothing when storage cannot be read', () => {
    saveGame(GAME);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(loadSavedGame()).toBeUndefined();
  });

  it('does not throw when storage cannot be written', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });

    expect(() => {
      saveGame(GAME);
    }).not.toThrow();
  });
});

describe('an unusable saved game', () => {
  it.each([
    ['broken JSON', '{'],
    ['an envelope that is not an object', '[]'],
    ['an envelope that is null', 'null'],
    ['another build\'s version', { game: GAME, version: STORAGE_VERSION + 1 }],
    ['no version', { game: GAME }],
    ['a game that is not an object', { game: 'game', version: STORAGE_VERSION }],
    ['no draft', withGame({ draft: undefined })],
    ['a draft that is an array', withGame({ draft: [] })],
    ['a draft with no President', withDraft({ presidentId: 7 })],
    ['a draft whose peek is not a list', withDraft({ peek: 'FFL' })],
    ['a draft whose peek holds a non-card', withDraft({ peek: ['X'] })],
    ['a draft whose refusals are not strings', withDraft({ refusals: [1] })],
    ['a draft with no votes', withDraft({ votes: undefined })],
    ['a draft with a vote that is not a ja or a nein', withDraft({ votes: { 'player-1': 'ja' } })],
    ['an analysis switch that is not a boolean', withGame({ isAnalysisVisible: 'on' })],
    ['an unknown phase', withGame({ phase: 'over' })],
    ['players that are not a list', withGame({ players: {} })],
    ['a player with no name', withGame({ players: [{ id: 'player-1' }] })],
    ['a player with no id', withGame({ players: [{ name: 'Ann' }] })],
    ['a player that is not an object', withGame({ players: ['Ann'] })],
    ['a round that does not say whether it was elected', withGame({ rounds: [{ enacted: Policy.Fascist }] })]
  ])('is ignored and removed: %s', (_label, value) => {
    store(value);

    expect(loadSavedGame()).toBeUndefined();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('accepts the setup phase', () => {
    store(withGame({ phase: 'setup' }));

    expect(loadSavedGame()?.phase).toBe('setup');
  });
});

describe('clearSavedGame', () => {
  it('forgets the saved game', () => {
    saveGame(GAME);
    clearSavedGame();

    expect(loadSavedGame()).toBeUndefined();
  });

  it('does not throw when storage cannot be reached', () => {
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(() => {
      clearSavedGame();
    }).not.toThrow();
  });
});
