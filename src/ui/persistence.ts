import type {
  Player,
  Round
} from '../engine/game.ts';

import { Policy } from '../engine/policy.ts';

/**
 * The round being entered, as it is written to storage.
 *
 * The live draft holds its refusals in a `Set`, which does not survive JSON, so the stored form keeps
 * them as a list. The peek is stored as the cards said: the form only ever holds none or all three.
 */
export interface SavedDraft {
  readonly chancellorClaim?: number | undefined;
  readonly chancellorId?: string | undefined;
  readonly enacted?: Policy | undefined;
  readonly executionTargetId?: string | undefined;
  readonly forcedEnactment?: Policy | undefined;
  readonly hitlerCheckAnswer?: 'no' | 'yes' | undefined;
  readonly investigationReported?: Policy | undefined;
  readonly investigationTargetId?: string | undefined;
  readonly isVetoed?: boolean | undefined;
  readonly isVoteConfirmed?: boolean | undefined;
  readonly peek: readonly Policy[];
  readonly presidentClaim?: number | undefined;
  readonly presidentDiscard?: Policy | undefined;
  readonly presidentId: string;
  readonly refusals: readonly string[];
  readonly specialElectionTargetId?: string | undefined;
  readonly votes: Readonly<Record<string, boolean>>;
  readonly wasExecutedPlayerHitler?: boolean | undefined;
}

/**
 * What survives a reload: the game itself and the table's choice of what to be shown.
 *
 * Only public information is in it — the app holds nothing else — so keeping it in the browser
 * leaks nothing. What is left out is where the screen happened to be: an open overlay, a dossier, a
 * round under review, a name half-typed or an armed "New game". A reload lands on the round being
 * entered, which is where the table wants to be after one.
 */
export interface SavedGame {
  readonly draft: SavedDraft;
  readonly isAnalysisVisible: boolean;
  readonly phase: 'playing' | 'setup';
  readonly players: readonly Player[];
  readonly rounds: readonly Round[];
}

interface Envelope {
  readonly game: unknown;
  readonly version: unknown;
}

/** One key for the whole game: it is written and read as a unit, never in parts. */
export const STORAGE_KEY = 'secret-hitler-companion:game';

/**
 * Bumped whenever the stored shape changes in a way an older copy would misread.
 *
 * A game saved by another build is discarded rather than migrated. Losing an old game on the one
 * reload after a redeploy is a small cost; restoring a state the code no longer understands is how a
 * shared screen ends up blank mid-game.
 */
export const STORAGE_VERSION = 1;

/** Forgets the saved game. Storage that cannot be reached has nothing to forget. */
export function clearSavedGame(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // A private window or blocked storage: there is nothing stored to remove.
  }
}

/**
 * The saved game, or `undefined` when there is none worth restoring.
 *
 * Anything unreadable — no storage, no entry, broken JSON, another build's version, a shape that is
 * not a game — counts as none, and a stored entry that is unusable is removed so it is not met again.
 */
export function loadSavedGame(): SavedGame | undefined {
  let text: null | string;

  try {
    text = localStorage.getItem(STORAGE_KEY);
  } catch {
    return undefined;
  }

  if (text === null) {
    return undefined;
  }

  const game = parseSavedGame(text);

  if (!game) {
    clearSavedGame();
  }

  return game;
}

/** Writes the game. A full or blocked storage leaves the app working, only without the safety net. */
export function saveGame(game: SavedGame): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ game, version: STORAGE_VERSION }));
  } catch {
    // Nothing to do: the game simply is not kept across a reload.
  }
}

function isArrayOf<T>(value: unknown, isItem: (item: unknown) => item is T): value is T[] {
  return Array.isArray(value) && value.every((item) => isItem(item));
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean';
}

function isPlayer(value: unknown): value is Player {
  return isRecord(value) && typeof value['id'] === 'string' && typeof value['name'] === 'string';
}

function isPolicy(value: unknown): value is Policy {
  return value === Policy.Fascist || value === Policy.Liberal;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/*
 * Only what every round has. The rest is checked where it matters — the engine reads it — and a
 * restored game that still cannot be shown is thrown away by the caller.
 */
function isRound(value: unknown): value is Round {
  return isRecord(value) && isBoolean(value['wasElected']);
}

function isSavedDraft(value: unknown): value is SavedDraft {
  return isRecord(value)
    && typeof value['presidentId'] === 'string'
    && isArrayOf(value['peek'], isPolicy)
    && isArrayOf(value['refusals'], isString)
    && isRecord(value['votes'])
    && Object.values(value['votes']).every((vote) => isBoolean(vote));
}

function isSavedGame(value: unknown): value is SavedGame {
  return isRecord(value)
    && isSavedDraft(value['draft'])
    && isBoolean(value['isAnalysisVisible'])
    && (value['phase'] === 'playing' || value['phase'] === 'setup')
    && isArrayOf(value['players'], isPlayer)
    && isArrayOf(value['rounds'], isRound);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function parseSavedGame(text: string): SavedGame | undefined {
  let envelope: unknown;

  try {
    envelope = JSON.parse(text);
  } catch {
    return undefined;
  }

  if (!isRecord(envelope)) {
    return undefined;
  }

  const { game, version } = envelope as Partial<Envelope>;

  return version === STORAGE_VERSION && isSavedGame(game) ? game : undefined;
}
