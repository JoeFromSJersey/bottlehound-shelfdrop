import { createHash } from 'node:crypto';
import {
  BedrockRuntimeClient,
  InvokeModelCommand,
} from '@aws-sdk/client-bedrock-runtime';
import type { ExtractedBottle } from '../types.js';

/** Deterministic mock when Bedrock is not configured or image has no useful signal. */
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
    'Cooper\'s Cut',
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

function parseJsonFromModelText(text: string): ExtractedBottle | null {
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
    return {
      bottleName: String(raw.bottleName ?? raw.name ?? 'Unknown Bottle').slice(0, 120),
      distillery: String(raw.distillery ?? raw.producer ?? 'Unknown Distillery').slice(0, 120),
      style: String(raw.style ?? 'Spirits').slice(0, 80),
      proof: String(raw.proof ?? ''),
      ageStatement: String(raw.ageStatement ?? raw.age ?? 'NAS').slice(0, 40),
      priceCents: price && !Number.isNaN(price) ? price : null,
    };
  } catch {
    return null;
  }
}

export async function extractBottleFromImage(
  buffer: Buffer,
  mimeType: string,
  filename?: string,
): Promise<{ data: ExtractedBottle; source: 'bedrock' | 'mock' }> {
  const modelId = process.env.BEDROCK_MODEL_ID;
  const region = process.env.AWS_REGION ?? process.env.BEDROCK_REGION;

  const hasCreds =
    process.env.AWS_ACCESS_KEY_ID ||
    process.env.AWS_PROFILE ||
    process.env.AWS_CONTAINER_CREDENTIALS_RELATIVE_URI ||
    process.env.AWS_WEB_IDENTITY_TOKEN_FILE;

  if (!modelId || !hasCreds || !region) {
    return { data: mockExtractFromImage(buffer, filename), source: 'mock' };
  }

  try {
    const client = new BedrockRuntimeClient({ region });
    const b64 = buffer.toString('base64');
    const format = mimeType.includes('png') ? 'png' : 'jpeg';
    const body = JSON.stringify({
      messages: [
        {
          role: 'user',
          content: [
            {
              image: { format, source: { bytes: b64 } },
            },
            {
              text: `You extract whiskey/spirits shelf tag details from a photo. Return ONLY valid JSON with keys: bottleName, distillery, style, proof, ageStatement, priceCents (integer USD cents, or null). No markdown.`,
            },
          ],
        },
      ],
      inferenceConfig: { maxTokens: 512, temperature: 0.1 },
    });

    const cmd = new InvokeModelCommand({
      modelId,
      contentType: 'application/json',
      accept: 'application/json',
      body: new TextEncoder().encode(body),
    });
    const res = await client.send(cmd);
    const decoded = new TextDecoder().decode(res.body);
    const outer = JSON.parse(decoded) as {
      output?: { message?: { content?: Array<{ text?: string }> } };
      content?: Array<{ text?: string }>;
    };
    const text =
      outer.output?.message?.content?.[0]?.text ??
      outer.content?.[0]?.text ??
      decoded;
  const parsed = parseJsonFromModelText(text);
    if (parsed) {
      return { data: parsed, source: 'bedrock' };
    }
  } catch {
    // fall through to mock
  }

  return { data: mockExtractFromImage(buffer, filename), source: 'mock' };
}