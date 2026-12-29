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

const SESSION_HEADER = 'x-amplifygen3-session';

export async function resolveAuthUser(req: Request): Promise<AuthUser | null> {
  const baseUrl = authBaseUrl();
  const publishableKey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
  if (!baseUrl || !publishableKey) return null;

  const forwardHeaders: Record<string, string> = {};
  const authorization = req.get('authorization');
  if (authorization) forwardHeaders.authorization = authorization;

  const sessionHeader = req.get(SESSION_HEADER);
  const authPrefix = baseUrl.replace(/\/$/, '');
  const amplifyFetch: typeof fetch = (input, init) => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    if (!url.startsWith(authPrefix)) return fetch(input, init);
    const headers = new Headers(init?.headers);
    if (sessionHeader && !headers.has('X-AmplifyGen3-Session')) {
      headers.set('X-AmplifyGen3-Session', sessionHeader);
    }
    return fetch(input, { ...init, headers });
  };

  const auth = createServerAuth({
    baseUrl,
    publishableKey,
    headers: forwardHeaders,
    cookies: req.headers.cookie,
    fetch: amplifyFetch,
  });
  const { data, error } = await auth.getSession();
  const user = data.session?.user;
  if (error || !user?.id) return null;
  return {
    id: user.id,
    email: user.email ?? '',
  };
}