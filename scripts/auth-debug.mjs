import { chromium } from 'playwright';

const PREVIEW = 'https://preview-kuwd--shelfdrop.amplify.app';
const email = `dbg-${Date.now()}@example.com`;
const password = 'JudgePreview1!';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.goto(`${PREVIEW}/dashboard`, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /need an account/i }).click();
await page.locator('#email').fill(email);
await page.locator('#password').fill(password);
await page.getByRole('button', { name: /create account/i }).click();
await page.waitForTimeout(2000);
await page.locator('#email').fill(email);
await page.locator('#password').fill(password);
await page.getByRole('button', { name: /^sign in$/i }).click();
await page.waitForTimeout(5000);

const cookies = await page.context().cookies();
const storage = await page.evaluate(() => ({
  keys: Object.keys(localStorage),
  sessionKeys: Object.keys(localStorage).filter((k) => k.includes('session')),
}));
const me = await page.evaluate(async () => {
  const h = await (async () => {
    const backend = window.__none;
  })();
  const res = await fetch('/api/auth/me', { credentials: 'include' });
  return { status: res.status, body: await res.json() };
});
const meBearer = await page.evaluate(async () => {
  const cfg = await fetch('/api/public-config').then((r) => r.json());
  return { cfg };
});

console.log(JSON.stringify({ email, cookies: cookies.map((c) => ({ name: c.name, domain: c.domain, len: c.value.length })), storage, me }, null, 2));
await browser.close();