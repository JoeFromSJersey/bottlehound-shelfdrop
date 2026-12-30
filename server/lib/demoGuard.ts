import { LIMITS } from './validateInput.js';
import {
  checkDemoPublishRate as checkDemoPublishRateShared,
  checkDemoResetRate as checkDemoResetRateShared,
  checkDemoToggleRate as checkDemoToggleRateShared,
} from './rateLimit.js';

export function assertDemoPublishFields(body: {
  bottleName?: string;
  distillery?: string;
  style?: string;
  proof?: string;
  ageStatement?: string;
}): void {
  if (!body.bottleName?.trim()) {
    throw Object.assign(new Error('bottleName required'), { status: 400, code: 'invalid_drop' });
  }
  if (body.bottleName.length > LIMITS.bottleName) {
    throw Object.assign(new Error('Bottle name is too long.'), { status: 400, code: 'invalid_drop' });
  }
  for (const [key, max] of Object.entries(LIMITS) as Array<[keyof typeof LIMITS, number]>) {
    if (key === 'storeName' || key === 'slug') continue;
    const val = body[key as keyof typeof body];
    if (typeof val === 'string' && val.length > max) {
      throw Object.assign(new Error(`${key} is too long.`), { status: 400, code: 'invalid_drop' });
    }
  }
}

export async function checkDemoPublishRate(ip: string): Promise<void> {
  return checkDemoPublishRateShared(ip);
}

export async function checkDemoToggleRate(ip: string): Promise<void> {
  return checkDemoToggleRateShared(ip);
}

export async function checkDemoResetRate(ip: string): Promise<void> {
  return checkDemoResetRateShared(ip);
}