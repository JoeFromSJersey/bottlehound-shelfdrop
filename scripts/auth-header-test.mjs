import { chromium } from 'playwright';

const PREVIEW = 'https://preview-kuwd--shelfdrop.amplify.app';
const email = `hdr-${Date.now()}@example.com`;
const password = 'JudgePreview1!';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.goto(`${PREVIEW}/dashboard`, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /need an account/i }).click();
await page.locator('#email').fill(email);
await page.locator('#password').fill(password);
await page.getByRole('button', { name: /create account/i }).click();
await page.waitForTimeout(1500);
await page.locator('#email').fill(email);
await page.locator('#password').fill(password);
await page.getByRole('button', { name: /^sign in$/i }).click();
await page.waitForTimeout(5000);

const result = await page.evaluate(async () => {
  const storageKey = Object.keys(localStorage).find((k) => k.includes('auth-token:session'));
  const raw = JSON.parse(localStorage.getItem(storageKey) || '{}');
  const now = Date.now();
  const sessionHdr = Object.entries(raw)
    .filter(([, e]) => e.expires === undefined || e.expires > now)
    .map(([n, e]) => (e.value ? `${n}=${e.value}` : null))
    .filter(Boolean)
    .join('; ');
  const bare = await fetch('/api/auth/me', { credentials: 'include' }).then(async (r) => ({
    status: r.status,
    body: await r.json(),
  }));
  const withHdr = await fetch('/api/auth/me', {
    credentials: 'include',
    headers: { 'X-AmplifyGen3-Session': sessionHdr },
  }).then(async (r) => ({ status: r.status, body: await r.json() }));
  const cfg = await fetch('/api/public-config').then((r) => r.json());
  const tokenBody = await fetch(`${cfg.backendUrl}/auth/token`, {
    headers: { apikey: cfg.publishableKey, 'X-AmplifyGen3-Session': sessionHdr },
  }).then(async (r) => r.json().catch(() => null));
  const accessToken =
    tokenBody?.access_token ?? tokenBody?.accessToken ?? tokenBody?.token ?? null;
  const tokenRes = { status: 200, keys: tokenBody ? Object.keys(tokenBody) : [], accessToken: Boolean(accessToken) };
  const bearer = accessToken
    ? await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${accessToken}` },
      }).then(async (r) => ({ status: r.status, body: await r.json() }))
    : null;
  const backendDirect = await fetch(`${cfg.backendUrl}/auth/get-session`, {
    headers: { apikey: cfg.publishableKey, 'X-AmplifyGen3-Session': sessionHdr },
  }).then(async (r) => ({ status: r.status, body: await r.json().catch(() => null) }));
  return {
    sessionHdrLen: sessionHdr.length,
    sessionPreview: sessionHdr.slice(0, 40),
    bare,
    withHdr,
    tokenRes: { status: tokenRes.status, hasToken: Boolean(tokenRes.body?.access_token) },
    bearer,
    backendDirect,
  };
});

console.log(JSON.stringify(result, null, 2));
await browser.close();