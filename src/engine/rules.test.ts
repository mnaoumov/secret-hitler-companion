import {
  describe,
  expect,
  it
} from 'vitest';

import {
  getPlayerCountRules,
  isElected
} from './rules.ts';

describe('getPlayerCountRules', () => {
  it('refuses a head count the game is not played by', () => {
    expect(() => getPlayerCountRules(4)).toThrow(RangeError);
    expect(() => getPlayerCountRules(11)).toThrow(RangeError);
  });
});

describe('isElected', () => {
  it('needs strictly more than half the living players, so a tie fails', () => {
    expect(isElected(3, 5)).toBe(true);
    expect(isElected(3, 6)).toBe(false);
    expect(isElected(4, 6)).toBe(true);
  });
});
