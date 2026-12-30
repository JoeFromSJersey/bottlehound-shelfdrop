import type { Request } from 'express';
import { getClientIpDiagnostics, type ClientIpDiagnostics } from './clientIp.js';
const MAX = 80;
const buffer: ClientIpDiagnostics[] = [];

/** Only set on the preview environment (never production). */
export function isPreviewIdentityLogEnabled(): boolean {
  return process.env.SHELFDROP_PREVIEW_IDENTITY_LOG === '1';
}

export function isPreviewIdentityLogAvailable(req: Request): boolean {
  return previewHost(req) || isPreviewIdentityLogEnabled();
}

function previewHost(req: Request): boolean {
  const host = (req.headers.host ?? '').toLowerCase();
  return host.includes('preview');
}

export function recordExtractIdentity(req: Request, chosenIp: string): void {
  if (!previewHost(req) && !isPreviewIdentityLogEnabled()) return;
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