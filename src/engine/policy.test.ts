import {
  describe,
  expect,
  it
} from 'vitest';

import { formatHand } from './policy.ts';

describe('formatHand', () => {
  it('writes the Fascists first', () => {
    expect(formatHand(1, 3)).toBe('FLL');
    expect(formatHand(0, 2)).toBe('LL');
  });

  it('refuses a Fascist count the hand cannot hold', () => {
    expect(() => formatHand(-1, 3)).toThrow(RangeError);
    expect(() => formatHand(3, 2)).toThrow(RangeError);
  });
});
