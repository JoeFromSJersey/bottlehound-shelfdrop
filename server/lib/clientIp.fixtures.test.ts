import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { splitXForwardedFor, viewerIpFromXffPartsSkippingAws } from './clientIp.js';

type FixtureFile = {
  cases: {
    name: string;
    chains: string[];
    expectedViewer?: string;
    expectedViewerFromWalk?: string | null;
  }[];
};

const fixtures = JSON.parse(
  readFileSync(fileURLToPath(new URL('../fixtures/capturedXffChains.json', import.meta.url)), 'utf8'),
) as FixtureFile;

describe('captured XFF chains', () => {
  for (const c of fixtures.cases) {
    it(c.name, () => {
      for (const chain of c.chains) {
        const walk = viewerIpFromXffPartsSkippingAws(splitXForwardedFor(chain));
        if (c.expectedViewerFromWalk !== undefined) {
          expect(walk).toBe(c.expectedViewerFromWalk);
        } else {
          expect(walk).toBe(c.expectedViewer);
        }
      }
    });
  }
});