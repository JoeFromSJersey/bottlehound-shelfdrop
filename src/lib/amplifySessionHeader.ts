/** Build X-AmplifyGen3-Session the same way the Amplify token-mode client does. */
export function readAmplifySessionHeader(): string | null {
  if (typeof localStorage === 'undefined') return null;
  const storageKey = Object.keys(localStorage).find((k) => k.includes('auth-token:session'));
  if (!storageKey) return null;
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey) || '{}') as Record<
      string,
      { value?: string; expires?: number }
    >;
    const now = Date.now();
    const pairs = Object.entries(raw)
      .filter(([, entry]) => entry.expires === undefined || entry.expires > now)
      .map(([name, entry]) => (entry.value ? `${name}=${entry.value}` : null))
      .filter((p): p is string => Boolean(p));
    return pairs.length > 0 ? pairs.join('; ') : null;
  } catch {
    return null;
  }
}