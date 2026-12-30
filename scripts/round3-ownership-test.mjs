import { chromium } from 'playwright';

const PREVIEW = 'https://preview-kuwd--shelfdrop.amplify.app';
const pass = process.env.SHELFDROP_PREVIEW_TEST_PASSWORD;
if (!pass) {
  console.error('Set SHELFDROP_PREVIEW_TEST_PASSWORD to run this script.');
  process.exit(1);
}

async function registerAndSignIn(page, email) {
  await page.goto(`${PREVIEW}/dashboard`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /need an account/i }).click();
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(pass);
  await page.getByRole('button', { name: /create account/i }).click();
  await page.waitForTimeout(1500);
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(pass);
  await page.getByRole('button', { name: /^sign in$/i }).click();
  await page.waitForTimeout(4000);
}

async function authFetch(page, path, init = {}) {
  return page.evaluate(
    async ({ path, init }) => {
      const storageKey = Object.keys(localStorage).find((k) => k.includes('auth-token:session'));
      const raw = JSON.parse(localStorage.getItem(storageKey) || '{}');
      const now = Date.now();
      const hdr = Object.entries(raw)
        .filter(([, e]) => e.expires === undefined || e.expires > now)
        .map(([n, e]) => (e.value ? `${n}=${e.value}` : null))
        .filter(Boolean)
        .join('; ');
      const headers = { ...(init.headers || {}), 'X-AmplifyGen3-Session': hdr };
      const res = await fetch(path, {
        method: init.method || 'GET',
        headers,
        body: init.body,
        credentials: 'include',
      });
      return { status: res.status, body: await res.json().catch(() => null) };
    },
  { path, init },
  );
}

const browser = await chromium.launch({ headless: true });
const pageA = await browser.newPage();
const emailA = `own-a-${Date.now()}@example.com`;
const emailB = `own-b-${Date.now()}@example.com`;
const slug = `own-${Date.now().toString(36)}`;

await registerAndSignIn(pageA, emailA);
const create = await authFetch(pageA, '/api/me/stores', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ name: 'Owner A Shop', slug }),
});
const storeId = create.body?.store?.id;

const pageB = await browser.newPage();
await registerAndSignIn(pageB, emailB);
const patch = await authFetch(pageB, `/api/me/stores/${storeId}`, {
  method: 'PATCH',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ name: 'Hijacked' }),
});

console.log(JSON.stringify({ createStatus: create.status, storeId, patchStatus: patch.status, patchBody: patch.body }, null, 2));
await browser.close();