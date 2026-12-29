import { createHash } from 'node:crypto';
import {
  BedrockRuntimeClient,
  ConverseCommand,
} from '@aws-sdk/client-bedrock-runtime';
import { fromNodeProviderChain } from '@aws-sdk/credential-providers';
import type { ExtractedBottle } from '../types.js';
import { normalizeExtracted } from './extractNormalize.js';
import { allowMockExtractor, isDeployedRuntime } from './runtime.js';

export class ExtractError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'ExtractError';
  }
}

/** Deterministic mock for local dev/tests only (SHELFDROP_ALLOW_MOCK_EXTRACTOR=1). */
export function mockExtractFromImage(
  buffer: Buffer,
  filename?: string,
): ExtractedBottle {
  const digest = createHash('sha256').update(buffer).digest();
  const seed =
    buffer.length +
    (filename?.length ?? 0) +
    digest.readUInt32BE(0) +
    digest.readUInt32BE(4);
  const styles = ['Bourbon', 'Rye', 'Single Malt', 'Wheated Bourbon', 'Bottled-in-Bond'];
  const distilleries = [
    'Pine Barrens Distilling',
    'Coastal Stillworks',
    'Iron Forge Spirits',
    'Valley Creek Mash Co.',
  ];
  const names = [
    'Heritage Small Batch',
    "Cooper's Cut",
    'Amber Line Reserve',
    'Stillhouse Select',
  ];
  const style = styles[seed % styles.length];
  const distillery = distilleries[seed % distilleries.length];
  const bottleName = `${distillery.split(' ')[0]} ${names[seed % names.length]}`;
  const proof = String(86 + (seed % 24) + (seed % 10) / 10);
  const ages = ['NAS', '4 Year', '6 Year', '8 Year', '12 Year'];
  const priceCents = 3999 + (seed % 12) * 500;

  return {
    bottleName,
    distillery,
    style,
    proof,
    ageStatement: ages[seed % ages.length],
    priceCents,
  };
}

export function parseJsonFromModelText(text: string): ExtractedBottle | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const raw = JSON.parse(match[0]) as Record<string, unknown>;
    const price =
      typeof raw.priceCents === 'number'
        ? raw.priceCents
        : typeof raw.price === 'string'
          ? Math.round(parseFloat(raw.price.replace(/[^0-9.]/g, '')) * 100)
          : null;
    const proofVal = raw.proof;
    const proof =
      typeof proofVal === 'number'
        ? String(proofVal)
        : String(raw.proof ?? '');
    return {
      bottleName: String(raw.bottleName ?? raw.name ?? '').slice(0, 120),
      distillery: String(raw.distillery ?? raw.producer ?? '').slice(0, 120),
      style: String(raw.style ?? 'Spirits').slice(0, 80),
      proof,
      ageStatement: String(raw.ageStatement ?? raw.age ?? 'NAS').slice(0, 40),
      priceCents: price && !Number.isNaN(price) ? price : null,
    };
  } catch {
    return null;
  }
}

function bedrockConfigured(): boolean {
  return Boolean(process.env.BEDROCK_MODEL_ID);
}

function resolveBedrockRegion(): string {
  const fallback = 'us-east-1'; // pragma: allowlist secret
  return process.env.BEDROCK_REGION ?? process.env.AWS_REGION ?? fallback;
}

function imageFormat(mimeType: string): 'jpeg' | 'png' | 'webp' {
  if (mimeType.includes('png')) return 'png';
  if (mimeType.includes('webp')) return 'webp';
  return 'jpeg';
}

const REAL_BRAND_MARKERS = [
  'jack daniel',
  'jim beam',
  "maker's mark",
  'makers mark',
  'crown royal',
  'buffalo trace',
  'johnnie walker',
  'jameson',
  'fireball',
];

function likelyTrademarkHallucination(bottle: ExtractedBottle): boolean {
  const hay = `${bottle.bottleName} ${bottle.distillery}`.toLowerCase();
  return REAL_BRAND_MARKERS.some((m) => hay.includes(m));
}

const EXTRACT_PROMPT = `You read in-store whiskey/spirits shelf tag photos.
If the image shows a whiskey or spirits bottle label or shelf tag, return ONLY valid JSON with keys:
bottleName, distillery, style, proof (numeric strength only, no the word PROOF), ageStatement, priceCents (integer USD cents when a price is visible, otherwise null).
Never invent or guess priceCents. If price is not visible, set priceCents to null.
If there is no whiskey/spirits bottle or shelf tag (app logos, mascots, people, scenery, unrelated products), return ONLY: {"noBottle":true}
Do not use famous commercial brand names unless they are clearly printed on the label in the photo.
No markdown or extra text.`;

export async function extractBottleFromImage(
  buffer: Buffer,
  mimeType: string,
  filename?: string,
): Promise<
  | { data: ExtractedBottle; source: 'bedrock' }
  | { data: ExtractedBottle; source: 'mock' }
  | { noBottle: true; source: 'bedrock' }
> {
  if (!bedrockConfigured()) {
    if (allowMockExtractor()) {
      return { data: mockExtractFromImage(buffer, filename), source: 'mock' };
    }
    console.error('[extract] BEDROCK_MODEL_ID is not set');
    throw new ExtractError(
      'Photo reading is not configured on this server. Enter bottle details manually.',
      'bedrock_not_configured',
    );
  }

  const region = resolveBedrockRegion();
  const modelId = process.env.BEDROCK_MODEL_ID!;

  const runVision = async (prompt = EXTRACT_PROMPT): Promise<string> => {
    const client = new BedrockRuntimeClient({
      region,
      credentials: fromNodeProviderChain(),
    });
    const res = await client.send(
      new ConverseCommand({
        modelId,
        messages: [
          {
            role: 'user',
            content: [
              {
                image: { format: imageFormat(mimeType), source: { bytes: buffer } },
              },
              { text: prompt },
            ],
          },
        ],
        inferenceConfig: { maxTokens: 512, temperature: 0 },
      }),
    );
    return res.output?.message?.content?.find((c) => 'text' in c)?.text ?? '';
  };

  try {
    let text = await runVision();
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        const raw = JSON.parse(match[0]) as { noBottle?: boolean };
        if (raw.noBottle === true) {
          return { noBottle: true, source: 'bedrock' };
        }
      } catch {
        /* continue */
      }
    }
    let parsed = parseJsonFromModelText(text);
    if (!parsed?.bottleName && isDeployedRuntime()) {
      text = await runVision(
        `${EXTRACT_PROMPT}\nThe photo may be cropped. Read any visible bottle or label text even when the price tag is out of frame; set priceCents to null if no price is visible.`,
      );
      parsed = parseJsonFromModelText(text);
    }
    if (parsed?.bottleName) {
      const data = normalizeExtracted(parsed);
      if (isDeployedRuntime() && likelyTrademarkHallucination(data)) {
        console.error('[extract] Rejected likely trademark hallucination:', data.bottleName);
        return { noBottle: true, source: 'bedrock' };
      }
      return { data, source: 'bedrock' };
    }
    if (isDeployedRuntime()) {
      console.error('[extract] Bedrock returned unusable JSON:', text.slice(0, 500));
      throw new ExtractError(
        'We could not read this photo clearly. Try better lighting, fill the frame with the label, or enter details by hand.',
        'bedrock_unreadable',
      );
    }
  } catch (err) {
    if (err instanceof ExtractError) throw err;
    console.error('[extract] Bedrock error:', err);
    if (allowMockExtractor()) {
      return { data: mockExtractFromImage(buffer, filename), source: 'mock' };
    }
    throw new ExtractError(
      'Photo reading is temporarily unavailable. Enter details manually or try again in a moment.',
      'bedrock_error',
      err,
    );
  }

  if (allowMockExtractor()) {
    return { data: mockExtractFromImage(buffer, filename), source: 'mock' };
  }
  throw new ExtractError(
    'We could not read this photo clearly. Try again or enter details by hand.',
    'bedrock_unreadable',
  );
}