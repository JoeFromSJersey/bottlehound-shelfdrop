import { describe, expect, it } from 'vitest';
import { distributeVerticalGaps, POSTER_HEIGHT } from './counterPoster';

describe('counterPoster layout', () => {
  it('distributes extra vertical space across weighted gaps', () => {
    const gaps = distributeVerticalGaps(200, [1, 1, 1]);
    expect(gaps.reduce((a, b) => a + b, 0)).toBeCloseTo(200, 5);
    expect(gaps[0]).toBeCloseTo(gaps[2], 5);
  });

  it('reserves room for footer on letter height', () => {
    expect(POSTER_HEIGHT).toBe(1056);
  });
});