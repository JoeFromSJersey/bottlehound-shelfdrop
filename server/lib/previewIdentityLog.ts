import type { Request } from 'express';
import { getClientIpDiagnostics, type ClientIpDiagnostics } from './clientIp.js';
import { isPreviewEnvironment } from './runtime.js';

const MAX = 80;
const buffer: ClientIpDiagnostics[] = [];

export function isPreviewIdentityLogEnabled(): boolean {
  return isPreviewEnvironment() && process.env.SHELFDROP_PREVIEW_IDENTITY_LOG === '1';
}

export function recordExtractIdentity(req: Request, chosenIp: string): void {
  if (!isPreviewIdentityLogEnabled()) return;
  const entry = getClientIpDiagnostics(req);
  entry.chosenIp = chosenIp;
  buffer.push(entry);
  if (buffer.length > MAX) buffer.shift();
  console.info('[preview-client-identity]', JSON.stringify(entry));
}

export function drainPreviewIdentityLog(): ClientIpDiagnostics[] {
  return [...buffer];
}

export function clearPreviewIdentityLog(): void {
  buffer.length = 0;
}