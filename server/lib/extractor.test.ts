import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockExtractFromImage } from './extractor.js';

const bedrockSend = vi.fn();

vi.mock('@aws-sdk/client-bedrock-runtime', () => ({
  BedrockRuntimeClient: vi.fn().mockImplementation(() => ({ send: bedrockSend })),
  ConverseCommand: vi.fn().mockImplementation((input) => input),
}));

vi.mock('@aws-sdk/credential-providers', () => ({
  fromNodeProviderChain: () => async () => ({
    accessKeyId: 'test',
    secretAccessKey: 'test',
  }),
}));

function bedrockText(json: string) {
  bedrockSend.mockResolvedValueOnce({
    output: { message: { content: [{ text: json }] } },
  });
}

describe('mockExtractFromImage', () => {
  it('returns deterministic fictional bottle fields', () => {
    const buf = Buffer.from('test-image-bytes');
    const a = mockExtractFromImage(buf, 'shelf.jpg');
    const b = mockExtractFromImage(buf, 'shelf.jpg');
    expect(a).toEqual(b);
    expect(a.bottleName.length).toBeGreaterThan(3);
    expect(a.distillery).not.toMatch(/buffalo|blanton|pappy|weller/i);
    expect(a.priceCents).toBeGreaterThan(0);
  });
});

describe('extractBottleFromImage (bedrock)', () => {
  const envBackup = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
    bedrockSend.mockReset();
    process.env = {
      ...envBackup,
      BEDROCK_MODEL_ID: 'us.amazon.nova-lite-v1:0',
      SHELFDROP_DEPLOYED: '1',
      SHELFDROP_ALLOW_MOCK_EXTRACTOR: undefined,
    };
  });

  afterEach(() => {
    process.env = envBackup;
  });

  it('returns a normal draft when the model reads a well-known brand on the label', async () => {
    bedrockText(
      JSON.stringify({
        bottleName: 'Jim Beam White Label',
        distillery: 'Jim Beam',
        style: 'Kentucky Straight Bourbon Whiskey',
        proof: '80',
        ageStatement: 'NAS',
        priceCents: 2499,
      }),
    );
    const { extractBottleFromImage } = await import('./extractor.js');
    const result = await extractBottleFromImage(Buffer.from('jpeg'), 'image/jpeg', 'shelf.jpg');
    expect(result).toMatchObject({
      source: 'bedrock',
      data: {
        bottleName: expect.stringContaining('Jim Beam'),
        distillery: 'Jim Beam',
      },
    });
    expect('noBottle' in result && result.noBottle).toBe(false);
  });

  it('honors model noBottle for non-shelf images (e.g. logos)', async () => {
    bedrockText(JSON.stringify({ noBottle: true }));
    const { extractBottleFromImage } = await import('./extractor.js');
    const result = await extractBottleFromImage(
      Buffer.from('bear-logo'),
      'image/png',
      'mascot.png',
    );
    expect(result).toEqual({ noBottle: true, source: 'bedrock' });
  });
});