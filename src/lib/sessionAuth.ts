import { getBackendClient } from './backendClient';
import { readAmplifySessionHeader } from './amplifySessionHeader';

export type SessionUser = { id: string; email: string };

export async function signUp(email: string, password: string): Promise<void> {
  const backend = await getBackendClient();
  if (!backend) throw new Error('Auth is not configured. Use the deployed preview URL.');
  const name = email.split('@')[0] || 'Store owner';
  const { error } = await backend.auth.signUp.email({ email, password, name });
  if (error) throw new Error(error.message ?? 'Sign up failed');
}

export async function signIn(email: string, password: string): Promise<SessionUser> {
  const backend = await getBackendClient();
  if (!backend) throw new Error('Auth is not configured. Use the deployed preview URL.');
  const { error } = await backend.auth.signIn.email({ email, password });
  if (error) throw new Error(error.message ?? 'Sign in failed');
  const { data } = await backend.auth.getSession();
  const user = data.session?.user;
  if (!user?.id) throw new Error('Sign in succeeded but no session was returned.');
  return { id: user.id, email: user.email ?? email };
}

export async function signOut(): Promise<void> {
  const backend = await getBackendClient();
  if (!backend) return;
  await backend.auth.signOut();
}

export async function currentUser(): Promise<SessionUser | null> {
  const backend = await getBackendClient();
  if (!backend) return null;
  const { data } = await backend.auth.getSession();
  const user = data.session?.user;
  if (!user?.id) return null;
  return { id: user.id, email: user.email ?? '' };
}

export async function authHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  const sessionHdr = readAmplifySessionHeader();
  if (sessionHdr) headers['X-AmplifyGen3-Session'] = sessionHdr;

  const backend = await getBackendClient();
  if (!backend) return headers;
  const { data } = await backend.auth.getSession();
  const token = data.session?.access_token;
  if (token) headers.authorization = `Bearer ${token}`;
  return headers;
}