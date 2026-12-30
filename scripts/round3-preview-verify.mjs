/**
 * Preview verification for ShelfDrop round 3 (auth, extract samples).
 * Usage: node scripts/round3-preview-verify.mjs
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const PREVIEW = process.env.PREVIEW_URL ?? 'https://preview-kuwd--shelfdrop.amplify.app';
const ART = '/opt/cursor/artifacts';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');

function mimeFor(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}

async function postExtract(filePath, label) {
  const buf = await readFile(filePath);
  const form = new FormData();
  form.append('photo', new Blob([buf], { type: mimeFor(filePath) }), path.basename(filePath));
  const runs = [];
  for (let i = 0; i < 3; i++) {
    const res = await fetch(`${PREVIEW}/api/extract`, { method: 'POST', body: form });
    const body = await res.json();
    runs.push({ status: res.status, body });
  }
  return { label, runs };
}

async function main() {
  await mkdir(ART, { recursive: true });
  const email = `round3-judge-${Date.now()}@example.com`;
  const password = 'JudgePreview1!';
  const slug = `round3-${Date.now().toString(36)}`;

  const extractCases = [
    {
      label: 'quillmarsh-full',
      file: path.join(ROOT, 'public/samples/sample-quillmarsh.jpg'),
    },
    {
      label: 'tallow-full',
      file: path.join(ROOT, 'public/samples/sample-tallow-fern.jpg'),
    },
    {
      label: 'quillmarsh-crop73',
      file: '/opt/cursor/artifacts/quillmarsh-no-price-crop.jpg',
    },
    {
      label: 'bear-logo',
      file: path.join(ROOT, 'public/brand/bottlehound-bear-96.png'),
    },
    {
      label: 'non-bottle',
      file: path.join(ROOT, 'scripts/fixtures/sky.jpg'),
    },
  ];

  let cropPath = extractCases[2].file;
  try {
    await readFile(cropPath);
  } catch {
    const { execSync } = await import('node:child_process');
    execSync('node scripts/crop-quillmarsh-top.mjs', { cwd: ROOT, stdio: 'inherit' });
  }

  const extractOut = [];
  for (const c of extractCases) {
    try {
      extractOut.push(await postExtract(c.file, c.label));
    } catch (e) {
      extractOut.push({ label: c.label, error: String(e) });
    }
  }
  await writeFile(path.join(ART, 'round3-extract-json.txt'), JSON.stringify(extractOut, null, 2));

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();

  const authProof = { email, slug, steps: [] };
  try {
    await page.goto(`${PREVIEW}/dashboard`, { waitUntil: 'networkidle' });
    if (await page.getByRole('button', { name: /sign up/i }).isVisible()) {
      await page.getByRole('button', { name: /need an account/i }).click();
    }
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.getByRole('button', { name: /create account/i }).click();
    await page.waitForTimeout(2000);
    authProof.steps.push('signed-up');
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.getByRole('button', { name: /^sign in$/i }).click();
    await page.waitForTimeout(4000);
    authProof.steps.push('signed-in');

    const meAfter = await page.evaluate(async () => {
      const res = await fetch('/api/auth/me', { credentials: 'include' });
      return { status: res.status, body: await res.json().catch(() => null) };
    });
    authProof.meAfterSignUp = meAfter;

    await page.locator('input[name="slug"]').fill(slug);
    await page.locator('input[name="name"]').fill('Round3 Judge Store');
    await page.getByRole('button', { name: /save store profile/i }).click();
    await page.waitForTimeout(4000);
    authProof.steps.push('create-store-clicked');

    const storesRes = await page.evaluate(async () => {
      const res = await fetch('/api/me/stores', { credentials: 'include' });
      return { status: res.status, body: await res.json().catch(() => null) };
    });
    authProof.myStores = storesRes;

    await page.screenshot({ path: path.join(ART, 'round3-dashboard-signed-in.png'), fullPage: true });

    await page.getByRole('button', { name: /sign out/i }).click();
    await page.waitForTimeout(1000);
    await page.goto(`${PREVIEW}/dashboard`, { waitUntil: 'networkidle' });
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.getByRole('button', { name: /^sign in$/i }).click();
    await page.waitForTimeout(5000);
    authProof.steps.push('relogin');
    await page.screenshot({ path: path.join(ART, 'round3-dashboard-after-relogin.png'), fullPage: true });

    const cropFile = '/opt/cursor/artifacts/quillmarsh-no-price-crop.jpg';
    const input = page.locator('input[type="file"]').first();
    await input.setInputFiles(cropFile);
    await page.waitForTimeout(12000);
    await page.screenshot({ path: path.join(ART, 'round3-quillmarsh-no-price-phone.png'), fullPage: true });
  } catch (e) {
    authProof.error = String(e);
  }

  await writeFile(path.join(ART, 'round3-auth-proof.json'), JSON.stringify(authProof, null, 2));
  await browser.close();
  console.log(JSON.stringify({ authProof, extractFiles: extractOut.length }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});