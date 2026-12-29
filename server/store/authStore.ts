import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { v4 as uuid } from 'uuid';

interface SessionUser {
  id: string;
  email: string;
}

interface PersistedAuth {
  users: Record<string, { id: string; email: string; password: string }>;
  sessions: Record<string, string>;
}

function resolveDataDir(): string {
  if (process.env.SHELFDROP_DATA_DIR) return process.env.SHELFDROP_DATA_DIR;
  if (process.env.AWS_LAMBDA_HTTP_ENDPOINT || process.env.AWS_EXECUTION_ENV) {
    return '/tmp/shelfdrop-data';
  }
  return path.join(process.cwd(), 'data');
}

const AUTH_FILE = path.join(resolveDataDir(), 'shelfdrop-auth.json');

function load(): PersistedAuth {
  try {
    if (!existsSync(AUTH_FILE)) return { users: {}, sessions: {} };
    return JSON.parse(readFileSync(AUTH_FILE, 'utf8')) as PersistedAuth;
  } catch {
    return { users: {}, sessions: {} };
  }
}

function save(data: PersistedAuth): void {
  try {
    mkdirSync(path.dirname(AUTH_FILE), { recursive: true });
    writeFileSync(AUTH_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch {
    /* ephemeral compute */
  }
}

let state = load();

function touch(): void {
  save(state);
}

export const authStore = {
  signUp(email: string, password: string): { user: SessionUser } | { error: string } {
    const exists = Object.values(state.users).some(
      (u) => u.email.toLowerCase() === email.toLowerCase(),
    );
    if (exists) return { error: 'An account with this email already exists.' };
    const id = uuid();
    state.users[id] = { id, email, password };
    touch();
    return { user: { id, email } };
  },

  signIn(email: string, password: string): { token: string; user: SessionUser } | { error: string } {
    const user = Object.values(state.users).find(
      (u) => u.email.toLowerCase() === email.toLowerCase(),
    );
    if (!user || user.password !== password) {
      return { error: 'Invalid email or password.' };
    }
    const token = uuid();
    state.sessions[token] = user.id;
    touch();
    return { user: { id: user.id, email: user.email }, token };
  },

  sessionUser(token: string | undefined): SessionUser | null {
    if (!token) return null;
    const userId = state.sessions[token];
    if (!userId) return null;
    const u = state.users[userId];
    if (!u) return null;
    return { id: u.id, email: u.email };
  },

  signOut(token: string): void {
    delete state.sessions[token];
    touch();
  },
};