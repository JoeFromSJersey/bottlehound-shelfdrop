import type { Request } from 'express';
import { createServerAuth } from '@aws-amplifygen3/auth-js/server';

export interface AuthUser {
  id: string;
  email: string;
}

function authBaseUrl(): string | null {
  const backend = process.env.AMPLIFY_BACKEND_URL;
  if (!backend) return null;
  return `${backend.replace(/\/$/, '')}/auth`;
}

export function isAmplifyAuthConfigured(): boolean {
  return Boolean(authBaseUrl() && process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY);
}

export async function resolveAuthUser(req: Request): Promise<AuthUser | null> {
  const baseUrl = authBaseUrl();
  const publishableKey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
  if (!baseUrl || !publishableKey) return null;

  const forwardHeaders: Record<string, string> = {};
  const authorization = req.get('authorization');
  if (authorization) forwardHeaders.authorization = authorization;

  const auth = createServerAuth({
    baseUrl,
    publishableKey,
    headers: forwardHeaders,
    cookies: req.headers.cookie,
  });
  const { data, error } = await auth.getUser();
  if (error || !data.user?.id) return null;
  return {
    id: data.user.id,
    email: data.user.email ?? '',
  };
}